(function () {
  // reveal on scroll
  var els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("in"); });
  }

  // close mobile menu when a link is clicked
  var menu = document.querySelector(".header__menu");
  if (menu) {
    menu.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { menu.removeAttribute("open"); });
    });
  }


  // ---- services search + filters ----
  var list = document.getElementById("svcList");
  if (list) {
    var input = document.getElementById("svcSearch");
    var clearBtn = document.getElementById("svcClear");
    var filters = document.getElementById("svcFilters");
    var countEl = document.getElementById("svcCount");
    var empty = document.getElementById("svcEmpty");
    var rows = [].slice.call(list.querySelectorAll(".svc"));
    var activeCat = "all";
    var ARD = ["\u0660","\u0661","\u0662","\u0663","\u0664","\u0665","\u0666","\u0667","\u0668","\u0669"];
    function norm(t) {
      return (t || "").toString().toLowerCase()
        .replace(/[\u064B-\u0652\u0640]/g, "")
        .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
        .replace(/\u0649/g, "\u064A")
        .replace(/\u0629/g, "\u0647")
        .replace(/\u0624/g, "\u0648")
        .replace(/\u0626/g, "\u064A")
        .replace(/\s+/g, " ").trim();
    }
    rows.forEach(function (r) { r.dataset.n = norm(r.getAttribute("data-search")); });
    function arNum(n) { return String(n); }
    function apply() {
      var tokens = norm(input.value).split(" ").filter(Boolean);
      var shown = 0;
      rows.forEach(function (r) {
        var okCat = activeCat === "all" || r.getAttribute("data-cat") === activeCat;
        var okText = tokens.every(function (t) { return r.dataset.n.indexOf(t) > -1; });
        var ok = okCat && okText;
        r.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = shown ? shown + " خدمة" : "مفيش نتايج";
      empty.hidden = shown > 0;
      clearBtn.hidden = !input.value;
    }
    input.addEventListener("input", apply);
    clearBtn.addEventListener("click", function () { input.value = ""; apply(); input.focus(); });
    filters.addEventListener("click", function (e) {
      var b = e.target.closest("[data-filter]");
      if (!b) return;
      activeCat = b.getAttribute("data-filter");
      [].forEach.call(filters.querySelectorAll("[data-filter]"), function (x) { x.classList.toggle("is-on", x === b); });
      apply();
    });
    apply();
  }

  // order form -> whatsapp
  var form = document.getElementById("orderForm");
  if (form) {
  var svc = document.getElementById("svc");
  var need = document.getElementById("need");
  var name = document.getElementById("name");
  var when = document.getElementById("when");
  var sumName = document.getElementById("sumName");
  var sumPrice = document.getElementById("sumPrice");
  var sumTime = document.getElementById("sumTime");
  var preview = document.getElementById("msgPreview");
  var btn = form.querySelector("button[type=submit]");
  var WA = "https://wa.me/201101329027?text=";

  var ARD = ["\u0660","\u0661","\u0662","\u0663","\u0664","\u0665","\u0666","\u0667","\u0668","\u0669"];
  function arNum(n) { return String(n); }
  function picked() {
    var o = svc.options[svc.selectedIndex];
    var num = o.getAttribute("data-price") || "";
    var unit = o.getAttribute("data-unit") || "";
    var from = o.getAttribute("data-from") === "1";
    return {
      label: o.getAttribute("data-name") || o.textContent.split(" \u2014 ")[0],
      price: (from ? "من " : "") + num + " ج.م" + unit,
      priceAr: (from ? "من " : "") + num + " ج.م" + unit,
      num: num,
      time: o.getAttribute("data-time") || ""
    };
  }

  function message() {
    var p = picked();
    var lines = ["السلام عليكم سحاب", "عايز أطلب: " + p.label + " — " + p.price, "المدة المعلنة: " + p.time];
    if (name.value.trim()) lines.push("الاسم: " + name.value.trim());
    if (when.value.trim()) lines.push("محتاج يخلص: " + when.value.trim());
    lines.push("");
    lines.push("التفاصيل:");
    lines.push(need.value.trim() || "…");
    return lines.join("\n");
  }

  function acceptLine() {
    var a = document.getElementById("acceptTerms");
    if (!a || !a.checked) return "";
    var nm = (name && name.value.trim()) ? name.value.trim() : "بدون اسم";
    var d = new Date();
    var stamp = d.toLocaleDateString("en-GB") + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    return "\nالموافقة على شروط الخدمة: تمت — " + nm + " — " + stamp;
  }

  function render() {
    var p = picked();
    sumName.textContent = p.label;
    sumPrice.textContent = p.priceAr;
    sumTime.textContent = p.time;
    preview.textContent = message() + acceptLine();
  }

  [svc, need, name, when].forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  var accEl = document.getElementById("acceptTerms");
  if (accEl) accEl.addEventListener("change", render);
  render();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!need.value.trim()) {
      need.focus();
      need.style.borderColor = "#D6533A";
      need.setAttribute("placeholder", "اكتب احتياجك الأول عشان الطلب يبقى واضح");
      return;
    }
    var acc = document.getElementById("acceptTerms");
    if (acc && !acc.checked) return;
    window.open(WA + encodeURIComponent(message() + acceptLine()), "_blank", "noopener");

    // نسخة على الإيميل (بتبعت في الخلفية — لو الخدمة مش متفعلة، الواتساب بيفضل شغال)
    var endpoint = form.getAttribute("data-endpoint");
    if (endpoint) {
      try {
        var p = picked();
        var payload = {
          "الخدمة": p.label,
          "السعر": p.price,
          "المدة": p.time,
          "الاسم": (name.value.trim() || "—"),
          "محتاج يخلص": (when.value.trim() || "—"),
          "التفاصيل": need.value.trim(),
          "رقم التواصل": "على واتساب",
          "_subject": "طلب جديد من موقع سحاب — " + p.label,
          "_template": "table",
          "_captcha": "false"
        };
        fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true
        }).catch(function () {});
      } catch (err) {}
    }
    btn.textContent = "اتفتح واتساب — ابعت الرسالة هناك";
    setTimeout(function () {
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.94 1.35-.54.05-1.03.24-3.5-.73-2.98-1.17-4.85-4.25-5-4.45-.15-.2-1.19-1.58-1.19-3.01 0-1.43.75-2.14 1.02-2.43.27-.29.58-.37.78-.37.2 0 .39.002.56.01.18.008.42-.068.66.5.24.57.83 2.02.9 2.17.07.15.12.32.02.51-.1.2-.34.5-.5.68-.16.18-.24.26-.11.5.13.24.6 1.03 1.29 1.66.88.82 1.62 1.07 1.86 1.19.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.6-.18 1.28Z"/></svg> افتح واتساب وابعت الطلب';
    }, 4000);
  });
  }
  // ---- home: quick search over the featured services ----
  var hs = document.getElementById("homeSearch");
  if (hs) {
    var grid = document.getElementById("homeGrid");
    var hcards = [].slice.call(grid.querySelectorAll(".card"));
    var hempty = document.getElementById("homeEmpty");
    var hclear = document.getElementById("homeClear");
    function hnorm(t) {
      return (t || "").toString().toLowerCase()
        .replace(/[\u064B-\u0652\u0640]/g, "")
        .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
        .replace(/\u0649/g, "\u064A")
        .replace(/\u0629/g, "\u0647")
        .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
        .replace(/\s+/g, " ").trim();
    }
    function hfilter() {
      var q = hnorm(hs.value);
      var shown = 0;
      hcards.forEach(function (c) {
        var hit = !q || hnorm(c.getAttribute("data-search")).indexOf(q) > -1;
        c.style.display = hit ? "" : "none";
        if (hit) shown++;
      });
      hempty.hidden = shown > 0;
    }
    hs.addEventListener("input", hfilter);
    if (hclear) hclear.addEventListener("click", function () { hs.value = ""; hfilter(); hs.focus(); });
  }

  // ---- theme toggle ----
  var root = document.documentElement;
  function paintTheme(on) {
    if (on) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme");
    [document.getElementById("themeToggle"), document.getElementById("themeTogglePanel")].forEach(function (b) {
      if (b) b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  paintTheme(root.getAttribute("data-theme") === "light");
  ["themeToggle", "themeTogglePanel"].forEach(function (id) {
    var b = document.getElementById(id);
    if (!b) return;
    b.addEventListener("click", function () {
      var on = root.getAttribute("data-theme") !== "light";
      paintTheme(on);
      try { localStorage.setItem("sahab-theme", on ? "light" : "dark"); } catch (e) {}
    });
  });

  // ---- cart (localStorage, no backend) ----
  var CAT = window.SAHAB_CATALOG || [];
  function catOf(slug) { for (var i = 0; i < CAT.length; i++) if (CAT[i].slug === slug) return CAT[i]; return null; }
  function readCart() { try { var c = JSON.parse(localStorage.getItem("sahab-cart") || "{}"); return (c && typeof c === "object") ? c : {}; } catch (e) { return {}; } }
  function writeCart(c) { try { localStorage.setItem("sahab-cart", JSON.stringify(c)); } catch (e) {} paintBadge(); }
  function cartQty(c) { var n = 0; for (var k in c) n += c[k]; return n; }
  function paintBadge() {
    var n = cartQty(readCart());
    var b = document.getElementById("cartCount");
    if (b) { b.textContent = n; b.setAttribute("data-n", n); b.style.display = n ? "grid" : "none"; }
  }
  function money(n) { return n.toLocaleString("en-US") + " ج.م"; }
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest ? ev.target.closest("[data-add]") : null;
    if (!t) return;
    ev.preventDefault();
    var slug = t.getAttribute("data-add");
    var it = catOf(slug);
    if (!it) return;
    var c = readCart();
    c[slug] = it.from ? 1 : (c[slug] || 0) + 1;
    writeCart(c);
    var lbl = t.querySelector("span");
    if (lbl) { var old = lbl.textContent; lbl.textContent = "اتضافت ✓"; setTimeout(function () { lbl.textContent = old; }, 1400); }
    else { t.classList.add("is-added"); setTimeout(function () { t.classList.remove("is-added"); }, 1200); }
  });
  paintBadge();

  // cart page
  var cartList = document.getElementById("cartList");
  if (cartList) {
    var cartEmpty = document.getElementById("cartEmpty");
    var cartFoot = document.getElementById("cartFoot");
    var cartTotal = document.getElementById("cartTotal");
    var cartNote = document.getElementById("cartNote");
    var cartOrder = document.getElementById("cartOrder");
    function renderCart() {
      var c = readCart();
      var keys = Object.keys(c).filter(function (k) { return catOf(k) && c[k] > 0; });
      cartList.innerHTML = "";
      if (!keys.length) { cartEmpty.hidden = false; cartFoot.hidden = true; cartList.hidden = true; return; }
      cartList.hidden = false; cartEmpty.hidden = true; cartFoot.hidden = false;
      var total = 0, anyFrom = false, lines = [];
      keys.forEach(function (k) {
        var it = catOf(k), q = c[k];
        var line = it.price * q;
        total += line;
        if (it.from) anyFrom = true;
        var row = document.createElement("div");
        row.className = "cart-row";
        row.innerHTML =
          '<div class="cart-row__main"><b>' + it.name + '</b><span class="tiny muted">' + (it.from ? "من " : "") + it.price.toLocaleString("en-US") + " ج.م" + (it.unit ? " " + it.unit : "") + '</span></div>' +
          '<div class="cart-qty"><button type="button" data-q="-1" data-s="' + k + '" aria-label="قلل">−</button><span>' + q + '</span><button type="button" data-q="1" data-s="' + k + '" aria-label="زوّد">+</button></div>' +
          '<div class="cart-row__line">' + (it.from ? "من " : "") + line.toLocaleString("en-US") + " ج.م</div>" +
          '<button class="cart-row__del" type="button" data-del="' + k + '" aria-label="شيل من السلة">×</button>';
        cartList.appendChild(row);
        lines.push(q + "× " + it.name + " — " + (it.from ? "من " : "") + line.toLocaleString("en-US") + " ج.م");
      });
      cartTotal.textContent = (anyFrom ? "من " : "") + total.toLocaleString("en-US") + " ج.م";
      cartNote.textContent = anyFrom ? "في خدمة سعرها بيبدأ من رقم، فالإجمالي النهائي بيتأكد على واتساب." : "السعر النهائي بيتثبت على واتساب قبل بدء الشغل.";
      var msg = "السلام عليكم سحاب\nعايز أطلب:\n" + lines.join("\n") + "\nالإجمالي: " + (anyFrom ? "من " : "") + total.toLocaleString("en-US") + " ج.م";
      cartOrder.href = "https://wa.me/201101329027?text=" + encodeURIComponent(msg);
    }
    cartList.addEventListener("click", function (ev) {
      var t = ev.target.closest ? ev.target.closest("[data-q],[data-del]") : null;
      if (!t) return;
      var c = readCart();
      if (t.hasAttribute("data-del")) { delete c[t.getAttribute("data-del")]; }
      else {
        var slug = t.getAttribute("data-s"), d = parseInt(t.getAttribute("data-q"), 10);
        var it = catOf(slug);
        c[slug] = Math.max(1, Math.min(it && it.from ? 1 : 99, (c[slug] || 1) + d));
      }
      writeCart(c); renderCart();
    });
    renderCart();
  }

  // ---- GoatCounter events: orders and cart adds ----
  function gcEvent(path, title) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: title, event: true }); } catch (e) {}
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest ? ev.target.closest('a[href^="https://wa.me"]') : null;
    if (a) gcEvent("order-click", "ضغط زرار الطلب على واتساب");
    var add = ev.target.closest ? ev.target.closest("[data-add]") : null;
    if (add) gcEvent("add-to-cart", "أضاف خدمة للسلة");
  }, true);

  // ---- terms acceptance gating (order page + cart) ----
  var acceptBox = document.getElementById("acceptTerms");
  if (acceptBox) {
    var gated = [].slice.call(document.querySelectorAll('[data-gate="accept"]'));
    function gate() {
      var ok = acceptBox.checked;
      gated.forEach(function (el) {
        if (el.tagName === "A") {
          if (!el.getAttribute("data-href")) el.setAttribute("data-href", el.getAttribute("href") || "");
          if (ok) el.setAttribute("href", el.getAttribute("data-href"));
          else el.removeAttribute("href");
        } else { el.disabled = !ok; }
        el.classList.toggle("is-gated", !ok);
      });
      var ca = document.getElementById("cartAccept");
      if (ca) ca.hidden = false;
      renderAgreement();
    }
    acceptBox.addEventListener("change", gate);
    gate();
  }

  // ---- agreement from the cart ----
  var docEl = document.getElementById("doc");
  function renderAgreement() {
    if (!docEl) return;
    var c = readCart();
    var keys = Object.keys(c).filter(function (k) { return catOf(k) && c[k] > 0; });
    var hint = document.getElementById("docHint");
    if (!keys.length) {
      docEl.innerHTML = '<p class="doc__loading">السلة فاضية، فمفيش حاجة نعمل منها اتفاقية. اختار الخدمات الأول.</p>';
      if (hint) hint.textContent = "";
      return;
    }
    var rows = "", total = 0, anyFrom = false, times = [];
    keys.forEach(function (k) {
      var it = catOf(k), q = c[k], line = it.price * q;
      total += line; if (it.from) anyFrom = true;
      if (it.delivery && times.indexOf(it.delivery) < 0) times.push(it.delivery);
      rows += "<tr><td>" + it.name + "</td><td>" + q + "</td><td>" + it.price.toLocaleString("en-US") + " ج.م" + (it.unit ? " " + it.unit : "") + "</td><td>" + (it.from ? "من " : "") + line.toLocaleString("en-US") + " ج.م</td><td>" + (it.delivery || "—") + "</td></tr>";
    });
    var deposit = Math.round(total / 2), balance = total - deposit;
    var nm = (document.getElementById("clientName") || {}).value || "";
    var today = new Date().toLocaleDateString("en-GB");
    docEl.innerHTML =
      '<div class="doc__title">اتفاقية تنفيذ خدمات</div>' +
      '<p class="doc__meta">التاريخ: ' + today + ' — رقم مرجعي: SAHAB-' + Date.now().toString().slice(-6) + '</p>' +
      '<h2>الأطراف</h2>' +
      '<p><b>مقدم الخدمة:</b> سحاب ويب تكنولوجي — التواصل على واتساب: <bdi dir="ltr">+20 101 329 3027</bdi>.</p>' +
      '<p><b>العميل:</b> ' + (nm ? nm : "____________________") + '</p>' +
      '<p><b>الرقم القومي / السجل التجاري للعميل:</b> ____________________ (يتكتب عند التوقيع)</p>' +
      '<p><b>عنوان العميل:</b> ____________________ (يتكتب عند التوقيع)</p>' +
      '<h2>الخدمات المتفق عليها</h2>' +
      '<table class="doc__table"><thead><tr><th>الخدمة</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th><th>مدة التسليم</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h2>الحساب</h2>' +
      '<table class="doc__table doc__table--sum"><tbody>' +
      '<tr><td>الإجمالي</td><td>' + (anyFrom ? "من " : "") + total.toLocaleString("en-US") + ' ج.م</td></tr>' +
      '<tr><td>المقدم (50%) قبل بدء الشغل</td><td>' + (anyFrom ? "من " : "") + deposit.toLocaleString("en-US") + ' ج.م</td></tr>' +
      '<tr><td>الباقي (50%) عند التسليم</td><td>' + (anyFrom ? "من " : "") + balance.toLocaleString("en-US") + ' ج.م</td></tr>' +
      '</tbody></table>' +
      '<h2>مدة التسليم</h2><p>المدد المكتوبة في الجدول فوق هي المدد المتفق عليها لكل خدمة، وتبدأ من استلام المحتوى المطلوب من العميل (نصوص، صور، بيانات).</p>' +
      '<h2>التعديلات</h2><p>تعديل واحد مجاني لكل خدمة بعد أول نسخة. أي تعديلات إضافية أو تغيير في الاتجاه بعد الاتفاق بيتكلف، والسعر بيتقال قبل التنفيذ.</p>' +
      '<h2>الدفع</h2><p>فودافون كاش · إنستاباي · اتصالات كاش. الأسعار بالجنيه المصري. مفيش دفع أونلاين على الموقع.</p>' +
      '<h2>الإلغاء</h2><p>لو ألغى العميل بعد بدء الشغل، بيتحسب الشغل اللي اتعمل لحد وقت الإلغاء، والمقدم بيتخصم منه.</p>' +
      '<h2>الملكية</h2><p>الملفات والكود بيبقوا ملك العميل بعد سداد كامل المبلغ.</p>' +
      '<h2>الشروط الكاملة</h2><p>الشروط المنشورة على صفحة «شروط الخدمة» في الموقع جزء من الاتفاقية دي.</p>' +
      '<div class="doc__sign"><div><span>توقيع العميل</span><i></i><span>التاريخ: ____ / ____ / ______</span></div><div><span>عن سحاب ويب تكنولوجي</span><i></i><span>التاريخ: ____ / ____ / ______</span></div></div>';
    if (hint) hint.textContent = "لو الخدمة سعرها «من»، الإجمالي النهائي بيتأكد على واتساب قبل التوقيع.";
  }
  var clientInput = document.getElementById("clientName");
  if (clientInput) clientInput.addEventListener("input", renderAgreement);
  var printBtn = document.getElementById("printDoc");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
  renderAgreement();

  // ---- video cards: tap to play, muted first ----
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-play]") : null;
    if (!b) return;
    var v = document.getElementById(b.getAttribute("data-play"));
    if (!v) return;
    if (!v.getAttribute("src")) v.setAttribute("src", v.getAttribute("data-src"));
    v.muted = true;
    v.controls = true;
    var p = v.play();
    if (p && p.then) p.then(function () { b.classList.add("is-hidden"); }).catch(function () { b.classList.remove("is-hidden"); });
    else b.classList.add("is-hidden");
  });
})();
