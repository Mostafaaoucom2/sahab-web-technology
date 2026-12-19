# ⚠️ الفرع ده مربوط بقاعدة المعاينة، مش الإنتاج

الصفحات في الفرع `review/phase-1` بتشاور على مشروع Supabase منفصل:
`wmpdgigfbzqkdnlenshl` (`sahab-preview`).

**قبل أي دمج على `main`:** لازم ترجّع الإعدادات للإنتاج:

```bash
git revert <commit الذي حوّل الإعدادات>
# أو
SAHAB_SUPABASE_URL="https://toqxoobcldmjotus.supabase.co" ...  # مش مطلوب: رجوع بسيط بـ git revert
```

`node _src/build/check-env.mjs` بيفشل البناء لو `SAHAB_ENV=production` ولقى مرجع مشروع المعاينة في أي صفحة.
