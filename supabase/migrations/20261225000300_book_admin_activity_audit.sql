-- GLOBORA Book: privacy-respecting admin activity audit.
-- Records high-level platform actions only; never stores message bodies, passwords,
-- private media, search contents, IP addresses, or device fingerprints.
create table if not exists globorabook.admin_activity_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in (
    'account_created','post_created','post_liked','comment_created',
    'follow_requested','follow_accepted'
  )),
  target_user_id uuid references auth.users(id) on delete set null,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists book_admin_activity_created_idx
  on globorabook.admin_activity_events(created_at desc);
create index if not exists book_admin_activity_actor_idx
  on globorabook.admin_activity_events(actor_id, created_at desc);

alter table globorabook.admin_activity_events enable row level security;
drop policy if exists book_admin_activity_admin_read on globorabook.admin_activity_events;
create policy book_admin_activity_admin_read on globorabook.admin_activity_events
for select to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
grant select on globorabook.admin_activity_events to authenticated;

create or replace function globorabook.log_book_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_target uuid;
  v_type text;
  v_entity uuid;
begin
  if tg_table_name = 'posts' and tg_op = 'INSERT' then
    v_actor := new.author_id;
    v_type := 'post_created';
    v_entity := new.id;
  elsif tg_table_name = 'post_likes' and tg_op = 'INSERT' then
    v_actor := new.user_id;
    v_type := 'post_liked';
    v_entity := new.post_id;
    select p.author_id into v_target from globorabook.posts p where p.id = new.post_id;
  elsif tg_table_name = 'post_comments' and tg_op = 'INSERT' then
    v_actor := new.author_id;
    v_type := 'comment_created';
    v_entity := new.post_id;
    select p.author_id into v_target from globorabook.posts p where p.id = new.post_id;
  elsif tg_table_name = 'follow_requests' and tg_op = 'INSERT' then
    v_actor := new.requester_id;
    v_target := new.target_id;
    v_type := 'follow_requested';
    v_entity := new.id;
  elsif tg_table_name = 'follow_requests' and tg_op = 'UPDATE'
        and old.status is distinct from new.status and new.status = 'accepted' then
    v_actor := new.target_id;
    v_target := new.requester_id;
    v_type := 'follow_accepted';
    v_entity := new.id;
  else
    return coalesce(new, old);
  end if;

  insert into globorabook.admin_activity_events(actor_id,event_type,target_user_id,entity_id)
  values(v_actor,v_type,v_target,v_entity);
  return coalesce(new, old);
end;
$$;

drop trigger if exists book_activity_post_created on globorabook.posts;
create trigger book_activity_post_created after insert on globorabook.posts
for each row execute function globorabook.log_book_activity();

drop trigger if exists book_activity_post_liked on globorabook.post_likes;
create trigger book_activity_post_liked after insert on globorabook.post_likes
for each row execute function globorabook.log_book_activity();

drop trigger if exists book_activity_comment_created on globorabook.post_comments;
create trigger book_activity_comment_created after insert on globorabook.post_comments
for each row execute function globorabook.log_book_activity();

drop trigger if exists book_activity_follow_request on globorabook.follow_requests;
create trigger book_activity_follow_request after insert or update of status on globorabook.follow_requests
for each row execute function globorabook.log_book_activity();

-- Account creation event. This records the account ID only, not email, phone, or metadata.
create or replace function globorabook.log_book_account_created()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into globorabook.admin_activity_events(actor_id,event_type)
  values(new.id,'account_created');
  return new;
end;
$$;
drop trigger if exists book_activity_account_created on auth.users;
create trigger book_activity_account_created after insert on auth.users
for each row execute function globorabook.log_book_account_created();
