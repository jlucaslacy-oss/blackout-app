-- Danzo hosts (B2B): bars, run clubs, cafés, venues, gyms, promoters.
--
--  * Anyone can apply in the app (Settings > Host tools). James approves with
--    approve_host('username') below. Approved hosts get a ✓ and a category.
--  * Hosts can schedule events up to 14 days ahead, and weekly series
--    ("every Tuesday 7 PM"); a cron job creates each week's event.
--  * Featured events: highlighted on the map and first in the lists.
--    Sold directly to the venue (never inside the app):
--      select feature_event('<event id>', 24);        -- one night
--      select set_host_pro('username', 1);            -- Host Pro for 1 month
--    Host Pro hosts can feature 4 of their own events every 30 days in the app.
--  * Stats for the host: people who joined, photos, sparks (count only),
--    new followers during the event.
--
-- Run AFTER supabase-event-types.sql and supabase-danzo-plus.sql.
-- Safe to run more than once. Run in Supabase > SQL Editor.

-- ---------------------------------------------------------------- hosts
create table if not exists hosts (
  user_id uuid primary key references profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  category text not null check (category in ('bar', 'run_club', 'cafe', 'venue', 'gym', 'promoter', 'other')),
  address text check (address is null or char_length(address) <= 160),
  instagram text check (instagram is null or char_length(instagram) <= 40),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_until timestamptz,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
alter table hosts enable row level security;
drop policy if exists "Approved hosts are public" on hosts;
create policy "Approved hosts are public" on hosts for select to authenticated
  using (status = 'approved' or user_id = auth.uid());
-- No insert/update policies: apply_host() and the admin functions write here.

create or replace function public.is_host(u uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from hosts where user_id = u and status = 'approved');
$$;

create or replace function public.is_host_pro(u uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from hosts where user_id = u and status = 'approved'
                 and plan = 'pro' and pro_until > now());
$$;

-- Returns 'pending' | 'approved' | 'invalid'
create or replace function public.apply_host(p_name text, p_category text, p_address text, p_instagram text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  cur text;
begin
  if me is null then return 'invalid'; end if;
  select status into cur from hosts where user_id = me;
  if cur = 'approved' then
    -- Approved hosts can fix their details, not their status
    update hosts set name = btrim(p_name), category = p_category,
      address = nullif(btrim(coalesce(p_address, '')), ''),
      instagram = nullif(ltrim(btrim(coalesce(p_instagram, '')), '@'), '')
    where user_id = me;
    return 'approved';
  end if;
  insert into hosts (user_id, name, category, address, instagram, status)
  values (me, btrim(p_name), p_category, nullif(btrim(coalesce(p_address, '')), ''),
          nullif(ltrim(btrim(coalesce(p_instagram, '')), '@'), ''), 'pending')
  on conflict (user_id) do update set
    name = excluded.name, category = excluded.category, address = excluded.address,
    instagram = excluded.instagram, status = 'pending', created_at = now();
  return 'pending';
exception when check_violation then
  return 'invalid';
end;
$$;

-- ---------------------------------------------------------------- events
alter table pedas add column if not exists featured_until timestamptz;
alter table pedas add column if not exists series_id uuid;

-- Weekly series ("every Tuesday 7 PM, 2 hours")
create table if not exists peda_series (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  kind text not null default 'party',
  emoji text not null default '🎉',
  location geography not null,
  address text,
  weekday int not null check (weekday between 0 and 6),   -- 0 = Sunday
  start_time time not null,
  duration_hours int not null check (duration_hours between 1 and 48),
  tz text not null default 'America/Chicago',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table peda_series enable row level security;
drop policy if exists "Own series" on peda_series;
create policy "Own series" on peda_series for select to authenticated using (host_id = auth.uid());
drop policy if exists "Stop own series" on peda_series;
create policy "Stop own series" on peda_series for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());
create unique index if not exists pedas_series_start_idx on pedas (series_id, starts_at) where series_id is not null;

-- Creates the next week's events for every active series (runs every hour)
create or replace function public.spawn_series_events()
returns int language plpgsql security definer set search_path = public, extensions as $$
declare
  s record;
  local_now timestamp;
  d date;
  starts timestamptz;
  new_id uuid;
  made int := 0;
begin
  for s in select * from peda_series where active and public.is_host(host_id) loop
    local_now := now() at time zone s.tz;
    for i in 0..7 loop
      d := (local_now::date + i);
      if extract(dow from d) = s.weekday then
        starts := (d + s.start_time) at time zone s.tz;
        if starts + make_interval(hours => s.duration_hours) > now() then
          insert into pedas (name, location, address, starts_at, expires_at, emoji, kind,
                             is_private, created_by, series_id)
          values (s.name, s.location, s.address, starts, starts + make_interval(hours => s.duration_hours),
                  s.emoji, s.kind, false, s.host_id, s.id)
          on conflict (series_id, starts_at) where series_id is not null do nothing
          returning id into new_id;
          if new_id is not null then
            insert into peda_attendees (peda_id, user_id) values (new_id, s.host_id) on conflict do nothing;
            made := made + 1;
            new_id := null;
          end if;
        end if;
      end if;
    end loop;
  end loop;
  return made;
end;
$$;

-- Returns the series id (and creates its upcoming events right away)
create or replace function public.create_series(
  p_name text, p_kind text, p_emoji text, lat double precision, lng double precision,
  p_address text, p_weekday int, p_start_time text, p_duration int
)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
  sid uuid;
begin
  if me is null or not public.is_host(me) then raise exception 'not_a_host'; end if;
  if (select count(*) from peda_series where host_id = me and active) >= 10 then raise exception 'too_many'; end if;
  insert into peda_series (host_id, name, kind, emoji, location, address, weekday, start_time, duration_hours)
  values (me, left(btrim(p_name), 60), p_kind, coalesce(p_emoji, '🎉'),
          ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography, p_address,
          p_weekday, p_start_time::time, p_duration)
  returning id into sid;
  perform public.spawn_series_events();
  return sid;
end;
$$;

-- Only approved hosts may schedule ahead; everyone else's events start now.
-- Nobody can post or spark before an event starts (15 min grace).
create or replace function public.pedas_check_schedule()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.starts_at is null then new.starts_at := now(); end if;
  if new.starts_at > now() + interval '10 minutes' then
    if not public.is_host(new.created_by) then
      new.expires_at := now() + (new.expires_at - new.starts_at);
      new.starts_at := now();
    elsif new.starts_at > now() + interval '14 days' then
      raise exception 'too_far_ahead';
    end if;
  end if;
  -- featured_until can only be set by feature_event / feature_my_event
  if tg_op = 'INSERT' then
    new.featured_until := null;
  elsif new.featured_until is distinct from old.featured_until
        and coalesce(current_setting('danzo.featuring', true), '') <> 'on' then
    new.featured_until := old.featured_until;
  end if;
  return new;
end;
$$;
drop trigger if exists pedas_check_schedule on pedas;
create trigger pedas_check_schedule before insert or update on pedas
  for each row execute function public.pedas_check_schedule();

create or replace function public.posts_check_started()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.peda_id is not null and exists (
    select 1 from pedas where id = new.peda_id and starts_at > now() + interval '15 minutes'
  ) then
    raise exception 'event_not_started';
  end if;
  return new;
end;
$$;
drop trigger if exists posts_check_started on posts;
create trigger posts_check_started before insert on posts
  for each row execute function public.posts_check_started();

-- ---------------------------------------------------------------- featured
create table if not exists host_features (
  peda_id uuid not null references pedas(id) on delete cascade,
  host_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (peda_id)
);
alter table host_features enable row level security;
drop policy if exists "Own features" on host_features;
create policy "Own features" on host_features for select to authenticated using (host_id = auth.uid());

-- Admin (SQL Editor only): feature any event for N hours (default: until it ends)
create or replace function public.feature_event(p_peda uuid, p_hours int default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  until timestamptz;
begin
  perform set_config('danzo.featuring', 'on', true);
  update pedas set featured_until = coalesce(
      least(expires_at, greatest(now(), starts_at) + make_interval(hours => p_hours)), expires_at)
  where id = p_peda
  returning featured_until into until;
  return until;
end;
$$;

-- Host Pro: feature one of my own events. Returns 'featured' | 'not_pro' | 'quota' | 'invalid'
create or replace function public.feature_my_event(p_peda uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not public.is_host_pro(me) then return 'not_pro'; end if;
  if not exists (select 1 from pedas where id = p_peda and created_by = me and expires_at > now()) then
    return 'invalid';
  end if;
  if exists (select 1 from host_features where peda_id = p_peda) then return 'featured'; end if;
  if (select count(*) from host_features where host_id = me and created_at > now() - interval '30 days') >= 4 then
    return 'quota';
  end if;
  insert into host_features (peda_id, host_id) values (p_peda, me);
  perform public.feature_event(p_peda, null);
  return 'featured';
end;
$$;

-- ---------------------------------------------------------------- what the app reads
create or replace function public.my_host()
returns table (
  name text, category text, address text, instagram text, status text, plan text,
  pro_until timestamptz, features_left int
)
language sql security definer set search_path = public stable as $$
  select h.name, h.category, h.address, h.instagram, h.status,
         case when h.plan = 'pro' and h.pro_until > now() then 'pro' else 'free' end,
         case when h.pro_until > now() then h.pro_until end,
         case when h.plan = 'pro' and h.pro_until > now()
              then greatest(0, 4 - (select count(*)::int from host_features f
                                    where f.host_id = h.user_id and f.created_at > now() - interval '30 days'))
              else 0 end
  from hosts h where h.user_id = auth.uid();
$$;

-- My events as a host (upcoming, live and the last 30 days) with stats.
-- Sparks are only a count: never who sent them or to whom.
create or replace function public.host_events()
returns table (
  id uuid, name text, kind text, emoji text, starts_at timestamptz, expires_at timestamptz,
  featured boolean, series_id uuid, joined int, photos int, sparks int, new_followers int
)
language sql security definer set search_path = public stable as $$
  select p.id, p.name, p.kind, p.emoji, p.starts_at, p.expires_at,
         coalesce(p.featured_until > now(), false), p.series_id,
         coalesce(p.attendee_count, 0),
         (select count(*)::int from posts po where po.peda_id = p.id and po.moderation_status = 'approved'),
         (select count(*)::int from sparks s where s.peda_id = p.id),
         (select count(*)::int from follows f
           where f.following_id = p.created_by and f.status = 'accepted'
             and f.created_at between p.starts_at and p.expires_at + interval '12 hours')
  from pedas p
  where p.created_by = auth.uid() and public.is_host(auth.uid())
    and p.expires_at > now() - interval '30 days'
  order by p.starts_at desc
  limit 60;
$$;

-- A host's upcoming public events (for their profile)
create or replace function public.host_upcoming(p_host uuid)
returns table (id uuid, name text, kind text, emoji text, starts_at timestamptz, expires_at timestamptz,
               attendee_count int, address text)
language sql security definer set search_path = public stable as $$
  select p.id, p.name, p.kind, coalesce(p.emoji, '🎉'), p.starts_at, p.expires_at, coalesce(p.attendee_count, 0), p.address
  from pedas p
  where p.created_by = p_host and public.is_host(p_host) and not p.is_private and p.expires_at > now()
  order by p.starts_at asc
  limit 20;
$$;

-- nearby_pedas: + featured, starts_at already there, host name/category.
-- Scheduled events show on the map from 24h before they start.
drop function if exists public.nearby_pedas(double precision, double precision, double precision);
create function public.nearby_pedas(
  user_lat double precision,
  user_lng double precision,
  radius_km double precision default 10
)
returns table (
  id uuid, name text, address text, starts_at timestamptz, expires_at timestamptz, is_private boolean,
  attendee_count integer, created_by uuid, distance_km double precision, lat double precision,
  lng double precision, emoji text, kind text, featured boolean, host_name text, host_category text
) as $$
begin
  return query
  select
    p.id, p.name, p.address, p.starts_at, p.expires_at, p.is_private, p.attendee_count, p.created_by,
    ST_Distance(p.location, ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography) / 1000.0 as distance_km,
    ST_Y(p.location::geometry) as lat,
    ST_X(p.location::geometry) as lng,
    coalesce(p.emoji, '🎉') as emoji,
    p.kind,
    coalesce(p.featured_until > now(), false) as featured,
    h.name as host_name,
    h.category as host_category
  from pedas p
  left join hosts h on h.user_id = p.created_by and h.status = 'approved'
  where p.expires_at > now()
    and coalesce(p.starts_at, p.created_at) <= now() + interval '24 hours'
    and ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography, radius_km * 1000)
    and (
      not p.is_private
      or p.created_by = auth.uid()
      or exists (select 1 from peda_attendees pa where pa.peda_id = p.id and pa.user_id = auth.uid())
    )
  order by coalesce(p.featured_until > now(), false) desc, distance_km asc;
end;
$$ language plpgsql security definer;

-- world_pedas: + featured and host, only events that already started
drop function if exists public.world_pedas(integer);
create function public.world_pedas(max_rows integer default 40)
returns table (
  id uuid, name text, address text, expires_at timestamptz, attendee_count integer, emoji text, kind text,
  lat double precision, lng double precision, photo_count integer, cover_url text,
  featured boolean, host_name text
) as $$
begin
  return query
  select
    p.id, p.name, p.address, p.expires_at, p.attendee_count, coalesce(p.emoji, '🎉'), p.kind,
    ST_Y(p.location::geometry), ST_X(p.location::geometry),
    coalesce(ph.n, 0)::integer, ph.cover,
    coalesce(p.featured_until > now(), false), h.name
  from pedas p
  left join hosts h on h.user_id = p.created_by and h.status = 'approved'
  left join lateral (
    select count(*) as n,
           (array_agg(coalesce(po.thumbnail_url, po.media_url) order by po.created_at desc))[1] as cover
    from posts po
    where po.peda_id = p.id and po.moderation_status = 'approved'
  ) ph on true
  where p.expires_at > now() and coalesce(p.starts_at, p.created_at) <= now() and not p.is_private
  order by coalesce(p.featured_until > now(), false) desc, coalesce(ph.n, 0) desc, p.attendee_count desc, p.created_at desc
  limit least(greatest(coalesce(max_rows, 40), 1), 100);
end;
$$ language plpgsql security definer stable;

-- ---------------------------------------------------------------- admin (SQL Editor only)
create or replace function public.approve_host(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  select id into u from profiles where lower(username) = lower(p_username);
  update hosts set status = 'approved', approved_at = now() where user_id = u;
  if not found then return 'no application from ' || p_username; end if;
  return 'approved ' || p_username;
end;
$$;

create or replace function public.reject_host(p_username text)
returns text language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  select id into u from profiles where lower(username) = lower(p_username);
  update hosts set status = 'rejected' where user_id = u;
  return case when found then 'rejected ' || p_username else 'no application from ' || p_username end;
end;
$$;

-- Host Pro for N months (adds to what they already have)
create or replace function public.set_host_pro(p_username text, p_months int default 1)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare u uuid; until timestamptz;
begin
  select id into u from profiles where lower(username) = lower(p_username);
  update hosts set plan = 'pro',
    pro_until = greatest(coalesce(pro_until, now()), now()) + make_interval(months => p_months)
  where user_id = u and status = 'approved'
  returning pro_until into until;
  return until;
end;
$$;

-- Applications waiting for review:
--   select p.username, h.* from hosts h join profiles p on p.id = h.user_id where h.status = 'pending';

-- ---------------------------------------------------------------- cron (weekly series)
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname = 'danzo-host-series';
  perform cron.schedule('danzo-host-series', '7 * * * *', 'select public.spawn_series_events()');
exception when others then
  raise notice 'pg_cron not available (%). Enable it in Database > Extensions and run this file again.', sqlerrm;
end $$;

-- ---------------------------------------------------------------- grants
do $$
declare f text;
begin
  foreach f in array array[
    'is_host(uuid)', 'is_host_pro(uuid)', 'apply_host(text, text, text, text)', 'spawn_series_events()',
    'create_series(text, text, text, double precision, double precision, text, int, text, int)',
    'pedas_check_schedule()', 'posts_check_started()', 'feature_event(uuid, int)', 'feature_my_event(uuid)',
    'my_host()', 'host_events()', 'host_upcoming(uuid)', 'world_pedas(integer)',
    'approve_host(text)', 'reject_host(text)', 'set_host_pro(text, int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.apply_host(text, text, text, text) to authenticated;
grant execute on function public.create_series(text, text, text, double precision, double precision, text, int, text, int) to authenticated;
grant execute on function public.feature_my_event(uuid) to authenticated;
grant execute on function public.my_host() to authenticated;
grant execute on function public.host_events() to authenticated;
grant execute on function public.host_upcoming(uuid) to authenticated;
grant execute on function public.world_pedas(integer) to authenticated;
grant execute on function public.nearby_pedas(double precision, double precision, double precision) to authenticated;
