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
