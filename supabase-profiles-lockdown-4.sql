-- Security step 4 — DO NOT RUN YET.
-- Run only when every phone in use has app 1.0.12+ (the build that asks for
-- explicit profile columns and uses my_blocked_users/block_user). It hides
-- blocked_users (and the now-empty phone/birthdate/push_token) from other
-- users at the column level.
--
-- What breaks for apps OLDER than 1.0.12 after this runs:
--  * every `select("*")` / `profiles(*)` on profiles fails with
--    "permission denied" (feed, profiles, comments, follower lists).
--  * blocking reads profiles.blocked_users directly and fails.
--  * the push fallback and nearby_follower_tokens stop working (1.0.7+ use
--    send_push / push_nearby_followers, so they are fine).
-- So ship a forced-update screen in 1.0.12 (or wait until old versions are gone).
--
-- Run after supabase-profiles-lockdown-3.sql. Safe to run more than once.
-- New public columns added to profiles later must be added to the grant below.

revoke select on public.profiles from authenticated;
grant select (
  id, username, avatar_url, bio, pedas_attended, eula_accepted_at,
  onboarding_completed, follower_count, following_count, created_at, verified_at
) on public.profiles to authenticated;

-- Old-app helper that hands push tokens to the caller
drop function if exists public.nearby_follower_tokens(double precision, double precision, double precision);
