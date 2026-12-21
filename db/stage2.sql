-- المرحلة ٢: حقول داخلية للطلب + مصروفات + كوبونات + فواتير
alter table public.orders_v2 add column if not exists internal_notes text;
alter table public.orders_v2 add column if not exists due_at timestamptz;
alter table public.orders_v2 add column if not exists assigned_to text;
alter table public.orders_v2 add column if not exists deleted_at timestamptz;
alter table public.orders_v2 add column if not exists invoice_no text;
alter table public.orders_v2 add column if not exists tax_rate numeric default 0;
create table if not exists public.expenses(id uuid primary key default gen_random_uuid(), at timestamptz not null default now(), title text not null, amount numeric not null, category text, note text);
create table if not exists public.coupons(code text primary key, percent numeric, amount numeric, active boolean not null default true, first_order_only boolean not null default false, expires_at timestamptz, created_at timestamptz not null default now());
