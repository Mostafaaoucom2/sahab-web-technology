-- جلسات الأدمن — مسودة، متنفّذتش
create table if not exists public.admin_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  token_hash  bytea not null unique,          -- sha256 للتوكن. مفيش نسخة خام في أي مكان
  csrf_hash   bytea not null,
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz
);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

create table if not exists public.admin_login_attempts (
  id         bigserial primary key,
  bucket     text not null,          -- hash للـIP أو للإيميل
  at         timestamptz not null default now()
);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from anon, authenticated;

-- السر اللي الـFunction بتبعته مع كل نداء (متخزّن hash بس)
create table if not exists public.app_secrets (
  name text primary key,
  hash bytea not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- كل الدوال SECURITY DEFINER وبتتحقق من السر الأول، ومبتلمسش غير جداول الجلسات
create or replace function public.admin_guard(p_key text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if encode(digest(p_key,'sha256'),'hex') <> (select encode(hash,'hex') from app_secrets where name='admin_rpc') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_session_create(p_key text, p_token_hash text, p_csrf_hash text, p_user uuid, p_ttl int default 1800)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard(p_key);
  insert into admin_sessions(user_id, token_hash, csrf_hash, expires_at)
  values (p_user, decode(p_token_hash,'hex'), decode(p_csrf_hash,'hex'), now() + make_interval(secs => p_ttl));
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_session_check(p_key text, p_token_hash text)
returns json language plpgsql security definer set search_path = public as $$
declare r admin_sessions;
begin
  perform admin_guard(p_key);
  select * into r from admin_sessions
   where token_hash = decode(p_token_hash,'hex') and revoked_at is null and expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;
  update admin_sessions set last_seen_at = now(), expires_at = now() + interval '30 minutes' where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id, 'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

create or replace function public.admin_session_revoke(p_key text, p_token_hash text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard(p_key);
  update admin_sessions set revoked_at = now() where token_hash = decode(p_token_hash,'hex');
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_login_rate(p_key text, p_bucket text, p_limit int default 5, p_window int default 900)
returns json language plpgsql security definer set search_path = public as $$
declare c int;
begin
  perform admin_guard(p_key);
  select count(*) into c from admin_login_attempts where bucket = p_bucket and at > now() - make_interval(secs => p_window);
  if c >= p_limit then return json_build_object('allowed', false, 'retry_after', p_window); end if;
  insert into admin_login_attempts(bucket) values (p_bucket);
  delete from admin_login_attempts where at < now() - interval '1 day';
  return json_build_object('allowed', true);
end $$;

revoke all on function admin_guard(text) from public, anon, authenticated;
revoke all on function admin_session_create(text,text,text,uuid,int) from public, anon, authenticated;
revoke all on function admin_session_check(text,text) from public, anon, authenticated;
revoke all on function admin_session_revoke(text,text) from public, anon, authenticated;
revoke all on function admin_login_rate(text,text,int,int) from public, anon, authenticated;
grant execute on function admin_session_create(text,text,text,uuid,int) to anon;
grant execute on function admin_session_check(text,text) to anon;
grant execute on function admin_session_revoke(text,text) to anon;
grant execute on function admin_login_rate(text,text,int,int) to anon;
-- ملاحظة: anon يقدر ينادي، لكن من غير p_key الصحيح كل نداء بيرمي 42501.
-- الخام (admin_rpc) بيتحط في Cloudflare كـSecret، والباقي في app_secrets كـhash.
