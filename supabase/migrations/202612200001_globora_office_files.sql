create table if not exists public.globora_office_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  module text not null check (module in ('Sheets', 'Writer', 'Slides', 'Database')),
  name text not null default 'Untitled',
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint globora_office_files_user_module_unique unique (user_id, module),
  constraint globora_office_files_content_object check (jsonb_typeof(content) = 'object'),
  constraint globora_office_files_content_size check (octet_length(content::text) <= 2000000),
  constraint globora_office_files_name_length check (char_length(name) between 1 and 160)
);

alter table public.globora_office_files enable row level security;

grant select, insert, update, delete on public.globora_office_files to authenticated;

drop policy if exists "Users can read their own GLOBORA Office files" on public.globora_office_files;
create policy "Users can read their own GLOBORA Office files"
  on public.globora_office_files for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own GLOBORA Office files" on public.globora_office_files;
create policy "Users can create their own GLOBORA Office files"
  on public.globora_office_files for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own GLOBORA Office files" on public.globora_office_files;
create policy "Users can update their own GLOBORA Office files"
  on public.globora_office_files for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own GLOBORA Office files" on public.globora_office_files;
create policy "Users can delete their own GLOBORA Office files"
  on public.globora_office_files for delete to authenticated
  using ((select auth.uid()) = user_id);
