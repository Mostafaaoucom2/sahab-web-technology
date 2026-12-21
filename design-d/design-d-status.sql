-- تتبّع الطلب برقمه: الحالة برقم الطلب + آخر ٤ أرقام من الموبايل.
create or replace function public.api_order_status(p_no text, p_phone_last text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v text; o public.orders_v2; msgs json; pl text;
begin
  v := lower(regexp_replace(coalesce(p_no, ''), '[^0-9a-zA-Z]', '', 'g'));
  v := replace(v, 'sah', '');
  pl := regexp_replace(coalesce(p_phone_last, ''), '[^0-9]', '', 'g');
  if length(v) < 6 or length(pl) <> 4 then
    return json_build_object('found', false, 'error', 'bad_input');
  end if;
  v := left(v, 6);
  if not public.rl_hit('st:' || v, 20, 3600) then
    return json_build_object('found', false, 'error', 'rate_limited');
  end if;
  select * into o from public.orders_v2 where left(id::text, 6) = v;
  if o.id is null or right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 4) <> pl then
    return json_build_object('found', false);
  end if;
  select coalesce(json_agg(json_build_object('sender', m.sender, 'body', m.body, 'at', m.created_at) order by m.created_at), '[]'::json)
    into msgs from public.orders_v2_messages m where m.order_id = o.id;
  return json_build_object(
    'found', true,
    'no', 'SAH-' || upper(left(o.id::text, 6)),
    'status', o.status,
    'pay_status', o.pay_status,
    'service_name', o.service_name,
    'created_at', o.created_at,
    'estimate_total', o.estimate_total,
    'receipt_uploaded_at', o.receipt_uploaded_at,
    'payment_confirmed_at', o.payment_confirmed_at,
    'pdf_ready', (o.pdf_path is not null),
    'messages', msgs);
end $$;
revoke all on function public.api_order_status(text, text) from public;
grant execute on function public.api_order_status(text, text) to anon, authenticated;
