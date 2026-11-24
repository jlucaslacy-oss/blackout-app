-- Direct messages between people who follow each other (mutual, accepted
-- follows) and haven't blocked each other. Checked on every message, so
-- unfollowing or blocking ends the chat.
-- Safe to run more than once. Run in Supabase > SQL Editor.

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references profiles(id) on delete cascade,
  user_b uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_text text,
  last_sender_id uuid,
  a_read_at timestamptz not null default now(),
  b_read_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index if not exists conversations_user_a_idx on conversations (user_a);
create index if not exists conversations_user_b_idx on conversations (user_b);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on messages (conversation_id, created_at desc);

-- Both follow each other and neither has blocked the other
create or replace function public.can_message(other uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select auth.uid() is not null
    and other <> auth.uid()
    and exists (select 1 from follows
                where follower_id = auth.uid() and following_id = other and status = 'accepted')
    and exists (select 1 from follows
                where follower_id = other and following_id = auth.uid() and status = 'accepted')
    and not exists (select 1 from profiles
                    where (id = auth.uid() and other = any (coalesce(blocked_users, '{}')))
                       or (id = other and auth.uid() = any (coalesce(blocked_users, '{}'))));
$$;

-- Returns the conversation with `other`, creating it if needed
create or replace function public.start_conversation(other uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  a uuid := least(auth.uid(), other);
  b uuid := greatest(auth.uid(), other);
  cid uuid;
begin
  if not public.can_message(other) then
    raise exception 'not_mutual';
  end if;
  insert into conversations (user_a, user_b) values (a, b)
    on conflict (user_a, user_b) do nothing;
  select id into cid from conversations where user_a = a and user_b = b;
  return cid;
end;
$$;

create or replace function public.mark_conversation_read(cid uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update conversations set
    a_read_at = case when user_a = auth.uid() then now() else a_read_at end,
    b_read_at = case when user_b = auth.uid() then now() else b_read_at end
  where id = cid and auth.uid() in (user_a, user_b);
$$;

-- Keep the inbox preview up to date
create or replace function public.on_message_inserted()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update conversations set
    last_message_at = new.created_at,
    last_message_text = left(new.body, 140),
    last_sender_id = new.sender_id,
    a_read_at = case when user_a = new.sender_id then new.created_at else a_read_at end,
    b_read_at = case when user_b = new.sender_id then new.created_at else b_read_at end
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_after_insert on messages;
create trigger messages_after_insert
  after insert on messages
  for each row execute function public.on_message_inserted();

alter table conversations enable row level security;
alter table messages enable row level security;

drop policy if exists "Members can see their conversations" on conversations;
create policy "Members can see their conversations"
  on conversations for select to authenticated
  using (auth.uid() in (user_a, user_b));

drop policy if exists "Members can read messages" on messages;
create policy "Members can read messages"
  on messages for select to authenticated
  using (exists (select 1 from conversations c
                 where c.id = conversation_id and auth.uid() in (c.user_a, c.user_b)));

drop policy if exists "Mutual followers can send messages" on messages;
create policy "Mutual followers can send messages"
  on messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from conversations c
      where c.id = conversation_id
        and auth.uid() in (c.user_a, c.user_b)
        and public.can_message(case when c.user_a = auth.uid() then c.user_b else c.user_a end)
    )
  );

revoke all on function public.can_message(uuid) from public, anon;
revoke all on function public.start_conversation(uuid) from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.can_message(uuid) to authenticated;
grant execute on function public.start_conversation(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- Live chat and inbox updates
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table messages;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations') then
    alter publication supabase_realtime add table conversations;
  end if;
end $$;
