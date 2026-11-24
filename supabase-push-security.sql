-- Security fix for pushes, follower location and contact matching.
-- Function names and arguments stay the same so apps already on the App Store
-- keep working. The text of a push is now built here from real rows, so a
-- client can't send arbitrary messages or pose as Danzo.
-- Also: new accounts follow the official `danzo` account.

create table if not exists public.rpc_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null default now(),
  used int not null default 0,
  primary key (user_id, bucket)
);

create table if not exists public.party_alerts_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  peda_id uuid not null references public.pedas (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (user_id, peda_id)
);

alter table public.rpc_limits enable row level security;
alter table public.party_alerts_sent enable row level security;
revoke all on table public.rpc_limits from public, anon, authenticated;
revoke all on table public.party_alerts_sent from public, anon, authenticated;

create or replace function public.rpc_limit_take(
  p_user uuid,
  p_bucket text,
  p_amount int,
  p_limit int,
  p_window interval
)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_used int;
begin
  if random() < 0.02 then
    delete from rpc_limits where window_start < now() - interval '2 days';
  end if;

  insert into rpc_limits as l (user_id, bucket)
  values (p_user, p_bucket)
  on conflict (user_id, bucket) do update
    set window_start = case when l.window_start < now() - p_window then now() else l.window_start end,
        used = case when l.window_start < now() - p_window then 0 else l.used end
  returning used into v_used;

  if v_used + p_amount > p_limit then
    return false;
  end if;
  update rpc_limits set used = used + p_amount where user_id = p_user and bucket = p_bucket;
  return true;
end;
$$;

revoke all on function public.rpc_limit_take(uuid, text, int, int, interval) from public, anon, authenticated;

create or replace function public.send_push(target uuid, title text, body text, data jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $$
declare
  v_me uuid := auth.uid();
  v_name text;
  v_title text := 'Danzo';
  v_body text;
  v_data jsonb;
  v_screen text := coalesce(send_push.data ->> 'screen', '');
  v_text text := coalesce(send_push.body, '');
  v_conv text := send_push.data ->> 'conversationId';
  v_found text;
  tok text;
begin
  if v_me is null or send_push.target is null or send_push.target = v_me then
    return;
  end if;
  if public.blocked_between(v_me, send_push.target) then
    return;
  end if;
  select p.username into v_name from profiles p where p.id = v_me;
  v_name := coalesce(v_name, 'Someone');

  if v_screen = 'chat' then
    select m.body into v_found
    from messages m
    join conversations c on c.id = m.conversation_id
    where c.id::text = v_conv
      and m.sender_id = v_me
      and m.created_at > now() - interval '5 minutes'
      and ((c.user_a = v_me and c.user_b = send_push.target)
        or (c.user_a = send_push.target and c.user_b = v_me))
    order by m.created_at desc
    limit 1;
    if v_found is null then
      return;
    end if;
    v_title := v_name;
    v_body := left(v_found, 120);
    v_data := jsonb_build_object('screen', 'chat', 'conversationId', v_conv);

  elsif v_screen = 'sparks' then
    if v_text = 'Someone sent a spark to your photo'
       and exists (
         select 1 from sparks s
         where s.from_user = v_me and s.to_user = send_push.target
           and s.created_at > now() - interval '10 minutes'
       ) then
      v_body := v_text;
    elsif v_text in ('You both sparked each other. Say hi!', 'Your spark was returned. Say hi!')
       and exists (
         select 1 from spark_matches sm
         where (sm.user_a = v_me and sm.user_b = send_push.target)
            or (sm.user_a = send_push.target and sm.user_b = v_me)
       ) then
      v_title := 'It''s a spark';
      v_body := v_text;
    else
      return;
    end if;
    v_data := jsonb_build_object('screen', 'sparks');

  elsif v_text like '% wants to follow you' then
    if not exists (
      select 1 from follows f where f.follower_id = v_me and f.following_id = send_push.target
    ) then
      return;
    end if;
    v_body := v_name || ' wants to follow you';
    v_data := jsonb_build_object('screen', 'follow-requests', 'userId', v_me);

  elsif v_text like '% accepted your follow request' then
    if not exists (
      select 1 from follows f
      where f.follower_id = send_push.target and f.following_id = v_me and f.status = 'accepted'
    ) then
      return;
    end if;
    v_body := v_name || ' accepted your follow request';
    v_data := jsonb_build_object('screen', 'user', 'userId', v_me);

  elsif v_text like '% liked your post' then
    if not exists (
      select 1 from likes l
      join posts p on p.id = l.post_id
      where l.user_id = v_me and p.user_id = send_push.target
        and l.created_at > now() - interval '10 minutes'
    ) then
      return;
    end if;
    v_body := v_name || ' liked your post';
    v_data := jsonb_build_object('screen', 'notifications', 'userId', v_me);

  elsif v_text like '% commented on your post' or v_text like '% commented: "%' then
    select cm.text into v_found
    from comments cm
    join posts p on p.id = cm.post_id
    where cm.user_id = v_me and p.user_id = send_push.target
      and cm.created_at > now() - interval '10 minutes'
    order by cm.created_at desc
    limit 1;
    if v_found is null then
      return;
    end if;
    v_body := v_name || ' commented: "'
      || case when char_length(v_found) > 50 then left(v_found, 50) || '…' else v_found end || '"';
    v_data := jsonb_build_object('screen', 'notifications', 'userId', v_me);

  else
    return;
  end if;

  if not public.rpc_limit_take(v_me, 'push:all', 1, 200, interval '1 hour')
     or not public.rpc_limit_take(v_me, 'push:' || md5(send_push.target::text), 1, 60, interval '1 hour') then
    return;
  end if;

  select pp.push_token into tok from profile_private pp where pp.id = send_push.target;
  if tok is null then
    return;
  end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object('to', tok, 'title', left(v_title, 80), 'body', left(v_body, 200),
                               'data', v_data, 'sound', 'default'),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
end;
$$;

-- Alerts followers near an event the caller really created or joined, once per
-- person and event. It always returns 0 so it can't be used to locate anyone.
create or replace function public.push_nearby_followers(
  lat double precision,
  lng double precision,
  title text,
  body text,
  data jsonb default '{}'::jsonb
)
returns integer
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $$
declare
  v_me uuid := auth.uid();
  v_official uuid := 'd4a2f0e0-0000-4000-8000-000000000001';
  v_name text;
  e record;
  v_later boolean;
  v_when text;
  v_title text;
  v_body text;
  msgs jsonb;
  n integer;
begin
  if v_me is null or v_me = v_official then
    return 0;
  end if;

  select p.id, p.name, p.location, p.starts_at, p.created_by into e
  from pedas p
  left join peda_attendees a on a.peda_id = p.id and a.user_id = v_me
  where (p.created_by = v_me or a.user_id is not null)
    and not coalesce(p.is_private, false)
    and p.expires_at > now()
    and ST_DWithin(
      p.location,
      ST_SetSRID(ST_MakePoint(push_nearby_followers.lng, push_nearby_followers.lat), 4326)::geography,
      200
    )
    and not exists (
      select 1 from party_alerts_sent s where s.user_id = v_me and s.peda_id = p.id
    )
  order by coalesce(a.joined_at, p.created_at) desc
  limit 1;
  if not found then
    return 0;
  end if;

  if not public.rpc_limit_take(v_me, 'party_alert', 1, 20, interval '24 hours') then
    return 0;
  end if;
  insert into party_alerts_sent (user_id, peda_id) values (v_me, e.id) on conflict do nothing;
  if not found then
    return 0;
  end if;

  select p.username into v_name from profiles p where p.id = v_me;
  v_name := coalesce(v_name, 'Someone');
  v_later := e.starts_at is not null and e.starts_at > now() + interval '10 minutes';
  v_when := to_char(e.starts_at at time zone 'America/Chicago', 'Dy FMHH12:MI AM');

  if e.created_by = v_me then
    v_title := case when v_later then v_name || ' posted an event near you'
                    else v_name || ' started a party near you 🎉' end;
    v_body := case when v_later then e.name || ' · ' || v_when || '. Tap to see who''s going.'
                   else e.name || '. Tap to see who''s going.' end;
  elsif v_later or e.created_by = v_official then
    v_title := v_name || ' is going to ' || e.name;
    v_body := case when v_later then v_when || '. It''s close to you. Tap to see the event.'
                   else 'It''s close to you. Tap to see the event.' end;
  else
    v_title := v_name || ' is out at ' || e.name;
    v_body := 'It''s close to you. Tap to see who''s there.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'to', t.tok,
           'title', left(v_title, 80),
           'body', left(v_body, 200),
           'data', jsonb_build_object('screen', 'peda', 'pedaId', e.id),
           'sound', 'default')), '[]'::jsonb),
         count(*)
    into msgs, n
  from (
    select distinct pp.push_token as tok
    from follows f
    join profile_private pp on pp.id = f.follower_id
    join user_locations ul on ul.user_id = f.follower_id
    where f.following_id = v_me
      and f.status = 'accepted'
      and pp.push_token is not null
      and ul.updated_at > now() - interval '24 hours'
      and ST_DWithin(ul.location, e.location, 5000)
      and not public.blocked_between(v_me, f.follower_id)
    limit 100
  ) t;

  if n > 0 then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
  return 0;
end;
$$;

-- Apps no longer need other people's push tokens
revoke all on function public.nearby_follower_tokens(double precision, double precision, double precision)
  from public, anon, authenticated;

-- Contact sync: up to 200 numbers per call and 5,000 per account per day
create or replace function public.match_contact_phones(phones text[])
returns table (id uuid, username text, avatar_url text, bio text)
language plpgsql
volatile
security definer
set search_path to 'public'
as $$
#variable_conflict use_column
declare
  v_me uuid := auth.uid();
  v_phones text[] := match_contact_phones.phones[1:200];
begin
  if v_me is null or coalesce(array_length(v_phones, 1), 0) = 0 then
    return;
  end if;
  if not public.rpc_limit_take(v_me, 'contacts', array_length(v_phones, 1), 5000, interval '24 hours') then
    return;
  end if;
  return query
  select p.id, p.username, p.avatar_url, p.bio
  from profile_private pp
  join profiles p on p.id = pp.id
  where pp.phone = any (v_phones)
    and p.id <> v_me
  limit 200;
end;
$$;

-- New accounts follow Danzo once. Unfollowing later is never undone.
create or replace function public.follow_danzo_on_signup()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_official uuid := 'd4a2f0e0-0000-4000-8000-000000000001';
begin
  if new.id = v_official then
    return null;
  end if;
  -- A failure here must never stop someone from signing up
  begin
    insert into follows (follower_id, following_id, status)
    values (new.id, v_official, 'accepted')
    on conflict (follower_id, following_id) do nothing;
  exception when others then
    raise warning 'follow_danzo_on_signup failed: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function public.follow_danzo_on_signup() from public, anon, authenticated;

drop trigger if exists follow_danzo_on_signup on public.profiles;
create trigger follow_danzo_on_signup
  after insert on public.profiles
  for each row
  execute function public.follow_danzo_on_signup();
