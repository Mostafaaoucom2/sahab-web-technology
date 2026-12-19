-- الدفعة المقدمة 50% — عمود المدفوع + تحديث الدوال
alter table public.orders_v2 add column if not exists paid_amount numeric not null default 0;

create or replace function public.api_order_get(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; msgs json;
begin
  select * into o from public.orders_v2 where token = p_token;
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,'body',m.body,'at',m.created_at)
                order by m.created_at), '[]'::json) into msgs
    from public.orders_v2_messages m where m.order_id = o.id;
  return json_build_object(
    'id', o.id, 'token', o.token, 'status', o.status, 'pay_status', o.pay_status,
    'service_name', o.service_name, 'details', o.details, 'addons', o.addons,
    'estimate_total', o.estimate_total, 'paid_amount', o.paid_amount,
    'deposit_due', ceil(coalesce(o.estimate_total,0)/2),
    'remaining', greatest(coalesce(o.estimate_total,0) - coalesce(o.paid_amount,0), 0),
    'deadline', o.deadline, 'created_at', o.created_at,
    'customer_name', o.customer_name, 'phone', o.phone,
    'receipt_uploaded_at', o.receipt_uploaded_at, 'payment_confirmed_at', o.payment_confirmed_at,
    'pdf_path', o.pdf_path, 'messages', msgs);
end $$;
revoke all on function public.api_order_get(uuid) from public;
grant execute on function public.api_order_get(uuid) to anon, authenticated;

create or replace function public.api_admin_orders(p_limit int default 50)
returns json language plpgsql security definer set search_path = public as $$
declare rows json;
begin
  if not public.v2_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into rows from (
    select o.id, o.token, o.created_at, o.service_name, o.customer_name, o.phone,
           o.customer_email, o.estimate_total, o.paid_amount,
           ceil(coalesce(o.estimate_total,0)/2) as deposit_due,
           greatest(coalesce(o.estimate_total,0) - coalesce(o.paid_amount,0), 0) as remaining,
           o.status, o.pay_status,
           o.receipt_path, o.receipt_uploaded_at, o.payment_confirmed_at, o.pdf_path,
           (select count(*) from public.orders_v2_messages m where m.order_id = o.id and m.sender='customer' and m.read_by_admin_at is null) as unread
      from public.orders_v2 o
     order by o.created_at desc
     limit greatest(1, least(coalesce(p_limit,50), 200))
  ) x;
  return rows;
end $$;
revoke all on function public.api_admin_orders(int) from public;
grant execute on function public.api_admin_orders(int) to authenticated;

drop function if exists public.api_admin_confirm_payment(uuid);
create or replace function public.api_admin_confirm_payment(p_order uuid, p_paid numeric default null)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; paid numeric;
begin
  if not public.v2_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select * into o from public.orders_v2 where id = p_order;
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  paid := coalesce(p_paid, nullif(o.paid_amount,0), o.estimate_total);
  update public.orders_v2
     set paid_amount = paid,
         pay_status = case when paid >= coalesce(o.estimate_total,0) then 'paid' else 'deposit_paid' end,
         payment_confirmed_at = now(), updated_at = now()
   where id = p_order returning * into o;
  return json_build_object('pay_status', o.pay_status, 'paid_amount', o.paid_amount,
    'total', o.estimate_total, 'remaining', greatest(coalesce(o.estimate_total,0)-coalesce(o.paid_amount,0),0),
    'payment_confirmed_at', o.payment_confirmed_at);
end $$;
revoke all on function public.api_admin_confirm_payment(uuid, numeric) from public;
grant execute on function public.api_admin_confirm_payment(uuid, numeric) to authenticated;

-- (2) حالة deposit_paid مسموحة + رسالة النظام في الشات
alter table public.orders_v2 drop constraint if exists orders_v2_pay_status_check;
alter table public.orders_v2 add constraint orders_v2_pay_status_check
  check (pay_status in ('awaiting_transfer','review','paid','deposit_due','deposit_paid'));
alter table public.orders_v2_messages drop constraint if exists orders_v2_messages_sender_check;
alter table public.orders_v2_messages add constraint orders_v2_messages_sender_check
  check (sender in ('customer','admin','system'));
