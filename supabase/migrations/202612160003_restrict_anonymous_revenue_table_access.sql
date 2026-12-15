-- Defense in depth: anonymous clients must use the narrowly scoped RPCs.
-- Keep only the two direct anonymous operations required by the public UI:
-- read active affiliate links (RLS filters is_active) and record affiliate clicks
-- (RLS verifies the referenced link is active and user_id matches auth.uid()).

revoke all privileges on table
  public.profiles,
  public.ad_campaigns,
  public.affiliate_clicks,
  public.premium_subscriptions,
  public.revenue_transactions,
  public.globora_affiliate_commissions,
  public.globora_business_promotion_requests,
  public.globora_premium_orders
from anon;

revoke all privileges on table public.globora_affiliate_links from anon;
grant select on table public.globora_affiliate_links to anon;

revoke all privileges on table public.globora_affiliate_clicks from anon;
grant insert on table public.globora_affiliate_clicks to anon;

-- Public ad delivery and counters remain available only through their
-- explicitly granted SECURITY DEFINER RPCs, whose SQL constrains eligible ads.
