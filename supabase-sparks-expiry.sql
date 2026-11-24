-- ⚡ Spark matches last 24 hours (the night). While a match is live the chat
-- shows the hours left; after that the chat closes unless the two follow each
-- other (then it continues as a normal chat).
-- Run AFTER supabase-sparks.sql. Safe to run more than once.

alter table spark_matches add column if not exists expires_at timestamptz;
update spark_matches set expires_at = created_at + interval '24 hours' where expires_at is null;
alter table spark_matches alter column expires_at set default now() + interval '24 hours';

create or replace function public.is_matched(other uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from spark_matches
    where user_a = least(auth.uid(), other) and user_b = greatest(auth.uid(), other)
      and active and expires_at > now()
  );
$$;

create or replace function public.create_spark_match(a uuid, b uuid, party uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into spark_matches (user_a, user_b, peda_id, created_at, expires_at)
  values (least(a, b), greatest(a, b), party, now(), now() + interval '24 hours')
  on conflict (user_a, user_b) do update
    set active = true, created_at = now(), expires_at = now() + interval '24 hours', peda_id = excluded.peda_id;
  update sparks set status = 'matched'
  where status = 'pending' and ((from_user = a and to_user = b) or (from_user = b and to_user = a));
  insert into notifications (user_id, actor_id, type) values (a, b, 'spark_match'), (b, a, 'spark_match');
  insert into conversations (user_a, user_b) values (least(a, b), greatest(a, b))
    on conflict (user_a, user_b) do nothing;
end;
$$;

-- spark_state now also says until when the match lasts
drop function if exists public.spark_state(uuid);
create function public.spark_state(other uuid)
returns table (incoming_spark uuid, matched boolean, sent_recently boolean, matched_at_party text, matched_until timestamptz)
language sql security definer set search_path = public stable as $$
  select
    (select id from sparks where from_user = other and to_user = auth.uid()
       and status = 'pending' and expires_at > now() order by created_at desc limit 1),
    public.is_matched(other),
    exists (select 1 from sparks where from_user = auth.uid() and to_user = other
            and created_at > now() - interval '24 hours'),
    (select pe.name from spark_matches m left join pedas pe on pe.id = m.peda_id
      where m.user_a = least(auth.uid(), other) and m.user_b = greatest(auth.uid(), other)
        and m.active and m.expires_at > now()),
    (select m.expires_at from spark_matches m
      where m.user_a = least(auth.uid(), other) and m.user_b = greatest(auth.uid(), other)
        and m.active and m.expires_at > now());
$$;

-- My live matches (for the ⚡ badge and hours left in the inbox)
create or replace function public.my_live_matches()
returns table (other_id uuid, expires_at timestamptz, peda_name text)
language sql security definer set search_path = public stable as $$
  select case when m.user_a = auth.uid() then m.user_b else m.user_a end, m.expires_at, pe.name
  from spark_matches m
  left join pedas pe on pe.id = m.peda_id
  where auth.uid() in (m.user_a, m.user_b) and m.active and m.expires_at > now();
$$;

revoke all on function public.spark_state(uuid) from public, anon;
revoke all on function public.my_live_matches() from public, anon;
revoke all on function public.create_spark_match(uuid, uuid, uuid) from public, anon;
grant execute on function public.spark_state(uuid) to authenticated;
grant execute on function public.my_live_matches() to authenticated;
grant execute on function public.is_matched(uuid) to authenticated, anon;
