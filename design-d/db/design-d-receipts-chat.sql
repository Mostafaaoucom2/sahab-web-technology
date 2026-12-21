-- رفع إيصال الدفع من العميل + رسائل الشات من العميل (المعاينة). بلوك واحد.
alter table public.order_receipts drop constraint if exists receipt_max_6mb;
alter table public.order_receipts add constraint receipt_max_10mb check (octet_length(bytes) <= 10485760);

create or replace function public.api_receipt_upload(
  p_no text, p_phone_last text, p_mime text, p_b64 text, p_ua text
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare v text; pl text; o public.orders_v2; bytes bytea; sz int;
begin
  v := lower(regexp_replace(coalesce(p_no, ''), '[^0-9a-zA-Z]', '', 'g'));
  v := replace(v, 'sah', '');
  pl := regexp_replace(coalesce(p_phone_last, ''), '[^0-9]', '', 'g');
  if length(v) < 6 or length(pl) <> 4 then return json_build_object('ok', false, 'error', 'bad_input'); end if;
  v := left(v, 6);
  if not public.rl_hit('rc:' || v, 6, 3600) then return json_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into o from public.orders_v2 where left(id::text, 6) = v;
  if o.id is null or right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 4) <> pl then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;
  if coalesce(p_mime,'') not in ('image/jpeg','image/png','image/webp','application/pdf') then
    return json_build_object('ok', false, 'error', 'bad_type');
  end if;
  begin
    bytes := decode(p_b64, 'base64');
  exception when others then
    return json_build_object('ok', false, 'error', 'bad_file');
  end;
  sz := coalesce(octet_length(bytes), 0);
  if sz = 0 then return json_build_object('ok', false, 'error', 'bad_file'); end if;
  if sz > 10485760 then return json_build_object('ok', false, 'error', 'too_large'); end if;

  insert into public.order_receipts(order_id, mime, bytes, byte_size, uploaded_at)
  values (o.id, p_mime, bytes, sz, now())
  on conflict (order_id) do update
    set mime = excluded.mime, bytes = excluded.bytes, byte_size = excluded.byte_size, uploaded_at = now();
  update public.orders_v2
     set receipt_uploaded_at = now(), pay_status = case when pay_status = 'paid' then pay_status else 'review' end,
         updated_at = now()
   where id = o.id;
  return json_build_object('ok', true, 'size', sz, 'mime', p_mime, 'uploaded_at', now(),
                           'order_no', 'SAH-' || upper(left(o.id::text, 6)));
end $$;
revoke all on function public.api_receipt_upload(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.api_receipt_upload(text,text,text,text,text) to anon;

create or replace function public.api_send_message(p_no text, p_phone_last text, p_body text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare v text; pl text; o public.orders_v2; msg text;
begin
  v := lower(regexp_replace(coalesce(p_no, ''), '[^0-9a-zA-Z]', '', 'g'));
  v := replace(v, 'sah', '');
  pl := regexp_replace(coalesce(p_phone_last, ''), '[^0-9]', '', 'g');
  msg := btrim(coalesce(p_body, ''));
  if length(v) < 6 or length(pl) <> 4 or length(msg) < 1 or length(msg) > 2000 then
    return json_build_object('ok', false, 'error', 'bad_input');
  end if;
  v := left(v, 6);
  if not public.rl_hit('ms:' || v, 20, 3600) then return json_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into o from public.orders_v2 where left(id::text, 6) = v;
  if o.id is null or right(regexp_replace(o.phone, '[^0-9]', '', 'g'), 4) <> pl then
    return json_build_object('ok', false, 'error', 'not_found');
  end if;
  insert into public.orders_v2_messages(order_id, sender, body) values (o.id, 'customer', msg);
  return json_build_object('ok', true, 'at', now(), 'order_no', 'SAH-' || upper(left(o.id::text, 6)));
end $$;
revoke all on function public.api_send_message(text,text,text) from public, anon, authenticated;
grant execute on function public.api_send_message(text,text,text) to anon;

select (select count(*) from public.order_receipts) as receipts,
       (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='public' and p.proname in ('api_receipt_upload','api_send_message')) as fns;

create or replace function public.admin_order_reject_payment(
  p_key_hash text, p_id uuid, p_reason text, p_actor uuid
) returns json language plpgsql security definer set search_path = public, extensions as $$
declare o public.orders_v2;
begin
  perform public.admin_guard(p_key_hash);
  if length(btrim(coalesce(p_reason,''))) < 3 then
    raise exception 'bad_reason' using errcode = '22023';
  end if;
  select * into o from public.orders_v2 where id = p_id;
  if o.id is null then return json_build_object('ok', false); end if;
  update public.orders_v2
     set pay_status = 'awaiting_transfer', payment_confirmed_at = null,
         receipt_uploaded_at = null, updated_at = now()
   where id = p_id;
  insert into public.orders_v2_messages(order_id, sender, body)
  values (p_id, 'system', 'الإيصال مرفوض: ' || btrim(p_reason));
  insert into public.order_events(order_id, actor, action, from_value, to_value)
  values (p_id, p_actor, 'receipt', 'review', 'rejected: ' || left(btrim(p_reason), 200));
  return json_build_object('ok', true, 'id', p_id);
end $$;
revoke all on function public.admin_order_reject_payment(text,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.admin_order_reject_payment(text,uuid,text,uuid) to service_role;
