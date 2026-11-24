-- Guarantee that no two parties ever share an invite code.
-- Safe to run more than once. Run in Supabase > SQL Editor.

-- 1) Check: lists any codes already used by more than one party.
--    If this returns rows, tell Claude before running step 2.
select invite_code, count(*) as parties
from pedas
where invite_code is not null
group by invite_code
having count(*) > 1;

-- 2) Enforce uniqueness (the app already retries with a new code on a clash).
create unique index if not exists pedas_invite_code_unique
  on pedas (invite_code)
  where invite_code is not null;
