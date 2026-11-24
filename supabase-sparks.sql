-- ⚡ Spark: a private "I like you" on someone's party photo.
--   • Only the person who posted sees who sent it. The sender never learns if
--     it was seen or ignored.
--   • You can only send one if you're AT the party (joined + within 5 km),
--     max 10 per 24 hours.
--   • Sending a spark unlocks your profile to the receiver for 24 hours.
--   • The receiver can spark back / reply (= match) or ignore (silent).
--     Two people sparking each other match automatically.
--   • A match opens a chat that stays (no follow needed) until someone
--     unmatches. Matching does NOT make them follow each other.
-- Run AFTER supabase-direct-messages.sql and supabase-fix-feed-direction.sql.
-- Safe to run more than once. Run in Supabase > SQL Editor.

create table if not exists sparks (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references profiles(id) on delete cascade,
  to_user uuid not null references profiles(id) on delete cascade,
  post_id uuid references posts(id) on delete set null,
  peda_id uuid references pedas(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'matched', 'dismissed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists sparks_to_idx on sparks (to_user, status, expires_at);
create index if not exists sparks_from_idx on sparks (from_user, created_at);

create table if not exists spark_matches (
  user_a uuid not null references profiles(id) on delete cascade,
  user_b uuid not null references profiles(id) on delete cascade,
  peda_id uuid references pedas(id) on delete set null,
  created_at timestamptz not null default now(),
  active boolean not null default true,
  primary key (user_a, user_b),
  check (user_a < user_b)
);

-- Both tables are only reachable through the functions below
alter table sparks enable row level security;
alter table spark_matches enable row level security;

-- ---------------------------------------------------------------- helpers
create or replace function public.is_matched(other uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from spark_matches
    where user_a = least(auth.uid(), other) and user_b = greatest(auth.uid(), other) and active
  );
$$;

-- Can I see `owner`'s profile photos because of a spark? (they sparked me in
-- the last 24h, or we matched)
create or replace function public.spark_unlocked(owner uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select public.is_matched(owner) or exists (
    select 1 from sparks
    where from_user = owner and to_user = auth.uid() and status = 'pending' and expires_at > now()
  );
$$;

create or replace function public.blocked_between(a uuid, b uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from profiles
    where (id = a and b = any (coalesce(blocked_users, '{}')))
       or (id = b and a = any (coalesce(blocked_users, '{}')))
  );
$$;

create or replace function public.create_spark_match(a uuid, b uuid, party uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into spark_matches (user_a, user_b, peda_id)
  values (least(a, b), greatest(a, b), party)
  on conflict (user_a, user_b) do update set active = true, created_at = now(), peda_id = excluded.peda_id;
  update sparks set status = 'matched'
  where status = 'pending' and ((from_user = a and to_user = b) or (from_user = b and to_user = a));
  insert into notifications (user_id, actor_id, type) values (a, b, 'spark_match'), (b, a, 'spark_match');
  -- The chat shows up in both inboxes right away ("New match ⚡")
  insert into conversations (user_a, user_b) values (least(a, b), greatest(a, b))
    on conflict (user_a, user_b) do nothing;
end;
$$;

-- ---------------------------------------------------------------- send
-- Returns 'sent' | 'matched' | 'already' | 'limit' | 'not_here' | 'invalid'
create or replace function public.send_spark(p_post uuid, lat double precision, lng double precision)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  me uuid := auth.uid();
  target uuid;
  party uuid;
  party_loc geography;
  party_end timestamptz;
  reverse_id uuid;
begin
  if me is null then return 'invalid'; end if;

  select user_id, peda_id into target, party
  from posts where id = p_post and moderation_status = 'approved';
  if target is null or party is null or target = me then return 'invalid'; end if;

  select location, expires_at into party_loc, party_end from pedas where id = party;
  if party_end is null or party_end < now() then return 'invalid'; end if;
  if public.blocked_between(me, target) then return 'invalid'; end if;

  -- You have to be at the party: joined and within 5 km
  if not exists (select 1 from peda_attendees where peda_id = party and user_id = me) then
    return 'not_here';
  end if;
  if lat is null or lng is null
     or not ST_DWithin(party_loc, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, 5000) then
    return 'not_here';
  end if;

  if public.is_matched(target) then return 'matched'; end if;
  if exists (select 1 from sparks where from_user = me and to_user = target
             and created_at > now() - interval '24 hours') then
    return 'already';
  end if;
  if (select count(*) from sparks where from_user = me and created_at > now() - interval '24 hours') >= 10 then
    return 'limit';
  end if;

  select id into reverse_id from sparks
  where from_user = target and to_user = me and status = 'pending' and expires_at > now()
  limit 1;

  insert into sparks (from_user, to_user, post_id, peda_id, expires_at)
  values (me, target, p_post, party, least(now() + interval '24 hours', party_end + interval '24 hours'));

  if reverse_id is not null then
    perform public.create_spark_match(me, target, party);
    return 'matched';
  end if;

  insert into notifications (user_id, actor_id, type, post_id) values (target, me, 'spark', p_post);
  return 'sent';
end;
$$;

-- ---------------------------------------------------------------- receive
-- action: 'accept' (spark back / reply) or 'dismiss'
create or replace function public.respond_spark(p_spark uuid, action text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  s sparks%rowtype;
begin
  select * into s from sparks
  where id = p_spark and to_user = auth.uid() and status = 'pending' and expires_at > now();
  if not found then return 'invalid'; end if;
  if action = 'accept' then
    if public.blocked_between(s.from_user, s.to_user) then return 'invalid'; end if;
    perform public.create_spark_match(s.to_user, s.from_user, s.peda_id);
    return 'matched';
  end if;
  update sparks set status = 'dismissed' where id = s.id;
  return 'dismissed';
end;
$$;

-- Sparks waiting for me (newest first)
create or replace function public.my_incoming_sparks()
returns table (
  spark_id uuid, from_id uuid, username text, avatar_url text,
  post_id uuid, post_media text, peda_name text, created_at timestamptz, expires_at timestamptz
)
language sql security definer set search_path = public stable as $$
  select s.id, p.id, p.username, p.avatar_url,
         s.post_id, coalesce(po.thumbnail_url, po.media_url), pe.name, s.created_at, s.expires_at
  from sparks s
  join profiles p on p.id = s.from_user
  left join posts po on po.id = s.post_id
  left join pedas pe on pe.id = s.peda_id
  where s.to_user = auth.uid() and s.status = 'pending' and s.expires_at > now()
    and not public.blocked_between(s.from_user, s.to_user)
  order by s.created_at desc;
$$;

-- Which of these posts did I spark recently? (to draw the ⚡ filled)
create or replace function public.my_sparked_posts(post_ids uuid[])
returns setof uuid language sql security definer set search_path = public stable as $$
  select distinct post_id from sparks
  where from_user = auth.uid() and post_id = any (post_ids)
    and created_at > now() - interval '24 hours';
$$;

-- What's between me and `other`? Never reveals whether my spark was seen/ignored.
create or replace function public.spark_state(other uuid)
returns table (incoming_spark uuid, matched boolean, sent_recently boolean, matched_at_party text)
language sql security definer set search_path = public stable as $$
  select
    (select id from sparks where from_user = other and to_user = auth.uid()
       and status = 'pending' and expires_at > now() order by created_at desc limit 1),
    public.is_matched(other),
    exists (select 1 from sparks where from_user = auth.uid() and to_user = other
            and created_at > now() - interval '24 hours'),
    (select pe.name from spark_matches m left join pedas pe on pe.id = m.peda_id
      where m.user_a = least(auth.uid(), other) and m.user_b = greatest(auth.uid(), other) and m.active);
$$;

create or replace function public.unmatch(other uuid)
returns void language sql security definer set search_path = public as $$
  update spark_matches set active = false
  where user_a = least(auth.uid(), other) and user_b = greatest(auth.uid(), other);
$$;

-- ---------------------------------------------------------------- messages
-- Chat is allowed with mutual followers OR an active spark match, never with
-- someone blocked either way.
create or replace function public.can_message(other uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select auth.uid() is not null
    and other <> auth.uid()
    and not public.blocked_between(auth.uid(), other)
    and (
      public.is_matched(other)
      or (
        exists (select 1 from follows
                where follower_id = auth.uid() and following_id = other and status = 'accepted')
        and exists (select 1 from follows
                    where follower_id = other and following_id = auth.uid() and status = 'accepted')
      )
    );
$$;

-- ---------------------------------------------------------------- posts
-- Same as supabase-fix-feed-direction.sql, plus: a spark unlocks the sender's
-- profile photos for the receiver (24h), and a match unlocks both.
drop policy if exists "Posts are viewable" on posts;
create policy "Posts are viewable"
  on posts for select using (
    moderation_status = 'approved'
    and (
      auth.uid() = user_id
      or (peda_id is not null and exists (
        select 1 from peda_attendees where peda_id = posts.peda_id and user_id = auth.uid()
      ))
      or (peda_id is null and exists (
        select 1 from follows
        where follower_id = auth.uid() and following_id = posts.user_id and status = 'accepted'
      ))
      or (peda_id is null and public.spark_unlocked(posts.user_id))
    )
  );

-- ---------------------------------------------------------------- notifications
do $$
declare con record;
begin
  for con in
    select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%type%'
  loop
    execute format('alter table notifications drop constraint %I', con.conname);
  end loop;
end $$;
alter table notifications add constraint notifications_type_check
  check (type in ('follow_request', 'follow_accepted', 'like', 'comment', 'spark', 'spark_match'));

-- ---------------------------------------------------------------- grants
do $$
declare f text;
begin
  foreach f in array array[
    'is_matched(uuid)', 'spark_unlocked(uuid)', 'blocked_between(uuid, uuid)',
    'create_spark_match(uuid, uuid, uuid)',
    'send_spark(uuid, double precision, double precision)', 'respond_spark(uuid, text)',
    'my_incoming_sparks()', 'my_sparked_posts(uuid[])', 'spark_state(uuid)', 'unmatch(uuid)',
    'can_message(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
  end loop;
end $$;
grant execute on function public.send_spark(uuid, double precision, double precision) to authenticated;
grant execute on function public.respond_spark(uuid, text) to authenticated;
grant execute on function public.my_incoming_sparks() to authenticated;
grant execute on function public.my_sparked_posts(uuid[]) to authenticated;
grant execute on function public.spark_state(uuid) to authenticated;
grant execute on function public.unmatch(uuid) to authenticated;
grant execute on function public.can_message(uuid) to authenticated;
-- Used inside the posts policy, which signed-out requests also evaluate
grant execute on function public.is_matched(uuid) to authenticated, anon;
grant execute on function public.spark_unlocked(uuid) to authenticated, anon;
