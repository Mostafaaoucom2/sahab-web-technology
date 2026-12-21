-- لوحة الأدمن: ملخص أرقام + بحث وفلترة + تعديل الأسعار
-- ينفّذ كبلوك واحد.

create or replace function public.admin_dashboard(p_key_hash text, p_days integer default 0)
returns json language plpgsql security definer set search_path to 'public','extensions' as $$
declare
  out json;
  v_from timestamptz;
  v_to timestamptz := now();
begin
  perform public.admin_guard(p_key_hash);
  if p_days is null or p_days <= 0 then
    v_from := '1970-01-01'::timestamptz;
  elsif p_days = 1 then
    v_from := date_trunc('day', now());
  else
    v_from := now() - make_interval(days => p_days);
  end if;

  select json_build_object(
    'from', v_from, 'to', v_to, 'days', coalesce(p_days,0),
    'total',        (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to),
    'new',          (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to and o.status = 'new'),
    'awaiting_payment', (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to and o.pay_status in ('awaiting_transfer','review')),
    'in_progress',  (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to and o.status = 'in_progress'),
    'completed',    (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to and o.status = 'done'),
    'cancelled',    (select count(*) from public.orders_v2 o where o.created_at between v_from and v_to and o.status = 'cancelled'),
    'collected',    coalesce((select sum(coalesce(o.paid_amount,0)) from public.orders_v2 o where o.created_at between v_from and v_to and o.payment_confirmed_at is not null),0),
    'expected',     coalesce((select sum(coalesce(o.client_total, o.total_price, 0)) from public.orders_v2 o where o.created_at between v_from and v_to),0),
    'avg_order',    coalesce((select round(avg(coalesce(o.client_total, o.total_price, 0))) from public.orders_v2 o where o.created_at between v_from and v_to),0),
    'by_status',    (select coalesce(json_object_agg(status, c), '{}'::json) from (select status, count(*) c from public.orders_v2 o where o.created_at between v_from and v_to group by status) x),
    'by_pay_status',(select coalesce(json_object_agg(pay_status, c), '{}'::json) from (select pay_status, count(*) c from public.orders_v2 o where o.created_at between v_from and v_to group by pay_status) y)
  ) into out;
  return out;
end $$;

create or replace function public.admin_orders_search(
  p_key_hash text,
  p_q text default null,
  p_status text default null,
  p_pay_status text default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 25,
  p_offset integer default 0
) returns json language plpgsql security definer set search_path to 'public','extensions' as $$
declare out json; v_q text; v_total bigint; begin
  perform public.admin_guard(p_key_hash);
  v_q := nullif(btrim(coalesce(p_q,'')), '');
  select count(*) into v_total from public.orders_v2 o
   where (p_status is null or o.status = p_status)
     and (p_pay_status is null or o.pay_status = p_pay_status)
     and (p_from is null or o.created_at >= p_from)
     and (p_to   is null or o.created_at <= p_to)
     and (v_q is null
          or o.id::text ilike '%'||v_q||'%'
          or coalesce(o.customer_name,'') ilike '%'||v_q||'%'
          or coalesce(o.phone,'') ilike '%'||v_q||'%'
          or coalesce(o.customer_email,'') ilike '%'||v_q||'%'
          or coalesce(o.service_name,'') ilike '%'||v_q||'%');
  select json_build_object(
    'total', v_total,
    'count', coalesce(json_array_length(json_agg(row_to_json(t))), 0),
    'rows', coalesce(json_agg(row_to_json(t)), '[]'::json)
  ) into out
  from (
    select o.id, o.service_slug, o.service_name, o.customer_name, o.phone, o.customer_email,
           coalesce(o.client_total, o.total_price) as amount, o.paid_amount, o.status, o.pay_status,
           o.created_at, o.updated_at, o.receipt_uploaded_at, o.payment_confirmed_at,
           (select count(*) from public.orders_v2_messages m where m.order_id = o.id) as messages,
           (select count(*) from public.order_receipts r where r.order_id = o.id) as receipts,
           (select count(*) from public.order_signatures s where s.order_id = o.id) as signatures
    from public.orders_v2 o
    where (p_status is null or o.status = p_status)
      and (p_pay_status is null or o.pay_status = p_pay_status)
      and (p_from is null or o.created_at >= p_from)
      and (p_to   is null or o.created_at <= p_to)
      and (v_q is null
           or o.id::text ilike '%'||v_q||'%'
           or coalesce(o.customer_name,'') ilike '%'||v_q||'%'
           or coalesce(o.phone,'') ilike '%'||v_q||'%'
           or coalesce(o.customer_email,'') ilike '%'||v_q||'%'
           or coalesce(o.service_name,'') ilike '%'||v_q||'%')
    order by o.created_at desc
    limit greatest(least(coalesce(p_limit,25),200),1)
    offset greatest(coalesce(p_offset,0),0)
  ) t;
  return out;
end $$;

create or replace function public.admin_pricebook_list(p_key_hash text)
returns json language plpgsql security definer set search_path to 'public','extensions' as $$
declare out json; begin
  perform public.admin_guard(p_key_hash);
  select coalesce(json_agg(json_build_object('kind',kind,'key',key,'price',price) order by kind, key), '[]'::json) into out
  from public.price_book;
  return out;
end $$;

create or replace function public.admin_pricebook_set(p_key_hash text, p_kind text, p_key text, p_price numeric)
returns json language plpgsql security definer set search_path to 'public','extensions' as $$
declare out json; begin
  perform public.admin_guard(p_key_hash);
  if p_price is null or p_price < 0 then raise exception 'bad_price' using errcode='22023'; end if;
  insert into public.price_book(kind, key, price) values (p_kind, p_key, p_price)
  on conflict (kind, key) do update set price = excluded.price;
  select json_build_object('ok', true, 'kind', p_kind, 'key', p_key, 'price', p_price) into out;
  return out;
end $$;

grant execute on function public.admin_dashboard(text, integer) to anon, authenticated;
grant execute on function public.admin_orders_search(text, text, text, text, timestamptz, timestamptz, integer, integer) to anon, authenticated;
grant execute on function public.admin_pricebook_list(text) to anon, authenticated;
grant execute on function public.admin_pricebook_set(text, text, text, numeric) to anon, authenticated;
