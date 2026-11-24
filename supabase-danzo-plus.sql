-- Danzo+ (monthly subscription, $9.99)
--
-- Free:   7 sparks a night, matches last 24h.
-- Danzo+: unlimited sparks, spark at any event from anywhere, matches last 48h, a note with your spark,
--         1 boost a week (you show first in an event's "who's here" list for 30 min).
-- Never paid: seeing who's out, joining, posting, accepting sparks, chatting, safety.
--
-- A "night" runs from 6 AM to 6 AM Dallas time.
--
-- Switch: app_settings 'plus_enabled' (ON for everyone, decided 2026-11-13).
-- Set it to false to hide the paywall and go back to the old limit (10 sparks
-- a day); people in 'plus_testers' always see it.
-- Subscriptions are written only by the plus-verify Edge Function, which checks
-- Apple's signature on the purchase. Nobody can give themselves Danzo+ from the app.
--
-- Run AFTER supabase-sparks.sql and supabase-sparks-expiry.sql.
-- Safe to run more than once. Run in Supabase > SQL Editor.

-- ---------------------------------------------------------------- settings
create table if not exists app_settings (
  key text primary key,
  value jsonb not null
);
alter table app_settings enable row level security;
drop policy if exists "Settings are readable" on app_settings;
create policy "Settings are readable" on app_settings for select to authenticated using (true);

insert into app_settings (key, value) values ('plus_enabled', 'true')
on conflict (key) do update set value = 'true';
-- James + the App Review demo account
insert into app_settings (key, value)
select 'plus_testers', to_jsonb(array_remove(array[
  'a2e683fc-4911-4161-873a-47ebdbbf0517'::text,
  (select id::text from auth.users where lower(email) = lower('jlucaslacy+blackoutreview@gmail.com'))
], null))
on conflict (key) do nothing;

create or replace function public.plus_live_for(u uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select value = 'true'::jsonb from app_settings where key = 'plus_enabled'), false)
      or coalesce((select value ? u::text from app_settings where key = 'plus_testers'), false);
$$;

-- ---------------------------------------------------------------- subscriptions
create table if not exists plus_status (
  user_id uuid primary key references profiles(id) on delete cascade,
  plus_until timestamptz,
  original_transaction_id text unique,
  product_id text,
  environment text,
  last_boost_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table plus_status enable row level security;
drop policy if exists "Own Danzo+ status" on plus_status;
create policy "Own Danzo+ status" on plus_status for select to authenticated using (user_id = auth.uid());
-- No insert/update policies: only the Edge Function (service role) and the
-- functions below write here.

create or replace function public.is_plus(u uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from plus_status where user_id = u and plus_until > now());
$$;

-- 6 AM Dallas time of the current night
create or replace function public.night_start()
returns timestamptz language sql stable as $$
  select (date_trunc('day', (now() at time zone 'America/Chicago') - interval '6 hours') + interval '6 hours')
         at time zone 'America/Chicago';
$$;

-- ---------------------------------------------------------------- sparks
alter table sparks add column if not exists note text;
alter table sparks drop constraint if exists sparks_note_len;
alter table sparks add constraint sparks_note_len check (note is null or char_length(note) <= 140);

-- Returns 'sent' | 'matched' | 'already' | 'limit' | 'not_here' | 'invalid'
drop function if exists public.send_spark(uuid, double precision, double precision);
create or replace function public.send_spark(
  p_post uuid, lat double precision, lng double precision, p_note text default null
)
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
  party_start timestamptz;
  reverse_id uuid;
  plus boolean;
  live boolean;
  used int;
  clean_note text;
begin
  if me is null then return 'invalid'; end if;

  select user_id, peda_id into target, party
  from posts where id = p_post and moderation_status = 'approved';
  if target is null or party is null or target = me then return 'invalid'; end if;

  select location, expires_at, starts_at into party_loc, party_end, party_start from pedas where id = party;
  if party_end is null or party_end < now() then return 'invalid'; end if;
  -- Scheduled host events: sparks open when it starts
  if party_start is not null and party_start > now() then return 'not_here'; end if;
  if public.blocked_between(me, target) then return 'invalid'; end if;

  plus := public.is_plus(me);

  -- Free: you have to be at the party (joined and within 5 km).
  -- Danzo+: spark at any live event, from anywhere.
  if not plus then
    if not exists (select 1 from peda_attendees where peda_id = party and user_id = me) then
      return 'not_here';
    end if;
    if lat is null or lng is null
       or not ST_DWithin(party_loc, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, 5000) then
      return 'not_here';
    end if;
  end if;

  if public.is_matched(target) then return 'matched'; end if;
  if exists (select 1 from sparks where from_user = me and to_user = target
             and created_at > now() - interval '24 hours') then
    return 'already';
  end if;

  live := public.plus_live_for(me);
  if live then
    -- Free: 7 a night. Danzo+: unlimited (50 a night stops spam bots).
    select count(*) into used from sparks where from_user = me and created_at >= public.night_start();
    if used >= (case when plus then 50 else 7 end) then return 'limit'; end if;
  else
    if (select count(*) from sparks where from_user = me and created_at > now() - interval '24 hours') >= 10 then
      return 'limit';
    end if;
  end if;

  -- Notes are a Danzo+ feature
  clean_note := nullif(left(btrim(coalesce(p_note, '')), 140), '');
  if not plus then clean_note := null; end if;

  select id into reverse_id from sparks
  where from_user = target and to_user = me and status = 'pending' and expires_at > now()
  limit 1;

  insert into sparks (from_user, to_user, post_id, peda_id, expires_at, note)
  values (me, target, p_post, party, least(now() + interval '24 hours', party_end + interval '24 hours'), clean_note);

  if reverse_id is not null then
    perform public.create_spark_match(me, target, party);
    return 'matched';
  end if;

  insert into notifications (user_id, actor_id, type, post_id) values (target, me, 'spark', p_post);
  return 'sent';
end;
$$;

-- A match lasts 48h when either of the two has Danzo+, 24h otherwise
create or replace function public.create_spark_match(a uuid, b uuid, party uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  ends timestamptz := now() + case when public.is_plus(a) or public.is_plus(b)
                                   then interval '48 hours' else interval '24 hours' end;
begin
  insert into spark_matches (user_a, user_b, peda_id, created_at, expires_at)
  values (least(a, b), greatest(a, b), party, now(), ends)
  on conflict (user_a, user_b) do update
    set active = true, created_at = now(), expires_at = ends, peda_id = excluded.peda_id;
  update sparks set status = 'matched'
  where status = 'pending' and ((from_user = a and to_user = b) or (from_user = b and to_user = a));
  insert into notifications (user_id, actor_id, type) values (a, b, 'spark_match'), (b, a, 'spark_match');
  insert into conversations (user_a, user_b) values (least(a, b), greatest(a, b))
    on conflict (user_a, user_b) do nothing;
end;
$$;

-- Sparks waiting for me, now with the note
drop function if exists public.my_incoming_sparks();
create function public.my_incoming_sparks()
returns table (
  spark_id uuid, from_id uuid, username text, avatar_url text,
  post_id uuid, post_media text, peda_name text, created_at timestamptz, expires_at timestamptz,
  note text
)
language sql security definer set search_path = public stable as $$
  select s.id, p.id, p.username, p.avatar_url,
         s.post_id, coalesce(po.thumbnail_url, po.media_url), pe.name, s.created_at, s.expires_at,
         s.note
  from sparks s
  join profiles p on p.id = s.from_user
  left join posts po on po.id = s.post_id
  left join pedas pe on pe.id = s.peda_id
  where s.to_user = auth.uid() and s.status = 'pending' and s.expires_at > now()
    and not public.blocked_between(s.from_user, s.to_user)
  order by s.created_at desc;
$$;

-- ---------------------------------------------------------------- boost
alter table peda_attendees add column if not exists boosted_until timestamptz;

-- Returns 'boosted' | 'plus_required' | 'not_here' | 'wait'
create or replace function public.boost_at_party(p_peda uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  last timestamptz;
begin
  if me is null or not public.is_plus(me) then return 'plus_required'; end if;
  if not exists (select 1 from peda_attendees a join pedas p on p.id = a.peda_id
                 where a.peda_id = p_peda and a.user_id = me and p.expires_at > now()) then
    return 'not_here';
  end if;
  select last_boost_at into last from plus_status where user_id = me;
  if last is not null and last > now() - interval '7 days' then return 'wait'; end if;
  update peda_attendees set boosted_until = now() + interval '30 minutes', hidden = false
  where peda_id = p_peda and user_id = me;
  update plus_status set last_boost_at = now() where user_id = me;
  return 'boosted';
end;
$$;

-- ---------------------------------------------------------------- status for the app
create or replace function public.my_plus()
returns table (
  enabled boolean, plus_until timestamptz, sparks_used int, sparks_limit int, next_boost_at timestamptz
)
language sql security definer set search_path = public stable as $$
  select
    public.plus_live_for(auth.uid()),
    (select s.plus_until from plus_status s where s.user_id = auth.uid() and s.plus_until > now()),
    (select count(*)::int from sparks where from_user = auth.uid() and created_at >= public.night_start()),
    case when public.is_plus(auth.uid()) then null else 7 end,
    (select s.last_boost_at + interval '7 days' from plus_status s
      where s.user_id = auth.uid() and s.last_boost_at > now() - interval '7 days');
$$;

-- ---------------------------------------------------------------- grants
revoke all on function public.plus_live_for(uuid) from public, anon;
revoke all on function public.is_plus(uuid) from public, anon;
revoke all on function public.night_start() from public, anon;
revoke all on function public.send_spark(uuid, double precision, double precision, text) from public, anon;
revoke all on function public.create_spark_match(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_incoming_sparks() from public, anon;
revoke all on function public.boost_at_party(uuid) from public, anon;
revoke all on function public.my_plus() from public, anon;
grant execute on function public.send_spark(uuid, double precision, double precision, text) to authenticated;
grant execute on function public.my_incoming_sparks() to authenticated;
grant execute on function public.boost_at_party(uuid) to authenticated;
grant execute on function public.my_plus() to authenticated;
