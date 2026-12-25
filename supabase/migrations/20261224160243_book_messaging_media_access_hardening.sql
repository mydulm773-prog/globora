-- Harden private messaging and media access.
create or replace function globorabook.start_conversation(p_other_user_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
 v_me uuid:=auth.uid(); v_a uuid; v_b uuid; v_id uuid; v_visibility text;
begin
 if v_me is null then raise exception 'Authentication required'; end if;
 if p_other_user_id is null or p_other_user_id=v_me then raise exception 'Choose another member'; end if;
 select p.profile_visibility into v_visibility from globorabook.profiles p where p.user_id=p_other_user_id;
 if not found then raise exception 'Member not found'; end if;
 if exists(select 1 from globorabook.blocks b where (b.blocker_id=v_me and b.blocked_id=p_other_user_id) or (b.blocker_id=p_other_user_id and b.blocked_id=v_me)) then
  raise exception 'Messaging is unavailable for this member';
 end if;
 if v_visibility<>'public' and not exists(
  select 1 from globorabook.follow_requests fr where fr.status='accepted'
  and ((fr.requester_id=v_me and fr.target_id=p_other_user_id) or (fr.requester_id=p_other_user_id and fr.target_id=v_me))
 ) then raise exception 'A private profile must accept a connection before messaging'; end if;
 v_a:=least(v_me,p_other_user_id); v_b:=greatest(v_me,p_other_user_id);
 insert into globorabook.conversations(user_a,user_b) values(v_a,v_b)
 on conflict(user_a,user_b) do update set user_a=excluded.user_a returning id into v_id;
 return v_id;
end; $$;
revoke all on function globorabook.start_conversation(uuid) from public,anon;
grant execute on function globorabook.start_conversation(uuid) to authenticated;

drop policy if exists book_messages_sender_insert on globorabook.messages;
create policy book_messages_sender_insert on globorabook.messages for insert to authenticated
with check(sender_id=(select auth.uid()) and exists(
 select 1 from globorabook.conversations c where c.id=conversation_id and (select auth.uid()) in(c.user_a,c.user_b)
 and not exists(select 1 from globorabook.blocks b where (b.blocker_id=c.user_a and b.blocked_id=c.user_b) or (b.blocker_id=c.user_b and b.blocked_id=c.user_a))
));

drop policy if exists book_media_visible_read on storage.objects;
create policy book_media_visible_read on storage.objects for select to authenticated
using(bucket_id='globora-media' and (
 (storage.foldername(name))[1]=(select auth.uid())::text
 or exists(select 1 from globorabook.posts p where p.media_path=objects.name and (
  p.author_id=(select auth.uid()) or (p.moderation_status='approved' and (
   p.visibility='public' or (p.visibility='followers' and exists(
    select 1 from globorabook.follow_requests fr where fr.requester_id=(select auth.uid()) and fr.target_id=p.author_id and fr.status='accepted'
   ))
  ))
 ))
 or exists(select 1 from globorabook.messages m join globorabook.conversations c on c.id=m.conversation_id
  where m.media_path=objects.name and (select auth.uid()) in(c.user_a,c.user_b))
));
