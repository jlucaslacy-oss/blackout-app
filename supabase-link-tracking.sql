-- Link-tap + install tracking (2026-11-16)
-- link_clicks: one row per tap on a tracked link (/functions/v1/go?s=<source>).
--   Written only by the `go` Edge Function (service role). No client access.
-- app_installs: one row per app install, written on first launch (anonymous id).
create table if not exists public.link_clicks (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  source text not null,
  visitor text,          -- sha256(ip + user agent + day), for de-duplication; no raw IP kept
  ua text,
  country text,
  is_bot boolean not null default false
);
alter table public.link_clicks enable row level security;
create index if not exists link_clicks_source_time on public.link_clicks (source, created_at desc);

create table if not exists public.app_installs (
  install_id uuid primary key,
  created_at timestamptz not null default now(),
  platform text,
  app_version text
);
alter table public.app_installs enable row level security;
drop policy if exists "anyone can register an install" on public.app_installs;
create policy "anyone can register an install" on public.app_installs
  for insert to anon, authenticated with check (true);
