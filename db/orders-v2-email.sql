-- سحاب — إشعارات إيميل لطلبات v2 (سجل + ربط بدالة الإشعارات)
-- شغّله بعد orders-v2.sql. آمن للتكرار. مفيش إيميل بيتبعت قبل ما تحدد رابط الدالة.

-- 1) سجل الإشعارات
create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders_v2(id) on delete cascade,
  kind text not null,
  to_email text,
  subject text,
  status text not null default 'queued',
  error text,
  created_at timestamptz not null default now()
);
create index if not exists order_notifications_order_idx on public.order_notifications (order_id, created_at desc);

alter table public.order_notifications enable row level security;
revoke all on public.order_notifications from anon;
revoke all on public.order_notifications from authenticated;
grant select on public.order_notifications to authenticated;

drop policy if exists order_notifications_admin on public.order_notifications;
create policy order_notifications_admin on public.order_notifications
  for select to authenticated using (public.v2_is_admin());

-- 2) إعدادات بسيطة (رابط الدالة + إيميل المستلم)
create table if not exists public.app_config (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

insert into public.app_config (key, value) values ('order_email', 'mustafaamer686@gmail.com')
  on conflict (key) do nothing;
-- بعد نشر الدالة: set بالرابط الكامل، مثال:
-- insert into public.app_config (key,value) values ('notify_url','https://<project>.functions.supabase.co/notify-order')
--   on conflict (key) do update set value = excluded.value;

-- 3) دالة النداء (بتبعت لـ Edge Function عبر pg_net لو الرابط متحدد)
create extension if not exists pg_net with schema extensions;

create or replace function public.v2_notify(p_kind text, p_order uuid, p_payload jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare url text; svc text;
begin
  select value into url from public.app_config where key = 'notify_url';
  if url is null or url = '' then
    insert into public.order_notifications (order_id, kind, status, error)
    values (p_order, p_kind, 'queued', 'no notify_url');
    return;
  end if;
  select value into svc from public.app_config where key = 'service_key';
  begin
    perform extensions.net.http_post(
    url := url,
    headers := jsonb_build_object('content-type','application/json','authorization','Bearer '||coalesce(svc,'')),
    body := jsonb_build_object('type', p_kind, 'order_id', p_order) || coalesce(p_payload,'{}'::jsonb),
      timeout_milliseconds := 8000
    );
  exception when others then
    insert into public.order_notifications (order_id, kind, status, error)
    values (p_order, p_kind, 'queued', 'pg_net unavailable');
  end;
end $$;
revoke all on function public.v2_notify(text, uuid, jsonb) from public;

-- 4) التريجرات
create or replace function public.v2_trg_order_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.v2_notify('order', new.id);
  exception when others then null;  -- الإشعار ما بيوقفش الطلب أبدًا
  end;
  return new;
end $$;

create or replace function public.v2_trg_message_created() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.sender = 'customer' then
    begin
      perform public.v2_notify('message', new.order_id, jsonb_build_object('message', jsonb_build_object('body', new.body)));
    exception when others then null;
    end;
  end if;
  return new;
end $$;

create or replace function public.v2_trg_pay_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pay_status is distinct from old.pay_status then
    begin
      if new.pay_status = 'review' then perform public.v2_notify('receipt', new.id);
      elsif new.pay_status = 'paid' then perform public.v2_notify('paid', new.id);
      end if;
    exception when others then null;
    end;
  end if;
  return new;
end $$;

drop trigger if exists orders_v2_notify_created on public.orders_v2;
create trigger orders_v2_notify_created after insert on public.orders_v2
  for each row execute function public.v2_trg_order_created();

drop trigger if exists orders_v2_messages_notify on public.orders_v2_messages;
create trigger orders_v2_messages_notify after insert on public.orders_v2_messages
  for each row execute function public.v2_trg_message_created();

drop trigger if exists orders_v2_pay_notify on public.orders_v2;
create trigger orders_v2_pay_notify after update of pay_status on public.orders_v2
  for each row execute function public.v2_trg_pay_changed();
