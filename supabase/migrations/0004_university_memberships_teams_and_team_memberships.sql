begin;

create table public.university_memberships (
  university_id text not null references public.universities (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member',
  status text not null default 'pending',
  is_primary boolean not null default false,
  requested_at timestamptz not null default now(),
  joined_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  primary key (university_id, user_id)
);

create table public.teams (
  id text primary key,
  university_id text references public.universities (id) on delete restrict,
  game_id text not null references public.games (id) on delete restrict,
  name text not null,
  tag text,
  description text not null default '',
  logo_path text,
  visibility text not null default 'private',
  status text not null default 'draft',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.team_memberships (
  team_id text not null references public.teams (id) on delete restrict,
  profile_id text not null references public.profiles (id) on delete restrict,
  role text not null default 'member',
  roster_status text not null default 'starter',
  status text not null default 'pending',
  invited_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  joined_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (team_id, profile_id)
);

alter table public.university_memberships enable row level security;
alter table public.teams enable row level security;
alter table public.team_memberships enable row level security;

commit;
