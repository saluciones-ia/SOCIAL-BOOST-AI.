-- Social Boost AI: aislamiento por espacio de trabajo.
-- Los tokens de redes no viven aquí. No hay columna de secretos.

create table if not exists plans (
  id text primary key,
  name text not null,
  price_mxn integer not null,
  description text not null,
  limits_json text not null,
  features_json text not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into plans (id, name, price_mxn, description, limits_json, features_json) values
(
  'inicial',
  'Inicial',
  149,
  $$Para uso personal. El cobro aún no pasa por una pasarela.$$,
  $${"workspaces":1,"social_accounts":2,"scheduled_posts_month":30,"ai_generations_month":40,"members":1,"leads":50}$$,
  $$["1 espacio de trabajo","2 cuentas en registro","30 piezas al mes","40 generaciones de IA","Bandeja y calendario locales"]$$
),
(
  'pro',
  'Pro',
  299,
  $$Para un negocio que publica con frecuencia.$$,
  $${"workspaces":3,"social_accounts":8,"scheduled_posts_month":150,"ai_generations_month":200,"members":5,"leads":300}$$,
  $$["3 espacios","8 cuentas","150 piezas al mes","200 generaciones de IA","Hasta 5 miembros"]$$
),
(
  'agencia',
  'Agencia',
  599,
  $$Para operar varios clientes desde una sola cuenta.$$,
  $${"workspaces":20,"social_accounts":40,"scheduled_posts_month":800,"ai_generations_month":1000,"members":25,"leads":2000}$$,
  $$["20 espacios de clientes","40 cuentas","800 piezas al mes","1000 generaciones de IA","Hasta 25 miembros"]$$
)
on conflict (id) do nothing;

create table if not exists workspaces (
  id text primary key,
  name text not null,
  slug text not null unique,
  owner_user_id text not null,
  plan_id text not null references plans (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspaces_owner_idx on workspaces (owner_user_id);
create table if not exists workspace_bootstraps (
  user_id text primary key,
  workspace_id text not null
);

create table if not exists workspace_members (
  workspace_id text not null references workspaces (id) on delete cascade,
  user_id text not null,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists workspace_members_user_idx on workspace_members (user_id);

create table if not exists workspace_invites (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'editor', 'viewer')),
  invited_by text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

create table if not exists platform_admins (
  user_id text primary key,
  claimed_at timestamptz not null default now()
);

create table if not exists social_accounts (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'tiktok')),
  handle text not null,
  display_name text not null,
  status text not null default 'pending_oauth' check (status in ('pending_oauth')),
  created_by text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, platform, handle)
);
create index if not exists social_accounts_ws_idx on social_accounts (workspace_id);

create table if not exists posts (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  social_account_id text references social_accounts (id) on delete set null,
  platform text not null check (platform in ('instagram', 'tiktok', 'both')),
  title text not null,
  caption text not null default '',
  hashtags text not null default '',
  script text not null default '',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'blocked', 'cancelled')),
  scheduled_at timestamptz,
  failure_reason text,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_ws_idx on posts (workspace_id, scheduled_at);

create table if not exists comments (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  social_account_id text references social_accounts (id) on delete set null,
  author_handle text not null,
  body text not null,
  status text not null default 'open' check (status in ('open', 'replied', 'archived')),
  suggested_reply text,
  reply_text text,
  source text not null default 'manual',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists comments_ws_idx on comments (workspace_id, created_at desc);

create table if not exists messages (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'tiktok')),
  counterpart text not null,
  body text not null,
  direction text not null check (direction in ('in', 'out')),
  source text not null default 'manual',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_ws_idx on messages (workspace_id, created_at desc);

create table if not exists leads (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  name text not null,
  handle text not null default '',
  platform text not null check (platform in ('instagram', 'tiktok', 'otro')),
  stage text not null default 'nuevo' check (stage in ('nuevo', 'contacto', 'propuesta', 'ganado', 'perdido')),
  notes text not null default '',
  value_mxn integer not null default 0,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists leads_ws_idx on leads (workspace_id, stage);

create table if not exists notifications (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  user_id text not null,
  title text not null,
  body text not null,
  kind text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

create table if not exists activity_log (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  actor_user_id text not null,
  action text not null,
  entity text not null,
  entity_id text,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists activity_ws_idx on activity_log (workspace_id, created_at desc);

create table if not exists ai_generations (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  user_id text not null,
  kind text not null,
  prompt text not null,
  output text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_ws_idx on ai_generations (workspace_id, created_at desc);

create table if not exists subscriptions (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  plan_id text not null references plans (id),
  status text not null check (status in ('solicitud', 'asignado')),
  note text not null default '',
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists metric_snapshots (
  id text primary key,
  workspace_id text not null references workspaces (id) on delete cascade,
  social_account_id text references social_accounts (id) on delete set null,
  captured_on date not null,
  followers integer not null,
  note text not null default '',
  source text not null default 'manual' check (source in ('manual')),
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists metrics_ws_idx on metric_snapshots (workspace_id, captured_on);

create table if not exists plan_changes (
  id text primary key,
  actor_user_id text not null,
  plan_id text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
