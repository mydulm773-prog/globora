-- Protect private phone fields and enable realtime delivery for Book messaging.
revoke all on table globorabook.profiles from authenticated;
grant select (user_id, username, display_name, bio, profile_visibility, avatar_path, account_status, created_at, updated_at, first_name, middle_name, last_name)
on table globorabook.profiles to authenticated;
grant update (display_name, bio, profile_visibility, avatar_path, updated_at)
on table globorabook.profiles to authenticated;

revoke all on table globoradin.profiles from authenticated;
grant select (user_id, username, display_name, headline, summary, location_label, visibility, created_at, updated_at, first_name, middle_name, last_name)
on table globoradin.profiles to authenticated;
grant update (display_name, headline, summary, location_label, visibility, updated_at)
on table globoradin.profiles to authenticated;

do $$
begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='globorabook' and tablename='messages') then
  alter publication supabase_realtime add table globorabook.messages;
 end if;
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='globorabook' and tablename='notifications') then
  alter publication supabase_realtime add table globorabook.notifications;
 end if;
end $$;
