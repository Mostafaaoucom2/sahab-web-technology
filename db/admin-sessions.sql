-- جلسات الأدمن — مسودة مصححة، متنفّذتش
-- كل الدوال SECURITY DEFINER، search_path مقفول، والسر بيوصل كـhash مش خام.

create extension if not exists pgcrypto;

create table if not exists public.admin_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  token_hash   bytea not null unique,
  csrf_hash    bytea not null,
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  revoked_at   timestamptz
);
create index if not exists admin_sessions_expires_idx on public.admin_sessions (expires_at);
alter table public.admin_sessions enable row level security;
revoke all on public.admin_sessions from anon, authenticated;

create table if not exists public.admin_login_attempts (
  id     bigserial primary key,
  bucket text not null,
  at     timestamptz not null default now()
);
create index if not exists admin_login_attempts_bucket_idx on public.admin_login_attempts (bucket, at);
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_login_attempts from anon, authenticated;

create table if not exists public.app_secrets (
  name text primary key,
  hash bytea not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- الحارس: بيرفض لو الصف مش موجود، أو المفتاح فاضي، أو الـhash مش مطابق.
create or replace function public.admin_guard(p_key_hash text)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
begin
  if p_key_hash is null or length(p_key_hash) <> 64 then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.app_secrets
     where name = 'admin_rpc' and hash = decode(p_key_hash, 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function public.admin_session_create(p_key_hash text, p_token_hash text, p_csrf_hash text, p_user uuid, p_ttl int default 1800)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  delete from public.admin_sessions where expires_at < now() or revoked_at < now() - interval '1 day';
  insert into public.admin_sessions(user_id, token_hash, csrf_hash, expires_at)
  values (p_user, decode(p_token_hash,'hex'), decode(p_csrf_hash,'hex'), now() + make_interval(secs => p_ttl));
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_session_check(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.admin_sessions;
begin
  perform public.admin_guard(p_key_hash);
  select * into r from public.admin_sessions
   where token_hash = decode(p_token_hash,'hex') and revoked_at is null and expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;
  update public.admin_sessions
     set last_seen_at = now(), expires_at = now() + interval '30 minutes'
   where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id, 'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

create or replace function public.admin_session_revoke(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_sessions set revoked_at = now() where token_hash = decode(p_token_hash,'hex');
  return json_build_object('ok', true);
end $$;

-- بيتأكد بس من غير ما يسجّل. التسجيل بيحصل في admin_login_fail.
create or replace function public.admin_login_check(p_key_hash text, p_bucket text, p_limit int default 5, p_window int default 900)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare c int;
begin
  perform public.admin_guard(p_key_hash);
  select count(*) into c from public.admin_login_attempts
   where bucket = p_bucket and at > now() - make_interval(secs => p_window);
  return json_build_object('allowed', c < p_limit, 'used', c);
end $$;

create or replace function public.admin_login_fail(p_key_hash text, p_bucket text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  insert into public.admin_login_attempts(bucket) values (p_bucket);
  delete from public.admin_login_attempts where at < now() - interval '1 day';
  return json_build_object('ok', true);
end $$;

-- النجاح بيمسح العدّاد عشان الأدمن ميقفلش نفسه
create or replace function public.admin_login_clear(p_key_hash text, p_bucket text)
returns json language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.admin_guard(p_key_hash);
  delete from public.admin_login_attempts where bucket = p_bucket;
  return json_build_object('ok', true);
end $$;

revoke all on function public.admin_guard(text) from public, anon, authenticated;
revoke all on function public.admin_session_create(text,text,text,uuid,int) from public, anon, authenticated;
revoke all on function public.admin_session_check(text,text) from public, anon, authenticated;
revoke all on function public.admin_session_revoke(text,text) from public, anon, authenticated;
revoke all on function public.admin_login_check(text,text,int,int) from public, anon, authenticated;
revoke all on function public.admin_login_fail(text,text) from public, anon, authenticated;
revoke all on function public.admin_login_clear(text,text) from public, anon, authenticated;

grant execute on function public.admin_session_create(text,text,text,uuid,int) to anon;
grant execute on function public.admin_session_check(text,text) to anon;
grant execute on function public.admin_session_revoke(text,text) to anon;
grant execute on function public.admin_login_check(text,text,int,int) to anon;
grant execute on function public.admin_login_fail(text,text) to anon;
grant execute on function public.admin_login_clear(text,text) to anon;

-- السر الخام عمره ما بيوصل القاعدة: الـWorker بيبعت sha256(secret) بس،
-- فحتى لو statement logging شغال، اللي بيتسجل هو hash مش السر.
-- تخزين السر (يتنفّذ مرة، بعد ما تحط القيمة في Cloudflare):
--   insert into public.app_secrets(name, hash) values ('admin_rpc', digest('[SECRET]','sha256'))
--   on conflict (name) do update set hash = excluded.hash;
