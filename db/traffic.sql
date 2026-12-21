create table if not exists public.page_views (
  id bigserial primary key,
  at timestamptz not null default now(),
  path text not null,
  ref_host text,
  visitor_hash text not null,
  is_bot boolean not null default false
);
create index if not exists page_views_at_idx on public.page_views (at);
create index if not exists page_views_path_idx on public.page_views (path);
grant insert on public.page_views to service_role;
grant usage, select on sequence public.page_views_id_seq to service_role;
revoke all on public.page_views from anon, authenticated;

create or replace function public.admin_traffic(p_key_hash text, p_days integer default 7)
returns json language plpgsql security definer set search_path to 'public','extensions' as $fn$
declare out json; v_from timestamptz;
begin
  perform public.admin_guard(p_key_hash);
  if p_days is null or p_days <= 0 then v_from := '1970-01-01'::timestamptz;
  elsif p_days = 1 then v_from := date_trunc('day', now());
  else v_from := now() - make_interval(days => p_days); end if;
  select json_build_object(
    'from', v_from,
    'views',    (select count(*) from public.page_views where at >= v_from and not is_bot),
    'visitors', (select count(distinct visitor_hash) from public.page_views where at >= v_from and not is_bot),
    'today_views', (select count(*) from public.page_views where at >= date_trunc('day', now()) and not is_bot),
    'today_visitors', (select count(distinct visitor_hash) from public.page_views where at >= date_trunc('day', now()) and not is_bot),
    'top_pages', (select coalesce(json_agg(json_build_object('path', path, 'views', c) order by c desc), '[]'::json)
                  from (select path, count(*) c from public.page_views where at >= v_from and not is_bot group by path order by c desc limit 8) p),
    'sources',   (select coalesce(json_agg(json_build_object('host', h, 'views', c) order by c desc), '[]'::json)
                  from (select coalesce(nullif(ref_host,''), 'مباشر') h, count(*) c from public.page_views where at >= v_from and not is_bot group by 1 order by c desc limit 8) s),
    'daily',     (select coalesce(json_agg(json_build_object('day', d, 'views', c, 'visitors', v) order by d), '[]'::json)
                  from (select date_trunc('day', at)::date d, count(*) c, count(distinct visitor_hash) v
                        from public.page_views where at >= v_from and not is_bot group by 1 order by 1) x)
  ) into out;
  return out;
end $fn$;
grant execute on function public.admin_traffic(text, integer) to anon, authenticated;
