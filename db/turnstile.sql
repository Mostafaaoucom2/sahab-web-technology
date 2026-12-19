-- Turnstile: التحقق من التوكن جوه الدالة، والسر من Vault.
-- ملاحظة: الملف ده مش منفّذ. محتاج موافقة + وجود السر في Vault باسم turnstile_secret.

-- ١) دالة التحقق. بترجّع boolean بس. عمرها ما بترجّع السر ولا بتحطه في رسالة خطأ.
create or replace function public.v2_turnstile_ok(p_token text)
returns boolean language plpgsql security definer set search_path = public, net as $$
declare v_secret text; v_id bigint; v_body text; v_ok boolean := false; i int;
begin
  if coalesce(trim(p_token),'') = '' then return false; end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'turnstile_secret';
  if v_secret is null then
    -- لا نكشف أي تفصيل: رسالة عامة
    raise exception 'captcha_unavailable' using errcode = '22023';
  end if;
  select net.http_post(
    url     := 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    body    := jsonb_build_object('secret', v_secret, 'response', p_token),
    headers := jsonb_build_object('Content-Type','application/json'),
    timeout_milliseconds := 4000
  ) into v_id;
  for i in 1..40 loop
    select content into v_body from net._http_response where id = v_id;
    exit when v_body is not null;
    perform pg_sleep(0.1);
  end loop;
  if v_body is null then return false; end if;
  begin
    v_ok := coalesce((v_body::jsonb ->> 'success')::boolean, false);
  exception when others then
    v_ok := false;
  end;
  v_body := null; v_secret := null;
  return v_ok;
end $$;

revoke all on function public.v2_turnstile_ok(text) from public, anon, authenticated;

-- ٢) الاستخدام جوه api_order_create: قبل أي كتابة
--    if not public.v2_turnstile_ok(p_turnstile) then
--      return json_build_object('error','captcha_failed');
--    end if;
--
-- ٣) المفتاح العام (site key) بيتحط في الواجهة: window.SAHAB_TURNSTILE={sitekey:"..."}
--    والسكريبت من https://challenges.cloudflare.com/turnstile/v0/api.js
--    لازم يتضاف لـCSP: script-src + frame-src.

-- ٤) التراجع: drop function public.v2_turnstile_ok(text); ومسح turnstile_secret من Vault.
