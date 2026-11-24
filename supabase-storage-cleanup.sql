-- Real file deletion for posts, expired events and deleted accounts.
-- Supabase blocks DELETE on storage.objects, and that block made
-- delete_user_account fail. Files now go through a private queue and the
-- storage-cleanup Edge Function removes them with the Storage API.
-- A file still used by a post or profile is never removed. Files from a
-- reported post are kept for 30 days for safety review.

create table if not exists public.storage_delete_queue (
  bucket text not null,
  path text not null,
  reason text not null,
  queued_at timestamptz not null default now(),
  not_before timestamptz not null default now(),
  claimed_at timestamptz,
  attempts int not null default 0,
  last_error text,
  primary key (bucket, path)
);

alter table public.storage_delete_queue enable row level security;
revoke all on table public.storage_delete_queue from public, anon, authenticated, service_role;

create or replace function public.storage_file_in_use(p_bucket text, p_path text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from posts p
    where substring(p.media_url from '/object/public/([^?]+)') = p_bucket || '/' || p_path
       or substring(p.thumbnail_url from '/object/public/([^?]+)') = p_bucket || '/' || p_path
  ) or exists (
    select 1 from profiles pr
    where substring(pr.avatar_url from '/object/public/([^?]+)') = p_bucket || '/' || p_path
  );
$$;

create or replace function public.queue_storage_url(
  p_url text,
  p_reason text,
  p_not_before timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  m text[] := regexp_match(p_url, '/storage/v1/object/public/([^/]+)/([^?]+)');
begin
  if m is null or not (m[1] = any (array['peda-media', 'feed-media', 'avatars', 'post-images'])) then
    return;
  end if;
  insert into storage_delete_queue as q (bucket, path, reason, not_before)
  values (m[1], m[2], p_reason, p_not_before)
  on conflict (bucket, path) do update
    set not_before = greatest(q.not_before, excluded.not_before),
        reason = case when excluded.not_before > q.not_before then excluded.reason else q.reason end,
        claimed_at = null;
end;
$$;

create or replace function public.queue_deleted_post_files()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_reported boolean;
begin
  -- A failure here must never stop the post from being deleted
  begin
    v_reported := exists (
      select 1 from reports r where r.target_type = 'post' and r.target_id = old.id
    );
    perform queue_storage_url(
      old.media_url,
      case when v_reported then 'reported_post' else 'post_deleted' end,
      case when v_reported then now() + interval '30 days' else now() end
    );
    if old.thumbnail_url is distinct from old.media_url then
      perform queue_storage_url(
        old.thumbnail_url,
        case when v_reported then 'reported_post' else 'post_deleted' end,
        case when v_reported then now() + interval '30 days' else now() end
      );
    end if;
  exception when others then
    raise warning 'queue_deleted_post_files failed: %', sqlerrm;
  end;
  return null;
end;
$$;

drop trigger if exists queue_deleted_post_files on public.posts;
create trigger queue_deleted_post_files
  after delete on public.posts
  for each row
  execute function public.queue_deleted_post_files();

create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  delete from comments where user_id = v_uid;
  delete from likes where user_id = v_uid;
  delete from follows where follower_id = v_uid or following_id = v_uid;
  delete from reports where reporter_id = v_uid;
  delete from posts where user_id = v_uid;
  delete from peda_attendees where user_id = v_uid;
  delete from pedas where created_by = v_uid;

  -- Everything else this person uploaded. Files of reported posts were queued
  -- above with their 30-day hold, and "do nothing" keeps it.
  insert into storage_delete_queue (bucket, path, reason)
  select o.bucket_id, o.name, 'account_deleted'
  from storage.objects o
  where o.bucket_id in ('peda-media', 'feed-media', 'avatars', 'post-images')
    and ((storage.foldername(o.name))[1] = v_uid::text or o.owner_id = v_uid::text)
  on conflict (bucket, path) do nothing;

  delete from profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- Used only by the storage-cleanup Edge Function
create or replace function public.claim_storage_deletions(p_limit int default 100)
returns table (bucket text, path text)
language plpgsql
security definer
set search_path to 'public'
as $$
#variable_conflict use_column
begin
  delete from storage_delete_queue q
  where q.not_before <= now() and storage_file_in_use(q.bucket, q.path);

  return query
  update storage_delete_queue q
     set claimed_at = now(), attempts = q.attempts + 1
   where (q.bucket, q.path) in (
     select c.bucket, c.path
     from storage_delete_queue c
     where c.not_before <= now()
       and c.attempts < 10
       and (c.claimed_at is null or c.claimed_at < now() - interval '10 minutes')
     order by c.queued_at
     limit least(greatest(p_limit, 1), 200)
     for update skip locked
   )
  returning q.bucket, q.path;
end;
$$;

create or replace function public.finish_storage_deletions(
  p_bucket text,
  p_paths text[],
  p_error text default null
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if p_error is null then
    delete from storage_delete_queue where bucket = p_bucket and path = any (p_paths);
  else
    update storage_delete_queue
       set last_error = left(p_error, 300), claimed_at = null
     where bucket = p_bucket and path = any (p_paths);
  end if;
end;
$$;

revoke all on function public.storage_file_in_use(text, text) from public, anon, authenticated;
revoke all on function public.queue_storage_url(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.queue_deleted_post_files() from public, anon, authenticated;
revoke all on function public.claim_storage_deletions(int) from public, anon, authenticated;
revoke all on function public.finish_storage_deletions(text, text[], text) from public, anon, authenticated;
grant execute on function public.claim_storage_deletions(int) to service_role;
grant execute on function public.finish_storage_deletions(text, text[], text) to service_role;

-- Every 15 minutes. pg_net's default 5 s timeout is too short for a cold start.
select cron.schedule(
  'storage-cleanup',
  '*/15 * * * *',
  $cron$select net.http_post(
    url := 'https://eryogltkczyqqbczreum.supabase.co/functions/v1/storage-cleanup',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )$cron$
);
