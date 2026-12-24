create table if not exists globorabook.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_notifications boolean not null default true,
  follow_notifications boolean not null default true,
  message_notifications boolean not null default true,
  activity_notifications boolean not null default true,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  language text not null default 'en' check (language in ('en','bn')),
  updated_at timestamptz not null default now()
);
alter table globorabook.user_settings enable row level security;
drop policy if exists book_user_settings_owner_all on globorabook.user_settings;
create policy book_user_settings_owner_all on globorabook.user_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
grant select, insert, update, delete on globorabook.user_settings to authenticated;
