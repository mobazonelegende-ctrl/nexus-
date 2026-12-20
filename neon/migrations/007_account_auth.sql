alter table public.profiles
  alter column password_hash drop not null,
  add column if not exists email text
    check (email is null or char_length(email) between 3 and 254);

create unique index if not exists profiles_email_lower_unique_idx
  on public.profiles (lower(email))
  where email is not null;

create unique index if not exists profiles_username_lower_unique_idx
  on public.profiles (lower(username));

create table if not exists public.oauth_accounts (
  provider text not null check (provider = 'google'),
  provider_subject text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, provider_subject),
  unique (provider, user_id)
);

create table if not exists public.oauth_states (
  state_hash text primary key,
  code_challenge text not null,
  redirect_uri text not null,
  return_to text not null default '/',
  expires_at timestamptz not null
);

create table if not exists public.auth_exchange_codes (
  code_hash text primary key,
  code_challenge text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists public.password_reset_tokens (
  token_hash text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists password_reset_tokens_user_idx
  on public.password_reset_tokens (user_id, created_at desc);

revoke all on public.oauth_accounts, public.oauth_states,
  public.auth_exchange_codes, public.password_reset_tokens from public;
