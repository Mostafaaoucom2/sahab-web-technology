-- دوال مسارات الأدمن الجديدة — للمراجعة فقط.
-- الحالة: **مش مطبّق على أي قاعدة**، ولا على المعاينة. التطبيق محتاج موافقة.
-- كلها security definer وبتنادي admin_guard أول سطر، والسر هو نفسه admin_rpc في app_secrets.
-- مفيش service_role، ومفيش أي مفتاح بيتبعت للمتصفح: النداء بييجي من Pages Function بس.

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
    select o.* from public.orders_v2 o where o.id = p_id
  ) t;
  return out;
end $$;

-- ٣) تغيير الحالة. القيم المسموحة نفس قيد orders_v2.status، والـactor بيتسجل.
create or replace function public.admin_order_update(
  p_key_hash text, p_id uuid, p_status text, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  if p_status is null or p_status not in ('new','contacted','in_progress','done','cancelled') then
    raise exception 'bad_status' using errcode = '22023';
  end if;
  update public.orders_v2
     set status = p_status, updated_at = now()
   where id = p_id
  returning to_json(orders_v2.*) into out;
  if out is null then return null; end if;
  -- تسجيل مين غيّر إيه محتاج جدول أحداث مش موجود في المخطط الحالي.
  -- مش هخترع جدول هنا: القرار في المراجعة (إما جدول admin_audit أو الاعتماد على updated_at بس).
  -- p_actor متسجل في توقيع الدالة ومستني الجدول ده.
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

-- الصلاحيات: anon بينفّذ (الـWorker بيستخدم المفتاح العام)، لكن من غير السر مفيش نتيجة
revoke all on function public.admin_orders_list(text,int,int,text) from public, authenticated;
revoke all on function public.admin_order_get(text,uuid) from public, authenticated;
revoke all on function public.admin_order_update(text,uuid,text,uuid) from public, authenticated;
revoke all on function public.admin_stats(text) from public, authenticated;
grant execute on function public.admin_orders_list(text,int,int,text) to anon;
grant execute on function public.admin_order_get(text,uuid) to anon;
grant execute on function public.admin_order_update(text,uuid,text,uuid) to anon;
grant execute on function public.admin_stats(text) to anon;
