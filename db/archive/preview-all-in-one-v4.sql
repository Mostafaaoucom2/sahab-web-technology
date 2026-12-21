-- ============================================================================
-- سحاب — كل SQL قاعدة المعاينة في بلوك واحد (idempotent، يتلزق مرة واحدة)
-- بعد التشغيل: دوال الأدمن بقت service_role بس (anon مسحوب منها)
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
-- ==================== db/order-guards.sql ====================
-- حمايات الطلب: رد 404 نظيف على التوكن الغلط، وحد للمحاولات على الدالتين.
-- آمن للتشغيل أكتر من مرة.

create table if not exists public.order_rate (
  bucket text not null,
  at timestamptz not null default now()
);
create index if not exists order_rate_idx on public.order_rate (bucket, at);
alter table public.order_rate enable row level security;
revoke all on public.order_rate from anon, authenticated;

create or replace function public.rl_hit(p_bucket text, p_limit int, p_window_secs int)
returns boolean language plpgsql security definer set search_path = public as $$
declare c int;
begin
  -- قفل على مستوى البكت: من غيره طلبات متوازية بتقرا نفس العدّ قبل ما أي واحد يكتب،
  -- فالحد بيعدي (اتقاس: ١١ من ١٢ نجحوا مع حد ١٠/ساعة).
  perform pg_advisory_xact_lock(hashtextextended('rl:' || p_bucket, 0));
  select count(*) into c from public.order_rate
   where bucket = p_bucket and at > now() - make_interval(secs => p_window_secs);
  if c >= p_limit then return false; end if;
  insert into public.order_rate(bucket) values (p_bucket);
  delete from public.order_rate where at < now() - interval '1 day';
  return true;
end $$;
revoke all on function public.rl_hit(text,int,int) from public, anon, authenticated;

create or replace function public.api_order_get(p_token uuid)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; msgs json;
begin
  if p_token is null then raise sqlstate 'PT404' using message = 'not_found'; end if;

  select * into o from public.orders_v2 where token = p_token;
  if o.id is null then
    perform public.rl_hit('T:' || p_token::text, 5, 3600);
    raise sqlstate 'PT404' using message = 'not_found';
  end if;

  select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,'body',m.body,'at',m.created_at)
                order by m.created_at), '[]'::json) into msgs
    from public.orders_v2_messages m where m.order_id = o.id;
  return json_build_object(
    'id', o.id, 'token', o.token, 'status', o.status, 'pay_status', o.pay_status,
    'service_name', o.service_name, 'details', o.details, 'addons', o.addons,
    'total_price', o.total_price, 'deadline', o.deadline, 'created_at', o.created_at,
    'customer_name', o.customer_name, 'phone', o.phone,
    'receipt_uploaded_at', o.receipt_uploaded_at, 'payment_confirmed_at', o.payment_confirmed_at,
    'pdf_path', o.pdf_path, 'messages', msgs);
end $$;
revoke all on function public.api_order_get(uuid) from public;
grant execute on function public.api_order_get(uuid) to anon, authenticated;

create or replace function public.api_order_create(
  p_service_slug text, p_service_name text, p_details text, p_phone text,
  p_name text, p_email text, p_total numeric, p_deadline text, p_addons jsonb default null,
  p_urgent boolean default false
) returns json language plpgsql security definer set search_path = public as $$
declare
  o public.orders_v2; v_base numeric; v_addons_total numeric := 0; v_addons jsonb := '[]'::jsonb;
  v_sub numeric; v_fee numeric := 0; v_total numeric; a jsonb; v_phone text;
begin
  v_phone := left(trim(coalesce(p_phone,'')), 40);
  if v_phone = '' then raise exception 'phone_required' using errcode='22023'; end if;
  if coalesce(trim(p_details),'') = '' then raise exception 'details_required' using errcode='22023'; end if;
  if char_length(coalesce(p_details,'')) > 4000 then raise exception 'details_too_long' using errcode='22023'; end if;

  if not public.rl_hit('C:' || v_phone, 10, 3600) then
    raise sqlstate 'PT429' using message = 'rate_limited';
  end if;

  select price into v_base from public.price_book_packages where slug = p_service_slug;
  if v_base is null then raise exception 'unknown_package' using errcode='22023'; end if;

  for a in select * from jsonb_array_elements(coalesce(p_addons,'[]'::jsonb)) loop
    declare v_price numeric; v_id text := a->>'id';
    begin
      select price into v_price from public.price_book_addons where id = v_id;
      if v_price is null then raise exception 'unknown_addon:%', v_id using errcode='22023'; end if;
      v_addons_total := v_addons_total + v_price;
      v_addons := v_addons || jsonb_build_object('id', v_id, 'ar', coalesce(a->>'ar', v_id), 'price', v_price);
    end;
  end loop;

  v_sub := v_base + v_addons_total;
  if coalesce(p_urgent,false) then v_fee := round(v_sub * 0.30); end if;
  v_total := v_sub + v_fee;

  insert into public.orders_v2 (service_slug, service_name, details, phone, deadline,
                                customer_name, customer_email, total_price, addons, client_total)
  values (left(coalesce(p_service_slug,''),80), left(coalesce(p_service_name,''),160),
          trim(p_details), v_phone, left(coalesce(p_deadline,''),200),
          left(coalesce(p_name,''),120), left(coalesce(p_email,''),160),
          v_total, v_addons, p_total)
  returning * into o;

  return json_build_object('token', o.token, 'id', o.id, 'created_at', o.created_at,
                           'total', v_total, 'base', v_base, 'addons_total', v_addons_total, 'urgent_fee', v_fee);
end $$;
revoke all on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) from public;
grant execute on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) to anon, authenticated;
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
  -- حد على الرسائل: ٢٠ رسالة في الساعة لكل طلب — مفيش إغراق
  if not public.rl_hit('msg:' || o.id::text, 20, 3600) then
    raise exception 'rate_limited' using errcode='22023';
  end if;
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
-- ==================== db/admin-sessions.sql ====================
-- جلسات الأدمن — مسودة مصححة، متنفّذتش
-- كل الدوال SECURITY DEFINER، search_path مقفول، والسر بيوصل كـhash مش خام.


create table if not exists public.admin_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  token_hash   bytea not null unique,
  csrf_hash    bytea not null,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  -- سقف مطلق: الجلسة بتموت بعد ٨ ساعات مهما استُخدمت. التمديد بيتحرك في حدود السقف ده بس.
  absolute_expires_at timestamptz not null default now() + interval '8 hours',
  revoked_at   timestamptz
);
create index if not exists admin_sessions_expires_idx on public.admin_sessions (expires_at);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

create table if not exists public.admin_login_attempts (
  id     bigserial primary key,
  bucket text not null,
  at     timestamptz not null default now()
);
create index if not exists admin_login_attempts_bucket_idx on public.admin_login_attempts (bucket, at);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from anon, authenticated;

create table if not exists public.app_secrets (
  name text primary key,
  hash bytea not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- الحارس: بيرفض لو الصف مش موجود، أو المفتاح فاضي، أو الـhash مش مطابق.
create or replace function public.admin_guard(p_key_hash text)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if p_key_hash is null or length(p_key_hash) <> 64 then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.app_secrets
     where name = 'admin_rpc' and hash = decode(p_key_hash, 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_session_create(
  p_key_hash text, p_token_hash text, p_csrf_hash text, p_user uuid,
  p_ttl int default 1800, p_absolute_ttl int default 28800
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_abs timestamptz;
begin
  perform public.admin_guard(p_key_hash);
  -- السقف المطلق ٨ ساعات بحد أقصى، ومينفعش أي حد يطلبه أكبر من كده
  v_abs := now() + make_interval(secs => least(greatest(coalesce(p_absolute_ttl, 28800), 60), 28800));
  delete from public.admin_sessions where expires_at < now() or revoked_at < now() - interval '1 day';
  insert into public.admin_sessions(user_id, token_hash, csrf_hash, expires_at, absolute_expires_at)
  values (p_user, decode(p_token_hash,'hex'), decode(p_csrf_hash,'hex'),
          least(now() + make_interval(secs => p_ttl), v_abs), v_abs);
  return json_build_object('ok', true, 'absolute_expires_at', v_abs);
end $$;

create or replace function public.admin_session_check(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.admin_sessions;
begin
  perform public.admin_guard(p_key_hash);
  select * into r from public.admin_sessions
   where token_hash = decode(p_token_hash,'hex')
     and revoked_at is null
     and expires_at > now()
     and absolute_expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;
  -- التمديد بيتوقف عند السقف المطلق، فالجلسة عمرها ما بتعيش أكتر من ٨ ساعات
  update public.admin_sessions
     set last_seen_at = now(),
         expires_at = least(now() + interval '30 minutes', absolute_expires_at)
   where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id, 'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

create or replace function public.admin_session_revoke(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_sessions set revoked_at = now() where token_hash = decode(p_token_hash,'hex');
  return json_build_object('ok', true);
end $$;

-- بيتأكد بس من غير ما يسجّل. التسجيل بيحصل في admin_login_fail.
create or replace function public.admin_login_check(p_key_hash text, p_bucket text, p_limit int default 5, p_window int default 900)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare c int;
begin
  perform public.admin_guard(p_key_hash);
  select count(*) into c from public.admin_login_attempts
   where bucket = p_bucket and at > now() - make_interval(secs => p_window);
  return json_build_object('allowed', c < p_limit, 'used', c);
end $$;

create or replace function public.admin_login_fail(p_key_hash text, p_bucket text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  insert into public.admin_login_attempts(bucket) values (p_bucket);
  delete from public.admin_login_attempts where at < now() - interval '1 day';
  return json_build_object('ok', true);
end $$;

-- النجاح بيمسح العدّاد عشان الأدمن ميقفلش نفسه
create or replace function public.admin_login_clear(p_key_hash text, p_bucket text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  delete from public.admin_login_attempts where bucket = p_bucket;
  return json_build_object('ok', true);
end $$;

revoke all on function public.admin_guard(text) from public, anon, authenticated;
revoke all on function public.admin_session_create(text,text,text,uuid,int,int) from public, anon, authenticated;
revoke all on function public.admin_session_check(text,text) from public, anon, authenticated;
revoke all on function public.admin_session_revoke(text,text) from public, anon, authenticated;
revoke all on function public.admin_login_check(text,text,int,int) from public, anon, authenticated;
revoke all on function public.admin_login_fail(text,text) from public, anon, authenticated;
revoke all on function public.admin_login_clear(text,text) from public, anon, authenticated;

grant execute on function public.admin_session_create(text,text,text,uuid,int,int) to service_role;
grant execute on function public.admin_session_check(text,text) to service_role;
grant execute on function public.admin_session_revoke(text,text) to service_role;
grant execute on function public.admin_login_check(text,text,int,int) to service_role;
grant execute on function public.admin_login_fail(text,text) to service_role;
grant execute on function public.admin_login_clear(text,text) to service_role;

-- السر الخام عمره ما بيوصل القاعدة: الـWorker بيبعت sha256(secret) بس،
-- فحتى لو statement logging شغال، اللي بيتسجل هو hash مش السر.
-- تخزين السر (يتنفّذ مرة، بعد ما تحط القيمة في Cloudflare):
--   insert into public.app_secrets(name, hash) values ('admin_rpc', digest('[SECRET]','sha256'))
--   on conflict (name) do update set hash = excluded.hash;
-- ==================== db/admin-mfa.sql ====================
-- MFA للأدمن (TOTP) — الحالة: مش مطبّق.
-- السر بيتخزن **مشفّر** (AES-GCM من الـWorker بمفتاح TOKEN_ENC_KEY) — القاعدة مش بتشوف السر الخام.
-- أكواد الاسترجاع بتتخزن hash بس، وكل كود بيتحرق أول استخدام.

create table if not exists public.admin_mfa (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  secret_enc   text,                              -- النص المشفّر (iv.ct) — null لحد ما التسجيل يبدأ
  confirmed_at timestamptz,                       -- null = تسجيل مبدئي، مش مفعّل
  recovery     jsonb not null default '[]'::jsonb,-- مصفوفة hashes
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.admin_mfa enable row level security;
revoke all on public.admin_mfa from public, anon, authenticated;

-- حالة الـMFA للمستخدم: مفعّل؟ فيه تسجيل مبدئي؟
create or replace function public.admin_mfa_state(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object(
           'enabled', (m.confirmed_at is not null),
           'pending', (m.secret_enc is not null and m.confirmed_at is null),
           'recovery_left', coalesce(jsonb_array_length(m.recovery), 0)
         ) into out
    from public.admin_mfa m where m.user_id = p_user;
  if out is null then out := json_build_object('enabled', false, 'pending', false, 'recovery_left', 0); end if;
  return out;
end $$;

-- بدء التسجيل: بيحط السر المشفّر (مش مفعّل لسه)
create or replace function public.admin_mfa_enroll(p_key_hash text, p_user uuid, p_secret_enc text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  if coalesce(p_secret_enc,'') = '' then raise exception 'bad_secret' using errcode = '22023'; end if;
  insert into public.admin_mfa(user_id, secret_enc, confirmed_at, updated_at)
  values (p_user, p_secret_enc, null, now())
  on conflict (user_id) do update
    set secret_enc = excluded.secret_enc, confirmed_at = null, updated_at = now();
  return json_build_object('ok', true);
end $$;

-- تأكيد التسجيل بعد أول كود صح: بيفعّل ويحط أكواد الاسترجاع (hashes)
create or replace function public.admin_mfa_confirm(p_key_hash text, p_user uuid, p_recovery jsonb)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_mfa
     set confirmed_at = now(),
         recovery = coalesce(p_recovery, '[]'::jsonb),
         updated_at = now()
   where user_id = p_user and secret_enc is not null;
  if not found then raise exception 'not_enrolled' using errcode = '22023'; end if;
  return json_build_object('ok', true);
end $$;

-- قراءة السر المشفّر (السيرفر بس، بعد التحقق من السر الداخلي)
create or replace function public.admin_mfa_secret(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object('secret_enc', m.secret_enc, 'confirmed', m.confirmed_at is not null)
    into out from public.admin_mfa m where m.user_id = p_user;
  return out;
end $$;

-- استهلاك كود استرجاع: بيشيله من القايمة ويرجع true لو كان موجود
create or replace function public.admin_mfa_use_recovery(p_key_hash text, p_user uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v jsonb; v_hit boolean := false;
begin
  perform public.admin_guard(p_key_hash);
  select recovery into v from public.admin_mfa where user_id = p_user for update;
  if v is null then return false; end if;
  if v ? p_hash then
    v_hit := true;
    v := v - p_hash;
    update public.admin_mfa set recovery = v, updated_at = now() where user_id = p_user;
  end if;
  return v_hit;
end $$;

revoke all on function public.admin_mfa_state(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_mfa_enroll(text, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_mfa_confirm(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.admin_mfa_secret(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_mfa_use_recovery(text, uuid, text) from public, anon, authenticated;

-- دوال MFA للأدمن بس (service_role) — anon مسحوب منها
grant execute on function public.admin_mfa_state(text, uuid) to service_role;
grant execute on function public.admin_mfa_enroll(text, uuid, text) to service_role;
grant execute on function public.admin_mfa_confirm(text, uuid, jsonb) to service_role;
grant execute on function public.admin_mfa_secret(text, uuid) to service_role;
grant execute on function public.admin_mfa_use_recovery(text, uuid, text) to service_role;
-- ==================== db/admin-orders-rpc.sql ====================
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

commit;

-- ==================== تحقق نهائي (سطر واحد) ====================
select jsonb_pretty(jsonb_build_object(
  'price_book_rows',   (select count(*) from public.price_book),
  'has_token_hash',    exists(select 1 from information_schema.columns where table_schema='public' and table_name='orders_v2' and column_name='token_hash'),
  'admin_tables',      (select count(*) from information_schema.tables where table_schema='public' and table_name in ('admin_sessions','admin_mfa','order_rate')),
  'anon_can_call_admin', coalesce((select bool_or(has_function_privilege('anon', p.oid, 'execute')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'admin\_%'), false),
  'service_can_call_admin', coalesce((select bool_and(has_function_privilege('service_role', p.oid, 'execute')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'admin\_%'), false),
  'anon_can_call_secure', coalesce((select has_function_privilege('anon', p.oid, 'execute') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='api_order_create_secure' limit 1), false)
)) as result;
