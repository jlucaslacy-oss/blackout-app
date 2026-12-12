-- James Dec 9: people who blocked you, or who declined your follow request,
-- must not keep showing up as suggested, in search or in an event's people list.
-- Additive: new table, follows trigger, helper, restrictive read policy on
-- peda_attendees, people_from_my_parties skips declines.

-- 1. Remember declines (the app deletes the pending row when you decline)
create table if not exists public.follow_declines (
  follower_id uuid not null,   -- who asked
  following_id uuid not null,  -- who said no
  declined_at timestamptz not null default now(),
  primary key (follower_id, following_id)
);
alter table public.follow_declines enable row level security;
revoke all on public.follow_declines from anon, authenticated;

create or replace function public.follows_remember_decline()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op = 'DELETE' then
      -- only a direct decline by the person who was asked (not a cancel, not an account-deletion cascade)
      if old.status = 'pending' and auth.uid() = old.following_id and pg_trigger_depth() = 1 then
        insert into follow_declines (follower_id, following_id)
        values (old.follower_id, old.following_id)
        on conflict (follower_id, following_id) do update set declined_at = now();
      end if;
      return old;
    elsif new.status = 'accepted' then
      delete from follow_declines where follower_id = new.follower_id and following_id = new.following_id;
    end if;
  exception when others then null;  -- never break follow/unfollow
  end;
  return coalesce(new, old);
end $$;

drop trigger if exists follows_remember_decline on public.follows;
create trigger follows_remember_decline
  after insert or update or delete on public.follows
  for each row execute function public.follows_remember_decline();

-- 2. Everyone hidden from me: I blocked them, they blocked me, or they declined my request
create or replace function public.people_hidden_from_me(p_declines boolean default true)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}'::uuid[]) from (
    select unnest(coalesce(blocked_users, '{}'::uuid[])) as x from profiles where id = auth.uid()
    union
    select id from profiles where auth.uid() = any (coalesce(blocked_users, '{}'::uuid[]))
    union
    select following_id from follow_declines where p_declines and follower_id = auth.uid()
  ) s where auth.uid() is not null;
$$;
revoke all on function public.people_hidden_from_me(boolean) from public, anon;
grant execute on function public.people_hidden_from_me(boolean) to authenticated;

-- 3. (REMOVED Dec 9 night) A restrictive RLS policy on peda_attendees calling
-- people_hidden_from_me() broke every event join with 42P17 (infinite recursion).
-- Never filter peda_attendees with RLS like that; event lists filter in the app (1.0.31).

-- 4. "People from your parties" suggestions skip declines too (blocks were already skipped)
create or replace function public.people_from_my_parties()
 returns table(id uuid, username text, avatar_url text, peda_name text, shared integer)
 language sql stable security definer set search_path to 'public'
as $function$
  with mine as (
    select peda_id from peda_attendees
    where public.can_participate() and user_id = auth.uid() and joined_at > now() - interval '60 days'
  ),
  others as (
    select a.user_id, a.peda_id, a.joined_at
    from peda_attendees a
    join mine m on m.peda_id = a.peda_id
    where a.user_id <> auth.uid() and not a.hidden
  ),
  me as (
    select coalesce(blocked_users, '{}') as blocked from profiles where id = auth.uid()
  )
  select
    p.id,
    p.username,
    p.avatar_url,
    (select pe.name from others o2 join pedas pe on pe.id = o2.peda_id
     where o2.user_id = p.id order by o2.joined_at desc limit 1) as peda_name,
    count(distinct o.peda_id)::int as shared
  from others o
  join profiles p on p.id = o.user_id
  where not exists (select 1 from follows f where f.follower_id = auth.uid() and f.following_id = p.id)
    and not exists (select 1 from follow_declines d where d.follower_id = auth.uid() and d.following_id = p.id)
    and not (p.id = any (coalesce((select blocked from me), '{}'::uuid[])))
    and not (auth.uid() = any (coalesce(p.blocked_users, '{}')))
  group by p.id, p.username, p.avatar_url
  order by count(distinct o.peda_id) desc, max(o.joined_at) desc
  limit 20;
$function$;
