-- App Review demo account: fills it with content so the reviewer can try
-- parties nearby, posts, likes, comments and Activity.
--
-- BEFORE RUNNING:
--   1. Supabase > Authentication > Users > "Add user" > "Create new user":
--      the demo email + a password, and check "Auto Confirm User".
--   2. Replace PUT-THE-DEMO-EMAIL-HERE below with that email.
-- Then run it in Supabase > SQL Editor. Safe to run again (it rebuilds the
-- demo content and restarts the 30 days).
--
-- The demo parties are PRIVATE: only the demo account and James see them,
-- so real users never find them on the map.

do $$
declare
  demo_email text := 'jlucaslacy+blackoutreview@gmail.com';
  james uuid := 'a2e683fc-4911-4161-873a-47ebdbbf0517';
  demo uuid;
  party1 uuid;
  party2 uuid;
  p record;
  n int := 0;
begin
  select id into demo from auth.users where lower(email) = lower(demo_email);
  if demo is null then
    raise exception 'No user with email %. Create it first in Authentication > Users.', demo_email;
  end if;

  -- Profile (created automatically on sign-up; make sure it's complete)
  insert into profiles (id, username) values (demo, 'blackout_demo')
    on conflict (id) do nothing;
  update profiles set
    username = 'blackout_demo',
    bio = 'Out every weekend',
    birthdate = '1996-05-18',
    eula_accepted_at = now(),
    onboarding_completed = true
  where id = demo;

  -- Start clean
  delete from notifications where user_id = demo or actor_id = demo;
  delete from posts where user_id = demo;
  delete from pedas where created_by = demo;

  -- Follow each other
  delete from follows where (follower_id = demo and following_id = james)
                        or (follower_id = james and following_id = demo);
  insert into follows (follower_id, following_id, status) values
    (demo, james, 'accepted'),
    (james, demo, 'accepted');

  -- Two live parties for 30 days: one near Apple Park, one in Deep Ellum
  insert into pedas (name, location, address, starts_at, expires_at, is_private, invite_code, created_by, emoji)
  values ('Rooftop Friday', 'SRID=4326;POINT(-122.0090 37.3349)', 'Apple Park Way, Cupertino',
          now(), now() + interval '30 days', true, 'DEMO01', demo, '🪩')
  returning id into party1;

  insert into pedas (name, location, address, starts_at, expires_at, is_private, invite_code, created_by, emoji)
  values ('Deep Ellum Night', 'SRID=4326;POINT(-96.7842 32.7842)', 'Elm St, Deep Ellum, Dallas',
          now(), now() + interval '30 days', true, 'DEMO02', demo, '🍻')
  returning id into party2;

  insert into peda_attendees (peda_id, user_id) values
    (party1, demo), (party1, james), (party2, demo), (party2, james)
    on conflict do nothing;

  -- Photos: reuse James's latest photos for the demo posts
  for p in
    select media_url, thumbnail_url, blur_data from posts
    where user_id = james and media_type = 'photo' and moderation_status = 'approved'
    order by created_at desc limit 6
  loop
    n := n + 1;
    insert into posts (peda_id, user_id, media_url, media_type, thumbnail_url, blur_data, caption, moderation_status)
    values (
      case when n <= 2 then party1 when n <= 4 then party2 else null end,
      -- James only posts inside the private demo parties, never on his real feed
      case when n in (2, 4) then james else demo end,
      p.media_url, 'photo', p.thumbnail_url, p.blur_data,
      (array['Golden hour before the night starts 🌅', 'This night was unreal 🔥', 'Who''s coming?',
             'Pulling up 🚗', 'Saturday mood ⚡', 'Best crew'])[n],
      'approved'
    );
  end loop;

  if n = 0 then
    raise notice 'James has no photos to reuse: the demo has parties but no posts.';
  end if;

  -- Likes and comments between the two accounts
  insert into likes (user_id, post_id)
    select case when user_id = demo then james else demo end, id
    from posts where user_id = demo or peda_id in (party1, party2)
    on conflict do nothing;

  insert into comments (user_id, post_id, text)
    select james, id, 'save me a spot!!' from posts where user_id = demo;
  insert into comments (user_id, post_id, text)
    select demo, id, 'on my way 🙌' from posts where user_id = james and peda_id in (party1, party2);

  -- Activity tab
  insert into notifications (user_id, actor_id, type, post_id, comment_text)
    select demo, james, 'like', id, null from posts where user_id = demo;
  insert into notifications (user_id, actor_id, type, post_id, comment_text)
    select demo, james, 'comment', id, 'save me a spot!!' from posts where user_id = demo;
  insert into notifications (user_id, actor_id, type) values (demo, james, 'follow_accepted');

  -- Direct messages (1.0.5+): a short chat between the demo account and James.
  -- Skipped if supabase-direct-messages.sql hasn't been run yet.
  if to_regclass('public.conversations') is not null then
    execute $q$ delete from conversations where (user_a = $1 and user_b = $2) or (user_a = $2 and user_b = $1) $q$
      using demo, james;
    execute $q$
      with c as (
        insert into conversations (user_a, user_b) values (least($1, $2), greatest($1, $2)) returning id
      )
      insert into messages (conversation_id, sender_id, body, created_at)
      select c.id, m.sender, m.body, now() - m.ago
      from c, (values
        ($2, 'yo are you coming to Rooftop Friday tonight?', interval '50 minutes'),
        ($1, 'yesss, pulling up at 10 ⚡', interval '45 minutes'),
        ($2, 'bet, I''ll save you a spot', interval '44 minutes')
      ) as m(sender, body, ago)
    $q$ using demo, james;
  end if;

  -- ⚡ Spark (1.0.6+): a pending spark from James on a demo party photo, so
  -- the reviewer can open it from the Sparks tab.
  if to_regclass('public.sparks') is not null then
    execute $q$ delete from sparks where (from_user = $1 and to_user = $2) or (from_user = $2 and to_user = $1) $q$
      using demo, james;
    execute $q$
      insert into sparks (from_user, to_user, post_id, peda_id, expires_at)
      select $2, $1, po.id, po.peda_id, now() + interval '24 hours'
      from posts po where po.user_id = $1 and po.peda_id is not null
      order by po.created_at desc limit 1
    $q$ using demo, james;
  end if;

  raise notice 'Demo ready: % posts, parties DEMO01 (Cupertino) and DEMO02 (Dallas) live for 30 days.', n;
end $$;
