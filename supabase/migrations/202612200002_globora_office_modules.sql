-- Extend GLOBORA Office cloud storage to the next workspace modules.
alter table public.globora_office_files
  drop constraint if exists globora_office_files_module_check;

alter table public.globora_office_files
  add constraint globora_office_files_module_check
  check (module in ('Sheets', 'Writer', 'Slides', 'Database', 'Accounting', 'Forms'));
