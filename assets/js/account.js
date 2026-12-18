/* Customer account page: profile + notifications + own orders.
   RLS returns only this user's rows. Every optional table/column is read
   defensively: if the database upgrade has not been run yet, the section
   hides itself instead of breaking the page. */
(function () {
  var S = window.Sahab, sb = S.sb;
  var guard = document.getElementById("authGuard");
  var body = document.getElementById("accountBody");
  var list = document.getElementById("ordersList");
  var note = document.getElementById("ordersNote");
  var AR = S.lang === "ar";
  var L = function (a, b) { return AR ? a : b; };

  var T = {
    loading: L("بنجيب طلباتك…", "Loading your orders…"),
    empty: L("لسه مفيش طلبات. اطلب خدمة وأول ما تتبعت هتلاقيها هنا.", "No orders yet. Send one and it shows up here."),
    count: L("عندك {n} طلب.", "{n} order(s)."),
    saved: L("اتحفظت البيانات.", "Saved."),
    err: L("مش عارف أحفظ، جرّب تاني.", "Could not save, try again."),
    dl: L("وقت التسليم:", "Deadline:"),
    next: L("فاضل:", "Waiting on:"),
    detail: L("تفاصيل الطلب", "Order details"),
    pdf: L("تحميل PDF", "Download PDF"),
    talk: L("كلّمنا عن الطلب", "Talk to us"),
    orderNo: L("رقم الطلب:", "Order number:"),
    notifEmpty: L("مفيش إشعارات لسه.", "No notifications yet."),
    notifRead: L("علّم مقروء", "Mark read"),
    notifReadAll: L("علّم الكل مقروء", "Mark all as read"),
    notifFail: L("مش عارف أعلّم الإشعار مقروء، جرّب تاني.", "Could not mark it read, try again."),
    outAll: L("تم الخروج من كل الأجهزة.", "Signed out of all devices."),
    outAllErr: L("مش عارف أخرج من كل الأجهزة، جرّب تاني.", "Could not sign out everywhere, try again."),
    noteNew: L("طلبك وصلنا. هنتواصل معاك في نفس اليوم نأكد التفاصيل.", "We have your order and will reply the same day to confirm."),
    noteContacted: L("اتكلمنا معاك لتأكيد التفاصيل.", "We talked to you to confirm the details."),
    noteProgress: L("شغالين على طلبك دلوقتي.", "We are working on your order now."),
    noteDone: L("طلبك خلص.", "Your order is done."),
    noteCancelled: L("الطلب اتلغى.", "This order was cancelled."),
    avaSaved: L("اتحفظت صورتك.", "Your photo is saved."),
    avaFail: L("مش قادرين نرفع الصورة دلوقتي، جرّب تاني.", "Could not upload the photo right now, try again."),
    avaBig: L("الصورة كبيرة — اختار صورة أقل من 5 ميجا.", "That image is too large — pick one under 5 MB."),
    avaUp: L("بنرفع الصورة…", "Uploading…"),
  };

  var STEPS = ["new", "contacted", "in_progress", "done"];

  function nextNote(st) {
    return { new: T.noteNew, contacted: T.noteContacted, in_progress: T.noteProgress, done: T.noteDone, cancelled: T.noteCancelled }[st] || T.noteNew;
  }

  /* done = every step green with a tick. cancelled = all grey. Otherwise the
     current step is the only coral one. */
  function timeline(st) {
    if (st === "cancelled") {
      return '<div class="tl">' + STEPS.map(function (s) {
        return '<span class="tl__step is-off">' + S.esc(S.statusLabel(s)) + "</span>";
      }).join("") + "</div>";
    }
    var at = STEPS.indexOf(st);
    var finished = st === "done";
    return '<div class="tl">' + STEPS.map(function (s, i) {
      var state = finished ? "is-done" : i < at ? "is-done" : i === at ? "is-now" : "";
      var tick = finished && i === STEPS.length - 1 ? '<span class="tl__tick" aria-hidden="true">✓</span>' : "";
      return '<span class="tl__step ' + state + '">' + S.esc(S.statusLabel(s)) + tick + "</span>";
    }).join("") + "</div>";
  }

  function waLink(o) {
    var text = L("السلام عليكم سحاب\nبستفسر عن طلبي رقم " + S.orderNo(o.id),
                 "Hello Sahab, asking about my order " + S.orderNo(o.id));
    return "https://wa.me/201101329027?text=" + encodeURIComponent(text);
  }

  function orderCard(o) {
    var st = o.status;
    var price = S.servicePrice(o.service_slug);
    return '<article class="ordercard" data-status="' + S.esc(st) + '">' +
      '<div class="ordercard__top"><b>' + S.esc(S.serviceName(o.service_slug, o.service_name)) + '</b>' +
      '<span class="badge badge--' + S.esc(st) + '">' + S.esc(S.statusLabel(st)) + '</span></div>' +
      '<p class="ordercard__meta"><bdi dir="ltr">' + S.esc(S.fmtDate(o.created_at)) + '</bdi>' + (price ? " · " + S.esc(price) : "") + '</p>' +
      timeline(st) +
      '<p class="ordercard__details">' + S.esc(o.details) + '</p>' +
      '<p class="ordercard__next"><b>' + T.next + '</b> ' + S.esc(nextNote(st)) + '</p>' +
      (o.deadline ? '<p class="ordercard__meta"><b>' + T.dl + '</b> ' + S.esc(S.fmtDay(o.deadline)) + '</p>' : '') +
      '<p class="ordercard__meta"><b>' + T.orderNo + '</b> <bdi dir="ltr">' + S.esc(S.orderNo(o.id)) + '</bdi></p>' +
      '<div class="ordercard__acts">' +
        '<a class="btn btn--ghost btn--sm" href="order-detail.html?order=' + encodeURIComponent(o.id) + '">' + T.detail + '</a>' +
        '<a class="btn btn--ghost btn--sm" href="order-print.html?order=' + encodeURIComponent(o.id) + '">' + T.pdf + '</a>' +
        '<a class="btn btn--wa btn--sm" href="' + waLink(o) + '" target="_blank" rel="noopener">' + T.talk + '</a>' +
      '</div>' +
      '</article>';
  }

  function setStats(rows) {
    var active = rows.filter(function (o) { return o.status === "new" || o.status === "contacted" || o.status === "in_progress"; }).length;
    var done = rows.filter(function (o) { return o.status === "done"; }).length;
    document.getElementById("st-total").textContent = rows.length;
    document.getElementById("st-active").textContent = active;
    document.getElementById("st-done").textContent = done;
  }

  /* ---- notifications: needs the `notifications` table from the DB upgrade ---- */
  var notifCard = document.getElementById("notifCard");
  var notifList = document.getElementById("notifList");
  var notifAll = document.getElementById("notifReadAll");
  var notifs = [];

  function notifRow(n) {
    var unread = !n.read_at;
    return '<div class="notif" data-id="' + S.esc(n.id) + '"' + (unread ? ' data-unread="1"' : "") + '>' +
      (unread ? '<span class="notif__dot" aria-hidden="true"></span>' : '<span class="notif__dot" style="background:transparent" aria-hidden="true"></span>') +
      '<div><b>' + S.esc(n.title || "") + (n.body ? " — " + S.esc(n.body) : "") + '</b>' +
      '<span><bdi dir="ltr">' + S.esc(S.fmtDate(n.created_at)) + '</bdi></span>' +
      (unread ? '<button class="authlink" type="button" data-read="' + S.esc(n.id) + '" style="width:auto;text-align:start;padding:4px 0 0">' + T.notifRead + '</button>' : "") +
      '</div></div>';
  }

  function paintNotifs() {
    if (!notifs.length) { notifCard.hidden = true; return; }
    notifCard.hidden = false;
    notifList.innerHTML = notifs.map(notifRow).join("");
    notifAll.hidden = !notifs.some(function (n) { return !n.read_at; });
    notifAll.textContent = T.notifReadAll;
  }

  async function loadNotifs() {
    var r = await sb.from("notifications")
      .select("id,title,body,status,order_id,read_at,created_at")
      .order("created_at", { ascending: false })
      .limit(8);
    if (r.error) { notifCard.hidden = true; return; }   // table not there yet
    notifs = r.data || [];
    paintNotifs();
  }

  function markRead(ids) {
    if (!ids.length) return Promise.resolve(true);
    var stamp = new Date().toISOString();
    return sb.from("notifications").update({ read_at: stamp }).in("id", ids).then(function (r) {
      if (r.error) return false;
      notifs = notifs.map(function (n) {
        return ids.indexOf(n.id) === -1 ? n : Object.assign({}, n, { read_at: stamp });
      });
      paintNotifs();
      return true;
    });
  }

  (async function () {
    var session = await S.session();
    if (!session) { guard.hidden = false; return; }
    body.hidden = false;
    var uid = session.user.id;
    var email = (session.user && session.user.email) || "";

    /* ---- profile (company only exists after the DB upgrade) ---- */
    // one round trip each, fired together: the page used to wait for them in series
    var pre = await Promise.all([
      S.profile(uid),
      sb.from("orders")
        .select("id,service_slug,service_name,details,deadline,status,created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      sb.from("notifications")
        .select("id,title,body,status,order_id,read_at,created_at")
        .order("created_at", { ascending: false })
        .limit(8),
    ]);
    var prof = pre[0];
    var ordersRes = pre[1];
    var notifRes = pre[2];
    var hasCompany = !!(prof && Object.prototype.hasOwnProperty.call(prof, "company"));
    /* profile header */
    var hName = document.getElementById("acctName");
    var hMail = document.getElementById("acctMail");
    var hMeta = document.getElementById("acctMeta");
    if (hName) hName.textContent = (prof && prof.full_name) || (email.split("@")[0] || "—");
    if (hMail) hMail.textContent = email || "—";
    if (hMeta) {
      var bits = [];
      var u = session.user || {};
      if (u.last_sign_in_at) bits.push((AR ? "آخر دخول: " : "Last sign-in: ") + new Date(u.last_sign_in_at).toLocaleDateString("en-GB"));
      if (u.created_at) bits.push((AR ? "عضو من: " : "Member since: ") + new Date(u.created_at).toLocaleDateString("en-GB"));
      hMeta.textContent = bits.join(" · ");
    }
    var hOut = document.getElementById("signOutHead");
    if (hOut) hOut.addEventListener("click", function () { S.signOut("index.html"); });
    document.getElementById("pf-name").value = (prof && prof.full_name) || "";
    document.getElementById("pf-phone").value = (prof && prof.phone) || "";
    var emEl = document.getElementById("pf-email");
    if (emEl) { if ("value" in emEl) emEl.value = email; else emEl.textContent = email; }
    var coWrap = document.getElementById("pf-company-wrap");
    if (hasCompany && coWrap) {
      coWrap.hidden = false;
      document.getElementById("pf-company").value = prof.company || "";
    }

    document.getElementById("signOutBtn").addEventListener("click", function () {
      S.signOut("index.html");
    });

    var outAll = document.getElementById("signOutAllBtn");
    if (outAll) outAll.addEventListener("click", async function () {
      var msg = document.getElementById("pw-msg");
      outAll.disabled = true;
      try {
        var r = await sb.auth.signOut({ scope: "global" });
        if (r && r.error) throw r.error;
        S.say(msg, T.outAll, "ok");
        setTimeout(function () { location.href = "login.html"; }, 900);
      } catch (e) {
        outAll.disabled = false;
        S.say(msg, T.outAllErr, "err");
      }
    });

    var pwForm = document.getElementById("pwForm");
    if (pwForm) pwForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = document.getElementById("pw-msg");
      var btn = pwForm.querySelector("button[type=submit]");
      var cur = document.getElementById("pw-cur").value;
      var p1 = document.getElementById("pw-new").value;
      var p2 = document.getElementById("pw-rep").value;
      if (p1.length < 10) return S.say(msg, L("الباسورد الجديد لازم 10 حروف على الأقل، وفيه حرف كبير وصغير ورقم ورمز.", "The new password needs 10+ characters with upper, lower, digit and symbol."), "err");
      if (p1 !== p2) return S.say(msg, L("الباسوردين الجدد مش زي بعض.", "The two new passwords do not match."), "err");
      if (p1 === cur) return S.say(msg, L("الباسورد الجديد زي القديم. اختار واحد مختلف.", "The new password is the same as the old one."), "err");
      var u = await sb.auth.getUser();
      var mail = (u.data && u.data.user && u.data.user.email) || email;
      if (!mail) return S.say(msg, L("مش عارف أقرا إيميلك، حدّث الصفحة.", "Could not read your email, refresh the page."), "err");
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = L("بنتأكد…", "Checking…");
      var re = await sb.auth.signInWithPassword({ email: mail, password: cur });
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
      var hNameNow = document.getElementById("acctName"); if (hNameNow && name) hNameNow.textContent = name;
      var phone = document.getElementById("pf-phone").value.trim();
      if (name.length < 2) return S.say(msg, L("اكتب اسمك.", "Enter your name."), "err");
      // Only these columns are writable — the database refuses anything else.
      var patch = { full_name: name, phone: phone };
      if (hasCompany) patch.company = document.getElementById("pf-company").value.trim();
      var r = await sb.from("profiles").update(patch).eq("id", uid).select("id");
      if (r.error) {
        // The company column may not exist yet: save the rest, keep the page usable.
        if (hasCompany) {
          delete patch.company;
          var r2 = await sb.from("profiles").update(patch).eq("id", uid).select("id");
          if (!r2.error) {
            hasCompany = false;
            if (coWrap) coWrap.hidden = true;
            return S.say(msg, T.saved, "ok");
          }
        }
        return S.say(msg, T.err, "err");
      }
      S.say(msg, T.saved, "ok");
    });

    notifList.addEventListener("click", async function (e) {
      var b = e.target.closest("[data-read]");
      if (!b) return;
      var ok = await markRead([b.getAttribute("data-read")]);
      if (!ok) { notifList.setAttribute("data-err", "1"); }
    });
    notifAll.addEventListener("click", function () {
      markRead(notifs.filter(function (n) { return !n.read_at; }).map(function (n) { return n.id; }));
    });

    note.textContent = T.loading;
    if (ordersRes.error) { note.textContent = S.errorText(ordersRes.error); return; }
    var rows = ordersRes.data || [];
    setStats(rows);
    note.textContent = rows.length ? T.count.replace("{n}", rows.length) : "";
    list.innerHTML = rows.length ? rows.map(orderCard).join("")
      : '<div class="panel"><p>' + T.empty + '</p></div>';

    if (!notifRes.error) { notifs = notifRes.data || []; paintNotifs(); }
    else { notifCard.hidden = true; }   // table not there yet
  })();

  /* ---- profile photo: square crop in the browser, stored in Supabase Storage ---- */
  (function () {
    var btn = document.getElementById("avaBtn");
    var input = document.getElementById("avaInput");
    var pic = document.getElementById("avaPic");
    var msg = document.getElementById("avaMsg");
    if (!btn || !input || !pic) return;
    var MAX = 5 * 1024 * 1024;

    function show(url) {
      if (!url) return;
      pic.textContent = "";
      pic.style.backgroundImage = 'url("' + url + '")';
      var head = document.getElementById("acctBtn");
      if (head && !head.querySelector("img")) {
        var img = document.createElement("img");
        img.src = url; img.alt = "";
        head.innerHTML = "";
        head.appendChild(img);
      }
    }

    (async function loadAva() {
      var r = await sb.auth.getUser();
      var u = r.data && r.data.user;
      if (!u) return;
      var p = await sb.from("profiles").select("*").maybeSingle();
      if (p.data && p.data.avatar_url) show(p.data.avatar_url);
      else pic.textContent = ((p.data && p.data.full_name) || "S").trim().charAt(0);
    })();

    function square(file) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          var side = Math.min(img.width, img.height);
          var c = document.createElement("canvas");
          c.width = 400; c.height = 400;
          var ctx = c.getContext("2d");
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 400, 400);
          c.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.88);
        };
        img.onerror = function () { resolve(null); };
        img.src = URL.createObjectURL(file);
      });
    }

    btn.addEventListener("click", function () { input.click(); });
    input.addEventListener("change", async function () {
      var f = input.files && input.files[0];
      if (!f) return;
      if (f.size > MAX) { msg.textContent = T.avaBig; input.value = ""; return; }
      msg.textContent = T.avaUp;
      var blob = await square(f);
      if (!blob) { msg.textContent = T.avaFail; return; }
      var r = await sb.auth.getUser();
      var u = r.data && r.data.user;
      if (!u) { msg.textContent = T.avaFail; return; }
      var path = u.id + "/avatar-" + Date.now() + ".jpg";
      var up = await sb.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) { console.warn("avatar upload", up.error); msg.textContent = T.avaFail; return; }
      var pub = sb.storage.from("avatars").getPublicUrl(path);
      var url = pub.data && pub.data.publicUrl;
      var patch = await sb.from("profiles").update({ avatar_url: url }).eq("id", u.id);
      if (patch.error) { console.warn("avatar save", patch.error); msg.textContent = T.avaFail; return; }
      show(url);
      msg.textContent = T.avaSaved;
      input.value = "";
    });
  })();
})();
