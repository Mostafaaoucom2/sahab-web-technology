/* One order in full: the customer's own order only — RLS returns nothing else. */
(function () {
  var S = window.Sahab, sb = S.sb;
  var guard = document.getElementById("orderGuard");
  var body = document.getElementById("orderBody");
  var wrap = document.getElementById("orderCard");
  var AR = S.lang === "ar";
  var L = function (a, b) { return AR ? a : b; };
  var id = new URLSearchParams(location.search).get("order") || "";
  var STEPS = ["new", "contacted", "in_progress", "done"];
  var STEP_LABEL = {
    ar: { new: "جديد", contacted: "اتكلمنا", in_progress: "شغال", done: "خلص" },
    en: { new: "New", contacted: "Contacted", in_progress: "In progress", done: "Done" },
  }[AR ? "ar" : "en"];

  function timeline(st) {
    if (st === "cancelled") {
      return '<div class="tl">' + STEPS.map(function (s) { return '<span class="tl__step is-off">' + STEP_LABEL[s] + "</span>"; }).join("") + "</div>";
    }
    var at = STEPS.indexOf(st);
    var finished = st === "done";
    return '<div class="tl">' + STEPS.map(function (s, i) {
      var state = finished ? "is-done" : i < at ? "is-done" : i === at ? "is-now" : "";
      var tick = finished && i === STEPS.length - 1 ? '<span class="tl__tick" aria-hidden="true">✓</span>' : "";
      return '<span class="tl__step ' + state + '">' + STEP_LABEL[s] + tick + "</span>";
    }).join("") + "</div>";
  }

  (async function () {
    var session = await S.session();
    if (!session) { guard.hidden = false; return; }
    if (!id) { guard.hidden = false; return; }
    var r = await sb.from("orders")
      .select("id,service_slug,service_name,details,phone,deadline,status,created_at")
      .eq("id", id).maybeSingle();
    if (r.error || !r.data) {
      guard.hidden = false;
      var p = guard.querySelector("p");
      if (p) p.textContent = L("الطلب ده مش موجود في حسابك.", "This order is not in your account.");
      return;
    }
    var o = r.data;
    body.hidden = false;
    var price = S.servicePrice(o.service_slug);
    var wa = "https://wa.me/201101329027?text=" + encodeURIComponent(
      L("السلام عليكم سحاب\nبستفسر عن طلبي رقم " + S.orderNo(o.id), "Hello Sahab, asking about my order " + S.orderNo(o.id)));
    wrap.innerHTML =
      '<div class="ordercard__top"><b>' + S.esc(S.serviceName(o.service_slug, o.service_name)) + "</b>" +
        '<span class="badge badge--' + S.esc(o.status) + '">' + S.esc(S.statusLabel(o.status)) + "</span></div>" +
      '<p class="ordercard__meta" style="margin-top:8px"><bdi dir="ltr">' + S.esc(S.fmtDate(o.created_at)) + '</bdi>' + (price ? " · " + S.esc(price) : "") + "</p>" +
      timeline(o.status) +
      '<div class="box"><h2>' + L("نص الطلب", "Your message") + "</h2><p>" + S.esc(o.details) + "</p></div>" +
      (o.deadline ? '<p class="ordercard__meta"><b>' + L("وقت التسليم:", "Delivery:") + "</b> " + S.esc(S.fmtDay(o.deadline)) + "</p>" : "") +
      '<p class="ordercard__meta"><b>' + L("رقم الطلب:", "Order number:") + '</b> <bdi dir="ltr">' + S.esc(S.orderNo(o.id)) + "</bdi></p>" +
      '<div class="ordercard__acts">' +
        '<a class="btn btn--wa btn--sm" href="' + wa + '" target="_blank" rel="noopener">' + L("كلّمنا عن الطلب", "Talk to us about it") + "</a>" +
        '<a class="btn btn--ghost btn--sm" href="order-print.html?order=' + encodeURIComponent(o.id) + '">' + L("تحميل PDF", "Download PDF") + "</a>" +
        '<a class="btn btn--ghost btn--sm" href="account.html">' + L("رجوع لحسابي", "Back to my account") + "</a>" +
      "</div>";
  })();
})();
