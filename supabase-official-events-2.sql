-- Official DANZO listings: how long each one stays on the map (James, 2026-11-21).
--   timed     (games, concerts)          start + 6 hours
--   all_day   (street events, festivals) start + 24 hours
--   multi_day (a whole weekend)          one single event until p_ends_at
-- They appear when the 7 am daily task publishes them.
-- Run after supabase-official-events.sql. Safe to run more than once.
begin;

-- The old 7-argument version would make calls ambiguous
drop function if exists public.list_official_event(text, text, double precision, double precision, text, timestamptz, text);

create or replace function public.list_official_event(
  p_name text, p_kind text, p_lat double precision, p_lng double precision,
  p_address text, p_starts_at timestamptz, p_source_url text,
  p_format text default 'timed', p_ends_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_owner constant uuid := 'd4a2f0e0-0000-4000-8000-000000000001';
  v_name text := trim(p_name);
  v_expires timestamptz;
  v_id uuid;
begin
  if char_length(v_name) not between 3 and 60 then raise exception 'bad_name'; end if;
  if p_kind not in ('party', 'bar', 'run', 'sports', 'coffee', 'concert') then raise exception 'bad_kind'; end if;
  if p_lat not between 32.4 and 33.4 or p_lng not between -97.6 and -96.4 then raise exception 'outside_dfw'; end if;
  if coalesce(p_source_url, '') !~ '^https://' then raise exception 'source_required'; end if;
  if p_format not in ('timed', 'all_day', 'multi_day') then raise exception 'bad_format'; end if;

  if p_format = 'multi_day' then
    if p_ends_at is null or p_ends_at <= p_starts_at + interval '24 hours'
       or p_ends_at > p_starts_at + interval '4 days' then
      raise exception 'bad_end';
    end if;
    v_expires := p_ends_at;
  elsif p_ends_at is not null then
    raise exception 'bad_end';
  elsif p_format = 'all_day' then
    v_expires := p_starts_at + interval '24 hours';
  else
    v_expires := p_starts_at + interval '6 hours';
  end if;

  -- Already published: same day, or still running (a multi-day event)
  select id into v_id from pedas
   where created_by = v_owner and expires_at > now() and lower(name) = lower(v_name)
     and ((starts_at at time zone 'America/Chicago')::date = (p_starts_at at time zone 'America/Chicago')::date
          or p_starts_at between starts_at and expires_at)
   limit 1;
  if v_id is not null then return v_id; end if;

  if p_starts_at > now() + interval '24 hours' then raise exception 'outside_window'; end if;
  if v_expires <= now() then raise exception 'already_over'; end if;

  insert into pedas (name, location, address, starts_at, expires_at, is_private, created_by, kind, emoji)
  values (
    v_name,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    left(p_address, 200), p_starts_at, v_expires, false, v_owner, p_kind,
    case p_kind when 'bar' then '🍸' when 'run' then '🏃' when 'sports' then '🏟️'
                when 'coffee' then '☕' when 'concert' then '🎤' else '🎉' end
  ) returning id into v_id;

  insert into official_event_sources (peda_id, source_url) values (v_id, p_source_url);
  return v_id;
end;
$$;

revoke all on function public.list_official_event(text, text, double precision, double precision, text, timestamptz, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.list_official_event(text, text, double precision, double precision, text, timestamptz, text, text, timestamptz)
  to service_role;

-- Listings already live get the new end time
update public.pedas
   set expires_at = starts_at + case when name ilike '%all day%' then interval '24 hours' else interval '6 hours' end
 where created_by = 'd4a2f0e0-0000-4000-8000-000000000001'
   and expires_at > now();

commit;
