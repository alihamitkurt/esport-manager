begin;

create table public.profiles (
  id text primary key,
  auth_user_id uuid unique references auth.users (id) on delete cascade,
  username text,
  nickname text not null,
  avatar_path text,
  bio text not null default '',
  status text not null default 'active',
  is_public boolean not null default false,
  show_real_name boolean not null default false,
  show_university boolean not null default false,
  show_game_accounts boolean not null default false,
  show_social_links boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.profile_private (
  profile_id text primary key references public.profiles (id) on delete cascade,
  full_name text not null default '',
  department text not null default '',
  discord text not null default '',
  custom_fields jsonb not null default '[]'::jsonb,
  legacy_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.games (
  id text primary key,
  name text not null,
  short_name text,
  ranks jsonb not null default '[]'::jsonb,
  roles jsonb not null default '[]'::jsonb,
  score_label text,
  rating_label text,
  banner_path text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_game_accounts (
  id text primary key,
  profile_id text not null references public.profiles (id) on delete cascade,
  game_id text references public.games (id) on delete set null,
  game_name_snapshot text not null,
  in_game_name text not null,
  rank text not null default '',
  division text,
  lp_rr_elo text,
  primary_role text,
  secondary_role text,
  custom_score text,
  notes text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_social_links (
  id text primary key,
  profile_id text not null references public.profiles (id) on delete cascade,
  platform text not null,
  url text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.games enable row level security;
alter table public.profile_game_accounts enable row level security;
alter table public.profile_social_links enable row level security;

commit;
