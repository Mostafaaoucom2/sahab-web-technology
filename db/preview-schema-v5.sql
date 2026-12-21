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
  if p_path is null or split_part(p_path,'/',1) <> o.path_prefix then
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
  if p_pdf is not null and split_part(p_pdf,'/',1) <> o.path_prefix then
    raise exception 'bad_path' using errcode='22023';
  end if;
  if p_sig is not null and split_part(p_sig,'/',1) <> o.path_prefix then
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
