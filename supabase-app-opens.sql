-- One row per user per day (America/Chicago) when they open the app, to measure
-- whether people come back. No location, device id or content.
-- Clients can't read or write the table; they only call log_app_open().
-- Rows go away with the account (auth.users on delete cascade).

create table if not exists public.app_opens (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  first_at timestamptz not null default now(),
  app_version text,
  primary key (user_id, day)
);

alter table public.app_opens enable row level security;

revoke all on table public.app_opens from public, anon, authenticated;
grant select on table public.app_opens to service_role;

create or replace function public.log_app_open(p_app_version text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  u uuid := auth.uid();
begin
  if u is null then
    return;
  end if;

  insert into public.app_opens (user_id, day, app_version)
  values (
    u,
    (now() at time zone 'America/Chicago')::date,
    nullif(left(btrim(p_app_version), 20), '')
  )
  on conflict (user_id, day) do nothing;
end;
$$;

revoke all on function public.log_app_open(text) from public, anon, authenticated;
grant execute on function public.log_app_open(text) to authenticated;
