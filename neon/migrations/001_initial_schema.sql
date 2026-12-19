create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (char_length(username) between 2 and 30),
  password_hash text not null,
  rank text not null default 'Mythique'
    check (rank in ('Mythique', 'Légende', 'Épique', 'Maître', 'Grand Maître')),
  role text not null default 'Jungle'
    check (role in ('Jungle', 'Gold Lane', 'Mid Lane', 'EXP Lane', 'Roam')),
  avatar_url text,
  status text not null default '' check (char_length(status) <= 120),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists public.player_stats (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  win_rate smallint not null default 0 check (win_rate between 0 and 100),
  weekly_score integer not null default 0 check (weekly_score >= 0)
);

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > created_at)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('Moment', 'Vidéo', 'Build')),
  caption text not null check (char_length(caption) between 1 and 280),
  rank text not null check (rank in ('Mythique', 'Légende', 'Épique', 'Maître', 'Grand Maître')),
  role text not null check (role in ('Jungle', 'Gold Lane', 'Mid Lane', 'EXP Lane', 'Roam')),
  media_url text check (media_url is null or char_length(media_url) <= 2048),
  media_kind text check (media_kind in ('image', 'video')),
  hero text check (hero is null or char_length(hero) <= 60),
  build_items text check (build_items is null or char_length(build_items) <= 180),
  created_at timestamptz not null default now(),
  check ((media_url is null) = (media_kind is null)),
  check (kind <> 'Build' or (hero is not null and build_items is not null)),
  check (kind <> 'Vidéo' or media_kind = 'video'),
  check (kind <> 'Moment' or media_kind = 'image')
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table if not exists public.post_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.post_reposts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.saved_posts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_url text not null check (char_length(media_url) <= 2048),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at)
);

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  reason text not null check (reason in (
    'Harcèlement ou intimidation',
    'Contenu inapproprié',
    'Triche ou comportement abusif',
    'Spam ou publicité'
  )),
  details text not null default '' check (char_length(details) <= 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(target_user_id, post_id) = 1),
  check (target_user_id is null or target_user_id <> reporter_id)
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 50),
  description text not null default '' check (char_length(description) <= 280),
  rank text check (rank is null or rank in ('Mythique', 'Légende', 'Épique', 'Maître', 'Grand Maître')),
  role_needed text check (role_needed is null or role_needed in ('Jungle', 'Gold Lane', 'Mid Lane', 'EXP Lane', 'Roam')),
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists user_sessions_user_id_idx on public.user_sessions(user_id, expires_at);
create index if not exists posts_author_id_idx on public.posts(author_id, created_at desc);
create index if not exists stories_expires_at_idx on public.stories(expires_at);
create index if not exists post_comments_post_created_idx on public.post_comments(post_id, created_at);
create index if not exists reports_created_at_idx on public.reports(created_at desc);

revoke all on all tables in schema public from public;
