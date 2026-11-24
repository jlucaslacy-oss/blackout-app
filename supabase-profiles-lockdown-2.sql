-- Security step 2 (run once app 1.0.7 is live): phone, birthdate and
-- push_token move out of `profiles` into `profile_private`, which only its
-- owner can read. Push notifications are sent by the server (pg_net), so no
-- app ever needs another user's push token again.
--
-- Compatibility:
--  * Apps that still write phone/birthdate/push_token to `profiles` keep
--    working: a trigger moves the values to `profile_private` and blanks them.
--  * App 1.0.6 sends pushes itself by reading push_token from `profiles`;
--    after this runs, 1.0.6 users stop SENDING pushes (receiving still works
--    when 1.0.7 users or the server send them). 1.0.7 uses the server.
-- Run AFTER supabase-profiles-lockdown-1.sql. Safe to run more than once.

create extension if not exists pg_net;

-- 1. The private table
create table if not exists public.profile_private (
  -- deferred: a new profile's private row is written by the trigger just before the profile itself
  id uuid primary key references public.profiles(id) on delete cascade deferrable initially deferred,
  phone text,
  birthdate date,
  push_token text,
  updated_at timestamptz not null default now()
);
alter table public.profile_private enable row level security;

drop policy if exists "Own private row: read" on public.profile_private;
drop policy if exists "Own private row: write" on public.profile_private;
drop policy if exists "Own private row: update" on public.profile_private;
create policy "Own private row: read" on public.profile_private
  for select to authenticated using (id = auth.uid());
create policy "Own private row: write" on public.profile_private
  for insert to authenticated with check (id = auth.uid());
create policy "Own private row: update" on public.profile_private
  for update to authenticated using (id = auth.uid());
revoke all on public.profile_private from anon;
grant select, insert, update on public.profile_private to authenticated;

create index if not exists profile_private_phone_idx on public.profile_private (phone);

-- 2. Move what's there today
insert into public.profile_private (id, phone, birthdate, push_token)
select id, phone, birthdate, push_token from public.profiles
where phone is not null or birthdate is not null or push_token is not null
on conflict (id) do update
  set phone = coalesce(excluded.phone, profile_private.phone),
      birthdate = coalesce(excluded.birthdate, profile_private.birthdate),
      push_token = coalesce(excluded.push_token, profile_private.push_token),
      updated_at = now();

-- 3. From now on, anything written to profiles.phone/birthdate/push_token
--    lands in profile_private and is blanked in profiles.
create or replace function public.profiles_keep_private()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.phone is not null or new.birthdate is not null or new.push_token is not null then
    insert into profile_private (id, phone, birthdate, push_token, updated_at)
    values (new.id, new.phone, new.birthdate, new.push_token, now())
    on conflict (id) do update
      set phone = coalesce(excluded.phone, profile_private.phone),
          birthdate = coalesce(excluded.birthdate, profile_private.birthdate),
          push_token = coalesce(excluded.push_token, profile_private.push_token),
          updated_at = now();
    -- One phone, one account: if this token belonged to someone else who
    -- used this phone before, they stop getting this person's pushes.
    if new.push_token is not null then
      update profile_private set push_token = null, updated_at = now()
      where push_token = new.push_token and id <> new.id;
    end if;
    new.phone := null;
    new.birthdate := null;
    new.push_token := null;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_private on public.profiles;
create trigger profiles_keep_private
  before insert or update of phone, birthdate, push_token on public.profiles
  for each row execute function public.profiles_keep_private();

update public.profiles set phone = null, birthdate = null, push_token = null
where phone is not null or birthdate is not null or push_token is not null;

-- 4. Contact matching reads the private table
create or replace function public.match_contact_phones(phones text[])
returns table (id uuid, username text, avatar_url text, bio text)
language sql security definer set search_path = public stable as $$
  select p.id, p.username, p.avatar_url, p.bio
  from profile_private pp
  join profiles p on p.id = pp.id
  where auth.uid() is not null
    and pp.phone = any (phones[1:1000])
    and p.id <> auth.uid()
  limit 200;
$$;

-- 5. Server-side push. The caller never sees a token.
create or replace function public.send_push(target uuid, title text, body text, data jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare tok text;
begin
  if auth.uid() is null or target is null or target = auth.uid() then return; end if;
  if public.blocked_between(auth.uid(), target) then return; end if;
  select push_token into tok from profile_private where id = target;
  if tok is null then return; end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object('to', tok, 'title', left(coalesce(title, ''), 80),
                               'body', left(coalesce(body, ''), 200),
                               'data', coalesce(data, '{}'::jsonb), 'sound', 'default'),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
end;
$$;

-- "X started a party near you": my accepted followers within 5 km (last 24h)
create or replace function public.push_nearby_followers(
  lat double precision, lng double precision, title text, body text, data jsonb default '{}'::jsonb
)
returns integer language plpgsql security definer set search_path = public, extensions as $$
declare msgs jsonb; n integer;
begin
  if auth.uid() is null then return 0; end if;
  select coalesce(jsonb_agg(jsonb_build_object('to', t.tok, 'title', left(coalesce(title, ''), 80),
                                               'body', left(coalesce(body, ''), 200),
                                               'data', coalesce(data, '{}'::jsonb), 'sound', 'default')), '[]'::jsonb),
         count(*)
    into msgs, n
  from (
    select distinct pp.push_token as tok
    from follows f
    join profile_private pp on pp.id = f.follower_id
    join user_locations ul on ul.user_id = f.follower_id
    where f.following_id = auth.uid()
      and f.status = 'accepted'
      and pp.push_token is not null
      and ul.updated_at > now() - interval '24 hours'
      and ST_DWithin(ul.location, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, 5000)
      and not public.blocked_between(auth.uid(), f.follower_id)
    limit 100
  ) t;
  if n > 0 then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
  return n;
end;
$$;

-- Old apps (1.0.6) still call this; it now reads the private table
create or replace function public.nearby_follower_tokens(
  lat double precision, lng double precision, radius_km double precision default 5
)
returns setof text language sql security definer set search_path = public, extensions stable as $$
  select pp.push_token
  from follows f
  join profile_private pp on pp.id = f.follower_id
  join user_locations ul on ul.user_id = f.follower_id
  where f.following_id = auth.uid()
    and f.status = 'accepted'
    and pp.push_token is not null
    and ul.updated_at > now() - interval '24 hours'
    and ST_DWithin(ul.location, ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, least(radius_km, 5) * 1000)
    and not public.blocked_between(auth.uid(), f.follower_id)
  limit 500;
$$;

revoke all on function public.send_push(uuid, text, text, jsonb) from public, anon;
revoke all on function public.push_nearby_followers(double precision, double precision, text, text, jsonb) from public, anon;
revoke all on function public.profiles_keep_private() from public, anon, authenticated;
grant execute on function public.send_push(uuid, text, text, jsonb) to authenticated;
grant execute on function public.push_nearby_followers(double precision, double precision, text, text, jsonb) to authenticated;
grant execute on function public.match_contact_phones(text[]) to authenticated;
