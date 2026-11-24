-- Contact matching for "Find your friends" in onboarding.
-- The app sends the phone numbers in the request body (not the URL, so they
-- don't end up in API logs) and gets back only public profile fields.
-- Nothing is stored. Safe to run more than once. Run in Supabase > SQL Editor.

create or replace function match_contact_phones(phones text[])
returns table (id uuid, username text, avatar_url text, bio text)
language sql
security definer
set search_path = public
stable
as $$
  select p.id, p.username, p.avatar_url, p.bio
  from profiles p
  where auth.uid() is not null
    and p.phone = any (phones[1:1000])
    and p.id <> auth.uid()
  limit 200;
$$;

revoke all on function match_contact_phones(text[]) from public, anon;
grant execute on function match_contact_phones(text[]) to authenticated;
