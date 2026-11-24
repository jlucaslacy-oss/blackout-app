-- Security step 3: users can't edit their own counters, plus block RPCs
-- that the next app build uses instead of reading profiles.blocked_users.
--
-- Safe with every shipped app: no app writes follower_count,
-- following_count or pedas_attended (they only change them on screen,
-- optimistically). The real counters are kept by the triggers
-- on_follow_change (update_follow_counts) and on_attendee_change
-- (update_attendee_count); both are SECURITY DEFINER owned by postgres, so
-- inside them current_user = 'postgres' and this trigger lets them through.
-- Run after supabase-profiles-lockdown-2.sql. Safe to run more than once.

-- 1. Counters (same pattern as protect_verified_at)
create or replace function public.protect_profile_counters()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.follower_count := 0;
      new.following_count := 0;
      new.pedas_attended := 0;
    else
      new.follower_count := old.follower_count;
      new.following_count := old.following_count;
      new.pedas_attended := old.pedas_attended;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_counters on public.profiles;
create trigger protect_profile_counters
  before insert or update on public.profiles
  for each row execute function public.protect_profile_counters();

revoke all on function public.protect_profile_counters() from public, anon, authenticated;

-- 2. The SECURITY DEFINER functions that write profiles had no search_path.
alter function public.update_follow_counts() set search_path = public;
alter function public.update_attendee_count() set search_path = public;
alter function public.delete_user_account() set search_path = public;

-- 3. Same policies, limited to signed-in users (anon never had a uid, so
--    nothing changes for the app). WITH CHECK stops moving a row to another id.
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

-- Default Supabase grants the API never needs (TRUNCATE ignores RLS)
revoke insert, update, delete on public.profiles from anon;
revoke truncate, references, trigger on public.profiles from anon, authenticated;

-- 4. Blocks without reading the profiles row (used by app 1.0.12+;
--    older apps keep reading/writing profiles.blocked_users directly)
create or replace function public.my_blocked_users()
returns uuid[]
language sql stable security definer set search_path = public
as $$
  select coalesce(blocked_users, '{}'::uuid[]) from profiles where id = auth.uid();
$$;

create or replace function public.block_user(target uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or target is null or target = auth.uid() then return; end if;
  update profiles
     set blocked_users = array_append(array_remove(coalesce(blocked_users, '{}'::uuid[]), target), target)
   where id = auth.uid();
end;
$$;

create or replace function public.unblock_user(target uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or target is null then return; end if;
  update profiles
     set blocked_users = array_remove(coalesce(blocked_users, '{}'::uuid[]), target)
   where id = auth.uid();
end;
$$;

revoke all on function public.my_blocked_users() from public, anon;
revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
grant execute on function public.my_blocked_users() to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
