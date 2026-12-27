insert into storage.buckets (id, name, public, file_size_limit)
values ('globora-office-drive', 'globora-office-drive', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "GLOBORA Office users read own files" on storage.objects;
create policy "GLOBORA Office users read own files" on storage.objects for select to authenticated
using (bucket_id = 'globora-office-drive' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GLOBORA Office users upload own files" on storage.objects;
create policy "GLOBORA Office users upload own files" on storage.objects for insert to authenticated
with check (bucket_id = 'globora-office-drive' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GLOBORA Office users update own files" on storage.objects;
create policy "GLOBORA Office users update own files" on storage.objects for update to authenticated
using (bucket_id = 'globora-office-drive' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'globora-office-drive' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GLOBORA Office users delete own files" on storage.objects;
create policy "GLOBORA Office users delete own files" on storage.objects for delete to authenticated
using (bucket_id = 'globora-office-drive' and (storage.foldername(name))[1] = (select auth.uid())::text);
