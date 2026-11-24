-- Optional "How did you find Danzo?" answer, one per user, from fixed options.
-- Each user can only insert their own answer. Clients can't read this table.
-- The row goes away with the account.

create table if not exists public.signup_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  source text not null check (source in ('instagram', 'tiktok', 'friend', 'app_store', 'ad', 'other')),
  app_version text check (char_length(app_version) <= 20),
  created_at timestamptz not null default now()
);

alter table public.signup_sources enable row level security;

revoke all on table public.signup_sources from public, anon, authenticated;
grant insert (user_id, source, app_version) on table public.signup_sources to authenticated;
grant select on table public.signup_sources to service_role;

drop policy if exists "Users insert their own signup source" on public.signup_sources;
create policy "Users insert their own signup source" on public.signup_sources
  for insert to authenticated
  with check (auth.uid() = user_id);
