-- Optional ambassador invite codes, only to know which ambassador brought
-- someone. A code unlocks nothing in the app.
-- Clients can't read any of these tables; they only call redeem_invite_code().
-- Create a code (6 characters, no I, O, 0 or 1):
--   insert into ambassador_codes (code, label, campus) values ('K7MQ2X', 'SMU 01', 'smu');
-- Turn one off:
--   update ambassador_codes set active = false where code = 'K7MQ2X';
-- Results by code:
--   select * from ambassador_code_stats;

create table if not exists public.ambassador_codes (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  label text not null,
  campus text not null check (campus in ('smu', 'utd')),
  active boolean not null default true,
  ambassador_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.ambassador_redemptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null references public.ambassador_codes (code),
  redeemed_at timestamptz not null default now(),
  first_event_at timestamptz
);

create index if not exists ambassador_redemptions_code_idx
  on public.ambassador_redemptions (code);

create table if not exists public.ambassador_code_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts int not null default 0
);

alter table public.ambassador_codes enable row level security;
alter table public.ambassador_redemptions enable row level security;
alter table public.ambassador_code_attempts enable row level security;

revoke all on table public.ambassador_codes from public, anon, authenticated;
revoke all on table public.ambassador_redemptions from public, anon, authenticated;
revoke all on table public.ambassador_code_attempts from public, anon, authenticated;
grant select on table public.ambassador_codes to service_role;
grant select on table public.ambassador_redemptions to service_role;

-- Totals per code, with nothing about the people invited
create or replace view public.ambassador_code_stats
with (security_invoker = true) as
select
  c.code,
  c.label,
  c.campus,
  c.active,
  count(r.user_id)::int as signups,
  count(r.first_event_at)::int as joined_event
from public.ambassador_codes c
left join public.ambassador_redemptions r on r.code = c.code
group by c.code, c.label, c.campus, c.active;

revoke all on table public.ambassador_code_stats from public, anon, authenticated;
grant select on table public.ambassador_code_stats to service_role;

-- Returns: ok, invalid, already, expired or limit
create or replace function public.redeem_invite_code(p_code text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_created timestamptz;
  v_attempts int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if exists (select 1 from ambassador_redemptions where user_id = v_uid) then
    return 'already';
  end if;

  select created_at into v_created from auth.users where id = v_uid;
  if v_created is null or v_created < now() - interval '7 days' then
    return 'expired';
  end if;

  if v_code !~ '^[A-HJ-NP-Z2-9]{6}$' then
    return 'invalid';
  end if;

  -- 5 wrong codes per account every 24 hours. The row lock also stops
  -- parallel requests from getting around the limit.
  insert into ambassador_code_attempts as a (user_id)
  values (v_uid)
  on conflict (user_id) do update
    set window_start = case when a.window_start < now() - interval '24 hours' then now() else a.window_start end,
        attempts = case when a.window_start < now() - interval '24 hours' then 0 else a.attempts end
  returning attempts into v_attempts;

  if v_attempts >= 5 then
    return 'limit';
  end if;

  -- Ambassadors can't redeem their own code or another ambassador's
  if not exists (select 1 from ambassador_codes where code = v_code and active)
     or exists (select 1 from ambassador_codes where ambassador_user_id = v_uid) then
    update ambassador_code_attempts set attempts = attempts + 1 where user_id = v_uid;
    return 'invalid';
  end if;

  insert into ambassador_redemptions (user_id, code)
  values (v_uid, v_code)
  on conflict (user_id) do nothing;
  return 'ok';
end;
$$;

revoke all on function public.redeem_invite_code(text) from public, anon, authenticated;
grant execute on function public.redeem_invite_code(text) to authenticated;

-- First live event the invited person joins that they didn't create
create or replace function public.mark_ambassador_event_join()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- A failure here must never stop someone from joining an event
  begin
    update ambassador_redemptions r
       set first_event_at = now()
     where r.user_id = new.user_id
       and r.first_event_at is null
       and exists (
         select 1 from pedas p
         where p.id = new.peda_id
           and p.created_by is distinct from new.user_id
           and p.expires_at > now()
       );
  exception when others then
    raise warning 'mark_ambassador_event_join failed: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function public.mark_ambassador_event_join() from public, anon, authenticated;

drop trigger if exists mark_ambassador_event_join on public.peda_attendees;
create trigger mark_ambassador_event_join
  after insert on public.peda_attendees
  for each row
  execute function public.mark_ambassador_event_join();
