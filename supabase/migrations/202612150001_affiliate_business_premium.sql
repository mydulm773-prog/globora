-- GLOBORA: Affiliate, Business Promotion and Premium foundations
-- Safe to run after the existing revenue_platform migration.
create extension if not exists pgcrypto;

create table if not exists public.globora_affiliate_links (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  destination_url text not null,
  partner_name text not null,
  commission_note text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint globora_affiliate_links_http_url check (destination_url ~ '^https?://')
);

create table if not exists public.globora_affiliate_clicks (
  id uuid primary key default gen_random_uuid(),
  affiliate_link_id uuid not null references public.globora_affiliate_links(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  clicked_at timestamptz not null default now()
);

create table if not exists public.globora_business_promotion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  contact_email text not null,
  website_url text,
  promotion_details text not null,
  status text not null default 'pending' check (status in ('pending','reviewing','approved','rejected')),
  created_at timestamptz not null default now(),
  constraint globora_business_website_http check (website_url is null or website_url ~ '^https?://')
);

create table if not exists public.globora_premium_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('monthly','yearly')),
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'BDT',
  status text not null default 'pending' check (status in ('pending','paid','cancelled','refunded')),
  created_at timestamptz not null default now()
);

alter table public.globora_affiliate_links enable row level security;
alter table public.globora_affiliate_clicks enable row level security;
alter table public.globora_business_promotion_requests enable row level security;
alter table public.globora_premium_orders enable row level security;

drop policy if exists "Active affiliate links are public" on public.globora_affiliate_links;
create policy "Active affiliate links are public"
on public.globora_affiliate_links for select
using (is_active = true);

drop policy if exists "Admins manage affiliate links" on public.globora_affiliate_links;
create policy "Admins manage affiliate links"
on public.globora_affiliate_links for all
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Visitors can record affiliate clicks" on public.globora_affiliate_clicks;
create policy "Visitors can record affiliate clicks"
on public.globora_affiliate_clicks for insert
with check (
  exists (select 1 from public.globora_affiliate_links l
          where l.id = affiliate_link_id and l.is_active = true)
  and (user_id is null or user_id = auth.uid())
);

drop policy if exists "Users submit own promotion requests" on public.globora_business_promotion_requests;
create policy "Users submit own promotion requests"
on public.globora_business_promotion_requests for insert
with check (auth.uid() = user_id);

drop policy if exists "Users read own promotion requests" on public.globora_business_promotion_requests;
create policy "Users read own promotion requests"
on public.globora_business_promotion_requests for select
using (auth.uid() = user_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins update promotion requests" on public.globora_business_promotion_requests;
create policy "Admins update promotion requests"
on public.globora_business_promotion_requests for update
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Users create own premium orders" on public.globora_premium_orders;
create policy "Users create own premium orders"
on public.globora_premium_orders for insert
with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Users read own premium orders" on public.globora_premium_orders;
create policy "Users read own premium orders"
on public.globora_premium_orders for select
using (auth.uid() = user_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins manage premium orders" on public.globora_premium_orders;
create policy "Admins manage premium orders"
on public.globora_premium_orders for update
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create index if not exists globora_affiliate_clicks_link_idx on public.globora_affiliate_clicks(affiliate_link_id, clicked_at desc);
create index if not exists globora_business_requests_user_idx on public.globora_business_promotion_requests(user_id, created_at desc);
create index if not exists globora_premium_orders_user_idx on public.globora_premium_orders(user_id, created_at desc);
