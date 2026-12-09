begin;

create table public.events (
  id text primary key,
  university_id text references public.universities (id) on delete restrict,
  title text not null,
  description text not null default '',
  image_path text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  location text,
  capacity integer,
  registration_url text,
  visibility text not null default 'private',
  status text not null default 'draft',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.event_participants (
  event_id text not null references public.events (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'registered',
  registered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create table public.notifications (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reports (
  id text primary key,
  reporter_id uuid references auth.users (id) on delete set null,
  assignee_id uuid references auth.users (id) on delete set null,
  target_type text not null,
  profile_id text,
  team_id text,
  tournament_id text,
  event_id text,
  category text not null,
  description text not null,
  target_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.audit_logs (
  id text primary key,
  actor_id uuid references auth.users (id) on delete set null,
  university_id text references public.universities (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  request_id text,
  created_at timestamptz not null default now()
);

create table public.legacy_id_map (
  source_workspace_user_id uuid not null,
  entity_type text not null,
  legacy_id text not null,
  target_id text not null,
  source_hash text not null,
  import_batch text not null,
  created_at timestamptz not null default now(),
  primary key (source_workspace_user_id, entity_type, legacy_id)
);

alter table public.events enable row level security;
alter table public.event_participants enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.audit_logs enable row level security;
alter table public.legacy_id_map enable row level security;

commit;
