-- Make Resend inbound webhook retries idempotent per mailbox owner.
-- NULL provider IDs remain allowed for locally saved drafts.
create unique index if not exists globora_office_mail_user_provider_message_uidx
  on public.globora_office_mail_messages (user_id, provider_message_id);
