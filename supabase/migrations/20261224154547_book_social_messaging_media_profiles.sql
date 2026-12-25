-- GLOBORA Book social workflows: profiles, notifications, messaging and private media.
create table if not exists globorabook.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  notification_type text not null check (notification_type in ('follow_request','follow_accepted','post_like','post_comment','message')),
  entity_type text, entity_id uuid, payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), read_at timestamptz
);
alter table globorabook.notifications enable row level security;
drop policy if exists book_notifications_read_own on globorabook.notifications;
create policy book_notifications_read_own on globorabook.notifications for select to authenticated using (recipient_id=auth.uid());
drop policy if exists book_notifications_mark_own on globorabook.notifications;
create policy book_notifications_mark_own on globorabook.notifications for update to authenticated using (recipient_id=auth.uid()) with check (recipient_id=auth.uid());
create index if not exists book_notifications_inbox_idx on globorabook.notifications(recipient_id,created_at desc);
grant select on globorabook.notifications to authenticated;
grant update(read_at) on globorabook.notifications to authenticated;

create table if not exists globorabook.conversations (
 id uuid primary key default gen_random_uuid(),
 user_a uuid not null references auth.users(id) on delete cascade,
 user_b uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 constraint book_conversation_distinct_users check(user_a<>user_b),
 constraint book_conversation_sorted_users check(user_a<user_b),
 constraint book_conversation_pair_unique unique(user_a,user_b)
);
create table if not exists globorabook.messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references globorabook.conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null default '' check(char_length(body)<=10000),
 media_path text, created_at timestamptz not null default now(), read_at timestamptz,
 constraint book_message_has_content check(char_length(trim(body))>0 or media_path is not null)
);
alter table globorabook.conversations enable row level security;
alter table globorabook.messages enable row level security;
drop policy if exists book_conversations_participant_select on globorabook.conversations;
create policy book_conversations_participant_select on globorabook.conversations for select to authenticated using(auth.uid() in(user_a,user_b));
drop policy if exists book_messages_participant_select on globorabook.messages;
create policy book_messages_participant_select on globorabook.messages for select to authenticated using(exists(select 1 from globorabook.conversations c where c.id=conversation_id and auth.uid() in(c.user_a,c.user_b)));
drop policy if exists book_messages_sender_insert on globorabook.messages;
create policy book_messages_sender_insert on globorabook.messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from globorabook.conversations c where c.id=conversation_id and auth.uid() in(c.user_a,c.user_b)));
drop policy if exists book_messages_recipient_read on globorabook.messages;
create policy book_messages_recipient_read on globorabook.messages for update to authenticated using(exists(select 1 from globorabook.conversations c where c.id=conversation_id and auth.uid() in(c.user_a,c.user_b) and sender_id<>auth.uid())) with check(read_at is not null and exists(select 1 from globorabook.conversations c where c.id=conversation_id and auth.uid() in(c.user_a,c.user_b) and sender_id<>auth.uid()));
create index if not exists book_messages_conversation_idx on globorabook.messages(conversation_id,created_at desc);
grant select on globorabook.conversations to authenticated;
grant select,insert on globorabook.messages to authenticated;
grant update(read_at) on globorabook.messages to authenticated;

create or replace function globorabook.start_conversation(p_other_user_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_me uuid:=auth.uid(); v_a uuid; v_b uuid; v_id uuid;
begin
 if v_me is null then raise exception 'Authentication required'; end if;
 if p_other_user_id is null or p_other_user_id=v_me then raise exception 'Choose another member'; end if;
 if not exists(select 1 from auth.users u where u.id=p_other_user_id) then raise exception 'Member not found'; end if;
 v_a:=least(v_me,p_other_user_id); v_b:=greatest(v_me,p_other_user_id);
 insert into globorabook.conversations(user_a,user_b) values(v_a,v_b)
 on conflict(user_a,user_b) do update set user_a=excluded.user_a returning id into v_id;
 return v_id;
end; $$;
revoke all on function globorabook.start_conversation(uuid) from public,anon;
grant execute on function globorabook.start_conversation(uuid) to authenticated;

create or replace function globorabook.notify_follow_request()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if tg_op='INSERT' and new.status='pending' then
  insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id)
  values(new.target_id,new.requester_id,'follow_request','follow_request',new.id);
 elsif tg_op='UPDATE' and old.status='pending' and new.status='accepted' then
  insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id)
  values(new.requester_id,new.target_id,'follow_accepted','follow_request',new.id);
 end if;
 return new;
end; $$;
drop trigger if exists book_follow_notifications on globorabook.follow_requests;
create trigger book_follow_notifications after insert or update of status on globorabook.follow_requests for each row execute function globorabook.notify_follow_request();

create or replace function globorabook.notify_post_activity()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_owner uuid;
begin
 if tg_table_name='post_likes' then
  select author_id into v_owner from globorabook.posts where id=new.post_id;
  if v_owner is not null and v_owner<>new.user_id then
   insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id)
   values(v_owner,new.user_id,'post_like','post',new.post_id);
  end if;
 elsif tg_table_name='post_comments' then
  select author_id into v_owner from globorabook.posts where id=new.post_id;
  if v_owner is not null and v_owner<>new.author_id then
   insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload)
   values(v_owner,new.author_id,'post_comment','post',new.post_id,jsonb_build_object('comment_id',new.id));
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists book_post_like_notifications on globorabook.post_likes;
create trigger book_post_like_notifications after insert on globorabook.post_likes for each row execute function globorabook.notify_post_activity();
drop trigger if exists book_post_comment_notifications on globorabook.post_comments;
create trigger book_post_comment_notifications after insert on globorabook.post_comments for each row execute function globorabook.notify_post_activity();

create or replace function globorabook.notify_new_message()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_recipient uuid;
begin
 select case when c.user_a=new.sender_id then c.user_b else c.user_a end into v_recipient from globorabook.conversations c where c.id=new.conversation_id;
 if v_recipient is not null then
  insert into globorabook.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id)
  values(v_recipient,new.sender_id,'message','conversation',new.conversation_id);
 end if;
 return new;
end; $$;
drop trigger if exists book_message_notifications on globorabook.messages;
create trigger book_message_notifications after insert on globorabook.messages for each row execute function globorabook.notify_new_message();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('globora-media','globora-media',false,104857600,array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do nothing;
drop policy if exists book_media_owner_upload on storage.objects;
create policy book_media_owner_upload on storage.objects for insert to authenticated with check(bucket_id='globora-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists book_media_visible_read on storage.objects;
create policy book_media_visible_read on storage.objects for select to authenticated using(bucket_id='globora-media' and ((storage.foldername(name))[1]=auth.uid()::text or exists(select 1 from globorabook.posts p where p.media_path=name)));
drop policy if exists book_media_owner_update on storage.objects;
create policy book_media_owner_update on storage.objects for update to authenticated using(bucket_id='globora-media' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='globora-media' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists book_media_owner_delete on storage.objects;
create policy book_media_owner_delete on storage.objects for delete to authenticated using(bucket_id='globora-media' and (storage.foldername(name))[1]=auth.uid()::text);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
 v_first text:=coalesce(new.raw_user_meta_data->>'first_name','');
 v_middle text:=coalesce(new.raw_user_meta_data->>'middle_name','');
 v_last text:=coalesce(new.raw_user_meta_data->>'last_name','');
 v_display text:=coalesce(nullif(new.raw_user_meta_data->>'display_name',''),trim(concat_ws(' ',v_first,v_middle,v_last)),'GLOBORA Member');
 v_phone text:=coalesce(new.raw_user_meta_data->>'phone_number','');
 v_username text:='member_'||substr(replace(new.id::text,'-',''),1,12);
begin
 insert into public.profiles(id,full_name,role) values(new.id,v_display,'user') on conflict(id) do nothing;
 insert into globorabook.profiles(user_id,username,display_name,bio,profile_visibility,account_status,first_name,middle_name,last_name,phone_number)
 values(new.id,v_username,v_display,'','private','active',v_first,v_middle,v_last,v_phone) on conflict(user_id) do nothing;
 insert into globoradin.profiles(user_id,username,display_name,headline,summary,location_label,visibility,first_name,middle_name,last_name,phone_number)
 values(new.id,v_username,v_display,'','','','private',v_first,v_middle,v_last,v_phone) on conflict(user_id) do nothing;
 return new;
end; $$;
