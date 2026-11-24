-- Remote app settings readable by everyone (signed in or not).
-- ios_min_version: builds older than this show a blocking "Update Danzo"
-- screen (app 1.0.12+). Raise it with:
--   update public.app_config set value = '1.0.12' where key = 'ios_min_version';
create table if not exists public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
drop policy if exists "Anyone can read app config" on public.app_config;
create policy "Anyone can read app config" on public.app_config
  for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.app_config from anon, authenticated;
insert into public.app_config (key, value) values ('ios_min_version', '1.0.0')
  on conflict (key) do nothing;
