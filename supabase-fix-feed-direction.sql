-- Feed visibility the right way around (like Instagram private accounts):
-- you see the feed posts of people YOU follow, once they accepted your request.
-- Before, it was reversed: you saw posts from people who follow YOU, so
-- unfollowing someone didn't hide their posts, and people you followed (who
-- didn't follow you back) showed an empty profile.
-- Party posts stay visible to that party's attendees. Your own posts are
-- always visible to you.
-- Safe to run more than once. Run in Supabase > SQL Editor.

drop policy if exists "Posts are viewable" on posts;

create policy "Posts are viewable"
  on posts for select using (
    moderation_status = 'approved'
    and (
      -- Own posts
      auth.uid() = user_id
      -- Party posts: visible to the party's attendees
      or (peda_id is not null and exists (
        select 1 from peda_attendees
        where peda_id = posts.peda_id and user_id = auth.uid()
      ))
      -- Feed posts: visible to people who follow the poster (request accepted)
      or (peda_id is null and exists (
        select 1 from follows
        where follower_id = auth.uid()
          and following_id = posts.user_id
          and status = 'accepted'
      ))
    )
  );
