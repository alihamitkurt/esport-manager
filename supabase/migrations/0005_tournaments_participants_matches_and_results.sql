begin;

create table public.tournaments (
  id text primary key,
  scope text not null,
  university_id text references public.universities (id) on delete restrict,
  game_id text not null references public.games (id) on delete restrict,
  name text not null,
  description text not null default '',
  banner_path text,
  starts_at timestamptz,
  ends_at timestamptz,
  registration_deadline timestamptz,
  participation_mode text not null,
  max_entries integer,
  eligibility jsonb not null default '{}'::jsonb,
  prize jsonb not null default '{}'::jsonb,
  rules jsonb not null default '{}'::jsonb,
  visibility text not null default 'private',
  status text not null default 'draft',
  source_kind text not null default 'internal',
  organizer text,
  general_notes text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.tournament_participants (
  id text primary key,
  tournament_id text not null references public.tournaments (id) on delete restrict,
  entry_type text not null,
  profile_id text references public.profiles (id) on delete restrict,
  team_id text references public.teams (id) on delete restrict,
  status text not null default 'pending',
  applied_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  entry_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.matches (
  id text primary key,
  tournament_id text not null references public.tournaments (id) on delete restrict,
  round_index integer,
  round_label text,
  match_order integer not null,
  participant_a_id text,
  participant_b_id text,
  scheduled_at timestamptz,
  status text not null default 'scheduled',
  best_of text,
  notes text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.match_results (
  match_id text primary key references public.matches (id) on delete restrict,
  score_a integer,
  score_b integer,
  winner_participant_id text,
  result_status text not null default 'pending',
  submitted_by uuid references auth.users (id) on delete set null,
  confirmed_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz,
  confirmed_at timestamptz,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table public.external_tournament_results (
  id text primary key,
  tournament_id text not null references public.tournaments (id) on delete restrict,
  participant_id text,
  legacy_team_id text,
  team_name_snapshot text not null,
  placement text not null,
  notes text not null default '',
  source_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.tournaments enable row level security;
alter table public.tournament_participants enable row level security;
alter table public.matches enable row level security;
alter table public.match_results enable row level security;
alter table public.external_tournament_results enable row level security;

commit;
