-- إصلاح ثغرة السعر: السعر بيتحسب في القاعدة، والـp_total اللي من المتصفح بيتجاهل.
-- آمن للتشغيل أكتر من مرة.

create table if not exists public.price_book_packages (
  slug text primary key,
  price numeric not null check (price >= 0)
);
create table if not exists public.price_book_addons (
  id text primary key,
  price numeric not null check (price >= 0)
);
alter table public.price_book_packages enable row level security;
alter table public.price_book_addons enable row level security;
revoke all on public.price_book_packages from anon, authenticated;
revoke all on public.price_book_addons from anon, authenticated;

insert into public.price_book_packages (slug, price) values
  ('pkg-starter', 6500),
  ('pkg-growth', 12000),
  ('pkg-pro', 20000)
on conflict (slug) do update set price = excluded.price;

insert into public.price_book_addons (id, price) values
  ('pkg-a1', 3750),
  ('pkg-a2', 6500),
  ('pkg-a3', 5500),
  ('pkg-a4', 2250),
  ('pkg-a5', 2000),
  ('pkg-a6', 2750),
  ('pkg-a7', 7500),
  ('pkg-a8', 5500),
  ('landing-page-1', 900),
  ('landing-page-2', 1000),
  ('landing-page-3', 1500),
  ('landing-page-4', 1750),
  ('landing-page-5', 1500),
  ('landing-page-6', 1000),
  ('landing-page-7', 1250),
  ('landing-page-8', 800),
  ('website-5-pages-1', 1500),
  ('website-5-pages-2', 2000),
  ('website-5-pages-3', 2750),
  ('website-5-pages-4', 3250),
  ('website-5-pages-5', 2500),
  ('website-5-pages-6', 1750),
  ('website-5-pages-7', 2250),
  ('website-5-pages-8', 1250),
  ('bilingual-website-1', 2250),
  ('bilingual-website-2', 2750),
  ('bilingual-website-3', 3500),
  ('bilingual-website-4', 4250),
  ('bilingual-website-5', 3250),
  ('bilingual-website-6', 2500),
  ('bilingual-website-7', 3000),
  ('bilingual-website-8', 1750),
  ('online-store-1', 3750),
  ('online-store-2', 6500),
  ('online-store-3', 5500),
  ('online-store-4', 2250),
  ('online-store-5', 2000),
  ('online-store-6', 2750),
  ('online-store-7', 7500),
  ('online-store-8', 5500),
  ('website-fix-1', 100),
  ('website-fix-2', 150),
  ('website-fix-3', 100),
  ('website-fix-4', 200),
  ('website-fix-5', 100),
  ('website-fix-6', 100),
  ('speed-up-1', 200),
  ('speed-up-2', 250),
  ('speed-up-3', 150),
  ('speed-up-4', 300),
  ('speed-up-5', 100),
  ('speed-up-6', 200),
  ('hosting-migration-1', 200),
  ('hosting-migration-2', 200),
  ('hosting-migration-3', 150),
  ('hosting-migration-4', 250),
  ('hosting-migration-5', 100),
  ('hosting-migration-6', 150),
  ('logo-1', 500),
  ('logo-2', 600),
  ('logo-3', 400),
  ('logo-4', 700),
  ('logo-5', 400),
  ('logo-6', 250),
  ('logo-identity-1', 500),
  ('logo-identity-2', 600),
  ('logo-identity-3', 400),
  ('logo-identity-4', 700),
  ('logo-identity-5', 400),
  ('logo-identity-6', 250),
  ('pdf-profile-1', 400),
  ('pdf-profile-2', 400),
  ('pdf-profile-3', 300),
  ('pdf-profile-4', 500),
  ('pdf-profile-5', 250),
  ('pdf-profile-6', 200),
  ('social-10-designs-1', 400),
  ('social-10-designs-2', 400),
  ('social-10-designs-3', 300),
  ('social-10-designs-4', 500),
  ('social-10-designs-5', 250),
  ('social-10-designs-6', 200),
  ('photo-retouch-1', 50),
  ('photo-retouch-2', 50),
  ('photo-retouch-3', 50),
  ('photo-retouch-4', 50),
  ('photo-retouch-5', 50),
  ('photo-retouch-6', 50),
  ('reel-30s-1', 150),
  ('reel-30s-2', 100),
  ('reel-30s-3', 100),
  ('reel-30s-4', 200),
  ('reel-30s-5', 50),
  ('reel-30s-6', 50),
  ('reel-30s-7', 50),
  ('reels-8-1', 1000),
  ('reels-8-2', 600),
  ('reels-8-3', 800),
  ('reels-8-4', 1500),
  ('reels-8-5', 400),
  ('reels-8-6', 500),
  ('reels-8-7', 300),
  ('ad-30s-1', 600),
  ('ad-30s-2', 400),
  ('ad-30s-3', 500),
  ('ad-30s-4', 900),
  ('ad-30s-5', 250),
  ('ad-30s-6', 300),
  ('ad-30s-7', 200),
  ('video-editing-1', 150),
  ('video-editing-2', 100),
  ('video-editing-3', 100),
  ('video-editing-4', 200),
  ('video-editing-5', 50),
  ('video-editing-6', 100),
  ('video-editing-7', 50),
  ('social-management-1', 1250),
  ('social-management-2', 800),
  ('social-management-3', 1000),
  ('social-management-4', 1750),
  ('social-management-5', 500),
  ('social-management-6', 600),
  ('social-management-7', 400),
  ('ads-management-1', 800),
  ('ads-management-2', 500),
  ('ads-management-3', 600),
  ('ads-management-4', 1000),
  ('ads-management-5', 300),
  ('ads-management-6', 400),
  ('ads-management-7', 250),
  ('company-8-10-1', 2750),
  ('company-8-10-2', 3250),
  ('company-8-10-3', 4500),
  ('company-8-10-4', 5000),
  ('company-8-10-5', 4250),
  ('company-8-10-6', 3000),
  ('company-8-10-7', 3750),
  ('company-8-10-8', 2250),
  ('personal-portfolio-1', 1000),
  ('personal-portfolio-2', 1250),
  ('personal-portfolio-3', 1750),
  ('personal-portfolio-4', 2000),
  ('personal-portfolio-5', 1750),
  ('personal-portfolio-6', 1250),
  ('personal-portfolio-7', 1500),
  ('personal-portfolio-8', 900),
  ('design-to-site-1', 700),
  ('design-to-site-2', 900),
  ('design-to-site-3', 1250),
  ('design-to-site-4', 1500),
  ('design-to-site-5', 1000),
  ('design-to-site-6', 800),
  ('design-to-site-7', 1000),
  ('design-to-site-8', 600),
  ('store-50-200-1', 5000),
  ('store-50-200-2', 9000),
  ('store-50-200-3', 7500),
  ('store-50-200-4', 3000),
  ('store-50-200-5', 2500),
  ('store-50-200-6', 3750),
  ('store-50-200-7', 10000),
  ('store-50-200-8', 7500),
  ('booking-system-1', 1500),
  ('booking-system-2', 2750),
  ('booking-system-3', 2500),
  ('booking-system-4', 1000),
  ('booking-system-5', 800),
  ('booking-system-6', 1250),
  ('booking-system-7', 3250),
  ('booking-system-8', 2500),
  ('crm-inventory-1', 3000),
  ('crm-inventory-2', 5000),
  ('crm-inventory-3', 4500),
  ('crm-inventory-4', 1750),
  ('crm-inventory-5', 1500),
  ('crm-inventory-6', 2250),
  ('crm-inventory-7', 6000),
  ('crm-inventory-8', 4500),
  ('google-business-profile-1', 500),
  ('google-business-profile-2', 600),
  ('google-business-profile-3', 400),
  ('google-business-profile-4', 700),
  ('google-business-profile-5', 400),
  ('google-business-profile-6', 250),
  ('seo-monthly-1', 600),
  ('seo-monthly-2', 800),
  ('seo-monthly-3', 1000),
  ('seo-monthly-4', 1250),
  ('seo-monthly-5', 1000),
  ('seo-monthly-6', 700),
  ('seo-monthly-7', 900),
  ('seo-monthly-8', 500),
  ('site-copywriting-1', 250),
  ('site-copywriting-2', 300),
  ('site-copywriting-3', 400),
  ('site-copywriting-4', 500),
  ('site-copywriting-5', 400),
  ('site-copywriting-6', 300),
  ('site-copywriting-7', 400),
  ('site-copywriting-8', 200),
  ('social-page-setup-1', 400),
  ('social-page-setup-2', 300),
  ('social-page-setup-3', 400),
  ('social-page-setup-4', 700),
  ('social-page-setup-5', 200),
  ('social-page-setup-6', 200),
  ('social-page-setup-7', 150),
  ('social-page-audit-1', 600),
  ('social-page-audit-2', 400),
  ('social-page-audit-3', 500),
  ('social-page-audit-4', 900),
  ('social-page-audit-5', 250),
  ('social-page-audit-6', 300),
  ('social-page-audit-7', 200),
  ('replies-monthly-1', 400),
  ('replies-monthly-2', 300),
  ('replies-monthly-3', 400),
  ('replies-monthly-4', 700),
  ('replies-monthly-5', 200),
  ('replies-monthly-6', 200),
  ('replies-monthly-7', 150),
  ('excel-automation-1', 400),
  ('excel-automation-2', 700),
  ('excel-automation-3', 600),
  ('excel-automation-4', 250),
  ('excel-automation-5', 200),
  ('excel-automation-6', 300),
  ('excel-automation-7', 800),
  ('excel-automation-8', 600),
  ('mobile-web-app-1', 2750),
  ('mobile-web-app-2', 3250),
  ('mobile-web-app-3', 4500),
  ('mobile-web-app-4', 5000),
  ('mobile-web-app-5', 4250),
  ('mobile-web-app-6', 3000),
  ('mobile-web-app-7', 3750),
  ('mobile-web-app-8', 2250)
on conflict (id) do update set price = excluded.price;

-- عمود للتدقيق: بيسجل اللي المتصفح بعته، عشان نلاقي أي محاولة تلاعب
alter table public.orders_v2 add column if not exists client_estimate numeric;

create or replace function public.api_order_create(
  p_service_slug text, p_service_name text, p_details text, p_phone text,
  p_name text, p_email text, p_total numeric, p_deadline text, p_addons jsonb default null,
  p_urgent boolean default false
) returns json language plpgsql security definer set search_path = public as $$
declare
  o public.orders_v2;
  v_base numeric;
  v_addons_total numeric := 0;
  v_addons jsonb := '[]'::jsonb;
  v_sub numeric;
  v_fee numeric := 0;
  v_total numeric;
  a jsonb;
begin
  if coalesce(trim(p_phone),'') = '' then raise exception 'phone_required' using errcode='22023'; end if;
  if coalesce(trim(p_details),'') = '' then raise exception 'details_required' using errcode='22023'; end if;
  if char_length(coalesce(p_details,'')) > 4000 then raise exception 'details_too_long' using errcode='22023'; end if;

  -- السعر الأساسي من الجدول، مش من المتصفح
  select price into v_base from public.price_book_packages where slug = p_service_slug;
  if v_base is null then raise exception 'unknown_package' using errcode='22023'; end if;

  -- الإضافات: بناخد الـid بس من المتصفح، والسعر من الجدول
  for a in select * from jsonb_array_elements(coalesce(p_addons,'[]'::jsonb)) loop
    declare v_price numeric; v_id text := a->>'id'; v_name text := coalesce(a->>'ar', a->>'id');
    begin
      select price into v_price from public.price_book_addons where id = v_id;
      if v_price is null then raise exception 'unknown_addon:%', v_id using errcode='22023'; end if;
      v_addons_total := v_addons_total + v_price;
      v_addons := v_addons || jsonb_build_object('id', v_id, 'ar', v_name, 'price', v_price);
    end;
  end loop;

  v_sub := v_base + v_addons_total;
  if coalesce(p_urgent,false) then v_fee := round(v_sub * 0.30); end if;
  v_total := v_sub + v_fee;

  insert into public.orders_v2 (service_slug, service_name, details, phone, deadline,
                                customer_name, customer_email, estimate_total, addons, client_estimate)
  values (left(coalesce(p_service_slug,''),80), left(coalesce(p_service_name,''),160),
          trim(p_details), left(trim(p_phone),40), left(coalesce(p_deadline,''),200),
          left(coalesce(p_name,''),120), left(coalesce(p_email,''),160),
          v_total, v_addons, p_total)
  returning * into o;

  return json_build_object('token', o.token, 'id', o.id, 'created_at', o.created_at,
                           'total', v_total, 'base', v_base, 'addons_total', v_addons_total, 'urgent_fee', v_fee);
end $$;
revoke all on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) from public;
grant execute on function public.api_order_create(text,text,text,text,text,text,numeric,text,jsonb,boolean) to anon, authenticated;
