-- GLOBORA public video bucket with authenticated, owner-scoped uploads.
-- Uploads use short-lived signed upload tokens created after Supabase user verification.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'globora-videos',
  'globora-videos',
  true,
  104857600,
  array['video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "GLOBORA users upload videos to own folder" on storage.objects;
create policy "GLOBORA users upload videos to own folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'globora-videos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "GLOBORA users delete own videos" on storage.objects;
create policy "GLOBORA users delete own videos"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'globora-videos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
