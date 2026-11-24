-- Security step 1: profiles are no longer readable without signing in.
-- Before this, anyone holding the app's public (anon) key could download
-- every profile, including phone, birthdate and push_token.
-- Works with app 1.0.6 as-is: the app only reads profiles after login, and the
-- share page (docs/p) doesn't read profiles.
-- Step 2 (ships with 1.0.7) moves phone/birthdate/push_token to a private table.
-- Safe to run more than once.

do $$
declare pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and cmd = 'SELECT'
  loop
    execute format('drop policy %I on public.profiles', pol.policyname);
  end loop;
end $$;

create policy "Profiles are visible to signed-in users"
  on public.profiles for select to authenticated using (true);

-- Belt and braces: the anon role can't read the table at all
revoke select on public.profiles from anon;
