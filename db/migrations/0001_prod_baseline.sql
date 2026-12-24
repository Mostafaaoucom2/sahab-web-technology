-- =====================================================================
-- 0001_prod_baseline.sql — هجرة الإنتاج (toqxoobcldvwksmjotus)
-- الغرض: كل الجداول والدوال والأعمدة اللي الكود محتاجها، بمفتاح price_book = 'service'.
-- الحالة: **ملف نصي — المستخدم هو اللي ينفذه.** مفيش تنفيذ آلي.
-- الترتيب إجباري: ١ → ١٦. كل خطوة ليها تحقق وتراجع في 0001_prod_baseline_rollback.sql.
-- =====================================================================

-- خطوات خطرة (اقراها قبل التنفيذ):
--  • ١٦: بيعدّل مفاتيح price_book من 'svc' لـ'service'. خد نسخة من الجدول قبله:
--        create table price_book_backup_20261224 as select * from price_book;
--  • ١٢/١٤: بينشئوا جداول جديدة — مش بيلمسوا موجود.
--  • أي create policy في الملفات الأصلية مش idempotent؛ الحل: القسم اللي تحت بيدروبها الأول.

begin;

-- دروب السياسات الأول (عشان إعادة التشغيل تبقى آمنة)
drop policy if exists profiles_self_read on public.profiles;
drop policy if exists profiles_self_update on public.profiles;
drop policy if exists receipts_anon_insert on public.storage;
drop policy if exists service_meta_read on public.service_meta;
drop policy if exists signed_anon_insert on public.storage;
-- ===== خطوة 1: الأساس: ١٤ جدول + الدوال الأساسية (idempotent)  (preview-schema-v5.sql) =====
-- =====================================================================
-- سحاب ويب تكنولوجي — بلوك قاعدة البيانات النهائي (v5)
-- الفرع design-c-full · مراجعة 21/12/2026
-- الهدف: بلوك واحد آمن للتشغيل المتكرر يوحّد price_book، يمنع سعر المتصفح،
--        يشيل أي عمود توكن خام، ويوحّد دوال الطلب والأدمن والصلاحيات.
--
-- يتنفّذ كله جوه معاملة واحدة: أي فشل = rollback تلقائي.
-- التراجع الكامل: rollback; قبل commit. تراجع الدوال: من db_functions_backup_20261221.
-- =====================================================================
begin;

-- ============ ٠) نسخة تعريفات الدوال قبل أي لمس ============
create table if not exists public.db_functions_backup_20261221 as
select p.oid::regprocedure::text as signature, pg_get_functiondef(p.oid) as def
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'api_%' or p.proname like 'admin_%' or p.proname like 'price_%'
       or p.proname like 'order_%' or p.proname in ('rl_hit','v2_is_admin','v2_token_exists'));
alter table public.db_functions_backup_20261221 enable row level security;
revoke all on public.db_functions_backup_20261221 from public, anon, authenticated;

-- ============ ١) price_book: نوع واحد لكل صف ============
-- الأنواع المعتمدة: service | package | addon   (والـkey = نفس اللي المتصفح بيبعته)
create table if not exists public.price_book (
  kind text not null, key text not null, price numeric not null,
  primary key (kind, key)
);

-- ١.١ تطبيع الأنواع القديمة
update public.price_book set kind = case kind
    when 'svc' then 'service' when 'pkg' then 'package'
    when 'pkg-addon' then 'addon' when 'svc-addon' then 'addon'
    else kind end
 where kind in ('svc','pkg','pkg-addon','svc-addon');

-- ١.٢ ترحيل الجداول القديمة الكاملة (price_book_addons فيه 237 إضافة = 229 خدمة + 8 حزم)
do $$
begin
  if to_regclass('public.price_book_packages') is not null then
    execute $q$insert into public.price_book(kind,key,price)
      select 'package', slug, price from public.price_book_packages
      on conflict (kind,key) do update set price = excluded.price$q$;
  end if;
  if to_regclass('public.price_book_addons') is not null then
    execute $q$insert into public.price_book(kind,key,price)
      select 'addon', id, price from public.price_book_addons
      on conflict (kind,key) do update set price = excluded.price$q$;
  end if;
end $$;

-- ١.٣ الخدمات والحزم (مطابقة ١:١ لـ data/promises.json — 32 خدمة + 3 حزم)
insert into public.price_book(kind, key, price) values
  ('service', 'ad-30s', 2000),
  ('service', 'ads-management', 2500),
  ('service', 'bilingual-website', 12000),
  ('service', 'booking-system', 8000),
  ('service', 'company-8-10', 15000),
  ('service', 'crm-inventory', 15000),
  ('service', 'design-to-site', 4000),
  ('service', 'excel-automation', 2000),
  ('service', 'google-business-profile', 2000),
  ('service', 'hosting-migration', 700),
  ('service', 'landing-page', 5000),
  ('service', 'logo', 2000),
  ('service', 'logo-identity', 2000),
  ('service', 'mobile-web-app', 15000),
  ('service', 'online-store', 19000),
  ('service', 'pdf-profile', 1500),
  ('service', 'personal-portfolio', 6000),
  ('service', 'photo-retouch', 50),
  ('service', 'reel-30s', 450),
  ('service', 'reels-8', 3200),
  ('service', 'replies-monthly', 1500),
  ('service', 'seo-monthly', 3500),
  ('service', 'site-copywriting', 1500),
  ('service', 'social-10-designs', 1500),
  ('service', 'social-management', 4000),
  ('service', 'social-page-audit', 2000),
  ('service', 'social-page-setup', 1500),
  ('service', 'speed-up', 800),
  ('service', 'store-50-200', 25000),
  ('service', 'video-editing', 500),
  ('service', 'website-5-pages', 9000),
  ('service', 'website-fix', 500),
  ('addon', 'pkg-a1', 3750),
  ('addon', 'pkg-a2', 6500),
  ('addon', 'pkg-a3', 5500),
  ('addon', 'pkg-a4', 2250),
  ('addon', 'pkg-a5', 2000),
  ('addon', 'pkg-a6', 2750),
  ('addon', 'pkg-a7', 7500),
  ('addon', 'pkg-a8', 5500),
  ('package', 'pkg-growth', 12000),
  ('package', 'pkg-pro', 20000),
  ('package', 'pkg-starter', 6500)on conflict (kind, key) do update set price = excluded.price;

-- ١.٤ تنظيف المفاتيح القديمة والمتعارضة
-- (أ) مفاتيح الإضافات القديمة بصيغة 'addon-pkg-a1' — أي نوع
delete from public.price_book where key like 'addon-%';
-- (ب) أي صف خدمة/حزمة مفتاحه في الحقيقة معرّف إضافة
delete from public.price_book pb
 where pb.kind in ('service','package')
   and exists (select 1 from public.price_book a where a.kind = 'addon' and a.key = pb.key);
-- (ج) صف خدمة بيظلّل مفتاح حزمة (نفس المفتاح بنوعين = سعر عشوائي)
delete from public.price_book pb
 where pb.kind = 'service'
   and exists (select 1 from public.price_book k where k.kind = 'package' and k.key = pb.key);

-- ١.٥ قيود النوع والسعر
alter table public.price_book drop constraint if exists price_book_kind_chk;
alter table public.price_book add constraint price_book_kind_chk
  check (kind in ('service','package','addon'));
alter table public.price_book drop constraint if exists price_book_price_chk;
alter table public.price_book add constraint price_book_price_chk check (price >= 0);
alter table public.price_book enable row level security;
revoke all on public.price_book from public, anon, authenticated;
do $$
begin
  if to_regclass('public.price_book_packages') is not null then
    execute 'alter table public.price_book_packages enable row level security';
    execute 'revoke all on public.price_book_packages from public, anon, authenticated';
  end if;
  if to_regclass('public.price_book_addons') is not null then
    execute 'alter table public.price_book_addons enable row level security';
    execute 'revoke all on public.price_book_addons from public, anon, authenticated';
  end if;
end $$;

-- ١.٦ تحقق مبكر: لازم 32 خدمة + 3 حزم على الأقل
do $$
declare n_svc int; n_pkg int; n_dup int;
begin
  select count(*) into n_svc from public.price_book where kind = 'service';
  select count(*) into n_pkg from public.price_book where kind = 'package';
  select count(*) into n_dup from (
    select key from public.price_book where kind in ('service','package')
     group by key having count(*) > 1) d;
  if n_svc < 32 or n_pkg < 3 then
    raise exception 'price_book ناقص: services=% packages=% — وقف وراجع', n_svc, n_pkg;
  end if;
  if n_dup > 0 then
    raise exception 'price_book: % مفتاح مكرر بين خدمة وحزمة — وقف وراجع', n_dup;
  end if;
end $$;

-- ============ ٢) أعمدة orders_v2 الناقصة + توحيد عمود السعر ============
-- (لو الجدول مش موجود أصلًا، ده بيعمله بالشكل الأساسي؛ ولو موجود مش بيلمسه)
create table if not exists public.orders_v2 (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  path_prefix text not null unique default encode(extensions.gen_random_bytes(16),'hex'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  service_slug text not null default '',
  service_name text not null default '',
  details text not null,
  addons jsonb,
  phone text not null,
  customer_name text,
  customer_email text,
  total_price numeric,
  estimate_total numeric,
  client_total numeric,
  deadline text,
  status text not null default 'new',
  pay_status text not null default 'awaiting_transfer',
  receipt_path text,
  receipt_uploaded_at timestamptz,
  payment_confirmed_at timestamptz,
  pdf_path text,
  signature_path text,
  paid_amount numeric not null default 0,
  constraint orders_v2_details_len check (char_length(details) between 1 and 4000),
  constraint orders_v2_phone_len check (char_length(phone) between 3 and 40)
);
create table if not exists public.orders_v2_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders_v2(id) on delete cascade,
  sender text not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_by_admin_at timestamptz
);
create table if not exists public.app_config (key text primary key, value text not null);
-- RLS + سحب الصلاحيات صريح (الجدولين ممكن يكونوا موجودين قبل البلوك من غير RLS)
alter table public.orders_v2 enable row level security;
alter table public.orders_v2_messages enable row level security;
revoke all on public.orders_v2 from anon, authenticated;
revoke all on public.orders_v2_messages from anon, authenticated;
alter table public.orders_v2 add column if not exists token_hash text;
alter table public.orders_v2 add column if not exists path_prefix text;
alter table public.orders_v2 add column if not exists client_total numeric;
alter table public.orders_v2 add column if not exists estimate_total numeric;
alter table public.orders_v2 add column if not exists paid_amount numeric not null default 0;
alter table public.orders_v2 add column if not exists receipt_path text;
alter table public.orders_v2 add column if not exists receipt_uploaded_at timestamptz;
alter table public.orders_v2 add column if not exists payment_confirmed_at timestamptz;
alter table public.orders_v2 add column if not exists pdf_path text;
alter table public.orders_v2 add column if not exists signature_path text;

-- total_price هو العمود الرسمي للسعر المحسوب في القاعدة
update public.orders_v2 set total_price = estimate_total
 where total_price is null and estimate_total is not null;
update public.orders_v2 set estimate_total = total_price
 where estimate_total is null and total_price is not null;

update public.orders_v2 set path_prefix = encode(extensions.gen_random_bytes(16),'hex')
 where path_prefix is null;
alter table public.orders_v2 alter column path_prefix set default encode(extensions.gen_random_bytes(16),'hex');
update public.orders_v2 set path_prefix = encode(extensions.gen_random_bytes(16),'hex') where path_prefix is null;
alter table public.orders_v2 alter column path_prefix set not null;
create unique index if not exists orders_v2_path_prefix_key on public.orders_v2(path_prefix);

-- ============ ٣) التوكن: ممنوع أي عمود خام ============
do $$
declare has_raw boolean; n_null int;
begin
  select exists(select 1 from information_schema.columns
                 where table_schema='public' and table_name='orders_v2' and column_name='token')
    into has_raw;
  if has_raw then
    execute 'create table if not exists public.orders_v2_token_backup_20261221 as select id, token from public.orders_v2';
    execute 'alter table public.orders_v2_token_backup_20261221 enable row level security';
    execute 'revoke all on public.orders_v2_token_backup_20261221 from public, anon, authenticated';
    execute 'update public.orders_v2 set token_hash = encode(extensions.digest(token::text,''sha256''),''hex'') where token_hash is null and token is not null';
    execute 'alter table public.orders_v2 drop column token';
    raise notice 'عمود token الخام اترحّل لـtoken_hash واتشال (النسخة في orders_v2_token_backup_20261221)';
  end if;
  select count(*) into n_null from public.orders_v2 where token_hash is null;
  if n_null > 0 then
    raise exception 'orders_v2: % صف بلا token_hash — وقف وراجع قبل أي حاجة', n_null;
  end if;
end $$;

alter table public.orders_v2 alter column token_hash set not null;
create unique index if not exists orders_v2_token_hash_key on public.orders_v2(token_hash);

-- ============ ٤) قيود الحالة والدفع ============
alter table public.orders_v2 drop constraint if exists orders_v2_pay_status_check;
alter table public.orders_v2 add constraint orders_v2_pay_status_check
  check (pay_status in ('awaiting_transfer','review','deposit_due','deposit_paid','paid'));
alter table public.orders_v2 drop constraint if exists orders_v2_status_check;
alter table public.orders_v2 add constraint orders_v2_status_check
  check (status in ('new','contacted','in_progress','done','cancelled'));
alter table public.orders_v2 drop constraint if exists orders_v2_total_nonneg;
alter table public.orders_v2 add constraint orders_v2_total_nonneg
  check (total_price is null or total_price >= 0);
alter table public.orders_v2 drop constraint if exists orders_v2_paid_nonneg;
alter table public.orders_v2 add constraint orders_v2_paid_nonneg check (paid_amount >= 0);
alter table public.orders_v2_messages drop constraint if exists orders_v2_messages_sender_check;
alter table public.orders_v2_messages add constraint orders_v2_messages_sender_check
  check (sender in ('customer','admin','system'));

-- ============ ٥) updated_at بيتحدث لوحده ============
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists orders_v2_touch on public.orders_v2;
create trigger orders_v2_touch before update on public.orders_v2
  for each row execute function public.touch_updated_at();

-- ============ ٦) app_config: RLS + نسبة الاستعجال ============
alter table public.app_config enable row level security;
revoke all on public.app_config from public, anon, authenticated;
insert into public.app_config(key, value) values ('urgent_pct','30')
  on conflict (key) do nothing;

-- ============ ٧) الفهارس الناقصة ============
create index if not exists orders_v2_pay_status_idx on public.orders_v2(pay_status, created_at desc);
create index if not exists orders_v2_status_idx on public.orders_v2(status, created_at desc);
create index if not exists orders_v2_messages_unread_idx on public.orders_v2_messages(order_id)
  where sender = 'customer' and read_by_admin_at is null;
do $$
begin
  if to_regclass('public.admin_sessions') is not null then
    execute 'create index if not exists admin_sessions_user_idx on public.admin_sessions(user_id)';
  end if;
  if to_regclass('public.order_events') is not null then
    execute 'create index if not exists order_events_actor_idx on public.order_events(actor)';
  end if;
end $$;

-- ============ ٨) دوال السعر (مقفولة تمامًا على anon) ============
create or replace function public.price_of_service(p_slug text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book
   where kind in ('service','package') and key = p_slug;
  if v is null then
    raise exception 'unknown_service:%', coalesce(p_slug,'(null)') using errcode='22023';
  end if;
  return v;
end $$;

create or replace function public.price_of_addon(p_key text)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v numeric;
begin
  select price into v from public.price_book where kind = 'addon' and key = p_key;
  if v is null then
    raise exception 'unknown_addon:%', coalesce(p_key,'(null)') using errcode='22023';
  end if;
  return v;
end $$;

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

-- ============ ٩) الدالة القديمة: تتقفل (كانت بتاخد السعر من المتصفح) ============
drop function if exists public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean);
create or replace function public.api_order_create(
  p_service_slug text, p_service_name text, p_details text, p_phone text,
  p_name text, p_email text, p_total numeric, p_deadline text,
  p_addons jsonb default null, p_urgent boolean default false
) returns json language plpgsql security definer set search_path = public as $$
begin
  raise exception 'use_order_endpoint' using errcode='42501';
end $$;

-- ============ ١٠) إنشاء الطلب — المسار الوحيد ============
drop function if exists public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean);
create or replace function public.api_order_create_secure(
  p_secret text, p_service_slug text, p_details text, p_phone text, p_name text,
  p_email text, p_deadline text, p_addons jsonb default null,
  p_urgent boolean default false, p_service_name text default null
) returns json language plpgsql security definer set search_path = public as $$
declare
  o public.orders_v2; v_token text; v_base numeric;
  v_addons_total numeric := 0; v_addons jsonb := '[]'::jsonb;
  v_pct numeric := 0; v_total numeric; a jsonb; v_id text; v_price numeric;
  v_phone text; v_email text;
begin
  if coalesce(p_secret,'') = ''
     or p_secret <> coalesce((select value from public.app_config where key = 'order_rpc_secret'), '') then
    raise exception 'forbidden' using errcode='42501';
  end if;

  v_phone := left(trim(coalesce(p_phone,'')), 40);
  if v_phone !~ '^0?1[0-9]{9}$' then raise exception 'bad_phone' using errcode='22023'; end if;
  if coalesce(trim(p_details),'') = '' then raise exception 'details_required' using errcode='22023'; end if;
  if char_length(p_details) > 4000 then raise exception 'details_too_long' using errcode='22023'; end if;
  v_email := left(trim(coalesce(p_email,'')), 160);
  if v_email <> '' and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'bad_email' using errcode='22023';
  end if;

  select price into v_base from public.price_book
   where kind in ('service','package') and key = p_service_slug;
  if v_base is null then raise exception 'unknown_service' using errcode='22023'; end if;

  if jsonb_typeof(coalesce(p_addons,'[]'::jsonb)) <> 'array' then
    raise exception 'bad_addons' using errcode='22023';
  end if;
  if jsonb_array_length(coalesce(p_addons,'[]'::jsonb)) > 20 then
    raise exception 'too_many_addons' using errcode='22023';
  end if;

  for a in select * from jsonb_array_elements(coalesce(p_addons,'[]'::jsonb)) loop
    v_id := case when jsonb_typeof(a) = 'string' then a #>> '{}' else a->>'id' end;
    continue when v_id = 'urgent';   -- علامة واجهة فقط، سعرها من p_urgent
    select price into v_price from public.price_book where kind = 'addon' and key = v_id;
    if v_price is null then raise exception 'unknown_addon:%', v_id using errcode='22023'; end if;
    v_addons_total := v_addons_total + v_price;
    v_addons := v_addons || jsonb_build_object('id', v_id,
                  'ar', coalesce(nullif(a->>'ar',''), v_id), 'price', v_price);
  end loop;

  if coalesce(p_urgent,false) then
    select value::numeric into v_pct from public.app_config where key = 'urgent_pct';
    v_pct := coalesce(v_pct, 0);
  end if;
  v_total := round((v_base + v_addons_total) * (1 + v_pct / 100.0), 2);

  v_token := encode(extensions.gen_random_bytes(24), 'hex');   -- 192 بت، يرجع مرة واحدة بس
  insert into public.orders_v2 (token_hash, service_slug, service_name, details, phone, deadline,
        customer_name, customer_email, total_price, estimate_total, addons)
  values (encode(extensions.digest(v_token,'sha256'),'hex'),
          left(coalesce(p_service_slug,''),80),
          left(coalesce(nullif(trim(p_service_name),''), p_service_slug, ''),160),
          trim(p_details), v_phone, left(coalesce(p_deadline,''),200),
          left(coalesce(p_name,''),120), v_email, v_total, v_total, v_addons)
  returning * into o;

  return json_build_object('token', v_token, 'id', o.id, 'created_at', o.created_at,
    'total', v_total, 'estimate_total', v_total, 'base', v_base,
    'addons_total', v_addons_total, 'urgent_pct', v_pct);
end $$;

-- ============ ١١) قراءة الطلب بالتوكن ============
drop function if exists public.api_order_get(uuid);
drop function if exists public.api_order_get(text);
create or replace function public.api_order_get(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; msgs json;
begin
  if p_token is null or p_token !~ '^[0-9a-fA-F-]{8,80}$' then
    raise exception 'not_found' using errcode='P0002';
  end if;
  select * into o from public.orders_v2
   where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;

  select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,'body',m.body,'at',m.created_at)
                order by m.created_at), '[]'::json) into msgs
    from public.orders_v2_messages m where m.order_id = o.id;

  return json_build_object(
    'id', o.id, 'status', o.status, 'pay_status', o.pay_status,
    'service_name', o.service_name, 'details', o.details, 'addons', o.addons,
    'total_price', o.total_price, 'estimate_total', o.estimate_total,
    'paid_amount', o.paid_amount,
    'deposit_due', ceil(coalesce(o.total_price,0)/2),
    'remaining', greatest(coalesce(o.total_price,0) - coalesce(o.paid_amount,0), 0),
    'deadline', o.deadline, 'created_at', o.created_at,
    'customer_name', o.customer_name, 'phone', o.phone,
    'receipt_uploaded_at', o.receipt_uploaded_at,
    'payment_confirmed_at', o.payment_confirmed_at,
    'pdf_path', o.pdf_path, 'path_prefix', o.path_prefix, 'messages', msgs);
end $$;

-- ============ ١٢) رسالة من العميل ============
drop function if exists public.api_order_message(uuid,text);
create or replace function public.api_order_message(p_token text, p_body text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2; m public.orders_v2_messages;
begin
  select * into o from public.orders_v2 where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if not public.rl_hit('msg:' || o.id::text, 20, 3600) then
    raise exception 'rate_limited' using errcode='22023';
  end if;
  if coalesce(trim(p_body),'') = '' then raise exception 'empty_message' using errcode='22023'; end if;
  if char_length(p_body) > 2000 then raise exception 'message_too_long' using errcode='22023'; end if;
  insert into public.orders_v2_messages (order_id, sender, body)
  values (o.id, 'customer', trim(p_body)) returning * into m;
  return json_build_object('id', m.id, 'at', m.created_at);
end $$;

-- ============ ١٣) رفع الإيصال ============
drop function if exists public.api_order_receipt(uuid,text);
create or replace function public.api_order_receipt(p_token text, p_path text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2;
begin
  select * into o from public.orders_v2 where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if o.pay_status = 'paid' then raise exception 'already_paid' using errcode='22023'; end if;
  if p_path is null or split_part(p_path,'/',1) <> p_token then
    raise exception 'bad_path' using errcode='22023';
  end if;
  if not exists (select 1 from storage.objects so
                  where so.bucket_id = 'receipts' and so.name = p_path) then
    raise exception 'file_missing' using errcode='22023';
  end if;
  update public.orders_v2
     set receipt_path = p_path, receipt_uploaded_at = now(), pay_status = 'review'
   where id = o.id returning * into o;
  return json_build_object('pay_status', o.pay_status, 'receipt_uploaded_at', o.receipt_uploaded_at);
end $$;

-- ============ ١٤) تسجيل ملف الـPDF الموقّع ============
drop function if exists public.api_order_pdf(uuid,text,text);
create or replace function public.api_order_pdf(p_token text, p_pdf text, p_sig text)
returns json language plpgsql security definer set search_path = public as $$
declare o public.orders_v2;
begin
  select * into o from public.orders_v2 where token_hash = encode(extensions.digest(p_token,'sha256'),'hex');
  if o.id is null then raise exception 'not_found' using errcode='P0002'; end if;
  if p_pdf is not null and split_part(p_pdf,'/',1) <> p_token then
    raise exception 'bad_path' using errcode='22023';
  end if;
  if p_sig is not null and split_part(p_sig,'/',1) <> p_token then
    raise exception 'bad_path' using errcode='22023';
  end if;
  update public.orders_v2 set pdf_path = p_pdf, signature_path = p_sig
   where id = o.id returning * into o;
  return json_build_object('pdf_path', o.pdf_path);
end $$;

-- ============ ١٤.٥) profiles (الأساس اللي v2_is_admin بيعتمد عليه) ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ') into cols
    from information_schema.columns
   where table_schema='public' and table_name='profiles'
     and column_name in ('full_name','phone','company','avatar_url');
  if cols is not null then
    execute format('grant update (%s) on public.profiles to authenticated', cols);
  end if;
end $$;

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid());
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ ١٥) مساعدات مشتركة ============
create table if not exists public.order_rate (bucket text not null, at timestamptz not null default now());
create index if not exists order_rate_idx on public.order_rate (bucket, at);
alter table public.order_rate enable row level security;
revoke all on public.order_rate from public, anon, authenticated;

create or replace function public.rl_hit(p_bucket text, p_limit int, p_window_secs int)
returns boolean language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if coalesce(p_bucket,'') = '' or p_limit is null or p_limit <= 0 then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('rl:' || p_bucket, 0));
  select count(*) into c from public.order_rate
   where bucket = p_bucket and at > now() - make_interval(secs => greatest(p_window_secs,1));
  if c >= p_limit then return false; end if;
  insert into public.order_rate(bucket) values (p_bucket);
  delete from public.order_rate where at < now() - interval '1 day';
  return true;
end $$;

create or replace function public.v2_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

create or replace function public.v2_token_exists(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orders_v2 o
                  where o.path_prefix = split_part(coalesce(p_path,''),'/',1));
$$;

-- سياسات الجدولين (بعد ما v2_is_admin اتعرّفت)
drop policy if exists orders_v2_admin on public.orders_v2;
create policy orders_v2_admin on public.orders_v2 for all to authenticated
  using (public.v2_is_admin()) with check (public.v2_is_admin());
drop policy if exists orders_v2_messages_admin on public.orders_v2_messages;
create policy orders_v2_messages_admin on public.orders_v2_messages for all to authenticated
  using (public.v2_is_admin()) with check (public.v2_is_admin());

-- ============ ١٦) جلسات الأدمن ============
create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash bytea not null unique,
  csrf_hash bytea not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  absolute_expires_at timestamptz not null default now() + interval '8 hours',
  revoked_at timestamptz
);
create index if not exists admin_sessions_expires_idx on public.admin_sessions (expires_at);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from public, anon, authenticated;

create table if not exists public.admin_login_attempts (
  id bigserial primary key, bucket text not null, at timestamptz not null default now()
);
create index if not exists admin_login_attempts_bucket_idx on public.admin_login_attempts (bucket, at);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from public, anon, authenticated;

create table if not exists public.app_secrets (name text primary key, hash bytea not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from public, anon, authenticated;

create or replace function public.admin_guard(p_key_hash text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_key_hash is null or length(p_key_hash) <> 64 then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.app_secrets
                  where name = 'admin_rpc' and hash = decode(p_key_hash,'hex')) then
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
  v_abs := now() + make_interval(secs => least(greatest(coalesce(p_absolute_ttl,28800),60),28800));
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
   where token_hash = decode(p_token_hash,'hex') and revoked_at is null
     and expires_at > now() and absolute_expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;
  update public.admin_sessions
     set last_seen_at = now(),
         expires_at = least(now() + interval '30 minutes', absolute_expires_at)
   where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id,
                           'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

create or replace function public.admin_session_revoke(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_sessions set revoked_at = now()
   where token_hash = decode(p_token_hash,'hex');
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_login_check(
  p_key_hash text, p_bucket text, p_limit int default 5, p_window int default 900
) returns json language plpgsql security definer set search_path = public, extensions as $$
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

create or replace function public.admin_login_clear(p_key_hash text, p_bucket text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  delete from public.admin_login_attempts where bucket = p_bucket;
  return json_build_object('ok', true);
end $$;

-- ============ ١٧) MFA ============
create table if not exists public.admin_mfa (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret_enc text,
  confirmed_at timestamptz,
  recovery jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.admin_mfa enable row level security;
revoke all on public.admin_mfa from public, anon, authenticated;

create or replace function public.admin_mfa_state(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object('enabled', (m.confirmed_at is not null),
                           'pending', (m.secret_enc is not null and m.confirmed_at is null),
                           'recovery_left', coalesce(jsonb_array_length(m.recovery),0))
    into out from public.admin_mfa m where m.user_id = p_user;
  if out is null then out := json_build_object('enabled', false, 'pending', false, 'recovery_left', 0); end if;
  return out;
end $$;

create or replace function public.admin_mfa_enroll(p_key_hash text, p_user uuid, p_secret_enc text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  if coalesce(p_secret_enc,'') = '' then raise exception 'bad_secret' using errcode='22023'; end if;
  insert into public.admin_mfa(user_id, secret_enc, confirmed_at, updated_at)
  values (p_user, p_secret_enc, null, now())
  on conflict (user_id) do update
    set secret_enc = excluded.secret_enc, confirmed_at = null, updated_at = now();
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_mfa_confirm(p_key_hash text, p_user uuid, p_recovery jsonb)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_mfa
     set confirmed_at = now(), recovery = coalesce(p_recovery,'[]'::jsonb), updated_at = now()
   where user_id = p_user and secret_enc is not null;
  if not found then raise exception 'not_enrolled' using errcode='22023'; end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_mfa_secret(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object('secret_enc', m.secret_enc, 'confirmed', m.confirmed_at is not null)
    into out from public.admin_mfa m where m.user_id = p_user;
  return out;
end $$;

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

-- ============ ١٨) سجل التغييرات ============
create table if not exists public.order_events (
  id bigserial primary key,
  order_id uuid not null references public.orders_v2(id) on delete cascade,
  actor uuid,
  action text not null check (action in ('status','receipt','note')),
  from_value text,
  to_value text,
  at timestamptz not null default now()
);
create index if not exists order_events_order_at_idx on public.order_events(order_id, at desc);
alter table public.order_events enable row level security;
revoke all on public.order_events from public, anon, authenticated;

-- ============ ١٩) دوال لوحة الأدمن (من غير أي توكن في الرد) ============
create or replace function public.admin_orders_list(
  p_key_hash text, p_limit int default 25, p_offset int default 0, p_status text default null
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into out from (
    select o.id, o.service_slug, o.service_name, o.customer_name, o.phone,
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

create or replace function public.admin_order_get(p_key_hash text, p_id uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select to_json(t) into out from (
    select o.id, o.service_slug, o.service_name, o.details, o.deadline,
           o.customer_name, o.customer_email, o.phone, o.addons,
           o.total_price, o.estimate_total, o.client_total, o.paid_amount,
           o.status, o.pay_status, o.receipt_path, o.receipt_uploaded_at,
           o.payment_confirmed_at, o.pdf_path, o.created_at, o.updated_at,
           (select coalesce(json_agg(json_build_object('id',m.id,'sender',m.sender,
                      'body',m.body,'at',m.created_at) order by m.created_at), '[]'::json)
              from public.orders_v2_messages m where m.order_id = o.id) as messages
      from public.orders_v2 o where o.id = p_id
  ) t;
  return out;
end $$;

create or replace function public.admin_order_update(
  p_key_hash text, p_id uuid, p_status text, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json; v_old text;
begin
  perform public.admin_guard(p_key_hash);
  if p_status is null or p_status not in ('new','contacted','in_progress','done','cancelled') then
    raise exception 'bad_status' using errcode='22023';
  end if;
  select status into v_old from public.orders_v2 where id = p_id for update;
  if v_old is null then return null; end if;
  update public.orders_v2 set status = p_status where id = p_id
  returning json_build_object('id', orders_v2.id, 'status', orders_v2.status,
                              'updated_at', orders_v2.updated_at) into out;
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'status', v_old, p_status);
  return out;
end $$;

create or replace function public.admin_stats(p_key_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object(
    'total', (select count(*) from public.orders_v2),
    'by_status', (select coalesce(json_object_agg(status, c), '{}'::json)
                    from (select status, count(*) c from public.orders_v2 group by status) x),
    'by_pay_status', (select coalesce(json_object_agg(pay_status, c), '{}'::json)
                    from (select pay_status, count(*) c from public.orders_v2 group by pay_status) y),
    'awaiting_transfer', (select count(*) from public.orders_v2 where pay_status = 'awaiting_transfer'),
    'review', (select count(*) from public.orders_v2 where pay_status = 'review'),
    'deposit_paid', (select count(*) from public.orders_v2 where pay_status = 'deposit_paid'),
    'paid', (select count(*) from public.orders_v2 where pay_status = 'paid')
  ) into out;
  return out;
end $$;

create or replace function public.admin_order_reply(
  p_key_hash text, p_id uuid, p_body text, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  if coalesce(trim(p_body),'') = '' or char_length(p_body) > 2000 then
    raise exception 'bad_body' using errcode='22023';
  end if;
  if not exists (select 1 from public.orders_v2 where id = p_id) then return null; end if;
  insert into public.orders_v2_messages (order_id, sender, body) values (p_id, 'admin', trim(p_body));
  update public.orders_v2_messages set read_by_admin_at = now()
   where order_id = p_id and sender = 'customer' and read_by_admin_at is null;
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'note', null, left(trim(p_body),200));
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_order_confirm_payment(
  p_key_hash text, p_id uuid, p_paid numeric, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json; v_old text; v_total numeric; v_new text;
begin
  perform public.admin_guard(p_key_hash);
  if p_paid is null or p_paid < 0 then raise exception 'bad_amount' using errcode='22023'; end if;
  select pay_status, total_price into v_old, v_total
    from public.orders_v2 where id = p_id for update;
  if v_old is null then return null; end if;
  v_new := case when p_paid >= coalesce(v_total,0) then 'paid' else 'deposit_paid' end;
  update public.orders_v2
     set paid_amount = p_paid, pay_status = v_new, payment_confirmed_at = now()
   where id = p_id
  returning json_build_object('id', orders_v2.id, 'pay_status', orders_v2.pay_status,
      'paid_amount', orders_v2.paid_amount, 'total', orders_v2.total_price,
      'remaining', greatest(coalesce(orders_v2.total_price,0) - orders_v2.paid_amount, 0),
      'payment_confirmed_at', orders_v2.payment_confirmed_at) into out;
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'receipt', v_old, v_new || ':' || p_paid::text);
  return out;
end $$;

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

-- ============ ٢٠) الإيصالات (قراءة للأدمن) ============
create table if not exists public.order_receipts (
  order_id uuid primary key references public.orders_v2(id) on delete cascade,
  mime text not null default 'image/jpeg'
    check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  bytes bytea not null,
  byte_size int not null default 0,
  uploaded_at timestamptz not null default now(),
  constraint receipt_max_6mb check (octet_length(bytes) <= 6291456)
);
alter table public.order_receipts enable row level security;
revoke all on public.order_receipts from public, anon, authenticated;

create or replace function public.admin_receipt_get(p_key_hash text, p_id uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object('mime', r.mime, 'size', r.byte_size,
                           'uploaded_at', r.uploaded_at, 'b64', encode(r.bytes,'base64'))
    into out from public.order_receipts r where r.order_id = p_id;
  return out;
end $$;

-- ============ ٢١) تنظيف الدوال القديمة المتضاربة ============
drop function if exists public.api_admin_orders(int);
drop function if exists public.api_admin_reply(uuid,text);
drop function if exists public.api_admin_confirm_payment(uuid);
drop function if exists public.api_admin_confirm_payment(uuid,numeric);
drop function if exists public.v2_order_by_token(uuid);
drop function if exists public.v2_turnstile_ok(text);
drop function if exists public.api_order_create_v2(text,text,text,text,text,text,text,jsonb,boolean);

-- ============ ٢٢) الصلاحيات: مسح شامل ثم منح صريح ============
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure::text as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and (p.proname like 'api_%' or p.proname like 'admin_%' or p.proname like 'price_%'
            or p.proname in ('order_price','rl_hit','v2_is_admin','v2_token_exists','touch_updated_at'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

-- مسار العميل (anon): الإنشاء بالسر + القراءة/الشات/الإيصال/الـPDF بالتوكن
grant execute on function public.api_order_create_secure(text,text,text,text,text,text,text,jsonb,boolean,text) to anon, authenticated;
grant execute on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) to anon, authenticated;
grant execute on function public.api_order_get(text) to anon, authenticated;
grant execute on function public.api_order_message(text,text) to anon, authenticated;
grant execute on function public.api_order_receipt(text,text) to anon, authenticated;
grant execute on function public.api_order_pdf(text,text,text) to anon, authenticated;
grant execute on function public.v2_is_admin() to anon, authenticated;
grant execute on function public.v2_token_exists(text) to anon, authenticated;
grant execute on function public.rl_hit(text,int,int) to anon, authenticated;

-- الأدمن: service_role فقط (السر الداخلي في الـWorker)
grant execute on function public.admin_session_create(text,text,text,uuid,int,int) to service_role;
grant execute on function public.admin_session_check(text,text) to service_role;
grant execute on function public.admin_session_revoke(text,text) to service_role;
grant execute on function public.admin_login_check(text,text,int,int) to service_role;
grant execute on function public.admin_login_fail(text,text) to service_role;
grant execute on function public.admin_login_clear(text,text) to service_role;
grant execute on function public.admin_mfa_state(text,uuid) to service_role;
grant execute on function public.admin_mfa_enroll(text,uuid,text) to service_role;
grant execute on function public.admin_mfa_confirm(text,uuid,jsonb) to service_role;
grant execute on function public.admin_mfa_secret(text,uuid) to service_role;
grant execute on function public.admin_mfa_use_recovery(text,uuid,text) to service_role;
grant execute on function public.admin_orders_list(text,int,int,text) to service_role;
grant execute on function public.admin_order_get(text,uuid) to service_role;
grant execute on function public.admin_order_update(text,uuid,text,uuid) to service_role;
grant execute on function public.admin_stats(text) to service_role;
grant execute on function public.admin_order_reply(text,uuid,text,uuid) to service_role;
grant execute on function public.admin_order_confirm_payment(text,uuid,numeric,uuid) to service_role;
grant execute on function public.admin_order_events(text,uuid) to service_role;
grant execute on function public.admin_receipt_get(text,uuid) to service_role;

-- الجداول: مفيش وصول مباشر لأي دور غير service_role
revoke all on public.orders_v2 from anon, authenticated;
revoke all on public.orders_v2_messages from anon, authenticated;

-- ============ ٢٣) مخازن الملفات + السياسات ============
insert into storage.buckets (id, name, public) values ('receipts','receipts',false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('signed','signed',false)
  on conflict (id) do nothing;

drop policy if exists v2_receipts_guest_upload on storage.objects;
drop policy if exists v2_receipts_admin_read on storage.objects;
drop policy if exists v2_receipts_admin_write on storage.objects;
drop policy if exists v2_files_guest_upload on storage.objects;
drop policy if exists v2_files_admin_read on storage.objects;
drop policy if exists v2_files_admin_write on storage.objects;

create policy v2_files_guest_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id in ('receipts','signed') and public.v2_token_exists(name));
create policy v2_files_admin_read on storage.objects for select to authenticated
  using (bucket_id in ('receipts','signed') and public.v2_is_admin());
create policy v2_files_admin_write on storage.objects for update to authenticated
  using (bucket_id in ('receipts','signed') and public.v2_is_admin());

-- ============ ٢٤) التحقق النهائي ============
select json_build_object(
  'has_token_hash', exists(select 1 from information_schema.columns
      where table_schema='public' and table_name='orders_v2' and column_name='token_hash'),
  'has_raw_token_column', exists(select 1 from information_schema.columns
      where table_schema='public' and table_name='orders_v2' and column_name='token'),
  'price_book', (select json_object_agg(kind, c) from
      (select kind, count(*) c from public.price_book group by kind) z),
  'orders_total', (select count(*) from public.orders_v2),
  'orders_without_total', (select count(*) from public.orders_v2 where total_price is null),
  'tables_without_rls', (select coalesce(json_agg(c.relname), '[]'::json)
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname='public' and c.relkind='r' and not c.relrowsecurity),
  'anon_table_grants', (select coalesce(json_agg(distinct table_name), '[]'::json)
      from information_schema.role_table_grants
      where table_schema='public' and grantee='anon'),
  'duplicate_overloads', (select coalesce(json_agg(proname), '[]'::json) from
      (select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and (p.proname like 'api_%' or p.proname like 'admin_%')
        group by 1 having count(*) > 1) d)
) as verification;

select p.oid::regprocedure::text as signature,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
       p.prosecdef as security_definer
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname='public'
   and (p.proname like 'api_%' or p.proname like 'admin_%' or p.proname like 'price_%'
        or p.proname in ('order_price','rl_hit','v2_is_admin','v2_token_exists'))
 order by 1;

commit;

-- ===== خطوة 2: جلسات الأدمن + حد المحاولات  (admin-sessions.sql) =====
-- جلسات الأدمن — مسودة مصححة، متنفّذتش
-- كل الدوال SECURITY DEFINER، search_path مقفول، والسر بيوصل كـhash مش خام.

create extension if not exists pgcrypto;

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

-- ===== خطوة 3: دوال طلبات الأدمن  (admin-orders-rpc.sql) =====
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

-- ===== خطوة 4: MFA TOTP + أكواد الاسترجاع  (admin-mfa.sql) =====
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

-- ===== خطوة 5: إيصالات الطلبات  (admin-receipts.sql) =====
-- عرض إيصال التحويل للأدمن من غير جلسة Supabase في المتصفح ومن غير service_role.
-- الفكرة: الإيصال بيتخزن بايتات في القاعدة، والقراءة بدالة محمية بـadmin_guard.
-- الحالة: **مش مطبّق** — محتاج تطبيق على المعاينة الأول.

create table if not exists public.order_receipts (
  order_id    uuid primary key references public.orders_v2(id) on delete cascade,
  mime        text not null default 'image/jpeg' check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  bytes       bytea not null,
  byte_size   int not null default 0,
  uploaded_at timestamptz not null default now(),
  constraint receipt_max_6mb check (octet_length(bytes) <= 6291456)   -- 6MB
);
alter table public.order_receipts enable row level security;
revoke all on public.order_receipts from public, anon, authenticated;
-- مفيش أي policy: الوصول بدوال security definer بس.

-- قراءة الإيصال للأدمن: بترجع base64 جوه JSON (بحد أقصى 6MB → ~8MB نص)
create or replace function public.admin_receipt_get(p_key_hash text, p_id uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object(
           'mime', r.mime,
           'size', r.byte_size,
           'uploaded_at', r.uploaded_at,
           'b64', encode(r.bytes, 'base64')
         )
    into out
    from public.order_receipts r
   where r.order_id = p_id;
  return out;   -- null لو مفيش إيصال
end $$;

-- كتابة/تحديث الإيصال (بتستخدمها الـFunction بعد ما تتأكد من الملكية، أو الأدمن وقت الترحيل)
create or replace function public.admin_receipt_set(p_key_hash text, p_id uuid, p_mime text, p_b64 text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v_bytes bytea;
begin
  perform public.admin_guard(p_key_hash);
  if p_mime not in ('image/jpeg','image/png','image/webp','application/pdf') then
    raise exception 'bad_mime' using errcode = '22023';
  end if;
  v_bytes := decode(p_b64, 'base64');
  if octet_length(v_bytes) = 0 or octet_length(v_bytes) > 6291456 then
    raise exception 'bad_size' using errcode = '22023';
  end if;
  insert into public.order_receipts(order_id, mime, bytes, byte_size, uploaded_at)
  values (p_id, p_mime, v_bytes, octet_length(v_bytes), now())
  on conflict (order_id) do update
    set mime = excluded.mime, bytes = excluded.bytes, byte_size = excluded.byte_size, uploaded_at = now();
  return json_build_object('ok', true, 'size', octet_length(v_bytes));
end $$;

revoke all on function public.admin_receipt_get(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_receipt_set(text, uuid, text, text) from public, anon, authenticated;

-- ملاحظة ترحيل: الإيصالات القديمة اللي في Storage مش بتتقري من غير service_role،
-- فبتفضل زي ما هي. الترحيل بيتم من واجهة الأدمن: ترفع الصورة تاني → admin_receipt_set.

-- ===== خطوة 6: العربون في orders_v2  (orders-v2-deposit.sql) =====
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
    'total_price', o.total_price, 'paid_amount', o.paid_amount,
    'deposit_due', ceil(coalesce(o.total_price,0)/2),
    'remaining', greatest(coalesce(o.total_price,0) - coalesce(o.paid_amount,0), 0),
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
           o.customer_email, o.total_price, o.paid_amount,
           ceil(coalesce(o.total_price,0)/2) as deposit_due,
           greatest(coalesce(o.total_price,0) - coalesce(o.paid_amount,0), 0) as remaining,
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
  paid := coalesce(p_paid, nullif(o.paid_amount,0), o.total_price);
  update public.orders_v2
     set paid_amount = paid,
         pay_status = case when paid >= coalesce(o.total_price,0) then 'paid' else 'deposit_paid' end,
         payment_confirmed_at = now(), updated_at = now()
   where id = p_order returning * into o;
  return json_build_object('pay_status', o.pay_status, 'paid_amount', o.paid_amount,
    'total', o.total_price, 'remaining', greatest(coalesce(o.total_price,0)-coalesce(o.paid_amount,0),0),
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

-- ===== خطوة 7: حواجز إنشاء الطلب  (order-guards.sql) =====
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

-- ===== خطوة 8: سلامة الأسعار  (price-integrity.sql) =====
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
    add constraint price_book_kind_chk check (kind in ('svc', 'svc-addon', 'pkg', 'pkg-addon'));
exception when duplicate_object then null; end $$;

-- ===== خطوة 9: Turnstile في القاعدة  (turnstile.sql) =====
-- Turnstile: التحقق من التوكن جوه الدالة، والسر من Vault.
-- ملاحظة: الملف ده مش منفّذ. محتاج موافقة + وجود السر في Vault باسم turnstile_secret.

-- ١) دالة التحقق. بترجّع boolean بس. عمرها ما بترجّع السر ولا بتحطه في رسالة خطأ.
create or replace function public.v2_turnstile_ok(p_token text)
returns boolean language plpgsql security definer set search_path = public, net as $$
declare v_secret text; v_id bigint; v_body text; v_ok boolean := false; i int;
begin
  if coalesce(trim(p_token),'') = '' then return false; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'turnstile_secret';
  if v_secret is null then
    -- لا نكشف أي تفصيل: رسالة عامة
    raise exception 'captcha_unavailable' using errcode = '22023';
  end if;
  select net.http_post(
    url     := 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    body    := jsonb_build_object('secret', v_secret, 'response', p_token),
    headers := jsonb_build_object('Content-Type','application/json'),
    timeout_milliseconds := 4000
  ) into v_id;
  for i in 1..40 loop
    select content into v_body from net._http_response where id = v_id;
    exit when v_body is not null;
    perform pg_sleep(0.1);
  end loop;
  if v_body is null then return false; end if;
  begin
    v_ok := coalesce((v_body::jsonb ->> 'success')::boolean, false);
  exception when others then
    v_ok := false;
  end;
  v_body := null; v_secret := null;
  return v_ok;
end $$;

revoke all on function public.v2_turnstile_ok(text) from public, anon, authenticated;

-- ٢) الاستخدام جوه api_order_create: قبل أي كتابة
--    if not public.v2_turnstile_ok(p_turnstile) then
--      return json_build_object('error','captcha_failed');
--    end if;
--
-- ٣) المفتاح العام (site key) بيتحط في الواجهة: window.SAHAB_TURNSTILE={sitekey:"..."}
--    والسكريبت من https://challenges.cloudflare.com/turnstile/v0/api.js
--    لازم يتضاف لـCSP: script-src + frame-src.

-- ٤) التراجع: drop function public.v2_turnstile_ok(text); ومسح turnstile_secret من Vault.

-- ===== خطوة 10: حزمة الأمان ٢  (security-batch2.sql) =====
-- الدفعة التانية (أمان وبيانات) — كتلة واحدة تُنفّذ مرة واحدة على المعاينة.
-- ١) فرض الـMFA على مسارات البيانات: جلسة صالحة + MFA مفعّل، وإلا مفيش وصول.
-- ٣) حماية الرفع الموقّع: نوع الملف + الحجم + حد رفع لكل توكن طلب.

/* ---------- ١) جلسة أدمن بشرط MFA ----------
   نفس فحص admin_session_check (نشطة + مش ملغية + ضمن السقف المطلق) وبيضيف شرط
   إن الأدمن مفعّل عليه MFA. مسارات تسجيل الـMFA نفسه بتفضل على admin_session_check. */
create or replace function public.admin_session_check_mfa(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.admin_sessions; m json;
begin
  perform public.admin_guard(p_key_hash);
  select * into r from public.admin_sessions
   where token_hash = decode(p_token_hash,'hex') and revoked_at is null
     and expires_at > now() and absolute_expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;

  m := public.admin_mfa_state(p_key_hash, r.user_id);
  if coalesce((m->>'enabled')::boolean, false) is not true then
    return json_build_object('ok', false, 'mfa_required', true);
  end if;

  update public.admin_sessions
     set last_seen_at = now(),
         expires_at = least(now() + interval '30 minutes', absolute_expires_at)
   where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id,
                           'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

revoke all on function public.admin_session_check_mfa(text,text) from public, anon, authenticated;
grant execute on function public.admin_session_check_mfa(text,text) to service_role;

/* ---------- ٣) الرفع الموقّع: توكن صالح + حد ١٠ رفع في الساعة ---------- */
create or replace function public.v2_upload_allowed(p_path text)
returns boolean language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_prefix text; v_ok boolean;
begin
  v_prefix := split_part(coalesce(p_path,''), '/', 1);
  select exists (
    select 1 from public.orders_v2 o
     where o.token_hash = encode(extensions.digest(v_prefix, 'sha256'), 'hex')
  ) into v_ok;
  if not v_ok then return false; end if;
  return coalesce(public.rl_hit('upl:' || v_prefix, 10, 3600), false);
end $$;

revoke all on function public.v2_upload_allowed(text) from public;
grant execute on function public.v2_upload_allowed(text) to anon, authenticated;

-- النوع والحجم بيتقروا من metadata اللي storage بيسجّلها وقت الرفع.
drop policy if exists signed_anon_insert on storage.objects;
create policy signed_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'signed'
  and public.v2_upload_allowed(storage.objects.name)
  and coalesce((storage.objects.metadata->>'size')::bigint, 0) between 1 and 10485760
  and coalesce(storage.objects.metadata->>'mimetype', '') in ('application/pdf', 'image/jpeg', 'image/png')
);

drop policy if exists receipts_anon_insert on storage.objects;
create policy receipts_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'receipts'
  and public.v2_upload_allowed(storage.objects.name)
  and coalesce((storage.objects.metadata->>'size')::bigint, 0) between 1 and 10485760
  and coalesce(storage.objects.metadata->>'mimetype', '') in ('application/pdf', 'image/jpeg', 'image/png')
);

-- ===== خطوة 11: سياسة الـstorage الموقّع  (storage-signed-policy.sql) =====
-- سياسة رفع الـPDF الموقّع: anon يرفع بس جوه مسار توكن طلب موجود
-- القراءة مقفولة تمامًا على anon/authenticated (مفيش policy للـselect = مفيش وصول)
-- bucket 'signed' لازم يكون private.

-- دالة مساعدة: هل المسار ده جوه توكن طلب موجود؟ (التوكن الخام مش مخزّن، بنقارن الـhash)
create or replace function public.v2_upload_allowed(p_path text)
returns boolean language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from public.orders_v2 o
     where o.token_hash = encode(extensions.digest(split_part(coalesce(p_path,''), '/', 1), 'sha256'), 'hex')
  );
$$;
revoke all on function public.v2_upload_allowed(text) from public;
grant execute on function public.v2_upload_allowed(text) to anon, authenticated;

insert into storage.buckets (id, name, public)
values ('signed','signed', false)
on conflict (id) do update set public = false;

drop policy if exists signed_anon_insert on storage.objects;
create policy signed_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'signed'
  and public.v2_upload_allowed(storage.objects.name)
);

-- مفيش policy للـselect/update/delete لـanon: القراءة محمية بالكامل.

-- سياسة الرفع للإيصالات: نفس المنطق (مسار مربوط بتوكن طلب موجود)
drop policy if exists v2_files_guest_upload on storage.objects;
drop policy if exists receipts_anon_insert on storage.objects;
create policy receipts_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'receipts'
  and public.v2_upload_allowed(storage.objects.name)
);

-- ===== خطوة ١٢: service_meta (مش موجودة في الإنتاج) =====
create table if not exists public.service_meta (
  slug          text primary key,
  visible       boolean not null default true,
  sort          integer not null default 100,
  delivery_days integer,
  title_ar      text,
  delivery_text text,
  note          text,
  updated_at    timestamptz not null default now()
);
alter table public.service_meta enable row level security;
drop policy if exists service_meta_read on public.service_meta;
create policy service_meta_read on public.service_meta for select using (visible = true);

-- ===== خطوة ١٣: public_prices() — اللي /api/pricebook بيقراها =====
create or replace function public.public_prices()
returns json language sql security definer set search_path to 'public' as $$
  select json_build_object(
    'services', coalesce((select json_object_agg(key, price) from public.price_book where kind='service'), '{}'::json),
    'packages', coalesce((select json_object_agg(key, price) from public.price_book where kind='package'), '{}'::json)
  );
$$;
revoke all on function public.public_prices() from public;
grant execute on function public.public_prices() to anon, authenticated;

-- ===== خطوة ١٤: customer_is_blocked() =====
create table if not exists public.customer_meta (
  id         uuid primary key default gen_random_uuid(),
  email      text,
  phone      text,
  blocked    boolean not null default false,
  reason     text,
  created_at timestamptz not null default now()
);
create index if not exists customer_meta_email_idx on public.customer_meta (lower(email));
create index if not exists customer_meta_phone_idx on public.customer_meta (phone);
alter table public.customer_meta enable row level security;
create or replace function public.customer_is_blocked(p_email text, p_phone text)
returns boolean language sql security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.customer_meta
    where blocked = true
      and ((p_email is not null and p_email <> '' and lower(email) = lower(p_email))
        or (p_phone is not null and p_phone <> '' and phone = p_phone))
  );
$$;
revoke all on function public.customer_is_blocked(text,text) from public;
grant execute on function public.customer_is_blocked(text,text) to anon, authenticated;

-- ===== خطوة ١٥: نسخة احتياطية إلزامية قبل تعديل price_book =====
create table if not exists price_book_backup_20261224 as select * from price_book;
-- تحقق: select count(*) from price_book_backup_20261224;  (لازم يساوي count(*) من price_book)

-- ===== خطوة ١٦: توحيد مفتاح price_book على 'service' =====
-- الإنتاج فيه 'svc' — الكود بيقرا 'service'. لو فيه نفس المفتاح في الاتنين، الأقدم بيتشال.
update public.price_book p set kind = 'service'
 where p.kind = 'svc'
   and not exists (select 1 from public.price_book q where q.kind='service' and q.key = p.key);
delete from public.price_book p
 where p.kind = 'svc'
   and exists (select 1 from public.price_book q where q.kind='service' and q.key = p.key);

-- ===== تحقق بعد التنفيذ (SELECT فقط) =====
-- select kind, count(*) from public.price_book group by 1;          -- المتوقع: service = ٣٢ على الأقل
-- select count(*) from public.service_meta;                          -- المتوقع: ٣٢
-- select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
--   where n.nspname='public' and proname in ('public_prices','customer_is_blocked','admin_session_check','api_order_create_secure');
-- select * from public.public_prices();

commit;
