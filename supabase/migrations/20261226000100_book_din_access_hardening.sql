-- Restore authenticated access where RLS policies already define row ownership.
-- Keep Book and Din schemas separated and never grant anon access.
grant usage on schema globorabook to authenticated;
grant usage on schema globoradin to authenticated;

grant select, insert, update on table globorabook.profiles to authenticated;
grant select on table globorabook.creator_payout_allocations to authenticated;
grant select, insert, update on table globoradin.profiles to authenticated;

-- Trigger-only SECURITY DEFINER functions must not be callable as PostgREST RPCs.
revoke all on function globorabook.log_book_account_created() from public, anon, authenticated;
revoke all on function globorabook.log_book_activity() from public, anon, authenticated;
revoke all on function globorabook.notify_follow_request() from public, anon, authenticated;
revoke all on function globorabook.notify_new_message() from public, anon, authenticated;
revoke all on function globorabook.notify_post_activity() from public, anon, authenticated;

-- Explicitly document the only app-facing privileged routines.
revoke all on function globorabook.start_conversation(uuid) from public, anon;
grant execute on function globorabook.start_conversation(uuid) to authenticated;
revoke all on function globoradin.request_payout(numeric, text) from public, anon;
grant execute on function globoradin.request_payout(numeric, text) to authenticated;
