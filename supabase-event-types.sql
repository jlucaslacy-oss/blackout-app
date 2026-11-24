-- 1.0.7: event types + "Around the world".
--  * pedas.kind: party (default, all existing events), bar, run, sports, coffee, concert
--  * nearby_pedas also returns kind (older apps ignore the extra column)
--  * world_pedas: the most active live public events anywhere, with a cover photo
-- Safe to run more than once. Works with app 1.0.6 (it doesn't send kind, so it
-- gets the default).

alter table public.pedas add column if not exists kind text not null default 'party';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedas_kind_check') then
    alter table public.pedas add constraint pedas_kind_check
      check (kind in ('party', 'bar', 'run', 'sports', 'coffee', 'concert'));
  end if;
end $$;

drop function if exists public.nearby_pedas(double precision, double precision, double precision);
create function public.nearby_pedas(
  user_lat double precision,
  user_lng double precision,
  radius_km double precision default 10
)
returns table (
  id uuid,
  name text,
  address text,
  starts_at timestamptz,
  expires_at timestamptz,
  is_private boolean,
  attendee_count integer,
  created_by uuid,
  distance_km double precision,
  lat double precision,
  lng double precision,
  emoji text,
  kind text
) as $$
begin
  return query
  select
    p.id,
    p.name,
    p.address,
    p.starts_at,
    p.expires_at,
    p.is_private,
    p.attendee_count,
    p.created_by,
    ST_Distance(p.location, ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography) / 1000.0 as distance_km,
    ST_Y(p.location::geometry) as lat,
    ST_X(p.location::geometry) as lng,
    coalesce(p.emoji, '🎉') as emoji,
    p.kind
  from pedas p
  where p.expires_at > now()
    and ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography, radius_km * 1000)
    and (
      not p.is_private
      or p.created_by = auth.uid()
      or exists (select 1 from peda_attendees pa where pa.peda_id = p.id and pa.user_id = auth.uid())
    )
  order by distance_km asc;
end;
$$ language plpgsql security definer;

-- "Around the world": live PUBLIC events, most photos first, with the newest
-- approved photo as the cover. Never returns private events.
create or replace function public.world_pedas(max_rows integer default 40)
returns table (
  id uuid,
  name text,
  address text,
  expires_at timestamptz,
  attendee_count integer,
  emoji text,
  kind text,
  lat double precision,
  lng double precision,
  photo_count integer,
  cover_url text
) as $$
begin
  return query
  select
    p.id,
    p.name,
    p.address,
    p.expires_at,
    p.attendee_count,
    coalesce(p.emoji, '🎉'),
    p.kind,
    ST_Y(p.location::geometry),
    ST_X(p.location::geometry),
    coalesce(ph.n, 0)::integer,
    ph.cover
  from pedas p
  left join lateral (
    select count(*) as n,
           (array_agg(coalesce(po.thumbnail_url, po.media_url) order by po.created_at desc))[1] as cover
    from posts po
    where po.peda_id = p.id and po.moderation_status = 'approved'
  ) ph on true
  where p.expires_at > now() and not p.is_private
  order by coalesce(ph.n, 0) desc, p.attendee_count desc, p.created_at desc
  limit least(greatest(coalesce(max_rows, 40), 1), 100);
end;
$$ language plpgsql security definer stable;

revoke all on function public.world_pedas(integer) from public, anon;
grant execute on function public.world_pedas(integer) to authenticated;
grant execute on function public.nearby_pedas(double precision, double precision, double precision) to authenticated;
