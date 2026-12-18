/* Customer account page: profile + own orders. RLS returns only this user's rows. */
(function () {
  var S = window.Sahab, sb = S.sb;
  var guard = document.getElementById("authGuard");
  var body = document.getElementById("accountBody");
  var list = document.getElementById("ordersList");
  var note = document.getElementById("ordersNote");
  var T = S.lang === "ar"
    ? { loading: "بنجيب طلباتك…", empty: "لسه مفيش طلبات. اطلب خدمة وأول ما تتبعت هتلاقيها هنا.", count: "عندك {n} طلب.", noName: "بدون اسم", saved: "اتحفظت البيانات.", err: "مش عارف أحفظ، جرّب تاني.", dl: "وقت التسليم:", next: "فاضل:", noteNew: "طلبك وصلنا. هنتواصل معاك في نفس اليوم نأكد التفاصيل.", noteContacted: "اتكلمنا معاك لتأكيد التفاصيل.", noteProgress: "شغالين على طلبك دلوقتي.", noteDone: "طلبك خلص.", noteCancelled: "الطلب اتلغى." }
    : { loading: "Loading your orders…", empty: "No orders yet. Send one and it shows up here.", count: "{n} order(s).", noName: "No name", saved: "Saved.", err: "Could not save, try again.", dl: "Deadline:", next: "Waiting on:", noteNew: "We have your order and will reply the same day to confirm.", noteContacted: "We talked to you to confirm the details.", noteProgress: "We are working on your order now.", noteDone: "Your order is done.", noteCancelled: "This order was cancelled." };

  function nextNote(st) {
    return { new: T.noteNew, contacted: T.noteContacted, in_progress: T.noteProgress, done: T.noteDone, cancelled: T.noteCancelled }[st] || T.noteNew;
  }

  function orderCard(o) {
    var st = o.status;
    return '<article class="ordercard" data-status="' + S.esc(st) + '">' +
      '<div class="ordercard__top"><b>' + S.esc(S.serviceName(o.service_slug, o.service_name)) + '</b>' +
      '<span class="badge badge--' + S.esc(st) + '">' + S.esc(S.statusLabel(st)) + '</span></div>' +
      '<p class="ordercard__meta">' + S.esc(S.fmtDate(o.created_at)) +
      (S.servicePrice(o.service_slug) ? ' · ' + S.esc(S.servicePrice(o.service_slug)) : '') + '</p>' +
      '<p class="ordercard__details">' + S.esc(o.details) + '</p>' +
      '<p class="ordercard__next"><b>' + T.next + '</b> ' + S.esc(nextNote(st)) + '</p>' +
      (o.deadline ? '<p class="ordercard__meta"><b>' + T.dl + '</b> ' + S.esc(o.deadline) + '</p>' : '') +
      '<div class="ordercard__acts">' +
        '<a class="btn btn--ghost btn--sm" href="order-detail.html?order=' + encodeURIComponent(o.id) + '">' + (S.lang === "ar" ? "تفاصيل الطلب" : "Order details") + '</a>' +
        '<a class="btn btn--ghost btn--sm" href="order-print.html?order=' + encodeURIComponent(o.id) + '">' + (S.lang === "ar" ? "تحميل PDF" : "Download PDF") + '</a>' +
      '</div>' +
      '</article>';
  }

  (async function () {
    var session = await S.session();
    if (!session) { guard.hidden = false; return; }
    body.hidden = false;

    var prof = await S.profile();
    var email = (session.user && session.user.email) || "";
    document.getElementById("pf-name").value = (prof && prof.full_name) || "";
    document.getElementById("pf-phone").value = (prof && prof.phone) || "";
    var emEl = document.getElementById("pf-email"); if (emEl) { if ("value" in emEl) emEl.value = email; else emEl.textContent = email; }

    document.getElementById("signOutBtn").addEventListener("click", function () {
      S.signOut("index.html");
    });

    var pwForm = document.getElementById("pwForm");
    if (pwForm) pwForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = document.getElementById("pw-msg");
      var btn = pwForm.querySelector("button[type=submit]");
      var L = function (a, b) { return S.lang === "ar" ? a : b; };
      var cur = document.getElementById("pw-cur").value;
      var p1 = document.getElementById("pw-new").value;
      var p2 = document.getElementById("pw-rep").value;
      if (p1.length < 8) return S.say(msg, L("الباسورد الجديد لازم 8 حروف على الأقل.", "The new password must be at least 8 characters."), "err");
      if (p1 !== p2) return S.say(msg, L("الباسوردين الجدد مش زي بعض.", "The two new passwords do not match."), "err");
      if (p1 === cur) return S.say(msg, L("الباسورد الجديد زي القديم. اختار واحد مختلف.", "The new password is the same as the old one."), "err");
      var u = await sb.auth.getUser();
      var email = (u.data && u.data.user && u.data.user.email) || (document.getElementById("pf-email") || {}).textContent || (document.getElementById("pf-email") || {}).value;
      if (!email) return S.say(msg, L("مش عارف أقرا إيميلك، حدّث الصفحة.", "Could not read your email, refresh the page."), "err");
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = L("بنتأكد…", "Checking…");
      var re = await sb.auth.signInWithPassword({ email: email, password: cur });
      if (re.error) { btn.disabled = false; btn.textContent = label; return S.say(msg, L("الباسورد الحالي غلط.", "The current password is wrong."), "err"); }
      btn.textContent = L("بنحفظ…", "Saving…");
      var up = await sb.auth.updateUser({ password: p1 });
      btn.disabled = false; btn.textContent = label;
      if (up.error) return S.say(msg, S.errorText(up.error), "err");
      pwForm.reset();
      S.say(msg, L("اتغيّر الباسورد. استخدم الجديد في الدخول الجاي.", "Password changed. Use the new one next time you sign in."), "ok");
    });

    document.getElementById("profileForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = document.getElementById("pf-msg");
      var name = document.getElementById("pf-name").value.trim();
      var phone = document.getElementById("pf-phone").value.trim();
      if (name.length < 2) return S.say(msg, S.lang === "ar" ? "اكتب اسمك." : "Enter your name.", "err");
      // Only full_name and phone are writable — the database refuses anything else.
      var r = await sb.from("profiles").update({ full_name: name, phone: phone }).eq("id", session.user.id).select("id");
      if (r.error) return S.say(msg, T.err, "err");
      S.say(msg, T.saved, "ok");
    });

    note.textContent = T.loading;
    var r = await sb.from("orders")
      .select("id,service_slug,service_name,details,deadline,status,created_at")
      .order("created_at", { ascending: false });
    if (r.error) { note.textContent = S.errorText(r.error); return; }
    var rows = r.data || [];
    note.textContent = rows.length ? T.count.replace("{n}", rows.length) : "";
    list.innerHTML = rows.length ? rows.map(orderCard).join("")
      : '<div class="panel"><p>' + T.empty + '</p></div>';
  })();
})();
