-- حساب العميل: طلبات المستخدم المسجّل بس، من غير أي بارامتر من العميل.
create or replace function public.api_my_orders()
returns json language plpgsql security definer set search_path = public, extensions as $$
declare em text; out json;
begin
  em := lower(coalesce(auth.jwt()->>'email', ''));
  if em = '' then return json_build_object('ok', false, 'error', 'unauth'); end if;
  select coalesce(json_agg(json_build_object(
           'no', 'SAH-' || upper(left(o.id::text,6)),
           'status', o.status,
           'pay_status', o.pay_status,
           'service_slug', o.service_slug,
           'estimate_total', o.estimate_total,
           'created_at', o.created_at) order by o.created_at desc), '[]'::json)
    into out
    from public.orders_v2 o
   where lower(coalesce(o.customer_email,'')) = em;
  return json_build_object('ok', true, 'orders', out);
end $$;
revoke all on function public.api_my_orders() from public;
grant execute on function public.api_my_orders() to authenticated;
