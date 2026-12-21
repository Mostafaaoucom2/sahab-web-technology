-- dry-run فقط: قايمة الملفات المرشحة للمسح. مفيش أي حذف هنا.
with orders as (
  select id, token_hash, status, created_at, pdf_path from public.orders_v2
), files as (
  select o.name as path, o.bucket_id, o.created_at as uploaded_at, split_part(o.name, '/', 1) as token_prefix
  from storage.objects o where o.bucket_id in ('signed', 'receipts')
)
select f.bucket_id, f.path, f.uploaded_at,
       floor(extract(epoch from (now() - f.uploaded_at)) / 86400)::int as age_days,
       ord.status,
       case
         when f.bucket_id = 'signed'   and f.uploaded_at > now() - interval '365 days' then 'keep: أقل من سنة'
         when f.bucket_id = 'receipts' and f.uploaded_at > now() - interval '90 days'  then 'keep: أقل من ٩٠ يوم'
         when ord.status is null then 'review: مفيش طلب مطابق'
         when ord.status not in ('completed','cancelled') then 'keep: الطلب لسه شغال'
         when ord.status = 'cancelled' and ord.created_at > now() - interval '365 days' then 'keep: اتلغى من أقل من سنة'
         else 'DELETE'
       end as verdict
from files f
left join orders ord on ord.token_hash = encode(extensions.digest(f.token_prefix, 'sha256'), 'hex')
order by verdict, f.uploaded_at;
