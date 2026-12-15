-- GLOBORA revenue systems: public ad delivery, verified counters and server-priced Premium orders.
-- This migration intentionally does not configure or simulate a payment provider.

create or replace function public.get_globora_ads(p_placement text, p_query text default null)
returns table (
  id uuid,
  title text,
  description text,
  destination_url text,
  advertiser text,
  placement text
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select a.id, a.title, a.description, a.destination_url, a.advertiser, a.placement
  from public.ad_campaigns a
  where a.status = 'active'
    and a.is_approved = true
    and a.placement = p_placement
    and (a.starts_at is null or a.starts_at <= now())
    and (a.ends_at is null or a.ends_at > now())
    and (
      coalesce(array_length(a.keywords, 1), 0) = 0
      or nullif(trim(coalesce(p_query, '')), '') is null
      or exists (
        select 1 from unnest(a.keywords) k
        where lower(coalesce(p_query, '')) like '%' || lower(k) || '%'
      )
    )
  order by a.created_at desc
  limit 3;
$$;

create or replace function public.record_globora_ad_impression(p_campaign_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare affected integer;
begin
  update public.ad_campaigns
     set impressions = impressions + 1
   where id = p_campaign_id
     and status = 'active'
     and is_approved = true
     and (starts_at is null or starts_at <= now())
     and (ends_at is null or ends_at > now());
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;

create or replace function public.record_globora_ad_click(p_campaign_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare affected integer;
begin
  update public.ad_campaigns
     set clicks = clicks + 1
   where id = p_campaign_id
     and status = 'active'
     and is_approved = true
     and (starts_at is null or starts_at <= now())
     and (ends_at is null or ends_at > now());
  get diagnostics affected = row_count;
  return affected = 1;
end;
$$;

-- The client cannot choose a price or mark an order paid.
create or replace function public.create_globora_premium_order(p_plan_code text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_amount numeric(10,2);
  v_order_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  v_amount := case p_plan_code
    when 'monthly' then 199.00
    when 'yearly' then 1990.00
    else null
  end;

  if v_amount is null then
    raise exception 'Invalid Premium plan' using errcode = '22023';
  end if;

  insert into public.globora_premium_orders (user_id, plan_code, amount, currency, status)
  values (v_user_id, p_plan_code, v_amount, 'BDT', 'pending')
  returning id into v_order_id;

  return v_order_id;
end;
$$;

create table if not exists public.globora_affiliate_commissions (
  id uuid primary key default gen_random_uuid(),
  affiliate_link_id uuid not null references public.globora_affiliate_links(id) on delete restrict,
  partner_reference text,
  order_amount numeric(12,2) not null check (order_amount >= 0),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  currency text not null default 'BDT',
  status text not null default 'pending' check (status in ('pending','approved','paid','reversed')),
  reported_at timestamptz not null default now()
);

alter table public.globora_affiliate_commissions enable row level security;
drop policy if exists "Admins manage affiliate commissions" on public.globora_affiliate_commissions;
create policy "Admins manage affiliate commissions"
on public.globora_affiliate_commissions for all
using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create index if not exists ad_campaigns_public_delivery_idx
  on public.ad_campaigns (placement, created_at desc)
  where status = 'active' and is_approved = true;
create index if not exists globora_affiliate_commissions_link_idx
  on public.globora_affiliate_commissions (affiliate_link_id, reported_at desc);

revoke all on function public.get_globora_ads(text, text) from public;
revoke all on function public.record_globora_ad_impression(uuid) from public;
revoke all on function public.record_globora_ad_click(uuid) from public;
revoke all on function public.create_globora_premium_order(text) from public;
grant execute on function public.get_globora_ads(text, text) to anon, authenticated;
grant execute on function public.record_globora_ad_impression(uuid) to anon, authenticated;
grant execute on function public.record_globora_ad_click(uuid) to anon, authenticated;
grant execute on function public.create_globora_premium_order(text) to authenticated;
