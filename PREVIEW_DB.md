# ⚠️ الفرع ده مربوط بقاعدة المعاينة، مش الإنتاج

الصفحات في الفرع `review/phase-1` بتشاور على مشروع Supabase منفصل:
`wmpdgigfbzqkdnlenshl` (`sahab-preview`).

**قبل أي دمج على `main`:** لازم ترجّع الإعدادات للإنتاج:

```bash
git revert 74213e4        # الكوميت اللي حوّل الإعدادات
```

`node _src/build/check-env.mjs` بيفشل البناء لو `SAHAB_ENV=production` ولقى مرجع مشروع المعاينة في أي صفحة.
