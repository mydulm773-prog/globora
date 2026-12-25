-- GLOBORA Book + Din: persistent social interactions and service marketplace.
-- Apply only after reviewing in an isolated development database.
-- This migration does not touch existing records or payment settings.

create table if not exists globorabook.post_likes (
  post_id uuid not null references globorabook.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists globorabook.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references globorabook.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table globorabook.post_likes enable row level security;
alter table globorabook.post_comments enable row level security;

drop policy if exists book_post_likes_select on globorabook.post_likes;
create policy book_post_likes_select on globorabook.post_likes
for select to authenticated
using (exists (
  select 1 from globorabook.posts p
  where p.id = post_id
    and (p.author_id = auth.uid() or (p.moderation_status = 'approved' and p.visibility = 'public'))
));

drop policy if exists book_post_likes_insert on globorabook.post_likes;
create policy book_post_likes_insert on globorabook.post_likes
for insert to authenticated
with check (user_id = auth.uid() and exists (
  select 1 from globorabook.posts p
  where p.id = post_id and p.moderation_status = 'approved' and p.visibility = 'public'
));

drop policy if exists book_post_likes_delete on globorabook.post_likes;
create policy book_post_likes_delete on globorabook.post_likes
for delete to authenticated
using (user_id = auth.uid());

drop policy if exists book_post_comments_select on globorabook.post_comments;
create policy book_post_comments_select on globorabook.post_comments
for select to authenticated
using (
  author_id = auth.uid()
  or (moderation_status = 'approved' and exists (
    select 1 from globorabook.posts p
    where p.id = post_id and p.moderation_status = 'approved' and p.visibility = 'public'
  ))
);

drop policy if exists book_post_comments_insert on globorabook.post_comments;
create policy book_post_comments_insert on globorabook.post_comments
for insert to authenticated
with check (
  author_id = auth.uid() and moderation_status = 'pending'
  and exists (
    select 1 from globorabook.posts p
    where p.id = post_id and p.moderation_status = 'approved' and p.visibility = 'public'
  )
);

drop policy if exists book_post_comments_admin_review on globorabook.post_comments;
create policy book_post_comments_admin_review on globorabook.post_comments
for all to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create index if not exists book_post_likes_user_idx on globorabook.post_likes(user_id, created_at desc);
create index if not exists book_post_comments_post_idx on globorabook.post_comments(post_id, created_at desc);

create table if not exists globoradin.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references globoradin.jobs(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  cover_letter text not null default '' check (char_length(cover_letter) <= 10000),
  resume_url text,
  status text not null default 'pending'
    check (status in ('pending','reviewing','shortlisted','rejected','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, applicant_id)
);

alter table globoradin.job_applications enable row level security;

drop policy if exists radin_job_applications_insert on globoradin.job_applications;
create policy radin_job_applications_insert on globoradin.job_applications
for insert to authenticated
with check (
  applicant_id = auth.uid()
  and status = 'pending'
  and exists (select 1 from globoradin.jobs j where j.id = job_id and j.status = 'open')
);

drop policy if exists radin_job_applications_select on globoradin.job_applications;
create policy radin_job_applications_select on globoradin.job_applications
for select to authenticated
using (
  applicant_id = auth.uid()
  or exists (
    select 1 from globoradin.jobs j
    where j.id = job_id and j.created_by = auth.uid()
  )
);

drop policy if exists radin_job_applications_applicant_withdraw on globoradin.job_applications;
create policy radin_job_applications_applicant_withdraw on globoradin.job_applications
for update to authenticated
using (applicant_id = auth.uid() and status = 'pending')
with check (applicant_id = auth.uid() and status = 'withdrawn');

drop policy if exists radin_job_applications_employer_review on globoradin.job_applications;
create policy radin_job_applications_employer_review on globoradin.job_applications
for update to authenticated
using (exists (
  select 1 from globoradin.jobs j where j.id = job_id and j.created_by = auth.uid()
))
with check (exists (
  select 1 from globoradin.jobs j where j.id = job_id and j.created_by = auth.uid()
));

create index if not exists radin_job_applications_job_idx on globoradin.job_applications(job_id, created_at desc);
create index if not exists radin_job_applications_applicant_idx on globoradin.job_applications(applicant_id, created_at desc);

create table if not exists globoradin.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references globoradin.organizations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null check (char_length(trim(description)) between 10 and 10000),
  category text not null default 'general',
  price_type text not null default 'quote' check (price_type in ('fixed','hourly','quote')),
  price_amount numeric(12,2) check (price_amount is null or price_amount >= 0),
  currency text not null default 'BDT',
  status text not null default 'draft' check (status in ('draft','published','paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table globoradin.services enable row level security;

drop policy if exists radin_services_public_select on globoradin.services;
create policy radin_services_public_select on globoradin.services
for select to authenticated
using (status = 'published' or created_by = auth.uid());

drop policy if exists radin_services_owner_insert on globoradin.services;
create policy radin_services_owner_insert on globoradin.services
for insert to authenticated
with check (
  created_by = auth.uid()
  and (organization_id is null or exists (
    select 1 from globoradin.organizations o
    where o.id = organization_id and o.owner_id = auth.uid()
  ))
);

drop policy if exists radin_services_owner_update on globoradin.services;
create policy radin_services_owner_update on globoradin.services
for update to authenticated
using (created_by = auth.uid())
with check (
  created_by = auth.uid()
  and (organization_id is null or exists (
    select 1 from globoradin.organizations o
    where o.id = organization_id and o.owner_id = auth.uid()
  ))
);

drop policy if exists radin_services_owner_delete on globoradin.services;
create policy radin_services_owner_delete on globoradin.services
for delete to authenticated
using (created_by = auth.uid());

create index if not exists radin_services_public_idx on globoradin.services(status, created_at desc);
create index if not exists radin_services_owner_idx on globoradin.services(created_by, created_at desc);

create table if not exists globoradin.service_inquiries (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references globoradin.services(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 10 and 5000),
  status text not null default 'new' check (status in ('new','responded','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table globoradin.service_inquiries enable row level security;

drop policy if exists radin_service_inquiries_insert on globoradin.service_inquiries;
create policy radin_service_inquiries_insert on globoradin.service_inquiries
for insert to authenticated
with check (
  requester_id = auth.uid()
  and exists (select 1 from globoradin.services s where s.id = service_id and s.status = 'published' and s.created_by <> auth.uid())
);

drop policy if exists radin_service_inquiries_select on globoradin.service_inquiries;
create policy radin_service_inquiries_select on globoradin.service_inquiries
for select to authenticated
using (
  requester_id = auth.uid()
  or exists (select 1 from globoradin.services s where s.id = service_id and s.created_by = auth.uid())
);

drop policy if exists radin_service_inquiries_owner_update on globoradin.service_inquiries;
create policy radin_service_inquiries_owner_update on globoradin.service_inquiries
for update to authenticated
using (exists (select 1 from globoradin.services s where s.id = service_id and s.created_by = auth.uid()))
with check (exists (select 1 from globoradin.services s where s.id = service_id and s.created_by = auth.uid()));

create index if not exists radin_service_inquiries_service_idx on globoradin.service_inquiries(service_id, created_at desc);
create index if not exists radin_service_inquiries_requester_idx on globoradin.service_inquiries(requester_id, created_at desc);

grant usage on schema globorabook, globoradin to authenticated;
grant select, insert, delete on globorabook.post_likes to authenticated;
grant select, insert on globorabook.post_comments to authenticated;
-- RLS restricts moderation_status updates to users with app_metadata.role = 'admin'.
grant update (moderation_status) on globorabook.post_comments to authenticated;
grant select, insert on globoradin.job_applications to authenticated;
grant update (status) on globoradin.job_applications to authenticated;
grant select, insert, update, delete on globoradin.services to authenticated;
grant select, insert on globoradin.service_inquiries to authenticated;
grant update (status) on globoradin.service_inquiries to authenticated;
