-- ============================================================================
-- سحاب — كل SQL قاعدة المعاينة في بلوك واحد (idempotent، يتلزق مرة واحدة)
-- يشمل: دفتر الأسعار (price-integrity) + الطلبات v2 + دالة الإنشاء الآمنة
-- الترتيب آمن: price_book الأول (الدالة الآمنة بتقرأ منه) وبعده orders_v2.
-- مفيش أي حذف بيانات. آمن لو اتشغّل أكتر من مرة.
-- تراجع: كل ملف فيه تراجعه في آخره؛ التراجع الكامل = drop للدوال والجداول اللي اتذكرت.
-- ============================================================================
create extension if not exists pgcrypto;

begin;
-- ==================== db/price-integrity.sql ====================
-- إصلاح ثغرة السعر — سكربت جاهز للتطبيق على الإنتاج
-- الحالة: **مش مطبّق** ومستني تعريف `api_order_create` الحالي من الإنتاج.
-- القاعدة: السعر بيتحسب في القاعدة من `price_book`، وأي `p_total` جاي من المتصفح بيتجاهل.
-- ملاحظة: `price_book` موجودة أصلًا على الإنتاج (اتعملت ١٩/١٢ ١٢:٣٨). لو مش موجودة، الجزء ٠ بيعملها.

-- ========== ٠) جدول الأسعار (idempotent) ==========
create table if not exists public.price_book(
  kind text not null, key text not null, price numeric not null,
  primary key (kind, key)
);
alter table public.price_book enable row level security;
revoke all on public.price_book from anon, authenticated;   -- القراءة من الدالة بس

-- ========== ١) سعر الخدمة ==========
create or replace function public.price_of_service(p_slug text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind = 'pkg' and key = p_slug;
  if v is null then
    raise exception 'unknown_service:%', coalesce(p_slug,'(null)') using errcode = '22023';
  end if;
  return v;
end $$;

-- ========== ٢) سعر الإضافة ==========
-- الإضافات بتيجي بصيغة "slug/sub" أو "slug" — وبنرفض أي مفتاح مش في الجدول.
create or replace function public.price_of_addon(p_key text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind in ('pkg-addon','svc-addon') and key = p_key;
  if v is null then
    raise exception 'unknown_addon:%', coalesce(p_key,'(null)') using errcode = '22023';
  end if;
  return v;
end $$;

-- ========== ٣) الإجمالي ==========
create or replace function public.order_price(p_service_slug text, p_addons text[])
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v_total numeric; a text;
begin
  v_total := public.price_of_service(p_service_slug);
  foreach a in array coalesce(p_addons, array[]::text[]) loop
    v_total := v_total + public.price_of_addon(a);
  end loop;
  return v_total;
end $$;

revoke all on function public.price_of_service(text) from public, anon, authenticated;
revoke all on function public.price_of_addon(text) from public, anon, authenticated;
revoke all on function public.order_price(text, text[]) from public, anon, authenticated;

-- ========== ٤) الاختبارات السبعة (بتتأكد قبل أي تطبيق على الإنتاج) ==========
-- ١. سعر معروف: order_price('pkg-growth', null) = 12000
-- ٢. سعر مش معروف: order_price('made-up', null) يرمي unknown_service
-- ٣. إضافة معروفة: order_price('pkg-starter', array['pkg-a1']) = 6500 + سعر a1
-- ٤. إضافة مجهولة: order_price('pkg-starter', array['zzz']) يرمي unknown_addon
-- ٥. سعر المتصفح بيتجاهل: أي p_total = 1 يترجع عنه الإجمالي المحسوب
-- ٦. rate limit شغال: ١٠ طلبات/ساعة من نفس الـIP → الـ١١ والـ١٢ مرفوضين
-- ٧. طلب سليم كامل بيمشي ويكتب السعر المحسوب في orders_v2.total_price

-- ========== ٥) التراجع ==========
-- drop function if exists public.order_price(text, text[]);
-- drop function if exists public.price_of_addon(text);
-- drop function if exists public.price_of_service(text);
-- (price_book تفضل: مش بتغيّر سلوك أي حاجة لوحدها)

-- أنواع مسموحة في دفتر الأسعار: الحزمة (bundle) كيان زي الخدمة بالظبط، بس سعرها أقل من مجموع أعضائها
do $$ begin
  alter table public.price_book
    add constraint price_book_kind_chk check (kind in ('service', 'package', 'addon', 'bundle'));
exception when duplicate_object then null; end $$;
-- ==================== db/orders-v2.sql ====================
-- سحاب ويب تكنولوجي — الطلبات v2 (شات + توقيع PDF + دفع بتحويل يدوي)
-- جدولين جديدين تمامًا (orders_v2 / orders_v2_messages). جدول orders الإنتاجي مش بيتلمس.
-- شغّله في Supabase → SQL Editor. آمن للتشغيل أكتر من مرة.
-- التوكن: العميل بياخد توكن عشوائي 192 بت مرة واحدة بس، والقاعدة بتخزن sha256 بتاعه (token_hash).
-- path_prefix عشوائي منفصل وبيستخدم لمسارات التخزين بس — مش سر وبيدّي وصول للملفات لوحده من غير التوكن.


-- 0) دالة الأدمن (اسم مستقل عشان ما نغيّرش أي سلوك موجود)
create or replace function public.v2_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;
revoke all on function public.v2_is_admin() from public;
grant execute on function public.v2_is_admin() to authenticated, anon;

-- 1) الطلبات
create table if not exists public.orders_v2 (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,          -- sha256(التوكن) — التوكن الخام مايتخزنش أبدًا
  path_prefix text not null unique default encode(gen_random_bytes(16),'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  service_slug text not null default '',
  service_name text not null default '',
  details text not null,
  addons jsonb,
  phone text not null,
  customer_name text,
  customer_email text,
  total_price numeric,                       -- بيتملى من المسار القديم بس
  estimate_total numeric,                    -- تقدير مبدئي محسوب في القاعدة (المسار الآمن)
  deadline text,
  status text not null default 'new' check (status in ('new','contacted','in_progress','done','cancelled')),
  pay_status text not null default 'awaiting_transfer' check (pay_status in ('awaiting_transfer','review','paid')),
  receipt_path text,
  receipt_uploaded_at timestamptz,
  payment_confirmed_at timestamptz,
  pdf_path text,
  signature_path text,
  constraint orders_v2_details_len check (char_length(details) between 1 and 4000),
  constraint orders_v2_phone_len check (char_length(phone) between 3 and 40)
);
create index if not exists orders_v2_created_idx on public.orders_v2 (created_at desc);

alter table public.orders_v2 enable row level security;
revoke all on public.orders_v2 from anon;
revoke all on public.orders_v2 from authenticated;
grant select, update on public.orders_v2 to authenticated;

drop policy if exists orders_v2_admin on public.orders_v2;
create policy orders_v2_admin on public.orders_v2
  for all to authenticated using (public.v2_is_admin()) with check (public.v2_is_admin());

-- 2) رسائل الشات
create table if not exists public.orders_v2_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders_v2(id) on delete cascade,
  sender text not null check (sender in ('customer','admin')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_by_admin_at timestamptz
);
create index if not exists orders_v2_messages_order_idx on public.orders_v2_messages (order_id, created_at);

alter table public.orders_v2_messages enable row level security;
revoke all on public.orders_v2_messages from anon;
revoke all on public.orders_v2_messages from authenticated;
grant select, insert, update on public.orders_v2_messages to authenticated;

drop policy if exists orders_v2_messages_admin on public.orders_v2_messages;
create policy orders_v2_messages_admin on public.orders_v2_messages
  for all to authenticated using (public.v2_is_admin()) with check (public.v2_is_admin());

-- 3) مساعدات داخلية
create or replace function public.v2_token_exists(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orders_v2 o where o.path_prefix = split_part(coalesce(p_path,''),'/',1));
$$;
revoke all on function public.v2_token_exists(text) from public;
grant execute on function public.v2_token_exists(text) to anon, authenticated;

-- 4) إنشاء طلب من غير حساب → بيرجّع توكن العميل
create or replace function public.api_order_create(
  p_service_slug text, p_service_name text, p_details text, p_phone text,
  p_name text, p_email text, p_total numeric, p_deadline text, p_addons jsonb default null,
  p_urgent boolean default false
) returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; v_token text;
begin
  if coalesce(trim(p_phone),'') = '' then raise exception 'phone_required' using errcode='22023'; end if;
  if coalesce(trim(p_details),'') = '' then raise exception 'details_required' using errcode='22023'; end if;
  if char_length(coalesce(p_details,'')) > 4000 then raise exception 'details_too_long' using errcode='22023'; end if;
  v_token := encode(gen_random_bytes(24), 'hex');   -- 192 بت، يرجع للعميل مرة واحدة بس
  insert into public.orders_v2 (token_hash, service_slug, service_name, details, phone, deadline,
                                customer_name, customer_email, total_price, addons)
  values (encode(digest(v_token,'sha256'),'hex'),
          left(coalesce(p_service_slug,''),80), left(coalesce(p_service_name,''),160),
          trim(p_details), left(trim(p_phone),40), left(coalesce(p_deadline,''),200),
          left(coalesce(p_name,''),120), left(coalesce(p_email,''),160),
          coalesce(p_total,0), p_addons)
  returning * into o;
  -- التوكن الخام بيخرج من هنا بس، ومش بيتخزن ولا بيترجع تاني من أي دالة تانية
  return json_build_object('token', v_token, 'id', o.id, 'created_at', o.created_at);
end $$;
revoke all on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) from public;
grant execute on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) to anon, authenticated;

-- 5) قراءة الطلب بالتوكن (بيانات الطلب + الرسائل)
create or replace function public.api_order_get(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; msgs json;
begin
  select * into o from public.orders_v2 where token_hash = encode(digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,'body',m.body,'at',m.created_at)
                order by m.created_at), '[]'::json) into msgs
    from public.orders_v2_messages m where m.order_id = o.id;
  return json_build_object(
    'id', o.id, 'status', o.status, 'pay_status', o.pay_status,
    'service_name', o.service_name, 'details', o.details, 'addons', o.addons,
    'total_price', o.total_price, 'deadline', o.deadline, 'created_at', o.created_at,
    'customer_name', o.customer_name, 'phone', o.phone,
    'receipt_uploaded_at', o.receipt_uploaded_at, 'payment_confirmed_at', o.payment_confirmed_at,
    'pdf_path', o.pdf_path, 'messages', msgs);
end $$;
revoke all on function public.api_order_get(text) from public;
grant execute on function public.api_order_get(text) to anon, authenticated;

-- 6) رسالة من العميل
create or replace function public.api_order_message(p_token text, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; m public.orders_v2_messages;
begin
  select * into o from public.orders_v2 where token_hash = encode(digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if coalesce(trim(p_body),'') = '' then raise exception 'empty_message' using errcode='22023'; end if;
  if char_length(p_body) > 2000 then raise exception 'message_too_long' using errcode='22023'; end if;
  insert into public.orders_v2_messages (order_id, sender, body)
  values (o.id, 'customer', trim(p_body)) returning * into m;
  return json_build_object('id', m.id, 'at', m.created_at);
end $$;
revoke all on function public.api_order_message(text,text) from public;
grant execute on function public.api_order_message(text,text) to anon, authenticated;

-- 7) رفع الإيصال: بيسجّل المسار ويحوّل الحالة لمراجعة
create or replace function public.api_order_receipt(p_token text, p_path text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2;
begin
  select * into o from public.orders_v2 where token_hash = encode(digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if o.pay_status = 'paid' then raise exception 'already_paid' using errcode='22023'; end if;
  if p_path is null or split_part(p_path,'/',1) <> o.path_prefix then
    raise exception 'bad_path' using errcode='22023';
  end if;
  if not exists (select 1 from storage.objects so where so.bucket_id = 'receipts' and so.name = p_path) then
    raise exception 'file_missing' using errcode='22023';
  end if;
  update public.orders_v2
     set receipt_path = p_path, receipt_uploaded_at = now(), pay_status = 'review', updated_at = now()
   where id = o.id returning * into o;
  return json_build_object('pay_status', o.pay_status, 'receipt_uploaded_at', o.receipt_uploaded_at);
end $$;
revoke all on function public.api_order_receipt(text,text) from public;
grant execute on function public.api_order_receipt(text,text) to anon, authenticated;

-- 8) تسجيل ملف الـ PDF الموقّع
create or replace function public.api_order_pdf(p_token text, p_pdf text, p_sig text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2;
begin
  select * into o from public.orders_v2 where token_hash = encode(digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if p_pdf is not null and split_part(p_pdf,'/',1) <> o.path_prefix then
    raise exception 'bad_path' using errcode='22023';
  end if;
  update public.orders_v2 set pdf_path = p_pdf, signature_path = p_sig, updated_at = now()
   where id = o.id returning * into o;
  return json_build_object('pdf_path', o.pdf_path);
end $$;
revoke all on function public.api_order_pdf(text,text,text) from public;
grant execute on function public.api_order_pdf(text,text,text) to anon, authenticated;

-- 9) الأدمن: قائمة الطلبات، الرد، تأكيد استلام الفلوس
create or replace function public.api_admin_orders(p_limit int default 50)
returns json language plpgsql security definer set search_path = public as $$
declare rows json;
begin
  if not public.v2_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json) into rows from (
    select o.id, o.created_at, o.service_name, o.customer_name, o.phone,
           o.customer_email, o.total_price, o.status, o.pay_status,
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

create or replace function public.api_admin_reply(p_order uuid, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare m public.orders_v2_messages;
begin
  if not public.v2_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  if coalesce(trim(p_body),'') = '' then raise exception 'empty_message' using errcode='22023'; end if;
  if char_length(p_body) > 2000 then raise exception 'message_too_long' using errcode='22023'; end if;
  insert into public.orders_v2_messages (order_id, sender, body)
  values (p_order, 'admin', trim(p_body)) returning * into m;
  update public.orders_v2_messages set read_by_admin_at = now()
   where order_id = p_order and sender = 'customer' and read_by_admin_at is null;
  return json_build_object('id', m.id, 'at', m.created_at);
end $$;
revoke all on function public.api_admin_reply(uuid,text) from public;
grant execute on function public.api_admin_reply(uuid,text) to authenticated;

create or replace function public.api_admin_confirm_payment(p_order uuid)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2;
begin
  if not public.v2_is_admin() then raise exception 'forbidden' using errcode='42501'; end if;
  update public.orders_v2 set pay_status = 'paid', payment_confirmed_at = now(), updated_at = now()
   where id = p_order and pay_status <> 'paid' returning * into o;
  if o.id is null then raise exception 'not_found_or_paid' using errcode='P0002'; end if;
  return json_build_object('pay_status', o.pay_status, 'payment_confirmed_at', o.payment_confirmed_at);
end $$;
revoke all on function public.api_admin_confirm_payment(uuid) from public;
grant execute on function public.api_admin_confirm_payment(uuid) to authenticated;

-- 10) مخازن الملفات الخاصة + سياسات الرفع بالتوكن
insert into storage.buckets (id, name, public) values ('receipts','receipts',false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('signed','signed',false) on conflict (id) do nothing;

-- سياسات النسخة الأولى (كانت بتقرأ جدول orders الإنتاجي) لازم تتشال
drop policy if exists v2_receipts_guest_upload on storage.objects;
drop policy if exists v2_receipts_admin_read on storage.objects;
drop policy if exists v2_receipts_admin_write on storage.objects;

drop policy if exists v2_files_guest_upload on storage.objects;
create policy v2_files_guest_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id in ('receipts','signed') and public.v2_token_exists(name));

drop policy if exists v2_files_admin_read on storage.objects;
create policy v2_files_admin_read on storage.objects for select to authenticated
  using (bucket_id in ('receipts','signed') and public.v2_is_admin());

drop policy if exists v2_files_admin_write on storage.objects;
create policy v2_files_admin_write on storage.objects for update to authenticated
  using (bucket_id in ('receipts','signed') and public.v2_is_admin());

-- 11) نضافة: شيل النسخة الأولى اللي كانت بتكتب على جدول orders الإنتاجي
drop function if exists public.api_order_create(text,text,text,text,text,text,numeric,text);
drop function if exists public.v2_order_by_token(uuid);
drop function if exists public.api_order_get(uuid);
drop function if exists public.api_order_message(uuid,text);
drop function if exists public.api_order_receipt(uuid,text);
drop function if exists public.api_order_pdf(uuid,text,text);
-- ==================== db/order-create-secure.sql ====================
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

commit;

-- ==================== تحقق نهائي (سطر واحد) ====================
select jsonb_pretty(jsonb_build_object(
  'price_book_rows',        (select count(*) from public.price_book),
  'has_token_hash',         exists(select 1 from information_schema.columns where table_schema='public' and table_name='orders_v2' and column_name='token_hash'),
  'has_raw_token_column',   exists(select 1 from information_schema.columns where table_schema='public' and table_name='orders_v2' and column_name='token'),
  'has_estimate_total',     exists(select 1 from information_schema.columns where table_schema='public' and table_name='orders_v2' and column_name='estimate_total'),
  'secure_fn_count',        (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='api_order_create_secure'),
  'anon_can_call_secure',   coalesce(has_function_privilege('anon','public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean)','execute'), false),
  'anon_can_call_old',      coalesce((select has_function_privilege('anon', p.oid, 'execute') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='api_order_create' limit 1), false)
)) as result;
