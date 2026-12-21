-- إنشاء الطلب من المسار الآمن: السعر بيتحسب في القاعدة من price_book، والتوكن بيتخزن hash.
-- يتشغّل بعد db/price-integrity.sql وdb/orders-v2.sql. آمن للتشغيل أكتر من مرة.
-- تراجع: drop function if exists public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean);

create table if not exists public.app_config (key text primary key, value text not null);
revoke all on public.app_config from anon, authenticated;

create or replace function public.api_order_create_secure(
  p_secret text,
  p_service_slug text,
  p_details text,
  p_phone text,
  p_name text,
  p_email text,
  p_deadline text,
  p_addons jsonb default null,
  p_urgent boolean default false
) returns json language plpgsql security definer set search_path = public as $$
declare
  o public.orders_v2;
  v_token text;
  v_base numeric;
  v_addons numeric := 0;
  v_pct numeric := 0;
  v_id text;
  v_total numeric;
begin
  -- ١) السر الداخلي: مفيش سر مضبوط = مفيش إنشاء طلبات
  if coalesce(p_secret,'') = '' or p_secret <> coalesce((select value from public.app_config where key = 'order_rpc_secret'), '') then
    raise exception 'forbidden' using errcode='42501';
  end if;

  -- ٢) السعر من دفتر الأسعار بس. أي خدمة أو إضافة مش معروفة = رفض
  select price into v_base from public.price_book
   where key = p_service_slug and kind in ('svc','pkg') limit 1;
  if v_base is null then raise exception 'unknown_service' using errcode='22023'; end if;

  for v_id in select jsonb_array_elements_text(coalesce(p_addons,'[]'::jsonb)) loop
    declare v_price numeric;
    begin
      select price into v_price from public.price_book where key = v_id and kind = 'addon' limit 1;
      if v_price is null then raise exception 'unknown_addon' using errcode='22023'; end if;
      v_addons := v_addons + v_price;
    end;
  end loop;

  if coalesce(p_urgent,false) then
    select value::numeric into v_pct from public.app_config where key = 'urgent_pct';
    v_pct := coalesce(v_pct, 0);
  end if;

  v_total := round((v_base + v_addons) * (1 + v_pct / 100.0), 2);

  -- ٣) توكن 192 بت، الهاش بس اللي يتخزن
  v_token := encode(gen_random_bytes(24), 'hex');
  insert into public.orders_v2 (token_hash, service_slug, service_name, details, phone, deadline,
                                customer_name, customer_email, estimate_total, addons)
  values (encode(digest(v_token,'sha256'),'hex'),
          left(coalesce(p_service_slug,''),80), left(coalesce(p_service_slug,''),160),
          trim(p_details), left(trim(p_phone),40), left(coalesce(p_deadline,''),200),
          left(coalesce(p_name,''),120), left(coalesce(p_email,''),160),
          v_total, p_addons)
  returning * into o;

  -- التوكن الخام بيخرج من هنا مرة واحدة بس
  return json_build_object('token', v_token, 'id', o.id, 'estimate_total', o.estimate_total);
end $$;

revoke all on function public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean) from public;
revoke all on function public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean) from anon, authenticated;
-- المسار الآمن بيتنادى من Pages Function بمفتاح anon + السر الداخلي، فالصلاحية لازم تفضل موجودة
grant execute on function public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean) to anon;
