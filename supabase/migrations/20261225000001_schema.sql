-- Content Production OS: schema.
-- Every business table carries agency_id. Foreign keys are composite (agency_id, x_id) so a row can never
-- point at another agency's record, even if application code has a bug.

create extension if not exists pgcrypto;

-- ───────────────────────── workspace ─────────────────────────
create table agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  sender_name text,
  sender_email text,
  cal_link text,
  payment_terms_days int not null default 7 check (payment_terms_days between 0 and 90),
  contract_template text,
  welcome_message text,
  webhook_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

create table members (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  user_id uuid references auth.users on delete cascade,
  email text not null check (email = lower(email)),
  name text not null default '',
  role text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  unique (agency_id, email),
  unique (agency_id, user_id),
  unique (agency_id, id)
);
create index on members (user_id);
create index on members (email) where user_id is null;

-- API keys, encrypted by the app (AES-256-GCM). Never readable through the API.
create table integrations (
  agency_id uuid not null references agencies on delete cascade,
  provider text not null check (provider in ('stripe','documenso','cal','slack','resend')),
  secret text not null,
  public_info jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (agency_id, provider)
);

-- ───────────────────────── sales ─────────────────────────
create table packages (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  name text not null default 'New package',
  monthly_retainer_cents int not null default 0 check (monthly_retainer_cents >= 0),
  posts_per_month int not null default 0 check (posts_per_month >= 0),
  max_revisions int not null default 1 check (max_revisions >= 0),
  platforms_count int not null default 1 check (platforms_count >= 0),
  description text,
  created_at timestamptz not null default now(),
  unique (agency_id, id)
);

-- One record from first contact to active client.
create table clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  name text not null default 'New lead',
  stage text not null default 'Lead Captured' check (stage in
    ('Lead Captured','Call Booked','Qualified','Contract Sent','Contract Signed','Invoice Sent',
     'Paid - Onboarding','Closed - Active Client','Lost','Inactive')),
  contact_name text,
  email text check (email = lower(email)),
  owner_id uuid,
  source text,
  challenge text,
  notes text,
  -- package terms are copied from the package so a later price change never alters a signed deal
  package_id uuid,
  monthly_retainer_cents int check (monthly_retainer_cents >= 0),
  posts_per_month int check (posts_per_month >= 0),
  max_revisions int check (max_revisions >= 0),
  platforms_count int check (platforms_count >= 0),
  start_date date,
  billing_day int check (billing_day between 1 and 28),
  -- billing
  billing_email text,
  legal_name text,
  country text,
  stripe_customer_id text,
  stripe_schedule_id text,
  slack_channel_id text,
  slack_channel_name text,
  -- brand (filled by the onboarding form)
  website text,
  handles text,
  platforms text[] not null default '{}',
  target_audience text,
  brand_voice text,
  content_pillars text,
  topics_to_avoid text,
  competitors text,
  posting_times text,
  assets_location text,
  more_details text,
  -- dates
  first_meeting_at timestamptz,
  contract_sent_at timestamptz,
  contract_signed_at timestamptz,
  invoice_sent_at timestamptz,
  invoice_paid_at timestamptz,
  onboarding_sent_at timestamptz,
  onboarding_filled_at timestamptz,
  closed_at timestamptz,
  onboarding_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  foreign key (agency_id, package_id) references packages (agency_id, id) on delete set null (package_id),
  foreign key (agency_id, owner_id) references members (agency_id, id) on delete set null (owner_id)
);
create index on clients (agency_id, stage);
create index on clients (agency_id, email);
create unique index on clients (agency_id, stripe_customer_id) where stripe_customer_id is not null;

create table meetings (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  name text not null default 'New meeting',
  type text not null default 'Discovery Call' check (type in ('Discovery Call','Onboarding Kickoff','Monthly Review','Other')),
  status text not null default 'Scheduled' check (status in ('Scheduled','Done','Cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  call_url text,
  notes text,
  cal_uid text,
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  unique (agency_id, cal_uid),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade
);
create index on meetings (agency_id, client_id);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid not null,
  name text not null,
  status text not null default 'Preparing' check (status in ('Preparing','Sent','Signed','Declined','Cancelled')),
  -- the exact terms the client signs
  monthly_retainer_cents int not null check (monthly_retainer_cents > 0),
  terms jsonb not null default '{}',
  provider text,
  document_id text,
  signing_url text,
  sandbox_token text unique,
  signer_name text,
  sent_at timestamptz,
  signed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade
);
create index on contracts (agency_id, client_id);
-- one open contract per client: a double click cannot send two
create unique index one_open_contract on contracts (client_id) where status in ('Preparing','Sent');

-- ───────────────────────── onboarding ─────────────────────────
create table onboarding_submissions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid not null unique,
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade
);

-- ───────────────────────── fulfillment ─────────────────────────
create table content_items (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  title text not null default 'New content',
  status text not null default 'Idea' check (status in
    ('Idea','In Production','Revisions','Ready for Client Review','Client Approved','Scheduled','Published','Declined')),
  assignee_id uuid,
  platforms text[] not null default '{}',
  format text check (format in ('Reel','Carousel','Static Post','Story','Video','Article')),
  description text,
  caption text,
  internal_notes text,
  publish_date date,
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade,
  foreign key (agency_id, assignee_id) references members (agency_id, id) on delete set null (assignee_id)
);
create index on content_items (agency_id, status);
create index on content_items (agency_id, client_id);

create table content_reviews (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  content_id uuid not null,
  decision text not null check (decision in ('approved','changes_requested')),
  feedback text,
  reviewer_email text not null,
  created_at timestamptz not null default now(),
  foreign key (agency_id, content_id) references content_items (agency_id, id) on delete cascade
);
create index on content_reviews (content_id);

create table posts (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  content_id uuid,
  name text not null default 'New post',
  platform text not null default 'Instagram' check (platform in ('Instagram','TikTok','LinkedIn','YouTube','Facebook','X')),
  status text not null default 'Scheduled' check (status in ('Scheduled','Published')),
  publish_date date,
  url text,
  impressions int not null default 0 check (impressions >= 0),
  reach int not null default 0 check (reach >= 0),
  likes int not null default 0 check (likes >= 0),
  comments int not null default 0 check (comments >= 0),
  shares int not null default 0 check (shares >= 0),
  saves int not null default 0 check (saves >= 0),
  clicks int not null default 0 check (clicks >= 0),
  created_at timestamptz not null default now(),
  unique (agency_id, id),
  unique (content_id, platform),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade,
  foreign key (agency_id, content_id) references content_items (agency_id, id) on delete cascade
);
create index on posts (agency_id, client_id);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  content_id uuid,
  assignee_id uuid,
  name text not null default 'New task',
  status text not null default 'Not started' check (status in ('Not started','In progress','Done')),
  priority text not null default 'Medium' check (priority in ('Low','Medium','High')),
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade,
  foreign key (agency_id, content_id) references content_items (agency_id, id) on delete cascade,
  foreign key (agency_id, assignee_id) references members (agency_id, id) on delete set null (assignee_id)
);
create index on tasks (agency_id, status);

create table sops (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  name text not null default 'New SOP',
  department text check (department in ('Sales','Onboarding','Fulfillment','Finance','Maintenance')),
  purpose text,
  body text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- ───────────────────────── finances ─────────────────────────
create table invoices (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  contract_id uuid,
  name text not null default 'Invoice',
  kind text not null default 'manual' check (kind in ('first','recurring','manual')),
  status text not null default 'Preparing' check (status in ('Preparing','Sent','Paid','Overdue','Void')),
  amount_cents int not null default 0 check (amount_cents >= 0),
  issued_on date not null default current_date,
  due_on date,
  paid_at timestamptz,
  email text,
  provider text,
  stripe_invoice_id text,
  hosted_url text,
  pdf_url text,
  sandbox_token text unique,
  created_at timestamptz not null default now(),
  unique (agency_id, stripe_invoice_id),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete set null (client_id),
  foreign key (agency_id, contract_id) references contracts (agency_id, id) on delete set null (contract_id)
);
create index on invoices (agency_id, status);
create index on invoices (agency_id, client_id);
-- a contract is billed for its first month exactly once, however often the event is retried
create unique index one_first_invoice on invoices (contract_id) where kind = 'first';

create table expenses (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid,
  name text not null default 'New expense',
  spent_on date not null default current_date,
  amount_cents int not null default 0 check (amount_cents >= 0),
  receipt_path text,
  created_at timestamptz not null default now(),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete set null (client_id)
);
create index on expenses (agency_id, spent_on);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  name text not null default 'New subscription',
  active boolean not null default true,
  billing text not null default 'months' check (billing in ('months','years')),
  billing_interval int not null default 1 check (billing_interval > 0),
  cost_cents int not null default 0 check (cost_cents >= 0),
  renewal_date date,
  created_at timestamptz not null default now()
);

-- ───────────────────────── files ─────────────────────────
create table files (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  content_id uuid not null,
  path text not null unique,
  name text not null,
  mime text,
  size bigint,
  created_at timestamptz not null default now(),
  check (path like agency_id::text || '/content/%'),
  foreign key (agency_id, content_id) references content_items (agency_id, id) on delete cascade
);
create index on files (content_id);

-- ───────────────────────── client portal ─────────────────────────
create table client_users (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid not null,
  user_id uuid references auth.users on delete cascade,
  email text not null check (email = lower(email)),
  created_at timestamptz not null default now(),
  unique (client_id, email),
  foreign key (agency_id, client_id) references clients (agency_id, id) on delete cascade
);
create index on client_users (user_id);
create index on client_users (email);

-- ───────────────────────── automation ─────────────────────────
-- Transactional outbox: triggers write events in the same transaction as the change that caused them.
create table events (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  client_id uuid references clients on delete set null,
  entity_id uuid,
  type text not null,
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending','running','done','failed')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_until timestamptz,
  error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index on events (next_attempt_at) where status in ('pending','running');
create index on events (agency_id, created_at desc);
create index on events (client_id, created_at desc);

-- One row per finished handler, so a retry only repeats the steps that failed.
create table event_runs (
  event_id uuid not null references events on delete cascade,
  handler text not null,
  result text,
  finished_at timestamptz not null default now(),
  primary key (event_id, handler)
);

create table webhook_endpoints (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  url text not null,
  event_types text[] not null default '{}',   -- empty = every event
  secret text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on webhook_endpoints (agency_id);

create table webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies on delete cascade,
  endpoint_id uuid not null references webhook_endpoints on delete cascade,
  event_id uuid not null references events on delete cascade,
  response_status int,
  error text,
  delivered_at timestamptz,
  attempts int not null default 0,
  unique (endpoint_id, event_id)
);

create table email_log (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid references agencies on delete cascade,
  client_id uuid references clients on delete set null,
  kind text not null,
  to_email text not null,
  subject text not null,
  provider text not null,
  dedupe_key text unique,
  created_at timestamptz not null default now()
);
create index on email_log (agency_id, created_at desc);
