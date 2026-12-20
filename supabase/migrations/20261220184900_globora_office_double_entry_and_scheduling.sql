-- Source-controlled migration for the GLOBORA Office journal, scheduled backup and reminder queue.
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.globora_office_accounts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  account_code text not null, account_name text not null,
  account_type text not null check(account_type in ('asset','liability','equity','revenue','expense')),
  currency char(3) not null default 'BDT' check(currency ~ '^[A-Z]{3}$'), is_active boolean not null default true,
  created_at timestamptz not null default now(), unique(user_id,account_code), unique(id,user_id)
);
create table if not exists public.globora_office_journal_entries (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null default current_date, description text not null, reference text,
  status text not null default 'draft' check(status in ('draft','posted')), created_at timestamptz not null default now(),
  unique(id,user_id)
);
create table if not exists public.globora_office_journal_lines (
  id uuid primary key default gen_random_uuid(), entry_id uuid not null, user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null, currency char(3) not null check(currency ~ '^[A-Z]{3}$'),
  debit numeric(18,2) not null default 0 check(debit>=0), credit numeric(18,2) not null default 0 check(credit>=0),
  created_at timestamptz not null default now(),
  constraint globora_office_journal_one_side check((debit>0 and credit=0) or (credit>0 and debit=0)),
  foreign key(entry_id,user_id) references public.globora_office_journal_entries(id,user_id) on delete cascade,
  foreign key(account_id,user_id) references public.globora_office_accounts(id,user_id)
);
create index if not exists globora_office_journal_owner_date_idx on public.globora_office_journal_entries(user_id,entry_date desc);
create index if not exists globora_office_journal_lines_entry_idx on public.globora_office_journal_lines(entry_id,user_id);
alter table public.globora_office_accounts enable row level security;
alter table public.globora_office_journal_entries enable row level security;
alter table public.globora_office_journal_lines enable row level security;
drop policy if exists "Users manage own Office accounts" on public.globora_office_accounts;
create policy "Users manage own Office accounts" on public.globora_office_accounts for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
drop policy if exists "Users read own Office journal entries" on public.globora_office_journal_entries;
create policy "Users read own Office journal entries" on public.globora_office_journal_entries for select to authenticated using((select auth.uid())=user_id);
drop policy if exists "Users read own Office journal lines" on public.globora_office_journal_lines;
create policy "Users read own Office journal lines" on public.globora_office_journal_lines for select to authenticated using((select auth.uid())=user_id);
grant select,insert,update,delete on public.globora_office_accounts to authenticated;
grant select on public.globora_office_journal_entries,public.globora_office_journal_lines to authenticated;

create or replace function public.globora_office_post_journal_entry(p_entry_date date,p_description text,p_reference text,p_lines jsonb)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_uid uuid:=auth.uid(); v_entry uuid; v_line jsonb; v_account uuid; v_currency char(3); v_debit numeric(18,2); v_credit numeric(18,2);
begin
 if v_uid is null then raise exception 'Authentication required'; end if;
 if length(trim(coalesce(p_description,'')))=0 then raise exception 'Description is required'; end if;
 if jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<2 then raise exception 'At least two journal lines required'; end if;
 if exists(select 1 from (select upper(x->>'currency') c,sum(coalesce((x->>'debit')::numeric,0)) d,sum(coalesce((x->>'credit')::numeric,0)) cr from jsonb_array_elements(p_lines) x group by upper(x->>'currency')) q where d<=0 or d<>cr) then raise exception 'Debits and credits must balance by currency'; end if;
 insert into public.globora_office_journal_entries(user_id,entry_date,description,reference,status) values(v_uid,coalesce(p_entry_date,current_date),trim(p_description),nullif(trim(coalesce(p_reference,'')),''),'draft') returning id into v_entry;
 for v_line in select value from jsonb_array_elements(p_lines) loop
   v_account:=(v_line->>'account_id')::uuid; v_currency:=upper(v_line->>'currency')::char(3); v_debit:=coalesce((v_line->>'debit')::numeric,0); v_credit:=coalesce((v_line->>'credit')::numeric,0);
   if v_debit<0 or v_credit<0 or ((v_debit>0)::integer+(v_credit>0)::integer)<>1 then raise exception 'Each line must have one positive debit or credit'; end if;
   if not exists(select 1 from public.globora_office_accounts a where a.id=v_account and a.user_id=v_uid and a.is_active and a.currency=v_currency) then raise exception 'Account unavailable or currency mismatch'; end if;
   insert into public.globora_office_journal_lines(entry_id,user_id,account_id,currency,debit,credit) values(v_entry,v_uid,v_account,v_currency,v_debit,v_credit);
 end loop;
 update public.globora_office_journal_entries set status='posted' where id=v_entry and user_id=v_uid;
 return v_entry;
end $$;
revoke all on function public.globora_office_post_journal_entry(date,text,text,jsonb) from public,anon;
grant execute on function public.globora_office_post_journal_entry(date,text,text,jsonb) to authenticated;

create table if not exists public.globora_office_auto_backups(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 snapshot jsonb not null, checksum_sha256 text not null check(checksum_sha256 ~ '^[a-f0-9]{64}$'), created_at timestamptz not null default now()
);
create index if not exists globora_office_auto_backups_owner_time_idx on public.globora_office_auto_backups(user_id,created_at desc);
alter table public.globora_office_auto_backups enable row level security;
drop policy if exists "Users read own Office automatic backups" on public.globora_office_auto_backups;
create policy "Users read own Office automatic backups" on public.globora_office_auto_backups for select to authenticated using((select auth.uid())=user_id);
grant select on public.globora_office_auto_backups to authenticated;

create or replace function public.globora_office_run_daily_backup()
returns integer language plpgsql security definer set search_path=''
as $$
declare u record; snap jsonb; checksum text; n integer:=0;
begin
 for u in select id from auth.users loop
  select jsonb_build_object(
   'app','GLOBORA Office','schemaVersion',2,'userId',u.id,'createdAt',now(),
   'officeFiles',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_files x where x.user_id=u.id),'[]'::jsonb),
   'databaseTables',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_database_tables x where x.user_id=u.id),'[]'::jsonb),
   'databaseRows',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_database_rows x where x.user_id=u.id),'[]'::jsonb),
   'formResponses',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_form_responses x where x.user_id=u.id),'[]'::jsonb),
   'accountingTransactions',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_accounting_transactions x where x.user_id=u.id),'[]'::jsonb),
   'calendarEvents',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_calendar_events x where x.user_id=u.id),'[]'::jsonb),
   'mailMessages',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_mail_messages x where x.user_id=u.id),'[]'::jsonb),
   'accounts',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_accounts x where x.user_id=u.id),'[]'::jsonb),
   'journalEntries',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_journal_entries x where x.user_id=u.id),'[]'::jsonb),
   'journalLines',coalesce((select jsonb_agg(to_jsonb(x)) from public.globora_office_journal_lines x where x.user_id=u.id),'[]'::jsonb)
  ) into snap;
  checksum:=encode(extensions.digest(convert_to(snap::text,'UTF8'),'sha256'),'hex');
  insert into public.globora_office_auto_backups(user_id,snapshot,checksum_sha256) values(u.id,snap,checksum); n:=n+1;
 end loop;
 delete from public.globora_office_auto_backups where created_at<now()-interval '30 days';
 return n;
end $$;
revoke all on function public.globora_office_run_daily_backup() from public,anon,authenticated;

create or replace function public.globora_office_restore_auto_backup(p_backup_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare uid uuid:=auth.uid(); snap jsonb; checksum text; arr jsonb;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 select snapshot,checksum_sha256 into snap,checksum from public.globora_office_auto_backups where id=p_backup_id and user_id=uid for update;
 if not found then raise exception 'Backup not found'; end if;
 if snap->>'userId'<>uid::text or encode(extensions.digest(convert_to(snap::text,'UTF8'),'sha256'),'hex')<>checksum then raise exception 'Backup owner or checksum verification failed'; end if;
 for arr in select value from jsonb_each(snap) where jsonb_typeof(value)='array' loop
  if exists(select 1 from jsonb_array_elements(arr) as x(item) where x.item->>'user_id' is not null and (x.item->>'user_id')::uuid<>uid) then raise exception 'Backup contains another owner data'; end if;
 end loop;
 delete from public.globora_office_journal_lines where user_id=uid;
 delete from public.globora_office_journal_entries where user_id=uid;
 delete from public.globora_office_accounts where user_id=uid;
 delete from public.globora_office_database_rows where user_id=uid;
 delete from public.globora_office_database_tables where user_id=uid;
 delete from public.globora_office_form_responses where user_id=uid;
 delete from public.globora_office_accounting_transactions where user_id=uid;
 delete from public.globora_office_calendar_events where user_id=uid;
 delete from public.globora_office_mail_messages where user_id=uid;
 delete from public.globora_office_files where user_id=uid;
 insert into public.globora_office_files select * from jsonb_populate_recordset(null::public.globora_office_files,coalesce(snap->'officeFiles','[]'::jsonb));
 insert into public.globora_office_database_tables select * from jsonb_populate_recordset(null::public.globora_office_database_tables,coalesce(snap->'databaseTables','[]'::jsonb));
 insert into public.globora_office_database_rows select * from jsonb_populate_recordset(null::public.globora_office_database_rows,coalesce(snap->'databaseRows','[]'::jsonb));
 insert into public.globora_office_form_responses select * from jsonb_populate_recordset(null::public.globora_office_form_responses,coalesce(snap->'formResponses','[]'::jsonb));
 insert into public.globora_office_accounting_transactions select * from jsonb_populate_recordset(null::public.globora_office_accounting_transactions,coalesce(snap->'accountingTransactions','[]'::jsonb));
 insert into public.globora_office_calendar_events select * from jsonb_populate_recordset(null::public.globora_office_calendar_events,coalesce(snap->'calendarEvents','[]'::jsonb));
 insert into public.globora_office_mail_messages select * from jsonb_populate_recordset(null::public.globora_office_mail_messages,coalesce(snap->'mailMessages','[]'::jsonb));
 insert into public.globora_office_accounts select * from jsonb_populate_recordset(null::public.globora_office_accounts,coalesce(snap->'accounts','[]'::jsonb));
 insert into public.globora_office_journal_entries select * from jsonb_populate_recordset(null::public.globora_office_journal_entries,coalesce(snap->'journalEntries','[]'::jsonb));
 insert into public.globora_office_journal_lines select * from jsonb_populate_recordset(null::public.globora_office_journal_lines,coalesce(snap->'journalLines','[]'::jsonb));
end $$;
revoke all on function public.globora_office_restore_auto_backup(uuid) from public,anon;
grant execute on function public.globora_office_restore_auto_backup(uuid) to authenticated;

create table if not exists public.globora_office_notifications(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 event_id uuid not null references public.globora_office_calendar_events(id) on delete cascade,
 notification_type text not null default 'calendar_reminder', title text not null, body text not null default '',
 scheduled_for timestamptz not null, created_at timestamptz not null default now(), read_at timestamptz,
 unique(event_id,scheduled_for)
);
create index if not exists globora_office_notifications_owner_time_idx on public.globora_office_notifications(user_id,created_at desc);
alter table public.globora_office_notifications enable row level security;
drop policy if exists "Users manage own Office notifications" on public.globora_office_notifications;
create policy "Users manage own Office notifications" on public.globora_office_notifications for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
grant select,update on public.globora_office_notifications to authenticated;
create or replace function public.globora_office_queue_calendar_reminders()
returns integer language plpgsql security definer set search_path=''
as $$
declare n integer;
begin
 insert into public.globora_office_notifications(user_id,event_id,title,body,scheduled_for)
 select e.user_id,e.id,e.title,e.description,e.starts_at-make_interval(mins=>e.reminder_minutes)
 from public.globora_office_calendar_events e where e.reminder_minutes is not null and e.reminder_minutes>=0
 and e.starts_at>now() and e.starts_at-make_interval(mins=>e.reminder_minutes)<=now()
 on conflict(event_id,scheduled_for) do nothing;
 get diagnostics n=row_count; return n;
end $$;
revoke all on function public.globora_office_queue_calendar_reminders() from public,anon,authenticated;
select cron.unschedule(jobid) from cron.job where jobname in ('globora-office-daily-backup','globora-office-calendar-reminders');
select cron.schedule('globora-office-daily-backup','0 20 * * *',$$select public.globora_office_run_daily_backup();$$);
select cron.schedule('globora-office-calendar-reminders','* * * * *',$$select public.globora_office_queue_calendar_reminders();$$);
