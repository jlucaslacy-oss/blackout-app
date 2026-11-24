-- Test: the demo account sends a spark to James (to try the Spark card).
-- Safe to run more than once: each run replaces the previous test spark.
do $$
declare
  demo uuid;
  james uuid := 'a2e683fc-4911-4161-873a-47ebdbbf0517';
  photo uuid;
  party uuid;
begin
  select id into demo from auth.users
  where lower(email) = lower('jlucaslacy+blackoutreview@gmail.com');
  if demo is null then
    raise exception 'Demo account not found.';
  end if;

  -- Clear the previous test spark / match from demo to James
  delete from sparks where from_user = demo and to_user = james;
  delete from spark_matches where user_a = least(demo, james) and user_b = greatest(demo, james);

  -- Spark on James's latest party photo (or latest photo if none in a party)
  select id, peda_id into photo, party from posts
  where user_id = james
  order by (peda_id is not null) desc, created_at desc
  limit 1;

  insert into sparks (from_user, to_user, post_id, peda_id, expires_at)
  values (demo, james, photo, party, now() + interval '24 hours');

  insert into notifications (user_id, actor_id, type, post_id)
  values (james, demo, 'spark', photo);

  raise notice 'Spark sent from demo to James on post %', photo;
end $$;
