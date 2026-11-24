-- Danzo is 18+. The app checks this at signup; the database now refuses an
-- under-18 birthdate too. One day of margin for time zones (the check uses UTC).

create or replace function public.enforce_adult_birthdate()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.birthdate is not null
     and new.birthdate > ((current_date + 1) - interval '18 years')::date then
    raise exception 'must_be_18' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_adult_birthdate() from public, anon, authenticated;

drop trigger if exists enforce_adult_birthdate on public.profile_private;
create trigger enforce_adult_birthdate
  before insert or update of birthdate on public.profile_private
  for each row
  execute function public.enforce_adult_birthdate();
