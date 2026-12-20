-- Keep manual restore validation aligned with every module accepted by backup-utils.mjs.
create or replace function public.globora_office_restore_manual_snapshot(p_files jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_files is null or jsonb_typeof(p_files) <> 'array' then
    raise exception 'Snapshot files must be a JSON array';
  end if;
  if jsonb_array_length(p_files) > 10 then
    raise exception 'Snapshot contains too many Office modules';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_files) as item
    where jsonb_typeof(item) <> 'object'
       or coalesce(item->>'module','') not in (
         'Sheets', 'Writer', 'Slides', 'Database', 'Accounting',
         'Forms', 'Calendar', 'PDF Studio', 'File Manager', 'Mail'
       )
       or nullif(item->>'name','') is null
       or length(item->>'name') > 160
       or jsonb_typeof(item->'content') <> 'object'
       or octet_length((item->'content')::text) > 2000000
  ) then
    raise exception 'Snapshot contains an invalid Office module';
  end if;
  if (
    select count(distinct item->>'module')
    from jsonb_array_elements(p_files) as item
  ) <> jsonb_array_length(p_files) then
    raise exception 'Snapshot contains duplicate Office modules';
  end if;

  delete from public.globora_office_files where user_id = v_user_id;

  insert into public.globora_office_files
    (user_id, module, name, content, created_at, updated_at)
  select
    v_user_id,
    item->>'module',
    item->>'name',
    item->'content',
    coalesce((item->>'created_at')::timestamptz, now()),
    now()
  from jsonb_array_elements(p_files) as item;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.globora_office_restore_manual_snapshot(jsonb) from public, anon;
grant execute on function public.globora_office_restore_manual_snapshot(jsonb) to authenticated;
