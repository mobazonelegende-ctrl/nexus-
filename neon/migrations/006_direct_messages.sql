create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_a uuid not null references public.profiles(id) on delete cascade,
  participant_b uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check (participant_a < participant_b),
  unique (participant_a, participant_b)
);

create index if not exists conversations_participant_a_activity_idx
  on public.conversations (participant_a, last_message_at desc);
create index if not exists conversations_participant_b_activity_idx
  on public.conversations (participant_b, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  client_message_id text not null check (char_length(client_message_id) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (conversation_id, sender_id, client_message_id)
);

create index if not exists messages_conversation_timeline_idx
  on public.messages (conversation_id, created_at, id);
create index if not exists messages_unread_idx
  on public.messages (conversation_id, read_at)
  where read_at is null;

create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('follow', 'team_invite', 'like', 'repost', 'comment', 'message')),
  target_id text,
  message text not null check (char_length(message) between 1 and 500),
  source_message_id uuid unique references public.messages(id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check ((type = 'message') = (source_message_id is not null))
);

create index if not exists app_notifications_recipient_activity_idx
  on public.app_notifications (recipient_id, created_at desc);
