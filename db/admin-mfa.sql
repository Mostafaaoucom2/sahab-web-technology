-- MFA للأدمن (TOTP) — الحالة: مش مطبّق.
-- السر بيتخزن **مشفّر** (AES-GCM من الـWorker بمفتاح TOKEN_ENC_KEY) — القاعدة مش بتشوف السر الخام.
-- أكواد الاسترجاع بتتخزن hash بس، وكل كود بيتحرق أول استخدام.

create table if not exists public.admin_mfa (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  secret_enc   text,                              -- النص المشفّر (iv.ct) — null لحد ما التسجيل يبدأ
  confirmed_at timestamptz,                       -- null = تسجيل مبدئي، مش مفعّل
  recovery     jsonb not null default '[]'::jsonb,-- مصفوفة hashes
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.admin_mfa enable row level security;
revoke all on public.admin_mfa from public, anon, authenticated;

-- حالة الـMFA للمستخدم: مفعّل؟ فيه تسجيل مبدئي؟
create or replace function public.admin_mfa_state(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object(
           'enabled', (m.confirmed_at is not null),
           'pending', (m.secret_enc is not null and m.confirmed_at is null),
           'recovery_left', coalesce(jsonb_array_length(m.recovery), 0)
         ) into out
    from public.admin_mfa m where m.user_id = p_user;
  if out is null then out := json_build_object('enabled', false, 'pending', false, 'recovery_left', 0); end if;
  return out;
end $$;

-- بدء التسجيل: بيحط السر المشفّر (مش مفعّل لسه)
create or replace function public.admin_mfa_enroll(p_key_hash text, p_user uuid, p_secret_enc text)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  if coalesce(p_secret_enc,'') = '' then raise exception 'bad_secret' using errcode = '22023'; end if;
  insert into public.admin_mfa(user_id, secret_enc, confirmed_at, updated_at)
  values (p_user, p_secret_enc, null, now())
  on conflict (user_id) do update
    set secret_enc = excluded.secret_enc, confirmed_at = null, updated_at = now();
  return json_build_object('ok', true);
end $$;

-- تأكيد التسجيل بعد أول كود صح: بيفعّل ويحط أكواد الاسترجاع (hashes)
create or replace function public.admin_mfa_confirm(p_key_hash text, p_user uuid, p_recovery jsonb)
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard(p_key_hash);
  update public.admin_mfa
     set confirmed_at = now(),
         recovery = coalesce(p_recovery, '[]'::jsonb),
         updated_at = now()
   where user_id = p_user and secret_enc is not null;
  if not found then raise exception 'not_enrolled' using errcode = '22023'; end if;
  return json_build_object('ok', true);
end $$;

-- قراءة السر المشفّر (السيرفر بس، بعد التحقق من السر الداخلي)
create or replace function public.admin_mfa_secret(p_key_hash text, p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare out json;
begin
  perform public.admin_guard(p_key_hash);
  select json_build_object('secret_enc', m.secret_enc, 'confirmed', m.confirmed_at is not null)
    into out from public.admin_mfa m where m.user_id = p_user;
  return out;
end $$;

-- استهلاك كود استرجاع: بيشيله من القايمة ويرجع true لو كان موجود
create or replace function public.admin_mfa_use_recovery(p_key_hash text, p_user uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v jsonb; v_hit boolean := false;
begin
  perform public.admin_guard(p_key_hash);
  select recovery into v from public.admin_mfa where user_id = p_user for update;
  if v is null then return false; end if;
  if v ? p_hash then
    v_hit := true;
    v := v - p_hash;
    update public.admin_mfa set recovery = v, updated_at = now() where user_id = p_user;
  end if;
  return v_hit;
end $$;

revoke all on function public.admin_mfa_state(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_mfa_enroll(text, uuid, text) from public, anon, authenticated;
revoke all on function public.admin_mfa_confirm(text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.admin_mfa_secret(text, uuid) from public, anon, authenticated;
revoke all on function public.admin_mfa_use_recovery(text, uuid, text) from public, anon, authenticated;

-- دوال MFA للأدمن بس (service_role) — anon مسحوب منها
grant execute on function public.admin_mfa_state(text, uuid) to service_role;
grant execute on function public.admin_mfa_enroll(text, uuid, text) to service_role;
grant execute on function public.admin_mfa_confirm(text, uuid, jsonb) to service_role;
grant execute on function public.admin_mfa_secret(text, uuid) to service_role;
grant execute on function public.admin_mfa_use_recovery(text, uuid, text) to service_role;
