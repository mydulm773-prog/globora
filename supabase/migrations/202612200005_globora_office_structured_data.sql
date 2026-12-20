-- GLOBORA Office structured data foundation.
-- Apply through a reviewed Supabase migration workflow; this file is not auto-applied.
create table if not exists public.globora_office_form_responses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  form_module_id text not null,
  form_name text not null default 'Untitled form',
  answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint globora_form_answers_object check (jsonb_typeof(answers) = 'object')
);
create index if not exists globora_office_form_responses_owner_time_idx
  on public.globora_office_form_responses(user_id, submitted_at desc);

create table if not exists public.globora_office_database_tables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  table_name text not null,
  schema_json jsonb not null default '{"columns":[{"name":"name","type":"text"}]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint globora_office_db_schema_object check (jsonb_typeof(schema_json) = 'object'),
  constraint globora_office_db_table_name_nonempty check (length(trim(table_name)) between 1 and 100),
  unique(user_id, table_name)
);
create table if not exists public.globora_office_database_rows (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.globora_office_database_tables(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  row_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint globora_office_db_row_object check (jsonb_typeof(row_data) = 'object')
);
create index if not exists globora_office_database_rows_owner_table_idx
  on public.globora_office_database_rows(user_id, table_id, created_at desc);

create table if not exists public.globora_office_accounting_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_date date not null default current_date,
  description text not null default '',
  account_name text not null default 'General',
  transaction_type text not null check (transaction_type in ('income','expense','transfer')),
  amount numeric(18,2) not null check (amount >= 0),
  currency char(3) not null default 'BDT',
  reference text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists globora_office_accounting_owner_date_idx
  on public.globora_office_accounting_transactions(user_id, transaction_date desc);

create table if not exists public.globora_office_calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  timezone text not null default 'Asia/Dhaka',
  location text,
  recurrence_rule text,
  reminder_minutes integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint globora_office_event_time_check check (ends_at is null or ends_at >= starts_at)
);
create index if not exists globora_office_calendar_owner_start_idx
  on public.globora_office_calendar_events(user_id, starts_at);

create table if not exists public.globora_office_mail_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder text not null default 'drafts' check (folder in ('inbox','sent','drafts','archive','trash')),
  from_address text,
  to_addresses text[] not null default '{}',
  cc_addresses text[] not null default '{}',
  subject text not null default '',
  body_text text not null default '',
  provider_message_id text,
  delivery_status text not null default 'draft' check (delivery_status in ('draft','queued','sent','failed','received')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists globora_office_mail_owner_folder_time_idx
  on public.globora_office_mail_messages(user_id, folder, created_at desc);

alter table public.globora_office_form_responses enable row level security;
alter table public.globora_office_database_tables enable row level security;
alter table public.globora_office_database_rows enable row level security;
alter table public.globora_office_accounting_transactions enable row level security;
alter table public.globora_office_calendar_events enable row level security;
alter table public.globora_office_mail_messages enable row level security;

drop policy if exists "Users manage own Office form responses" on public.globora_office_form_responses;
create policy "Users manage own Office form responses" on public.globora_office_form_responses
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own Office database tables" on public.globora_office_database_tables;
create policy "Users manage own Office database tables" on public.globora_office_database_tables
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own Office database rows" on public.globora_office_database_rows;
create policy "Users manage own Office database rows" on public.globora_office_database_rows
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own Office accounting" on public.globora_office_accounting_transactions;
create policy "Users manage own Office accounting" on public.globora_office_accounting_transactions
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own Office calendar" on public.globora_office_calendar_events;
create policy "Users manage own Office calendar" on public.globora_office_calendar_events
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own Office mail" on public.globora_office_mail_messages;
create policy "Users manage own Office mail" on public.globora_office_mail_messages
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.globora_office_form_responses to authenticated;
grant select, insert, update, delete on public.globora_office_database_tables to authenticated;
grant select, insert, update, delete on public.globora_office_database_rows to authenticated;
grant select, insert, update, delete on public.globora_office_accounting_transactions to authenticated;
grant select, insert, update, delete on public.globora_office_calendar_events to authenticated;
grant select, insert, update, delete on public.globora_office_mail_messages to authenticated;
