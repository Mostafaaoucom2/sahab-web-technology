/* Admin dashboard: every order + live alert + traffic from GoatCounter.
   Admin-only: the database checks the role, so a normal account sees an empty page. */
(function () {
  var S = window.Sahab, sb = S.sb;
  var guard = document.getElementById("authGuard");
  var body = document.getElementById("adminBody");
  var wrap = document.getElementById("adminOrders");
  var note = document.getElementById("adminNote");
  var statGrid = document.getElementById("statGrid");
  var analytics = document.getElementById("analytics");
  var gcStatus = document.getElementById("gcStatus");
  var AR = S.lang === "ar";

  var T = AR
    ? {
      loading: "بنجيب الطلبات…", empty: "مفيش طلبات بالفلتر ده.", all: "كل الطلبات",
      total: "كل الطلبات", fresh: "طلبات جديدة", today: "النهاردة", clients: "عملاء مسجلين",
      client: "العميل", service: "الخدمة", details: "الرسالة", when: "التاريخ", status: "الحالة",
      phone: "تليفون", email: "إيميل", noName: "بدون اسم", saved: "اتحدثت الحالة.", dl: "وقت التسليم:",
      err: "مش عارف أحفظ، جرّب تاني.", newAlert: "طلب جديد من ",
      visits: "زيارة", visitors: "زائر", todayV: "زيارات النهاردة", weekV: "آخر ٧ أيام",
      allV: "إجمالي الزيارات", conv: "الزيارات اللي بقت طلبات", topPages: "أكتر الصفحات زيارة",
      countries: "الزوار منين", devices: "الأجهزة", noStats: "مفيش بيانات كفاية لسه.",
      gcOff: "محتاج مفتاح GoatCounter — هيتظبط من الإعدادات.", gcErr: "مش عارف أقرأ إحصائيات GoatCounter.", gcPart: "فيه {n} قسم إحصائيات مش راضي ييجي دلوقتي، جرّب تحديث بعد شوية.",
      ratio: "من كل {v} زيارة، {o} طلب",
      older: "هات الأقدم", olderLoad: "بنجيب الأقدم…", loadedTxt: "محمّل {n} من {m} طلب",
      emptyMore: "مفيش نتايج في الطلبات المحمّلة — اضغط «هات الأقدم» عشان نوسّع البحث.",
      refs: "مصدر الزيارة", working: "قيد التنفيذ", doneS: "مكتملة", value: "إجمالي القيمة", pdf: "تحميل PDF", details: "تفاصيل الطلب", csv: "تصدير CSV", csvBusy: "بنجهّز الملف…",
      csvEmpty: "مفيش طلبات تتصدّر.", csvDone: "الملف اتنزّل: {n} طلب.", csvFail: "مش عارف أجهّز الملف، جرّب تاني.",
    }
    : {
      loading: "Loading orders…", empty: "No orders match this filter.", all: "All orders",
      total: "All orders", fresh: "New orders", today: "Today", clients: "Registered clients",
      client: "Client", service: "Service", details: "Message", when: "Date", status: "Status",
      phone: "Phone", email: "Email", noName: "No name", saved: "Status updated.", dl: "Deadline:",
      err: "Could not save, try again.", newAlert: "New order from ",
      visits: "pageviews", visitors: "visitors", todayV: "Views today", weekV: "Last 7 days",
      allV: "All-time views", conv: "Visits that became orders", topPages: "Most visited pages",
      countries: "Where visitors are", devices: "Devices", noStats: "Not enough data yet.",
      gcOff: "Needs a GoatCounter key in settings.", gcErr: "Could not read GoatCounter stats.", gcPart: "{n} stats block(s) did not load, try refresh in a moment.",
      ratio: "{o} orders out of {v} visits",
      older: "Load older", olderLoad: "Loading older…", loadedTxt: "{n} of {m} orders loaded",
      emptyMore: "No match in the orders loaded so far — press Load older to widen the search.",
      refs: "مصدر الزيارة", working: "قيد التنفيذ", doneS: "مكتملة", value: "إجمالي القيمة", pdf: "Download PDF", details: "Order details", csv: "Export CSV", csvBusy: "Building the file…",
      csvEmpty: "No orders to export.", csvDone: "Downloaded: {n} orders.", csvFail: "Could not build the file, try again.",
    };

  var PAGE = (function () {
    var n = parseInt((new URLSearchParams(location.search)).get("per"), 10);
    return n >= 1 && n <= 100 ? n : 20;
  })();
  var COLS = "*,profiles(full_name,email,phone)";
  var all = [], total = 0, shown = PAGE, busy = false;
  var filter = "all";
  var query = "";

  function filtered() {
    var df = document.getElementById("dateFrom"), dt = document.getElementById("dateTo");
    var from = df && df.value ? new Date(df.value + "T00:00:00").getTime() : null;
    var to = dt && dt.value ? new Date(dt.value + "T23:59:59").getTime() : null;
    return all.filter(function (o) {
      if (filter !== "all" && o.status !== filter) return false;
      if (from || to) {
        var t = new Date(o.created_at).getTime();
        if (from && t < from) return false;
        if (to && t > to) return false;
      }
      if (!query) return true;
      var p = o.profiles || {};
      var hay = [p.full_name, p.email, o.phone, o.details, S.serviceName(o.service_slug, o.service_name), o.service_slug]
        .join(" ").toLowerCase();
      return hay.indexOf(query) !== -1;
    });
  }

  function addonLines(o) {
    var a = o.addons;
    if (typeof a === "string") { try { a = JSON.parse(a); } catch (e) { a = null; } }
    if (!a || !a.length) return "";
    var sum = a.reduce(function (n, x) { return n + (parseInt(x.price, 10) || 0); }, 0);
    return '<ul class="ordercard__addons">' + a.map(function (x) {
      return '<li><span>' + S.esc(AR ? (x.ar || x.en) : (x.en || x.ar)) + '</span><b><bdi dir="ltr">+' +
        (parseInt(x.price, 10) || 0).toLocaleString("en-US") + '</bdi></b></li>';
    }).join("") + '</ul>' +
      '<p class="ordercard__meta"><b>' + (AR ? "إجمالي الإضافات" : "Add-ons total") + '</b> <bdi dir="ltr">+' +
      sum.toLocaleString("en-US") + '</bdi></p>';
  }

  function card(o) {
    var p = o.profiles || {};
    var name = p.full_name || T.noName;
    return '<article class="ordercard ordercard--admin" data-id="' + S.esc(o.id) + '" data-status="' + S.esc(o.status) + '">' +
      '<div class="ordercard__top"><b>' + S.esc(S.serviceName(o.service_slug, o.service_name)) + '</b>' +
      '<span class="badge badge--' + S.esc(o.status) + '">' + S.esc(S.statusLabel(o.status)) + '</span></div>' +
      '<p class="ordercard__meta"><bdi dir="ltr">' + S.esc(S.orderNo(o.id)) + '</bdi></p>' +
      '<div class="orderclient">' +
        '<span><i>' + T.client + '</i><b>' + S.esc(name) + '</b></span>' +
        '<span><i>' + T.email + '</i><b dir="ltr">' + S.esc(p.email || "—") + '</b></span>' +
        '<span><i>' + T.phone + '</i><b dir="ltr">' + S.esc(o.phone || p.phone || "—") + '</b></span>' +
        '<span><i>' + T.when + '</i><b><bdi dir="ltr">' + S.esc(S.fmtDate(o.created_at)) + '</bdi></b></span>' +
      '</div>' +
      '<p class="ordercard__details">' + S.esc(o.details) + '</p>' +
      addonLines(o) +
      (o.deadline ? '<p class="ordercard__meta"><b>' + T.dl + '</b> ' + S.esc(S.fmtDay(o.deadline)) + '</p>' : '') +
      '<div class="orderacts">' +
        '<a class="btn btn--ghost btn--sm" href="order-detail.html?order=' + encodeURIComponent(o.id) + '">' + T.details + '</a>' +
        '<a class="btn btn--ghost btn--sm" href="order-print.html?order=' + encodeURIComponent(o.id) + '">' + T.pdf + '</a>' +
        '<a class="btn btn--wa btn--sm" href="https://wa.me/' + S.esc((o.phone || p.phone || "").replace(/[^0-9]/g, "").replace(/^0/, "20")) + '" target="_blank" rel="noopener">WhatsApp</a>' +
        '<a class="btn btn--ghost btn--sm" href="mailto:' + S.esc(p.email || "") + '">' + T.email + '</a>' +
        '<select class="admselect statusSel" data-id="' + S.esc(o.id) + '">' +
          ["new", "contacted", "in_progress", "done", "cancelled"].map(function (s) {
            return '<option value="' + s + '"' + (o.status === s ? " selected" : "") + '>' + S.esc(S.statusLabel(s)) + '</option>';
          }).join("") +
        '</select>' +
      '</div>' +
    '</article>';
  }

  function render() {
    var rows = filtered();
    var visible = rows.slice(0, shown);
    var more = rows.length > shown || all.length < total;
    var html = visible.length
      ? visible.map(card).join("")
      : '<div class="panel"><p>' + (all.length < total && (query || filter !== "all") ? T.emptyMore : T.empty) + '</p></div>';
    if (more) html += '<div class="admpager"><button class="btn btn--ghost" id="olderBtn" type="button">' + T.older + '</button></div>';
    wrap.innerHTML = html;
    note.textContent = visible.length + " / " + rows.length + (all.length < total ? " · " + T.loadedTxt.replace("{n}", all.length).replace("{m}", total) : "");
    var btn = document.getElementById("olderBtn");
    if (btn) btn.addEventListener("click", older);
  }

  async function older() {
    if (busy) return;
    if (filtered().length > shown) { shown += PAGE; render(); return; }
    if (all.length >= total) return;
    busy = true;
    var btn = document.getElementById("olderBtn");
    if (btn) { btn.disabled = true; btn.textContent = T.olderLoad; }
    var r = await sb.from("orders").select(COLS, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(all.length, all.length + PAGE - 1);
    busy = false;
    if (r.error) { note.textContent = S.errorText(r.error); render(); return; }
    all = all.concat(r.data || []);
    if (typeof r.count === "number") total = r.count;
    shown = all.length;
    render();
  }

  function countOf(table, tweak) {
    var q = sb.from(table).select("id", { count: "exact", head: true });
    if (tweak) q = tweak(q);
    return q.then(function (r) { return r && typeof r.count === "number" ? r.count : null; })
      .catch(function () { return null; });
  }

  async function stats() {
    var res = await Promise.all([
      countOf("orders"),
      countOf("orders", function (q) { return q.eq("status", "new"); }),
      countOf("orders", function (q) { return q.eq("status", "in_progress"); }),
      countOf("orders", function (q) { return q.eq("status", "done"); }),
      valueOf(),
    ]);
    var items = [[T.total, res[0]], [T.fresh, res[1]], [T.working, res[2]], [T.doneS, res[3]],
      [T.value, res[4] == null ? "—" : money(res[4])]];
    statGrid.innerHTML = items.map(function (x) {
      return '<div class="statcard"><b>' + (x[1] == null ? "—" : x[1]) + '</b><span>' + x[0] + '</span></div>';
    }).join("");
  }

  function money(n) { return Number(n).toLocaleString("en-US") + (AR ? " جنيه" : " EGP"); }

  async function valueOf() {
    try {
      var r = await sb.from("orders").select("estimate_total.sum()");
      if (r.error) return null;
      var row = (r.data && r.data[0]) || {};
      var v = row.sum != null ? row.sum : (row.estimate_total_sum != null ? row.estimate_total_sum : null);
      return v == null ? null : Number(v);
    } catch (e) { return null; }
  }


  async function load() {
    note.textContent = T.loading;
    var r = await sb.from("orders")
      .select(COLS, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(0, PAGE - 1);
    if (r.error) { note.textContent = S.errorText(r.error); return; }
    all = r.data || [];
    total = typeof r.count === "number" ? r.count : all.length;
    shown = PAGE;
    stats();
    render();
  }

  wrap.addEventListener("change", async function (e) {
    var sel = e.target.closest(".statusSel");
    if (!sel) return;
    var id = sel.getAttribute("data-id");
    var val = sel.value;
    var r = await sb.from("orders").update({ status: val }).eq("id", id).select("id,status");
    if (r.error) { note.textContent = T.err; return; }
    all = all.map(function (o) { return o.id === id ? Object.assign({}, o, { status: val }) : o; });
    stats(); render();
    note.textContent = T.saved;
  });

  // ---- CSV export (P6): every order, not only the page on screen ----
  function csvCell(v) {
    var t = String(v == null ? "" : v);
    return '"' + t.replace(/"/g, '""') + '"';
  }

  async function fetchAllOrders() {
    var out = [], step = 1000, from = 0;
    while (true) {
      var r = await sb.from("orders").select(COLS)
        .order("created_at", { ascending: false })
        .range(from, from + step - 1);
      if (r.error) return { error: r.error };
      var rows = r.data || [];
      out = out.concat(rows);
      if (rows.length < step) break;
      from += step;
      if (out.length >= 20000) break;
    }
    return { rows: out };
  }

  function csvDownload(rows) {
    var head = AR
      ? ["رقم الطلب", "التاريخ", "الحالة", "العميل", "الإيميل", "التليفون", "الخدمة", "وقت التسليم", "الرسالة"]
      : ["Order", "Date", "Status", "Client", "Email", "Phone", "Service", "Deadline", "Message"];
    var lines = [head.map(csvCell).join(",")];
    rows.forEach(function (o) {
      var p = o.profiles || {};
      lines.push([
        S.orderNo(o.id),
        S.fmtDate(o.created_at),
        S.statusLabel(o.status),
        p.full_name || T.noName,
        p.email || "",
        o.phone || p.phone || "",
        S.serviceName(o.service_slug, o.service_name),
        o.deadline || "",
        o.details || "",
      ].map(csvCell).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var d = new Date();
    var name = "sahab-orders-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + ".csv";
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  async function exportCsv() {
    var btn = document.getElementById("csvBtn");
    var label = btn.textContent;
    btn.disabled = true;
    btn.textContent = T.csvBusy;
    var res = await fetchAllOrders();
    btn.disabled = false;
    btn.textContent = label;
    if (res.error) { note.textContent = T.csvFail; return; }
    if (!res.rows.length) { note.textContent = T.csvEmpty; return; }
    csvDownload(res.rows);
    note.textContent = T.csvDone.replace("{n}", res.rows.length);
  }

  document.getElementById("csvBtn").addEventListener("click", exportCsv);

  document.getElementById("statusFilter").addEventListener("change", function (e) {
    filter = e.target.value; render();
  });
  ["dateFrom", "dateTo"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener("change", function () { shown = PAGE; render(); });
  });
  document.getElementById("orderSearch").addEventListener("input", function (e) {
    query = e.target.value.trim().toLowerCase(); render();
  });
  document.getElementById("refreshBtn").addEventListener("click", function () { load(); analyticsLoad(true); });

  // ---- traffic (GoatCounter) ----
  function gcGet(token, path, params) {
    var q = Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(S.cfg.gc + "/api/v0/" + path + (q ? "?" + q : ""), {
      headers: { Authorization: "Bearer " + token },
    }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }

  function dayStr(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function listBlock(title, rows, keyName) {
    if (!rows || !rows.length) return "";
    var max = Math.max.apply(null, rows.map(function (r) { return r.count || 0; })) || 1;
    return '<div class="anblock"><h3>' + title + '</h3><ul>' + rows.slice(0, 8).map(function (r) {
      var label = r.name || r.title || r.path || r[keyName] || r.id || "—";
      var pct = Math.round(((r.count || 0) / max) * 100);
      return '<li><span class="anbar" style="--w:' + pct + '%"></span><b>' + S.esc(label) + '</b><i>' + (r.count || 0) + '</i></li>';
    }).join("") + "</ul></div>";
  }

  async function analyticsLoad(force) {
    gcStatus.textContent = "GoatCounter";
    analytics.innerHTML = '<p class="tiny muted">' + T.loading + "</p>";
    var tok = await sb.from("site_secrets").select("key,value").eq("key", "goatcounter_token").maybeSingle();
    var token = tok.data && tok.data.value;
    if (!token) {
      analytics.innerHTML = '<p class="tiny muted">' + T.gcOff + "</p>";
      gcStatus.textContent = "—";
      return;
    }
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var week = new Date(today.getTime() - 6 * 86400000);
    // GoatCounter allows 4 requests a second, and each one costs a preflight too:
    // ask one at a time, slowly, and keep whatever answers.
    var jobs = [
      ["today", "total", { start: dayStr(today) + "T00:00:00Z", end: dayStr(now) + "T23:59:59Z" }],
      ["week", "total", { start: dayStr(week) + "T00:00:00Z", end: dayStr(now) + "T23:59:59Z" }],
      ["all", "total", { start: "2026-01-01T00:00:00Z", end: dayStr(now) + "T23:59:59Z" }],
      ["hits", "hits", { start: dayStr(week) + "T00:00:00Z", end: dayStr(now) + "T23:59:59Z", limit: 10 }],
      ["locs", "locations", { start: dayStr(week) + "T00:00:00Z", end: dayStr(now) + "T23:59:59Z", limit: 8 }],
      ["refs", "toprefs", { start: dayStr(week) + "T00:00:00Z", end: dayStr(now) + "T23:59:59Z", limit: 8 }],
    ];
    var got = {};
    var failed = 0;
    for (var i = 0; i < jobs.length; i++) {
      var j = jobs[i];
      try {
        got[j[0]] = await gcGet(token, "stats/" + j[1], j[2]);
      } catch (err) {
        failed++;
        got[j[0]] = null;
      }
      if (i < jobs.length - 1) await new Promise(function (r) { setTimeout(r, 1200); });
    }
    var n = function (r) { return (r && typeof r.total === "number") ? r.total : null; };
    var todayN = n(got.today), weekN = n(got.week), allN = n(got.all);
    if (todayN === null && weekN === null && allN === null) {
      analytics.innerHTML = '<p class="tiny muted">' + T.gcErr + "</p>";
      gcStatus.textContent = "—";
      return;
    }
    var num = function (v) { return v === null ? "—" : v; };
    var orderWeek = all.filter(function (o) { return new Date(o.created_at) >= week; }).length;
    var conv = weekN ? Math.round((orderWeek / weekN) * 100) : 0;
    var hits = (got.hits && got.hits.hits) || [];
    var locs = (got.locs && got.locs.stats) || [];
    var refs = (got.refs && got.refs.stats) || [];

    analytics.innerHTML =
      '<div class="statgrid">' +
        '<div class="statcard"><b>' + num(todayN) + '</b><span>' + T.todayV + '</span></div>' +
        '<div class="statcard"><b>' + num(weekN) + '</b><span>' + T.weekV + '</span></div>' +
        '<div class="statcard"><b>' + num(allN) + '</b><span>' + T.allV + '</span></div>' +
        '<div class="statcard"><b>' + conv + '%</b><span>' + T.conv + '</span></div>' +
      '</div>' +
      (weekN ? '<p class="tiny muted">' + T.ratio.replace("{v}", weekN).replace("{o}", orderWeek) + '</p>' : '') +
      '<div class="angrid">' +
        listBlock(T.topPages, hits, "path") +
        listBlock(T.countries, locs, "id") +
        listBlock(T.refs, refs, "id") +
      '</div>' +
      (failed ? '<p class="tiny muted">' + T.gcPart.replace("{n}", failed) + '</p>' : "") +
      (todayN + weekN + allN === 0 ? '<p class="tiny muted">' + T.noStats + '</p>' : "");
    gcStatus.textContent = "GoatCounter ✓";
  }

  (async function () {
    var session = await S.session();
    if (!session) { guard.hidden = false; return; }
    var prof = await S.profile();
    if (!prof || prof.role !== "admin") { guard.hidden = false; return; }
    body.hidden = false;
    await load();
    analyticsLoad();

    // live alert on a new order (RLS still filters what this user may receive)
    try {
      sb.channel("orders-admin")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, function (payload) {
          var o = payload.new || {};
          var msg = document.getElementById("liveAlert");
          if (msg) {
            msg.textContent = T.newAlert + (o.service_name || o.service_slug || "");
            msg.hidden = false;
            setTimeout(function () { msg.hidden = true; }, 12000);
          }
          load();
        })
        .subscribe();
    } catch (e) { /* realtime is a bonus; the refresh button still works */ }
  })();
})();
