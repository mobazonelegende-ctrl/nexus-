alter table public.profiles
  add column if not exists note_text text
    check (note_text is null or char_length(note_text) <= 60),
  add column if not exists note_updated_at timestamptz,
  add column if not exists note_expires_at timestamptz;

create table if not exists public.archived_posts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  archived_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index if not exists follows_followed_created_idx
  on public.follows(followed_id, created_at desc);
