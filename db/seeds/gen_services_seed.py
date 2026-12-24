#!/usr/bin/env python3
"""يولّد seed الـ٣٢ خدمة المعتمدة من data/services-approved.json.
المصدر الوحيد للأرقام: data/promises.json (confirmed) + data/services-approved.json.
التشغيل: python3 db/seeds/gen_services_seed.py > db/seeds/0001_seed_services_32.sql
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
data = json.load(open(os.path.join(ROOT, "data/services-approved.json"), encoding="utf-8"))
svcs = data["services"]

def q(s):  # escape single quotes for SQL
    return (s or "").replace("'", "''")

out = []
out.append("-- seed الـ٣٢ خدمة المعتمدة — مولّد من db/seeds/gen_services_seed.py، متعدّلوش بإيدك.")
out.append("-- المصدر: data/services-approved.json + data/promises.json")
out.append("-- مفتاح price_book هو 'service' (مش 'svc').")
out.append("begin;")
out.append("")
out.append("-- ١) price_book: الخدمات المعتمدة بس")
out.append("insert into public.price_book(kind, key, price) values")
rows = []
for i, s in enumerate(svcs):
    price = s.get("price_ar") or ""
    # خد أول رقم في النص كسعر أساسي (النطاق بيتكتب في service_meta.note)
    import re
    m = re.search(r"[\d\u0660-\u0669][\d\u0660-\u0669,٬\u066c]*", price)
    val = None
    if m:
        digits = m.group(0).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).replace(",", "").replace("٬", "")
        val = int(digits) if digits.isdigit() else None
    if val is None:
        continue
    rows.append(f"  ('service', '{q(s['slug'])}', {val})")
out.append(",\n".join(rows))
out.append("on conflict (kind, key) do update set price = excluded.price;")
out.append("")
out.append("-- ٢) service_meta: العنوان والمدة والملاحظات")
out.append("insert into public.service_meta(slug, visible, sort, delivery_days, title_ar, delivery_text, note) values")
mrows = []
for i, s in enumerate(svcs, start=1):
    note = s.get("note") or ""
    if s.get("monthly"):
        note = (note + " · اشتراك شهري" if note else "اشتراك شهري")
    mrows.append(f"  ('{q(s['slug'])}', true, {i}, null, '{q(s['name'])}', '{q(s['duration_ar'])}', {('null' if not note else chr(39)+q(note)+chr(39))})")
out.append(",\n".join(mrows))
out.append("on conflict (slug) do update set visible = excluded.visible, sort = excluded.sort, title_ar = excluded.title_ar, delivery_text = excluded.delivery_text, note = excluded.note;")
out.append("")
out.append("-- ٣) تحقق")
out.append("-- select kind, count(*) from public.price_book group by 1;")
out.append("-- select count(*) from public.service_meta;")
out.append("commit;")
print("\n".join(out))
