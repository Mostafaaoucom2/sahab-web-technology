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
