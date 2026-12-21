-- دوال مسارات الأدمن الجديدة — للمراجعة فقط.
-- الحالة: **مش مطبّق على أي قاعدة**، ولا على المعاينة. التطبيق محتاج موافقة.
-- كلها security definer وبتنادي admin_guard أول سطر، والسر هو نفسه admin_rpc في app_secrets.
-- مفيش service_role، ومفيش أي مفتاح بيتبعت للمتصفح: النداء بييجي من Pages Function بس.


-- ٠) سجل التغييرات: مين غيّر إيه وإمتى.
-- RLS مفعّل ومفيش أي policy، وصلاحيات anon مسحوبة: مفيش وصول مباشر للجدول أبدًا.
-- القراءة والكتابة بس من الدوال اللي تحت، وكلها بتعدي على admin_guard.
create table if not exists public.order_events (
  id         bigserial primary key,
  order_id   uuid not null references public.orders_v2(id) on delete cascade,
  actor      uuid,
  action     text not null check (action in ('status','receipt','note')),
  from_value text,
  to_value   text,
  at         timestamptz not null default now()
);
create index if not exists order_events_order_at_idx on public.order_events(order_id, at desc);
alter table public.order_events enable row level security;
revoke all on public.order_events from public, anon, authenticated;

-- ١) قائمة الطلبات
create or replace function public.admin_orders_list(
  p_key_hash text, p_limit int default 25, p_offset int default 0, p_status text default null
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into out from (
    select o.id, o.token, o.service_slug, o.service_name, o.customer_name, o.phone,
           o.total_price, o.paid_amount, o.status, o.pay_status, o.created_at, o.updated_at,
           o.receipt_uploaded_at, o.payment_confirmed_at
      from public.orders_v2 o
     where (p_status is null or o.status = p_status)
     order by o.created_at desc
     limit greatest(least(coalesce(p_limit,25),100),1)
    offset greatest(coalesce(p_offset,0),0)
  ) t;
  return out;
end $$;

-- ٢) طلب واحد
create or replace function public.admin_order_get(p_key_hash text, p_id uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select to_json(t) into out from (
    select o.id, o.token, o.service_slug, o.service_name, o.details, o.deadline,
           o.customer_name, o.customer_email, o.phone, o.addons,
           o.total_price, o.client_total, o.paid_amount, o.status, o.pay_status,
           o.receipt_path, o.receipt_uploaded_at, o.payment_confirmed_at,
           o.created_at, o.updated_at,
           -- الرسائل: اللوحة بتعرضها جوه تفاصيل الطلب، فبترجع مع الصف نفسه
           (select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,'body',m.body,'at',m.created_at) order by m.created_at), '[]'::json)
              from public.orders_v2_messages m where m.order_id = o.id) as messages
      from public.orders_v2 o where o.id = p_id
  ) t;
  return out;
end $$;

-- ٣) تغيير الحالة. القيم المسموحة نفس قيد orders_v2.status، والـactor بيتسجل.
-- ملاحظة معروفة: القائمة مكتوبة مرتين (هنا وفي قيد الجدول). لو القيد اتغير، الدالة لازم تتغير معاه.
create or replace function public.admin_order_update(
  p_key_hash text, p_id uuid, p_status text, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json; v_old_status text;
begin
  perform public.admin_guard(p_key_hash);
  if p_status is null or p_status not in ('new','contacted','in_progress','done','cancelled') then
    raise exception 'bad_status' using errcode = '22023';
  end if;
  select status into v_old_status from public.orders_v2 where id = p_id;
  update public.orders_v2
     set status = p_status, updated_at = now()
   where id = p_id
  returning to_json(orders_v2.*) into out;
  if out is null then return null; end if;
  -- السجل جوه نفس المعاملة: لو الـupdate رجع، الصف بيتكتب معاه أو مفيش حاجة بتتكتب.
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'status', v_old_status, p_status);
  return out;
end $$;

-- ٤) عدادات اللوحة
create or replace function public.admin_stats(p_key_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object(
    'total', (select count(*) from public.orders_v2),
    'by_status', (select coalesce(json_object_agg(status, c), '{}'::json)
                    from (select status, count(*) c from public.orders_v2 group by status) x),
    'awaiting_transfer', (select count(*) from public.orders_v2 where pay_status = 'awaiting_transfer'),
    'review', (select count(*) from public.orders_v2 where pay_status = 'review'),
    'paid', (select count(*) from public.orders_v2 where pay_status = 'paid')
  ) into out;
  return out;
end $$;

-- ٦) رد الأدمن على العميل. بيتسجل في order_events بـaction='note'.
create or replace function public.admin_order_reply(p_key_hash text, p_id uuid, p_body text, p_actor uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  if coalesce(trim(p_body),'') = '' or char_length(p_body) > 2000 then
    raise exception 'bad_body' using errcode = '22023';
  end if;
  if not exists (select 1 from public.orders_v2 where id = p_id) then return null; end if;
  insert into public.orders_v2_messages (order_id, sender, body) values (p_id, 'admin', trim(p_body));
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'note', null, left(trim(p_body), 200));
  select json_build_object('ok', true) into out;
  return out;
end $$;

-- ٧) تأكيد وصول المبلغ. بيتسجل في order_events بـaction='receipt'.
create or replace function public.admin_order_confirm_payment(p_key_hash text, p_id uuid, p_paid numeric, p_actor uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json; v_old text;
begin
  perform public.admin_guard(p_key_hash);
  if p_paid is null or p_paid < 0 then raise exception 'bad_amount' using errcode = '22023'; end if;
  select pay_status into v_old from public.orders_v2 where id = p_id;
  update public.orders_v2
     set paid_amount = p_paid,
         pay_status = 'paid',
         payment_confirmed_at = now(),
         updated_at = now()
   where id = p_id
  returning to_json(orders_v2.*) into out;
  if out is null then return null; end if;
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'receipt', v_old, 'paid:' || p_paid::text);
  return out;
end $$;

-- ٥) سجل تغييرات طلب واحد (قراءة، من وراء admin_guard)
create or replace function public.admin_order_events(p_key_hash text, p_id uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into out from (
    select e.id, e.actor, e.action, e.from_value, e.to_value, e.at
      from public.order_events e where e.order_id = p_id order by e.at desc
  ) t;
  return out;
end $$;

-- الصلاحيات: anon بينفّذ (الـWorker بيستخدم المفتاح العام)، لكن من غير السر مفيش نتيجة
revoke all on function public.admin_orders_list(text,int,int,text) from public, authenticated;
revoke all on function public.admin_order_get(text,uuid) from public, authenticated;
revoke all on function public.admin_order_update(text,uuid,text,uuid) from public, authenticated;
revoke all on function public.admin_stats(text) from public, authenticated;
grant execute on function public.admin_orders_list(text,int,int,text) to service_role;
grant execute on function public.admin_order_get(text,uuid) to service_role;
grant execute on function public.admin_order_update(text,uuid,text,uuid) to service_role;
grant execute on function public.admin_stats(text) to service_role;
revoke all on function public.admin_order_events(text,uuid) from public, authenticated;
grant execute on function public.admin_order_events(text,uuid) to service_role;
revoke all on function public.admin_order_reply(text,uuid,text,uuid) from public, authenticated;
revoke all on function public.admin_order_confirm_payment(text,uuid,numeric,uuid) from public, authenticated;
grant execute on function public.admin_order_reply(text,uuid,text,uuid) to service_role;
grant execute on function public.admin_order_confirm_payment(text,uuid,numeric,uuid) to service_role;
