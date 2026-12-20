-- Ensure every Office database row belongs to the same user as its parent table.
alter table public.globora_office_database_tables
  add constraint globora_office_database_tables_id_user_unique unique (id, user_id);

alter table public.globora_office_database_rows
  add constraint globora_office_database_rows_table_owner_fkey
  foreign key (table_id, user_id)
  references public.globora_office_database_tables (id, user_id)
  on delete cascade;

drop policy if exists "Users manage own Office database rows" on public.globora_office_database_rows;
create policy "Users manage own Office database rows"
  on public.globora_office_database_rows
  for all to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.globora_office_database_tables t
      where t.id = table_id and t.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.globora_office_database_tables t
      where t.id = table_id and t.user_id = (select auth.uid())
    )
  );
