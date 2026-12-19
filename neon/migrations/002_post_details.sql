alter table public.posts
  add column if not exists location text,
  add column if not exists emoji text,
  add column if not exists collaborators text[] not null default '{}',
  add column if not exists comments_enabled boolean not null default true;
