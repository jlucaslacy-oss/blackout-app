-- Official DANZO listings: real public events found every day and shown on the
-- map for about 24 hours.
--
-- * The account "danzo" has no password and is banned from signing in, so only
--   the server can publish as it. It is NOT a host: the app shows no "Hosted
--   by" line, because DANZO doesn't organize these events.
-- * Listings are inserted here, on the server: no attendee row (the count
--   starts at a real 0) and no push to anyone.
-- * Keep the real start time. pedas_check_schedule moves future events of
--   non-hosts to "now"; the official account is the one exception.
-- Safe to run more than once. Always run supabase-official-events-2.sql after
-- this file: it replaces list_official_event with the duration rules.

-- 1. The account (handle_new_user creates its profile as "danzo")
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, banned_until,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  'd4a2f0e0-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'danzo@danzo.invalid', null, '2999-01-01',
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
  '', '', '', ''
) on conflict (id) do nothing;

update public.profiles
   set username = 'danzo',
       bio = 'Real public events around Dallas, every day. Listed by Danzo, not organized by us.',
       avatar_url = 'https://eryogltkczyqqbczreum.supabase.co/storage/v1/object/public/avatars/d4a2f0e0-0000-4000-8000-000000000001/avatar.png',
       onboarding_completed = true
 where id = 'd4a2f0e0-0000-4000-8000-000000000001';

-- 2. Where each listing came from (private: no policies, server only)
create table if not exists public.official_event_sources (
  peda_id uuid primary key references public.pedas(id) on delete cascade,
  source_url text not null,
  loaded_at timestamptz not null default now()
);
alter table public.official_event_sources enable row level security;
revoke all on public.official_event_sources from anon, authenticated;

-- 3. Same schedule rule as before, plus the official account's exception
create or replace function public.pedas_check_schedule()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.starts_at is null then new.starts_at := now(); end if;
  if new.starts_at > now() + interval '10 minutes' then
    if not public.is_host(new.created_by)
       and new.created_by is distinct from 'd4a2f0e0-0000-4000-8000-000000000001'::uuid then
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

-- 4. Publish one listing. Stays up 25 hours so the map never empties between
--    two daily runs. Running it twice for the same event changes nothing.
create or replace function public.list_official_event(
  p_name text, p_kind text, p_lat double precision, p_lng double precision,
  p_address text, p_starts_at timestamptz, p_source_url text
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_owner constant uuid := 'd4a2f0e0-0000-4000-8000-000000000001';
  v_name text := trim(p_name);
  v_id uuid;
begin
  if char_length(v_name) not between 3 and 60 then raise exception 'bad_name'; end if;
  if p_kind not in ('party', 'bar', 'run', 'sports', 'coffee', 'concert') then raise exception 'bad_kind'; end if;
  if p_lat not between 32.4 and 33.4 or p_lng not between -97.6 and -96.4 then raise exception 'outside_dfw'; end if;
  if coalesce(p_source_url, '') !~ '^https://' then raise exception 'source_required'; end if;
  if p_starts_at < now() - interval '12 hours' or p_starts_at > now() + interval '24 hours' then
    raise exception 'outside_window';
  end if;

  select id into v_id from pedas
   where created_by = v_owner and expires_at > now() and lower(name) = lower(v_name)
     and (starts_at at time zone 'America/Chicago')::date = (p_starts_at at time zone 'America/Chicago')::date
   limit 1;
  if v_id is not null then return v_id; end if;

  insert into pedas (name, location, address, starts_at, expires_at, is_private, created_by, kind, emoji)
  values (
    v_name,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    left(p_address, 200), p_starts_at, now() + interval '25 hours', false, v_owner, p_kind,
    case p_kind when 'bar' then '🍸' when 'run' then '🏃' when 'sports' then '🏟️'
                when 'coffee' then '☕' when 'concert' then '🎤' else '🎉' end
  ) returning id into v_id;

  insert into official_event_sources (peda_id, source_url) values (v_id, p_source_url);
  return v_id;
end;
$$;

revoke all on function public.list_official_event(text, text, double precision, double precision, text, timestamptz, text)
  from public, anon, authenticated;
