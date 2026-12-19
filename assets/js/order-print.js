/* Print view of one order: fills the sheet from Supabase, then opens the print dialog. */
(function () {
  var S = window.Sahab, sb = S.sb;
  var AR = S.lang === "ar";
  var L = function (a, b) { return AR ? a : b; };
  var id = new URLSearchParams(location.search).get("order") || "";
  var STEP = { ar: { new: "جديد", contacted: "اتكلمنا", in_progress: "شغال", done: "خلص", cancelled: "ملغي" },
               en: { new: "New", contacted: "Contacted", in_progress: "In progress", done: "Done", cancelled: "Cancelled" } }[AR ? "ar" : "en"];
  function fill(o, email, name) {
    var price = S.servicePrice(o.service_slug) || "—";
    document.getElementById("p-title").textContent = (AR ? "طلب خدمة: " : "Order: ") + S.serviceName(o.service_slug, o.service_name);
    document.getElementById("p-num").textContent = S.orderNo(o.id);
    document.getElementById("p-date").innerHTML = '<bdi dir="ltr">' + S.esc(S.fmtDate(o.created_at)) + "</bdi>";
    document.getElementById("p-name").textContent = name || "—";
    document.getElementById("p-phone").textContent = o.phone || "—";
    document.getElementById("p-email").textContent = email || "—";
    document.getElementById("p-service").textContent = S.serviceName(o.service_slug, o.service_name);
    var adds = o.addons;
    if (typeof adds === "string") { try { adds = JSON.parse(adds); } catch (e) { adds = null; } }
    var det = o.details || "—";
    document.getElementById("p-details").innerHTML = S.esc(det) + (adds && adds.length
      ? '<br><br><b>' + (AR ? "خدمات إضافية:" : "Add-ons:") + '</b><br>' +
        adds.map(function (x) {
          return "• " + S.esc(AR ? (x.ar || x.en) : (x.en || x.ar)) + " — +" + (parseInt(x.price, 10) || 0).toLocaleString("en-US");
        }).join("<br>")
      : "");
    var pTxt = (o.estimate_total != null && o.estimate_total !== "" ? String(o.estimate_total) : String(price)).replace(/ج\.م/g, AR ? "جنيه" : "EGP");
    document.getElementById("p-price").innerHTML = pTxt.replace(/([0-9][0-9,]*)/g, '<bdi dir="ltr">$1</bdi>');
    document.getElementById("p-deadline").textContent = S.fmtDay(o.deadline) || "—";
    document.getElementById("p-when").innerHTML = '<bdi dir="ltr">' + S.esc(S.fmtDate(o.created_at)) + "</bdi>";
    document.getElementById("p-status").textContent = STEP[o.status] || o.status;
    document.getElementById("p-foot-num").textContent = S.orderNo(o.id);
  }
  (async function () {
    var session = await S.session();
    if (!session) { document.getElementById("p-title").textContent = L("لازم تسجل دخول الأول.", "Sign in first."); return; }
    var prof = await S.profile();
    // The customer's own profile comes with the order, so an admin printing a
    // customer's sheet sees the customer's name and email, not their own.
    var r = await sb.from("orders")
      .select("id,service_slug,service_name,details,phone,deadline,status,created_at,user_id,estimate_total,addons,profiles(full_name,email)")
      .eq("id", id).maybeSingle();
    if (r.error || !r.data) { document.getElementById("p-title").textContent = L("الطلب مش موجود.", "Order not found."); return; }
    var o = r.data, op = o.profiles || {};
    var email = op.email || (session.user && session.user.email) || "";
    var name = op.full_name || (prof && prof.full_name) || "";
    fill(o, email, name);
    await document.fonts.ready;
    setTimeout(function () { window.print(); }, 400);
  })();
})();
