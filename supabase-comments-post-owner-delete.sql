-- Let the owner of a post delete any comment on it (moderating their own post),
-- in addition to people deleting their own comments.
-- Safe to run more than once. Run in Supabase > SQL Editor.

drop policy if exists "Post owners can delete comments on their posts" on comments;

create policy "Post owners can delete comments on their posts"
  on comments for delete using (
    exists (
      select 1 from posts
      where posts.id = comments.post_id
        and posts.user_id = auth.uid()
    )
  );

-- Live comments in the app need the table in the realtime publication
-- (only added if it isn't there yet).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comments'
  ) then
    alter publication supabase_realtime add table comments;
  end if;
end $$;
