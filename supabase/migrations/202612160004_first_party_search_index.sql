-- First-party GLOBORA Web Search index.
-- Crawl queue and operational records are server/worker-only.
-- Public clients can read only approved, indexable result fields.

create table if not exists public.search_documents (
  id bigint generated always as identity primary key,
  canonical_url text not null unique,
  title text not null,
  description text not null default '',
  content_text text not null default '',
  language text not null default 'und',
  source_host text not null,
  content_hash text not null,
  fetched_at timestamptz not null default now(),
  approved boolean not null default false,
  noindex boolean not null default false,
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(content_text, '')), 'C')
  ) stored
);

create index if not exists search_documents_vector_gin
  on public.search_documents using gin (search_vector);
create index if not exists search_documents_fetched_at_idx
  on public.search_documents (fetched_at desc);
create index if not exists search_documents_host_idx
  on public.search_documents (source_host);
create index if not exists search_documents_hash_idx
  on public.search_documents (content_hash);


-- First-party image index. Image URLs are populated only by the reviewed crawler.
create table if not exists public.search_images (
  id bigint generated always as identity primary key,
  image_url text not null unique,
  source_page_url text not null,
  title text not null default '',
  alt_text text not null default '',
  caption text not null default '',
  source_host text not null,
  mime_type text not null default 'image/unknown',
  width integer,
  height integer,
  indexed_at timestamptz not null default now(),
  approved boolean not null default false,
  noindex boolean not null default false,
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(alt_text, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(caption, '')), 'B')
  ) stored,
  check (image_url ~ '^https://'),
  check (source_page_url ~ '^https://'),
  check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif')),
  check (width is null or width > 0),
  check (height is null or height > 0)
);

create index if not exists search_images_vector_gin
  on public.search_images using gin (search_vector);
create index if not exists search_images_host_idx
  on public.search_images (source_host);
create index if not exists search_images_indexed_at_idx
  on public.search_images (indexed_at desc);

create table if not exists public.search_crawl_seeds (
  id bigint generated always as identity primary key,
  seed_url text not null unique,
  enabled boolean not null default false,
  review_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.search_url_frontier (
  id bigint generated always as identity primary key,
  normalized_url text not null unique,
  host text not null,
  priority integer not null default 0,
  status text not null default 'queued'
    check (status in ('queued','fetching','indexed','skipped','failed')),
  attempts integer not null default 0,
  next_fetch_at timestamptz not null default now(),
  discovered_at timestamptz not null default now(),
  last_error text
);

create index if not exists search_frontier_ready_idx
  on public.search_url_frontier (status, next_fetch_at, priority desc);

create table if not exists public.search_crawl_runs (
  id bigint generated always as identity primary key,
  frontier_id bigint references public.search_url_frontier(id) on delete set null,
  requested_url text not null,
  outcome text not null,
  http_status integer,
  response_bytes integer,
  error_code text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

alter table public.search_documents enable row level security;
alter table public.search_images enable row level security;
alter table public.search_crawl_seeds enable row level security;
alter table public.search_url_frontier enable row level security;
alter table public.search_crawl_runs enable row level security;

drop policy if exists "Public can read approved GLOBORA images" on public.search_images;
create policy "Public can read approved GLOBORA images"
  on public.search_images for select to anon, authenticated
  using (approved = true and noindex = false);

drop policy if exists "Public can read approved GLOBORA search results" on public.search_documents;
create policy "Public can read approved GLOBORA search results"
  on public.search_documents for select to anon, authenticated
  using (approved = true and noindex = false);

revoke all on public.search_documents from anon, authenticated;
grant select (id, canonical_url, title, description, language, source_host, fetched_at, search_vector)
  on public.search_documents to anon, authenticated;

revoke all on public.search_images from anon, authenticated;
grant select (id, image_url, source_page_url, title, alt_text, caption, source_host, mime_type, width, height, indexed_at, search_vector)
  on public.search_images to anon, authenticated;

revoke all on public.search_crawl_seeds from anon, authenticated;
revoke all on public.search_url_frontier from anon, authenticated;
revoke all on public.search_crawl_runs from anon, authenticated;

grant all on public.search_documents to service_role;
grant all on public.search_images to service_role;
grant all on public.search_crawl_seeds to service_role;
grant all on public.search_url_frontier to service_role;
grant all on public.search_crawl_runs to service_role;

grant usage, select on sequence public.search_documents_id_seq to service_role;
grant usage, select on sequence public.search_images_id_seq to service_role;
grant usage, select on sequence public.search_crawl_seeds_id_seq to service_role;
grant usage, select on sequence public.search_url_frontier_id_seq to service_role;
grant usage, select on sequence public.search_crawl_runs_id_seq to service_role;


-- Image search is backed only by GLOBORA's reviewed image index.
create or replace function public.search_globora_images(p_query text, p_limit integer default 30)
returns table (
  title text,
  alt_text text,
  caption text,
  image_url text,
  source_page_url text,
  source_host text,
  mime_type text,
  width integer,
  height integer
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $image_search$
  with query_terms as (
    select websearch_to_tsquery('simple', coalesce(p_query, '')) as query
  )
  select i.title, i.alt_text, i.caption, i.image_url, i.source_page_url,
         i.source_host, i.mime_type, i.width, i.height
  from public.search_images as i
  cross join query_terms as q
  where i.search_vector @@ q.query
  order by ts_rank_cd(i.search_vector, q.query) desc, i.indexed_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 60));
$image_search$;

revoke all on function public.search_globora_images(text, integer) from public;
grant execute on function public.search_globora_images(text, integer) to anon, authenticated;

-- Relevance-ranked, read-only public search. SECURITY INVOKER ensures the
-- approved/noindex RLS policy remains the authorization boundary.
create or replace function public.search_globora_web(p_query text, p_limit integer default 20)
returns table (
  title text,
  description text,
  canonical_url text,
  language text,
  source_host text,
  fetched_at timestamptz
)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select d.title, d.description, d.canonical_url, d.language, d.source_host, d.fetched_at
  from public.search_documents as d
  where d.search_vector @@ websearch_to_tsquery('simple', coalesce(p_query, ''))
  order by ts_rank_cd(
    d.search_vector,
    websearch_to_tsquery('simple', coalesce(p_query, ''))
  ) desc, d.fetched_at desc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

revoke all on function public.search_globora_web(text, integer) from public;
grant execute on function public.search_globora_web(text, integer) to anon, authenticated;
