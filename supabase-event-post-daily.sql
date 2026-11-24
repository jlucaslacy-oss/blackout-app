-- Daily totals of photos/videos posted in events (America/Chicago day), because
-- event posts and their files are deleted when the event ends.
-- Totals only: no user, post, event, location or content. Internal accounts
-- don't count. It only counts uploads, so deleting a post doesn't subtract.

create table if not exists public.event_post_daily (
  day date primary key,
  event_posts int not null default 0,
  event_posters int not null default 0,
  posters_new_7d int not null default 0
);

alter table public.event_post_daily enable row level security;

revoke all on table public.event_post_daily from public, anon, authenticated;
grant select on table public.event_post_daily to service_role;

create or replace function public.count_event_post()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_day date := (now() at time zone 'America/Chicago')::date;
  v_from timestamptz := v_day::timestamp at time zone 'America/Chicago';
  v_to timestamptz := (v_day + 1)::timestamp at time zone 'America/Chicago';
  v_first boolean;
  v_new boolean;
begin
  -- A failure here must never stop the post from being saved
  begin
    if new.user_id = any (array[
      'd4a2f0e0-0000-4000-8000-000000000001', -- danzo
      'a2e683fc-4911-4161-873a-47ebdbbf0517', -- Lucas
      '77879cd2-c187-4f9d-a918-c6de2ca5061f'  -- blackout_demo
    ]::uuid[]) then
      return null;
    end if;

    -- (created_at, id) picks one row when several land in the same statement
    v_first := not exists (
      select 1
      from public.posts p
      where p.user_id = new.user_id
        and p.peda_id is not null
        and p.created_at >= v_from
        and p.created_at < v_to
        and (p.created_at, p.id) < (new.created_at, new.id)
    );

    v_new := v_first and exists (
      select 1
      from auth.users u
      where u.id = new.user_id
        and u.created_at > now() - interval '7 days'
    );

    insert into public.event_post_daily as d (day, event_posts, event_posters, posters_new_7d)
    values (v_day, 1, v_first::int, v_new::int)
    on conflict (day) do update
      set event_posts = d.event_posts + 1,
          event_posters = d.event_posters + excluded.event_posters,
          posters_new_7d = d.posters_new_7d + excluded.posters_new_7d;
  exception when others then
    raise warning 'count_event_post failed: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function public.count_event_post() from public, anon, authenticated;

drop trigger if exists count_event_post on public.posts;
create trigger count_event_post
  after insert on public.posts
  for each row
  when (new.peda_id is not null)
  execute function public.count_event_post();
