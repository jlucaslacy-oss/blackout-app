-- Verified badge ("this is a real person").
-- verified_at is set only by an admin (verify_user) or, later, by the selfie
-- liveness Edge Function running as service_role. Users can't set it on their
-- own profile even though they can update the rest of it.

alter table public.profiles add column if not exists verified_at timestamptz;

create or replace function public.protect_verified_at()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if tg_op = 'INSERT' then
      new.verified_at := null;
    elsif new.verified_at is distinct from old.verified_at then
      new.verified_at := old.verified_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_verified_at on public.profiles;
create trigger protect_verified_at
  before insert or update on public.profiles
  for each row execute function public.protect_verified_at();

-- Admin: select verify_user('username');  /  select verify_user('username', false);
create or replace function public.verify_user(p_username text, p_on boolean default true)
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare u uuid;
begin
  update profiles
     set verified_at = case when p_on then coalesce(verified_at, now()) else null end
   where lower(username) = lower(p_username)
   returning id into u;
  if u is null then return 'no user ' || p_username; end if;
  return case when p_on then 'verified ' else 'unverified ' end || p_username;
end;
$$;

revoke all on function public.verify_user(text, boolean) from public, anon, authenticated;
grant execute on function public.verify_user(text, boolean) to service_role;
