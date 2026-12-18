-- سحاب ويب تكنولوجي — ترقية صفحة العميل
-- شغّله مرة واحدة في Supabase → SQL Editor. آمن للتشغيل أكتر من مرة.

-- 1) حقل الشركة / النشاط في بيانات العميل
alter table public.profiles add column if not exists company text;

-- 2) جدول الإشعارات (RLS من الأول)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  kind text not null default 'status',
  title text not null,
  body text,
  status text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon;
grant select, update on public.notifications to authenticated;

drop policy if exists "own notifications read" on public.notifications;
create policy "own notifications read" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own notifications update" on public.notifications;
create policy "own notifications update" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- 3) إشعار تلقائي عند أي تغيير في حالة الطلب
create or replace function public.notify_order_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare label text;
begin
  if new.status is distinct from old.status then
    label := case new.status
      when 'new' then 'طلبك وصلنا'
      when 'contacted' then 'اتكلمنا معاك'
      when 'in_progress' then 'شغالين على طلبك'
      when 'done' then 'طلبك خلص'
      when 'cancelled' then 'الطلب اتلغى'
      else 'تحديث على طلبك' end;
    insert into public.notifications (user_id, order_id, kind, title, body, status)
    values (new.user_id, new.id, 'status', label,
            coalesce(new.service_name, new.service_slug), new.status);
  end if;
  return new;
end $$;

drop trigger if exists orders_status_notify on public.orders;
create trigger orders_status_notify
  after update of status on public.orders
  for each row execute function public.notify_order_status();

-- 4) الفهارس (بند P4)
create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- 5) تنظيف صف بروفايل يتيم (لو موجود من حسابات الاختبار)
delete from public.profiles p
where not exists (select 1 from auth.users u where u.id = p.id);

-- 6) اختياري: إشعار واحد لكل طلب قديم بحالته الحالية
-- insert into public.notifications (user_id, order_id, kind, title, body, status, created_at)
-- select o.user_id, o.id, 'status',
--        case o.status
--          when 'new' then 'طلبك وصلنا'
--          when 'contacted' then 'اتكلمنا معاك'
--          when 'in_progress' then 'شغالين على طلبك'
--          when 'done' then 'طلبك خلص'
--          when 'cancelled' then 'الطلب اتلغى'
--          else 'تحديث على طلبك' end,
--        coalesce(o.service_name, o.service_slug), o.status, o.created_at
-- from public.orders o
-- where o.user_id is not null;
