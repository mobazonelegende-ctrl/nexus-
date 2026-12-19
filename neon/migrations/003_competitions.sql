create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  team_size text not null check (team_size in ('5 contre 5 (standard)', '3 contre 3', '2 contre 2', '1 contre 1')),
  format text not null check (format in (
    'Élimination directe',
    'Double élimination',
    'Groupes puis élimination',
    'Championnat (toutes les équipes se rencontrent)'
  )),
  max_teams smallint not null check (max_teams in (8, 16, 32, 64)),
  region text not null check (region in ('Afrique', 'Europe', 'Asie', 'Amérique')),
  minimum_rank text not null check (minimum_rank in (
    'Sans restriction', 'Mythique', 'Légende', 'Épique', 'Maître', 'Grand Maître'
  )),
  start_date date not null,
  registration_deadline date not null,
  reward text not null default '' check (char_length(reward) <= 300),
  rules text not null check (char_length(rules) between 1 and 1500),
  visibility text not null check (visibility in ('Public', 'Privé')),
  access_code_hash text,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'approved', 'rejected')),
  payment_status text not null default 'not_integrated'
    check (payment_status in ('not_integrated', 'pending_verification', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  check (registration_deadline <= start_date),
  check ((visibility = 'Privé') = (access_code_hash is not null))
);

create index if not exists competitions_owner_created_idx
  on public.competitions(owner_id, created_at desc);
