-- سياسة رفع الـPDF الموقّع: anon يرفع بس جوه مسار التوكن بتاع طلب موجود
-- القراءة مقفولة تمامًا على anon/authenticated (مفيش policy للـselect = مفيش وصول)
-- ملاحظة: bucket 'signed' لازم يكون private.

insert into storage.buckets (id, name, public)
values ('signed','signed', false)
on conflict (id) do update set public = false;

drop policy if exists signed_anon_insert on storage.objects;
create policy signed_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'signed'
  and exists (
    select 1 from public.orders_v2 o
     where o.path_prefix = split_part(storage.objects.name, '/', 1)
  )
);

-- مفيش policy للـselect/update/delete لـanon: القراءة محمية بالكامل.
