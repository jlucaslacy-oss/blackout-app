-- Who's at a party is only visible to people at that party.
-- Before: anyone (even signed out) could list everyone at any party, which
-- tells a stranger "this person is here right now".
-- Now: you always see your own attendance; you see other attendees only if
-- you joined that party too; and anyone can hide themselves from the list.
-- The attendee count on the party stays public.
-- Safe to run more than once. Run in Supabase > SQL Editor.

alter table peda_attendees add column if not exists hidden boolean not null default false;

-- Helper outside RLS (a policy on peda_attendees can't query itself)
create or replace function public.is_attendee(p uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from peda_attendees where peda_id = p and user_id = auth.uid()
  );
$$;

revoke all on function public.is_attendee(uuid) from public, anon;
grant execute on function public.is_attendee(uuid) to authenticated;

-- Replace the old "everyone sees everything" select policy, whatever it's called
do $$
declare pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'peda_attendees' and cmd = 'SELECT'
  loop
    execute format('drop policy %I on peda_attendees', pol.policyname);
  end loop;
end $$;

create policy "Attendees see who else is at their party"
  on peda_attendees for select to authenticated using (
    user_id = auth.uid()
    or (not hidden and public.is_attendee(peda_id))
  );

drop policy if exists "Users can update their own attendance" on peda_attendees;
create policy "Users can update their own attendance"
  on peda_attendees for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- "From your parties": people you were at a party with (last 60 days) whom
-- you don't follow yet. Hidden attendees and blocks either way are left out.
create or replace function public.people_from_my_parties()
returns table (id uuid, username text, avatar_url text, peda_name text, shared int)
language sql
security definer
set search_path = public
stable
as $$
  with mine as (
    select peda_id from peda_attendees
    where user_id = auth.uid() and joined_at > now() - interval '60 days'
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
    and not (p.id = any (coalesce((select blocked from me), '{}'::uuid[])))
    and not (auth.uid() = any (coalesce(p.blocked_users, '{}')))
  group by p.id, p.username, p.avatar_url
  order by count(distinct o.peda_id) desc, max(o.joined_at) desc
  limit 20;
$$;

revoke all on function public.people_from_my_parties() from public, anon;
grant execute on function public.people_from_my_parties() to authenticated;
