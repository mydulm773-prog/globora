-- Allow campaigns sold for both placements to appear in both ad inventories.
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
  where p_placement in ('search', 'homepage')
    and a.status = 'active'
    and a.is_approved = true
    and a.placement in (p_placement, 'both')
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

revoke all on function public.get_globora_ads(text, text) from public;
grant execute on function public.get_globora_ads(text, text) to anon, authenticated;
