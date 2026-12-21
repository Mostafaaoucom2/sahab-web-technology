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
