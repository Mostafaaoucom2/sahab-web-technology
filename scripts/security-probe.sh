#!/usr/bin/env bash
# فحص أمني بعد النشر — يفشل (exit 1) لو أي بند رجع غلط، فالـdeploy يتحسب فاشل.
set -uo pipefail
BASE="${BASE:-https://sahab-design-d.pages.dev}"
fail=0
ok(){ printf "PASS  %-42s %s\n" "$1" "$2"; }
no(){ printf "FAIL  %-42s %s\n" "$1" "$2"; fail=1; }
code(){ curl -s -o /tmp/_pb -w '%{http_code}' "$@"; }

h=$(curl -sI "$BASE/" | tr -d '\r')
for x in strict-transport-security x-frame-options permissions-policy cross-origin-opener-policy; do
  if grep -qi "^$x:" <<<"$h"; then ok "header $x" "موجود"; else no "header $x" "ناقص"; fi
done

c=$(code -X POST -H 'Content-Type: application/json' -d '{}' "$BASE/api/track")
[ "$c" = "403" ] && ok "POST /api/track بلا Origin" "403" || no "POST /api/track بلا Origin" "$c"

c=$(code "$BASE/this-page-does-not-exist-$RANDOM")
[ "$c" = "404" ] && ok "صفحة غير موجودة" "404" || no "صفحة غير موجودة" "$c"

c=$(code "$BASE/services/online-store")
if [ "$c" = "200" ] && grep -qi '<h1' /tmp/_pb; then ok "/services/online-store" "200 + h1"; else no "/services/online-store" "$c"; fi

c=$(code "$BASE/db/price-integrity.sql?cb=$RANDOM")
[ "$c" = "404" ] && ok "/db/*.sql غير متاح" "404" || no "/db/*.sql مكشوف" "$c"

for u in /robots.txt /sitemap.xml /terms /privacy /refund; do
  c=$(code "$BASE$u"); [ "$c" = "200" ] && ok "$u" "200" || no "$u" "$c"
done

echo "-----"
[ "$fail" = 0 ] && echo "PROBE: كل الفحوصات نجحت" || echo "PROBE: فيه فحوصات فاشلة"
exit $fail
