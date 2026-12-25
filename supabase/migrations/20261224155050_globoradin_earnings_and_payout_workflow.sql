-- GLOBORADin earnings ledger and controlled payout workflow.
-- No payment provider is connected by this migration; requests require admin-verified eligibility.
create table if not exists globoradin.earnings_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_type text not null check (source_type in ('ad_revenue','affiliate_commission','service_fee','job_fee','promotion','adjustment')),
  source_reference text,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'BDT' check (currency in ('BDT','USD')),
  entry_status text not null default 'pending' check (entry_status in ('pending','available','reversed')),
  created_at timestamptz not null default now()
);
create index if not exists radin_earnings_user_status_idx on globoradin.earnings_ledger(user_id,entry_status,created_at desc);
alter table globoradin.earnings_ledger enable row level security;
drop policy if exists radin_earnings_read_own on globoradin.earnings_ledger;
create policy radin_earnings_read_own on globoradin.earnings_ledger for select to authenticated
using (user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists radin_earnings_admin_manage on globoradin.earnings_ledger;
create policy radin_earnings_admin_manage on globoradin.earnings_ledger for all to authenticated
using ((auth.jwt()->'app_metadata'->>'role')='admin')
with check ((auth.jwt()->'app_metadata'->>'role')='admin');
grant select on globoradin.earnings_ledger to authenticated;
grant insert,update,delete on globoradin.earnings_ledger to authenticated;

create table if not exists globoradin.payout_eligibility (
  user_id uuid primary key references auth.users(id) on delete cascade,
  eligibility_status text not null default 'pending' check (eligibility_status in ('pending','eligible','rejected','suspended')),
  provider_name text,
  masked_account_reference text,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table globoradin.payout_eligibility enable row level security;
drop policy if exists radin_payout_eligibility_read_own on globoradin.payout_eligibility;
create policy radin_payout_eligibility_read_own on globoradin.payout_eligibility for select to authenticated
using (user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists radin_payout_eligibility_admin_manage on globoradin.payout_eligibility;
create policy radin_payout_eligibility_admin_manage on globoradin.payout_eligibility for all to authenticated
using ((auth.jwt()->'app_metadata'->>'role')='admin')
with check ((auth.jwt()->'app_metadata'->>'role')='admin');
grant select on globoradin.payout_eligibility to authenticated;
grant insert,update,delete on globoradin.payout_eligibility to authenticated;

create table if not exists globoradin.payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'BDT' check (currency in ('BDT','USD')),
  status text not null default 'pending_review' check (status in ('pending_review','approved','processing','paid','rejected','cancelled')),
  provider_reference text,
  admin_note text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists radin_payout_requests_user_idx on globoradin.payout_requests(user_id,created_at desc);
alter table globoradin.payout_requests enable row level security;
drop policy if exists radin_payout_requests_read_own on globoradin.payout_requests;
create policy radin_payout_requests_read_own on globoradin.payout_requests for select to authenticated
using (user_id=auth.uid() or (auth.jwt()->'app_metadata'->>'role')='admin');
drop policy if exists radin_payout_requests_admin_update on globoradin.payout_requests;
create policy radin_payout_requests_admin_update on globoradin.payout_requests for update to authenticated
using ((auth.jwt()->'app_metadata'->>'role')='admin')
with check ((auth.jwt()->'app_metadata'->>'role')='admin');
grant select on globoradin.payout_requests to authenticated;
grant update on globoradin.payout_requests to authenticated;

create or replace function globoradin.request_payout(p_amount numeric, p_currency text default 'BDT')
returns uuid
language plpgsql
security definer
set search_path=''
as $$
declare
  v_uid uuid := auth.uid();
  v_balance numeric(14,2);
  v_reserved numeric(14,2);
  v_request_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter a valid payout amount'; end if;
  if p_currency not in ('BDT','USD') then raise exception 'Unsupported currency'; end if;
  if not exists(select 1 from globoradin.payout_eligibility e where e.user_id=v_uid and e.eligibility_status='eligible') then
    raise exception 'Payout eligibility has not been approved';
  end if;
  select coalesce(sum(amount),0) into v_balance
  from globoradin.earnings_ledger
  where user_id=v_uid and currency=p_currency and entry_status='available';
  select coalesce(sum(amount),0) into v_reserved
  from globoradin.payout_requests
  where user_id=v_uid and currency=p_currency and status in ('pending_review','approved','processing');
  if p_amount > v_balance-v_reserved then raise exception 'Requested amount exceeds available balance'; end if;
  insert into globoradin.payout_requests(user_id,amount,currency,status)
  values(v_uid,p_amount,p_currency,'pending_review') returning id into v_request_id;
  return v_request_id;
end;
$$;
revoke all on function globoradin.request_payout(numeric,text) from public,anon;
grant execute on function globoradin.request_payout(numeric,text) to authenticated;
