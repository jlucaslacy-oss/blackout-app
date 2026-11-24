-- "X started a party" / "X is out at …" pushes only go to followers who are
-- within 5 km of the party.
-- To know who's near, the app saves each user's APPROXIMATE location
-- (rounded to ~1 km) when they open it with location permission. Nobody can
-- read these locations: there are no table policies, only the two functions
-- below, which never return a location.
-- Safe to run more than once. Run in Supabase > SQL Editor.

create table if not exists user_locations (
  user_id uuid primary key references profiles(id) on delete cascade,
  location geography(Point, 4326) not null,
  updated_at timestamptz not null default now()
);

alter table user_locations enable row level security;
-- (no policies on purpose: the table is only reachable through the functions)

create or replace function public.set_my_location(lat double precision, lng double precision)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  insert into user_locations (user_id, location, updated_at)
  select auth.uid(),
         ST_SetSRID(ST_MakePoint(round(lng::numeric, 2)::float8, round(lat::numeric, 2)::float8), 4326)::geography,
         now()
  where auth.uid() is not null
  on conflict (user_id) do update
    set location = excluded.location, updated_at = excluded.updated_at;
$$;

-- Push tokens of MY accepted followers who were within radius_km of the
-- party in the last 24 hours (and haven't blocked me / been blocked by me).
create or replace function public.nearby_follower_tokens(
  lat double precision,
  lng double precision,
  radius_km double precision default 5
)
returns setof text
language sql
security definer
set search_path = public, extensions
stable
as $$
  select p.push_token
  from follows f
  join profiles p on p.id = f.follower_id
  join user_locations ul on ul.user_id = p.id
  where f.following_id = auth.uid()
    and f.status = 'accepted'
    and p.push_token is not null
    and ul.updated_at > now() - interval '24 hours'
    and ST_DWithin(
      ul.location,
      ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography,
      least(radius_km, 5) * 1000
    )
    and not (auth.uid() = any (coalesce(p.blocked_users, '{}')))
    and not (p.id = any (coalesce((select blocked_users from profiles where id = auth.uid()), '{}'::uuid[])))
  limit 500;
$$;

revoke all on function public.set_my_location(double precision, double precision) from public, anon;
revoke all on function public.nearby_follower_tokens(double precision, double precision, double precision) from public, anon;
grant execute on function public.set_my_location(double precision, double precision) to authenticated;
grant execute on function public.nearby_follower_tokens(double precision, double precision, double precision) to authenticated;
