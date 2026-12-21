-- توقيع اتفاقية التنفيذ على الطلب (المعاينة). بلوك واحد.
create table if not exists public.order_signatures (
  order_id uuid primary key references public.orders_v2(id) on delete cascade,
  signer_name text not null,
  signed_at timestamptz not null default now(),
  ip_hash text not null,
  user_agent text,
  agreement_version text not null,
  agreement_hash text not null,
  agreement_text text not null
);
alter table public.order_signatures enable row level security;
revoke all on table public.order_signatures from public, anon, authenticated;

create or replace function public.api_sign_order(
  p_no text, p_phone_last text, p_name text, p_ip text, p_ua text,
  p_version text, p_hash text, p_text text
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare v text; pl text; o public.orders_v2; s public.order_signatures;
begin
  v := lower(regexp_replace(coalesce(p_no, ''), '[^0-9a-zA-Z]', '', 'g'));
  v := replace(v, 'sah', '');
  pl := regexp_replace(coalesce(p_phone_last, ''), '[^0-9]', '', 'g');
  if length(v) < 6 or length(pl) <> 4 or length(coalesce(p_name,'')) < 3 then
    return json_build_object('ok', false, 'error', 'bad_input');
  end if;
  v := left(v, 6);
  if not public.rl_hit('sg:' || v, 10, 3600) then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select * into o from public.orders_v2 where left(id::text, 6) = v;
  if o.id is null or right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 4) <> pl then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into s from public.order_signatures where order_id = o.id;
  if s.order_id is not null then
    return json_build_object('ok', true, 'already', true, 'signer_name', s.signer_name,
                             'signed_at', s.signed_at, 'version', s.agreement_version);
  end if;
  insert into public.order_signatures(order_id, signer_name, ip_hash, user_agent, agreement_version, agreement_hash, agreement_text)
  values (o.id, left(p_name, 80), encode(digest(coalesce(p_ip,'?') || '|sign|' || o.id::text, 'sha256'), 'hex'),
          left(coalesce(p_ua,''), 300), left(p_version, 40), left(p_hash, 64), p_text);
  return json_build_object('ok', true, 'signer_name', left(p_name,80), 'signed_at', now(), 'version', p_version);
end $$;
revoke all on function public.api_sign_order(text,text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.api_sign_order(text,text,text,text,text,text,text,text) to anon;

create or replace function public.api_order_signature(p_no text, p_phone_last text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v text; pl text; o public.orders_v2; s public.order_signatures;
begin
  v := lower(regexp_replace(coalesce(p_no, ''), '[^0-9a-zA-Z]', '', 'g'));
  v := replace(v, 'sah', '');
  pl := regexp_replace(coalesce(p_phone_last, ''), '[^0-9]', '', 'g');
  if length(v) < 6 or length(pl) <> 4 then
    return json_build_object('ok', false, 'error', 'bad_input');
  end if;
  v := left(v, 6);
  if not public.rl_hit('sgr:' || v, 60, 3600) then
    return json_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select * into o from public.orders_v2 where left(id::text, 6) = v;
  if o.id is null or right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 4) <> pl then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into s from public.order_signatures where order_id = o.id;
  if s.order_id is null then return json_build_object('ok', true, 'signed', false); end if;
  return json_build_object('ok', true, 'signed', true, 'signer_name', s.signer_name,
                           'signed_at', s.signed_at, 'version', s.agreement_version,
                           'order_no', 'SAH-' || upper(left(o.id::text, 6)),
                           'service_name', o.service_name, 'estimate_total', o.estimate_total,
                           'created_at', o.created_at);
end $$;
revoke all on function public.api_order_signature(text,text) from public, anon, authenticated;
grant execute on function public.api_order_signature(text,text) to anon;

select (select count(*) from public.order_signatures) as sigs,
       (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='public' and p.proname in ('api_sign_order','api_order_signature')) as fns;
