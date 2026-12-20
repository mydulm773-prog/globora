-- Allow complete manual Office snapshots to include up to 70 MiB of Drive binaries
-- (base64-expanded JSON archive capped in the client at 100 MiB).
update storage.buckets
set file_size_limit = 125829120,
    allowed_mime_types = array['application/json']::text[]
where id = 'globora-backups';

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'globora-backups' and file_size_limit = 125829120) then
    raise exception 'Could not configure GLOBORA backup bucket size limit';
  end if;
end $$;
