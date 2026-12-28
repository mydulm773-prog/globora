create table if not exists public.globora_ai_rate_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0)
);

alter table public.globora_ai_rate_limits enable row level security;
revoke all on table public.globora_ai_rate_limits from anon, authenticated;

create or replace function public.consume_globora_ai_rate_limit(
  p_limit integer default 10,
  p_window_seconds integer default 60
)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_started timestamptz;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  if p_limit < 1 or p_limit > 100 or p_window_seconds < 1 or p_window_seconds > 3600 then
    raise exception 'invalid rate limit parameters' using errcode = '22023';
  end if;

  insert into public.globora_ai_rate_limits as current_limit
    (user_id, window_started_at, request_count)
  values (v_user_id, v_now, 1)
  on conflict (user_id) do update
    set window_started_at = case
          when current_limit.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            then v_now
          else current_limit.window_started_at
        end,
        request_count = case
          when current_limit.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            then 1
          else current_limit.request_count + 1
        end
  returning window_started_at, request_count
    into v_started, v_count;

  return query
    select
      v_count <= p_limit,
      greatest(0, ceil(extract(epoch from (v_started + make_interval(secs => p_window_seconds) - v_now)))::integer);
end;
$$;

revoke all on function public.consume_globora_ai_rate_limit(integer, integer) from public, anon;
grant execute on function public.consume_globora_ai_rate_limit(integer, integer) to authenticated;
