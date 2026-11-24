-- Followers / following lists on other people's profiles.
-- Before: you could only see follow rows you are part of, so someone else's
-- followers list showed only you.
-- Now (like Instagram for private accounts): if you follow someone, you can
-- see their followers and who they follow. Pending requests stay private.
-- Safe to run more than once. Run in Supabase > SQL Editor.

-- Helper outside RLS (a policy on follows can't query follows directly
-- without recursing into itself).
create or replace function public.i_follow(target uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from follows
    where follower_id = auth.uid()
      and following_id = target
      and status = 'accepted'
  );
$$;

revoke all on function public.i_follow(uuid) from public, anon;
grant execute on function public.i_follow(uuid) to authenticated;

drop policy if exists "Followers lists are visible to followers" on follows;

create policy "Followers lists are visible to followers"
  on follows for select to authenticated using (
    status = 'accepted'
    and (public.i_follow(following_id) or public.i_follow(follower_id))
  );
