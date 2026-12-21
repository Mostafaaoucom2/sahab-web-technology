-- الدفعة التانية (أمان وبيانات) — كتلة واحدة تُنفّذ مرة واحدة على المعاينة.
-- ١) فرض الـMFA على مسارات البيانات: جلسة صالحة + MFA مفعّل، وإلا مفيش وصول.
-- ٣) حماية الرفع الموقّع: نوع الملف + الحجم + حد رفع لكل توكن طلب.

/* ---------- ١) جلسة أدمن بشرط MFA ----------
   نفس فحص admin_session_check (نشطة + مش ملغية + ضمن السقف المطلق) وبيضيف شرط
   إن الأدمن مفعّل عليه MFA. مسارات تسجيل الـMFA نفسه بتفضل على admin_session_check. */
create or replace function public.admin_session_check_mfa(p_key_hash text, p_token_hash text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare r public.admin_sessions; m json;
begin
  perform public.admin_guard(p_key_hash);
  select * into r from public.admin_sessions
   where token_hash = decode(p_token_hash,'hex') and revoked_at is null
     and expires_at > now() and absolute_expires_at > now();
  if r.id is null then return json_build_object('ok', false); end if;

  m := public.admin_mfa_state(p_key_hash, r.user_id);
  if coalesce((m->>'enabled')::boolean, false) is not true then
    return json_build_object('ok', false, 'mfa_required', true);
  end if;

  update public.admin_sessions
     set last_seen_at = now(),
         expires_at = least(now() + interval '30 minutes', absolute_expires_at)
   where id = r.id;
  return json_build_object('ok', true, 'user_id', r.user_id,
                           'csrf_hash', encode(r.csrf_hash,'hex'));
end $$;

revoke all on function public.admin_session_check_mfa(text,text) from public, anon, authenticated;
grant execute on function public.admin_session_check_mfa(text,text) to service_role;

/* ---------- ٣) الرفع الموقّع: توكن صالح + حد ١٠ رفع في الساعة ---------- */
create or replace function public.v2_upload_allowed(p_path text)
returns boolean language plpgsql volatile security definer set search_path = public, extensions as $$
declare v_prefix text; v_ok boolean;
begin
  v_prefix := split_part(coalesce(p_path,''), '/', 1);
  select exists (
    select 1 from public.orders_v2 o
     where o.token_hash = encode(extensions.digest(v_prefix, 'sha256'), 'hex')
  ) into v_ok;
  if not v_ok then return false; end if;
  return coalesce(public.rl_hit('upl:' || v_prefix, 10, 3600), false);
end $$;

revoke all on function public.v2_upload_allowed(text) from public;
grant execute on function public.v2_upload_allowed(text) to anon, authenticated;

-- النوع والحجم بيتقروا من metadata اللي storage بيسجّلها وقت الرفع.
drop policy if exists signed_anon_insert on storage.objects;
create policy signed_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'signed'
  and public.v2_upload_allowed(storage.objects.name)
  and coalesce((storage.objects.metadata->>'size')::bigint, 0) between 1 and 10485760
  and coalesce(storage.objects.metadata->>'mimetype', '') in ('application/pdf', 'image/jpeg', 'image/png')
);

drop policy if exists receipts_anon_insert on storage.objects;
create policy receipts_anon_insert on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'receipts'
  and public.v2_upload_allowed(storage.objects.name)
  and coalesce((storage.objects.metadata->>'size')::bigint, 0) between 1 and 10485760
  and coalesce(storage.objects.metadata->>'mimetype', '') in ('application/pdf', 'image/jpeg', 'image/png')
);
