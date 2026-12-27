-- Extend scheduled structured Office snapshots and add atomic restore.
create or replace function public.globora_office_run_daily_backup()
returns integer language plpgsql security definer set search_path = ''
as $$
declare u record; v_snapshot jsonb; v_count integer := 0; v_checksum text;
begin
  for u in select id from auth.users loop
    select jsonb_build_object(
      'app','GLOBORA Office','schemaVersion',2,'userId',u.id,'createdAt',now(),
      'officeFiles',coalesce((select jsonb_agg(to_jsonb(f)) from public.globora_office_files f where f.user_id=u.id),'[]'::jsonb),
      'databaseTables',coalesce((select jsonb_agg(to_jsonb(t)) from public.globora_office_database_tables t where t.user_id=u.id),'[]'::jsonb),
      'databaseRows',coalesce((select jsonb_agg(to_jsonb(r)) from public.globora_office_database_rows r where r.user_id=u.id),'[]'::jsonb),
      'formResponses',coalesce((select jsonb_agg(to_jsonb(f)) from public.globora_office_form_responses f where f.user_id=u.id),'[]'::jsonb),
      'accountingTransactions',coalesce((select jsonb_agg(to_jsonb(a)) from public.globora_office_accounting_transactions a where a.user_id=u.id),'[]'::jsonb),
      'calendarEvents',coalesce((select jsonb_agg(to_jsonb(c)) from public.globora_office_calendar_events c where c.user_id=u.id),'[]'::jsonb),
      'mailMessages',coalesce((select jsonb_agg(to_jsonb(m)) from public.globora_office_mail_messages m where m.user_id=u.id),'[]'::jsonb),
      'accounts',coalesce((select jsonb_agg(to_jsonb(a)) from public.globora_office_accounts a where a.user_id=u.id),'[]'::jsonb),
      'journalEntries',coalesce((select jsonb_agg(to_jsonb(e)) from public.globora_office_journal_entries e where e.user_id=u.id),'[]'::jsonb),
      'journalLines',coalesce((select jsonb_agg(to_jsonb(l)) from public.globora_office_journal_lines l where l.user_id=u.id),'[]'::jsonb)
    ) into v_snapshot;
    v_checksum := encode(extensions.digest(convert_to(v_snapshot::text,'UTF8'),'sha256'),'hex');
    insert into public.globora_office_auto_backups(user_id,snapshot,checksum_sha256) values(u.id,v_snapshot,v_checksum);
    v_count := v_count + 1;
  end loop;
  delete from public.globora_office_auto_backups where created_at < now() - interval '30 days';
  return v_count;
end $$;
revoke all on function public.globora_office_run_daily_backup() from public, anon, authenticated;

create or replace function public.globora_office_restore_auto_backup(p_backup_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_snapshot jsonb;
  v_checksum text;
  v_array jsonb;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select snapshot,checksum_sha256 into v_snapshot,v_checksum
    from public.globora_office_auto_backups
    where id=p_backup_id and user_id=v_uid for update;
  if not found then raise exception 'Backup not found for this account'; end if;
  if v_snapshot->>'userId' <> v_uid::text then raise exception 'Backup owner mismatch'; end if;
  if encode(extensions.digest(convert_to(v_snapshot::text,'UTF8'),'sha256'),'hex') <> v_checksum then
    raise exception 'Backup checksum verification failed';
  end if;

  for v_array in select value from jsonb_each(v_snapshot) where jsonb_typeof(value)='array' loop
    if exists(select 1 from jsonb_array_elements(v_array) as x(item) where x.item->>'user_id' is not null and (x.item->>'user_id')::uuid <> v_uid) then
      raise exception 'Backup contains records owned by another account';
    end if;
  end loop;

  -- All operations execute in one PostgreSQL transaction. Any error rolls back all changes.
  delete from public.globora_office_journal_lines where user_id=v_uid;
  delete from public.globora_office_journal_entries where user_id=v_uid;
  delete from public.globora_office_accounts where user_id=v_uid;
  delete from public.globora_office_database_rows where user_id=v_uid;
  delete from public.globora_office_database_tables where user_id=v_uid;
  delete from public.globora_office_form_responses where user_id=v_uid;
  delete from public.globora_office_accounting_transactions where user_id=v_uid;
  delete from public.globora_office_calendar_events where user_id=v_uid;
  delete from public.globora_office_mail_messages where user_id=v_uid;
  delete from public.globora_office_files where user_id=v_uid;

  insert into public.globora_office_files select * from jsonb_populate_recordset(null::public.globora_office_files,coalesce(v_snapshot->'officeFiles','[]'::jsonb));
  insert into public.globora_office_database_tables select * from jsonb_populate_recordset(null::public.globora_office_database_tables,coalesce(v_snapshot->'databaseTables','[]'::jsonb));
  insert into public.globora_office_database_rows select * from jsonb_populate_recordset(null::public.globora_office_database_rows,coalesce(v_snapshot->'databaseRows','[]'::jsonb));
  insert into public.globora_office_form_responses select * from jsonb_populate_recordset(null::public.globora_office_form_responses,coalesce(v_snapshot->'formResponses','[]'::jsonb));
  insert into public.globora_office_accounting_transactions select * from jsonb_populate_recordset(null::public.globora_office_accounting_transactions,coalesce(v_snapshot->'accountingTransactions','[]'::jsonb));
  insert into public.globora_office_calendar_events select * from jsonb_populate_recordset(null::public.globora_office_calendar_events,coalesce(v_snapshot->'calendarEvents','[]'::jsonb));
  insert into public.globora_office_mail_messages select * from jsonb_populate_recordset(null::public.globora_office_mail_messages,coalesce(v_snapshot->'mailMessages','[]'::jsonb));
  insert into public.globora_office_accounts select * from jsonb_populate_recordset(null::public.globora_office_accounts,coalesce(v_snapshot->'accounts','[]'::jsonb));
  insert into public.globora_office_journal_entries select * from jsonb_populate_recordset(null::public.globora_office_journal_entries,coalesce(v_snapshot->'journalEntries','[]'::jsonb));
  insert into public.globora_office_journal_lines select * from jsonb_populate_recordset(null::public.globora_office_journal_lines,coalesce(v_snapshot->'journalLines','[]'::jsonb));
end $$;
revoke all on function public.globora_office_restore_auto_backup(uuid) from public, anon;
grant execute on function public.globora_office_restore_auto_backup(uuid) to authenticated;
