alter table public.profiles
  add column if not exists highlights jsonb not null default '[]'::jsonb
    check (jsonb_typeof(highlights) = 'array');
