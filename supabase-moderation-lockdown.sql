-- moderate_post and reported_posts are admin tools the app never uses, but they
-- were open to anyone with the public key. Run them from the Supabase SQL editor
-- or the CLI (postgres) or with the service role.

revoke all on function public.moderate_post(uuid, text) from public, anon, authenticated;
grant execute on function public.moderate_post(uuid, text) to service_role;

revoke all on table public.reported_posts from public, anon, authenticated;
grant select on table public.reported_posts to service_role;
