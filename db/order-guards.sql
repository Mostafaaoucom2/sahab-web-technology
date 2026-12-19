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
