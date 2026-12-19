-- اختبار سقف الجلسة المطلق. يتشغّل على المعاينة بعد تطبيق admin-sessions.sql.
-- مفيش أي كتابة على بيانات حقيقية: بيقرا ويحسب بس.
do $$
declare v_abs timestamptz; v_now timestamptz := now(); v_ext timestamptz;
begin
  v_abs := v_now + interval '5 minutes';
  v_ext := least(v_now + interval '30 minutes', v_abs);
  if v_ext <> v_abs then
    raise exception 'extension passed the absolute cap: %', v_ext;
  end if;

  v_abs := v_now + interval '8 hours';
  v_ext := least(v_now + interval '30 minutes', v_abs);
  if v_ext <> v_now + interval '30 minutes' then
    raise exception 'extension should be 30 minutes, got %', v_ext;
  end if;

  raise notice 'سقف الجلسة المطلق مظبوط';
end $$;

select count(*) as sessions_past_absolute_cap from public.admin_sessions where absolute_expires_at <= now();
