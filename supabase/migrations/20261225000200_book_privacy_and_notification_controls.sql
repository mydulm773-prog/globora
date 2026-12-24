create table if not exists globorabook.account_deletion_requests (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','approved','rejected','completed','cancelled')),
 confirmation_text text not null check(confirmation_text='DELETE MY GLOBORA BOOK ACCOUNT'),
 reviewed_at timestamptz, completed_at timestamptz
);
alter table globorabook.account_deletion_requests enable row level security;
drop policy if exists book_delete_request_owner_select on globorabook.account_deletion_requests;
create policy book_delete_request_owner_select on globorabook.account_deletion_requests for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists book_delete_request_owner_insert on globorabook.account_deletion_requests;
create policy book_delete_request_owner_insert on globorabook.account_deletion_requests for insert to authenticated with check(user_id=(select auth.uid()) and status='pending');
drop policy if exists book_delete_request_owner_cancel on globorabook.account_deletion_requests;
create policy book_delete_request_owner_cancel on globorabook.account_deletion_requests for update to authenticated using(user_id=(select auth.uid()) and status='pending') with check(user_id=(select auth.uid()) and status='cancelled');
grant select,insert,update on globorabook.account_deletion_requests to authenticated;

create or replace function globorabook.notify_follow_request()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_enabled boolean;
begin
 if tg_op='INSERT' and new.status='pending' then
  select coalesce(s.follow_notifications,true) into v_enabled from globorabook.user_settings s where s.user_id=new.target_id;
  if coalesce(v_enabled,true) then insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id) values(new.target_id,new.requester_id,'follow_request','follow_request',new.id); end if;
 elsif tg_op='UPDATE' and old.status='pending' and new.status='accepted' then
  select coalesce(s.follow_notifications,true) into v_enabled from globorabook.user_settings s where s.user_id=new.requester_id;
  if coalesce(v_enabled,true) then insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id) values(new.requester_id,new.target_id,'follow_accepted','follow_request',new.id); end if;
 end if; return new;
end; $$;
create or replace function globorabook.notify_new_message()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_recipient uuid; v_enabled boolean;
begin
 select case when c.user_a=new.sender_id then c.user_b else c.user_a end into v_recipient from globorabook.conversations c where c.id=new.conversation_id;
 if v_recipient is not null then
  select coalesce(s.message_notifications,true) into v_enabled from globorabook.user_settings s where s.user_id=v_recipient;
  if coalesce(v_enabled,true) then insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id) values(v_recipient,new.sender_id,'message','conversation',new.conversation_id); end if;
 end if; return new;
end; $$;
create or replace function globorabook.notify_post_activity()
returns trigger language plpgsql security definer set search_path to '' as $$
declare v_owner uuid; v_enabled boolean;
begin
 if tg_table_name='post_likes' then
  select author_id into v_owner from globorabook.posts where id=new.post_id;
  if v_owner is not null and v_owner<>new.user_id then
   select coalesce(s.activity_notifications,true) into v_enabled from globorabook.user_settings s where s.user_id=v_owner;
   if coalesce(v_enabled,true) then insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id) values(v_owner,new.user_id,'post_like','post',new.post_id); end if;
  end if;
 elsif tg_table_name='post_comments' then
  select author_id into v_owner from globorabook.posts where id=new.post_id;
  if v_owner is not null and v_owner<>new.author_id then
   select coalesce(s.activity_notifications,true) into v_enabled from globorabook.user_settings s where s.user_id=v_owner;
   if coalesce(v_enabled,true) then insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload) values(v_owner,new.author_id,'post_comment','post',new.post_id,jsonb_build_object('comment_id',new.id)); end if;
  end if;
 end if; return new;
end; $$;