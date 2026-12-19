(function () {
  // Remember the URL hash before anything else: supabase-js clears it once it builds
  // a session, and the password-recovery token rides in it.
  try { window.__SAHAB_HASH = location.hash || ""; } catch (e) {}
  (function () {
    var h = location.hash || "";
    if (h.indexOf("type=recovery") === -1 && !/[#&]access_token=/.test(h)) return;
    // Cloudflare Pages serves /login.html as /login (308), so match the segment, not the file name.
    var seg = (location.pathname.replace(/\/+$/, "").split("/").pop() || "").replace(/\.html$/, "");
    if (seg === "login") return;
    var parts = location.pathname.split("/").filter(Boolean);
    if (parts.length && /\.[a-z]+$/i.test(parts[parts.length - 1])) parts.pop();
    var prefix = "";
    if (parts[0] === "sahab-web-technology") { prefix = "/sahab-web-technology/"; parts.shift(); }
    if (parts[0] === "en") prefix += "en/";
    location.replace(prefix + "login.html" + h);
  })();
  var L = window.SAHAB_I18N || {};
  var LANG = window.SAHAB_LANG || "ar";
  function T(k, vars) {
    var str = L[k] === undefined ? "" : String(L[k]);
    if (vars) str = str.replace(/\{(\w+)\}/g, function (m, x) { return vars[x] === undefined ? m : vars[x]; });
    return str;
  }
  function numFmt(n) { return LANG === "ar" ? String(n) : Number(n).toLocaleString("en-US"); }
  // shared by the order form and the cart: the terms message lives here so both pages have it
  function warnTerms(acc) {
    var box = acc.closest(".accept") || acc.parentElement;
    var msg = box && box.parentElement ? box.parentElement.querySelector(".acceptmsg") : null;
    if (!msg && box) {
      msg = document.createElement("p");
      msg.className = "acceptmsg";
      msg.setAttribute("role", "alert");
      box.parentElement.insertBefore(msg, box.nextSibling);
    }
    if (msg) msg.textContent = L.acceptNeeded || "لازم توافق على شروط الخدمة الأول عشان نكمّل.";
    acc.focus();
    if (box && box.scrollIntoView) box.scrollIntoView({ block: "center", behavior: "smooth" });
  }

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
    var sortEl = document.getElementById("svcSort");
    function applySort() {
      if (!sortEl) return;
      var mode = sortEl.value, arr = rows.slice();
      if (mode === "cheap") arr.sort(function (a, b) { return (+a.dataset.price) - (+b.dataset.price); });
      else if (mode === "expensive") arr.sort(function (a, b) { return (+b.dataset.price) - (+a.dataset.price); });
      else if (mode === "fast") arr.sort(function (a, b) { return (+a.dataset.days) - (+b.dataset.days); });
      else arr.sort(function (a, b) { return (+a.dataset.idx) - (+b.dataset.idx); });
      arr.forEach(function (el) { list.appendChild(el); });
    }
    if (sortEl) sortEl.addEventListener("change", applySort);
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
      countEl.textContent = shown ? T("countOne", { n: shown }) : L.noResults;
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
  var phone = document.getElementById("phone");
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
      price: (from ? L.from : "") + numFmt(num) + " " + L.currency + unit,
      priceAr: (from ? L.from : "") + numFmt(num) + " " + L.currency + unit,
      num: num,
      time: o.getAttribute("data-time") || ""
    };
  }

  function message() {
    var p = picked();
    var lines = [L.waGreeting, L.orderWaIntro + " " + p.label + " — " + p.price, L.orderWaTime + " " + p.time];
    if (name.value.trim()) lines.push(L.orderWaName + " " + name.value.trim());
    if (phone && phone.value.trim()) lines.push(L.orderWaPhone + " " + phone.value.trim());
    if (when.value.trim()) lines.push(L.orderWaWhen + " " + when.value.trim());
    lines.push("");
    lines.push(L.orderWaDetails);
    lines.push(need.value.trim() || "…");
    return lines.join("\n");
  }

  function acceptLine() {
    var a = document.getElementById("acceptTerms");
    if (!a || !a.checked) return "";
    var nm = (name && name.value.trim()) ? name.value.trim() : L.noName;
    var d = new Date();
    var stamp = d.toLocaleDateString("en-GB") + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    return "\n" + T("acceptLine", { name: nm, stamp: stamp });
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
      need.setAttribute("placeholder", L.needError);
      return;
    }
    if (phone && !/^[0-9+\s()-]{8,20}$/.test(phone.value.trim())) {
      phone.focus();
      phone.style.borderColor = "#D6533A";
      phone.setAttribute("placeholder", L.phoneError);
      return;
    }
    var acc = document.getElementById("acceptTerms");
    if (acc && !acc.checked) { warnTerms(acc); return; }
    window.open(WA + encodeURIComponent(message() + acceptLine()), "_blank", "noopener");

    btn.textContent = L.btnOpened;
    setTimeout(function () {
      btn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.94 1.35-.54.05-1.03.24-3.5-.73-2.98-1.17-4.85-4.25-5-4.45-.15-.2-1.19-1.58-1.19-3.01 0-1.43.75-2.14 1.02-2.43.27-.29.58-.37.78-.37.2 0 .39.002.56.01.18.008.42-.068.66.5.24.57.83 2.02.9 2.17.07.15.12.32.02.51-.1.2-.34.5-.5.68-.16.18-.24.26-.11.5.13.24.6 1.03 1.29 1.66.88.82 1.62 1.07 1.86 1.19.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.6-.18 1.28Z"/></svg> ' + L.btnDefault;
    }, 4000);
  });
  }
  // ---- home: category chips over the featured services ----
  var hgrid = document.getElementById("homeGrid");
  if (hgrid) {
    var hcards = [].slice.call(hgrid.querySelectorAll(".card"));
    var hcat = "all";
    var hchips = [].slice.call(document.querySelectorAll("#homeChips .chip--filter"));
    function hpaint() {
      hcards.forEach(function (c) {
        var ok = hcat === "all" || c.getAttribute("data-cat") === hcat;
        c.style.display = ok ? "" : "none";
      });
    }
    hchips.forEach(function (b) {
      b.addEventListener("click", function () {
        hcat = b.getAttribute("data-cat") || "all";
        hchips.forEach(function (o) { o.classList.toggle("is-on", o === b); });
        hpaint();
      });
    });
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
  var ALLCAT = window.SAHAB_CATALOG || {};
  var CAT = ALLCAT[LANG] || ALLCAT.ar || {};
  function catOf(slug) { return CAT[slug] || null; }
  function readCart() { try { var c = JSON.parse(localStorage.getItem("sahab-cart") || "{}"); return (c && typeof c === "object") ? c : {}; } catch (e) { return {}; } }
  function writeCart(c) { try { localStorage.setItem("sahab-cart", JSON.stringify(c)); } catch (e) {} paintBadge(); }
  function cartQty(c) { var n = 0; for (var k in c) n += c[k]; return n; }
  function paintBadge() {
    var n = cartQty(readCart());
    var b = document.getElementById("cartCount");
    if (b) { b.textContent = n; b.setAttribute("data-n", n); b.style.display = n ? "grid" : "none"; }
  }
  function money(n) { return numFmt(n) + " " + L.currency; }
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest ? ev.target.closest("[data-add]") : null;
    if (!t) return;
    ev.preventDefault();
    var slug = t.getAttribute("data-add");
    var it = catOf(slug);
    if (!it) return;
    var c = readCart();
    c[slug] = (c[slug] || 0) + 1;
    writeCart(c);
    var lbl = t.querySelector("span");
    if (lbl) { var old = lbl.textContent; lbl.textContent = T("added"); setTimeout(function () { lbl.textContent = old; }, 1400); }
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
          '<div class="cart-row__main"><b>' + it.name + '</b><span class="tiny muted">' + (it.from ? L.from : "") + numFmt(it.price) + " " + L.currency + (it.unit ? " " + it.unit : "") + '</span></div>' +
          '<div class="cart-qty"><button type="button" data-q="-1" data-s="' + k + '" aria-label="' + L.decrease + '">−</button><span>' + q + '</span><button type="button" data-q="1" data-s="' + k + '" aria-label="' + L.increase + '">+</button></div>' +
          '<div class="cart-row__line">' + (it.from ? L.from : "") + numFmt(line) + " " + L.currency + '</div>' +
          '<button class="cart-row__del" type="button" data-del="' + k + '" aria-label="' + L.remove + '">×</button>';
        cartList.appendChild(row);
        lines.push(q + "× " + it.name + " — " + (it.from ? L.from : "") + numFmt(line) + " " + L.currency);
      });
      cartTotal.textContent = (anyFrom ? L.from : "") + numFmt(total) + " " + L.currency;
      cartNote.textContent = anyFrom ? L.cartNoteFrom : L.cartNoteFixed;
      var msg = L.waGreeting + "\n" + L.cartWaIntro + "\n" + lines.join("\n") + "\n" + L.cartWaTotal + " " + (anyFrom ? L.from : "") + numFmt(total) + " " + L.currency;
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
        c[slug] = Math.max(1, Math.min(99, (c[slug] || 1) + d));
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
    if (a) gcEvent("order-click", L.gcOrder || "order");
    var add = ev.target.closest ? ev.target.closest("[data-add]") : null;
    if (add) gcEvent("add-to-cart", L.gcAdd || "add");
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
        } else { el.disabled = false; el.setAttribute("aria-disabled", ok ? "false" : "true"); }
        el.classList.toggle("is-gated", !ok);
      });
      var ca = document.getElementById("cartAccept");
      if (ca) ca.hidden = false;
      renderAgreement();
    }
    acceptBox.addEventListener("change", gate);
    gate();
    document.addEventListener("click", function (ev) {
      var g = ev.target.closest ? ev.target.closest('[data-gate="accept"]') : null;
      if (g && !acceptBox.checked) { ev.preventDefault(); warnTerms(acceptBox); }
    }, true);
  }

  // ---- agreement from the cart ----
  var docEl = document.getElementById("doc");
  function renderAgreement() {
    if (!docEl) return;
    var c = readCart();
    var keys = Object.keys(c).filter(function (k) { return catOf(k) && c[k] > 0; });
    var hint = document.getElementById("docHint");
    if (!keys.length) {
      docEl.innerHTML = '<p class="doc__loading">' + L.cartEmptyDoc + '</p>';
      if (hint) hint.textContent = "";
      return;
    }
    var rows = "", total = 0, anyFrom = false, times = [];
    keys.forEach(function (k) {
      var it = catOf(k), q = c[k], line = it.price * q;
      total += line; if (it.from) anyFrom = true;
      if (it.delivery && times.indexOf(it.delivery) < 0) times.push(it.delivery);
      rows += "<tr><td>" + it.name + "</td><td>" + q + "</td><td>" + numFmt(it.price) + " " + L.currency + (it.unit ? " " + it.unit : "") + "</td><td>" + (it.from ? L.from : "") + numFmt(line) + " " + L.currency + "</td><td>" + (it.delivery || "—") + "</td></tr>";
    });
    var deposit = Math.round(total / 2), balance = total - deposit;
    var nm = (document.getElementById("clientName") || {}).value || "";
    var today = new Date().toLocaleDateString("en-GB");
    docEl.innerHTML =
      '<div class="doc__title">' + L.docTitle + '</div>' +
      '<p class="doc__meta">' + T("docDate", { date: today, ref: "SAHAB-" + Date.now().toString().slice(-6) }) + '</p>' +
      '<h2>' + L.docParties + '</h2>' +
      '<p><b>' + L.docProvider + '</b> ' + L.docProviderVal + ' <bdi dir="ltr">+20 110 132 9027</bdi>.</p>' +
      '<p><b>' + L.docClient + '</b> ' + (nm ? nm : "____________________") + '</p>' +
      '<p><b>' + L.docClientId + '</b> ____________________ ' + L.docWriteOnSign + '</p>' +
      '<p><b>' + L.docClientAddr + '</b> ____________________ ' + L.docWriteOnSign + '</p>' +
      '<h2>' + L.docServices + '</h2>' +
      '<table class="doc__table"><thead><tr><th>' + L.docColService + '</th><th>' + L.docColQty + '</th><th>' + L.docColUnit + '</th><th>' + L.docColTotal + '</th><th>' + L.docColDelivery + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h2>' + L.docAccount + '</h2>' +
      '<table class="doc__table doc__table--sum"><tbody>' +
      '<tr><td>' + L.docTotal + '</td><td>' + (anyFrom ? L.from : "") + numFmt(total) + ' ' + L.currency + '</td></tr>' +
      '<tr><td>' + L.docDeposit + '</td><td>' + (anyFrom ? L.from : "") + numFmt(deposit) + ' ' + L.currency + '</td></tr>' +
      '<tr><td>' + L.docBalance + '</td><td>' + (anyFrom ? L.from : "") + numFmt(balance) + ' ' + L.currency + '</td></tr>' +
      '</tbody></table>' +
      '<h2>' + L.docDeliveryTitle + '</h2><p>' + L.docDeliveryBody + '</p>' +
      '<h2>' + L.docEditsTitle + '</h2><p>' + L.docEditsBody + '</p>' +
      '<h2>' + (L.docWarrantyTitle || 'الضمان') + '</h2><p>' + (L.docWarrantyBody || '') + '</p>' +
      '<h2>' + L.docPayTitle + '</h2><p>' + L.docPayBody + '</p>' +
      '<h2>' + L.docCancelTitle + '</h2><p>' + L.docCancelBody + '</p>' +
      '<h2>' + L.docOwnTitle + '</h2><p>' + L.docOwnBody + '</p>' +
      '<h2>' + L.docFullTitle + '</h2><p>' + L.docFullBody + '</p>' +
      '<div class="doc__sign"><div><span>' + L.docSignClient + '</span><i></i><span>' + L.docSignDate + '</span></div><div><span>' + L.docSignUs + '</span><i></i><span>' + L.docSignDate + '</span></div></div>';
    if (hint) hint.textContent = L.docHint;
  }
  var clientInput = document.getElementById("clientName");
  if (clientInput) clientInput.addEventListener("input", renderAgreement);
  var printBtn = document.getElementById("printDoc");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
  renderAgreement();

})();

/* pointer ring + masked reveals */
(function(){
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia&&window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if(fine&&!reduce){
    var ring=document.createElement('div');ring.className='cursor';ring.setAttribute('aria-hidden','true');
    document.body.appendChild(ring);
    var x=innerWidth/2,y=innerHeight/2,tx=x,ty=y;
    addEventListener('pointermove',function(e){tx=e.clientX;ty=e.clientY;},{passive:true});
    (function loop(){x+=(tx-x)*0.22;y+=(ty-y)*0.22;ring.style.transform='translate3d('+x+'px,'+y+'px,0)';requestAnimationFrame(loop);})();
    document.addEventListener('pointerover',function(e){
      var t=e.target.closest('a,button,.chip,input,summary,.svc,.work,.card');
      ring.classList.toggle('hot',!!t);
    },{passive:true});
  }
  /* safety net: anything already on screen is revealed even if the observer never fires */
  setTimeout(function(){
    var left=document.querySelectorAll('.reveal:not(.in)');
    for(var i=0;i<left.length;i++){ var r=left[i].getBoundingClientRect(); if(r.top<innerHeight&&r.bottom>0) left[i].classList.add('in'); }
    if(!document.documentElement.classList.contains('v2play')) document.documentElement.classList.add('v2play');
  },1200);
  /* last resort: if anything is still hidden after 3s, show it. Content must never depend on an observer. */
  setTimeout(function(){
    var left=document.querySelectorAll('.reveal:not(.in)');
    for(var i=0;i<left.length;i++) left[i].classList.add('in');
  },3000);
  var items=document.querySelectorAll('.reveal');
  if(!items.length) return;
  if(reduce||!('IntersectionObserver' in window)){
    for(var i=0;i<items.length;i++) items[i].classList.add('in');
    return;
  }
  var io=new IntersectionObserver(function(es){
    es.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } });
  },{rootMargin:'0px 0px -8% 0px',threshold:0.08});
  for(var j=0;j<items.length;j++) io.observe(items[j]);
})();

/* pointer-only card tilt: no touch, no reduced motion, no library */
(function(){
  try{
    var fine=window.matchMedia&&window.matchMedia('(hover:hover) and (pointer:fine)').matches;
    var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!fine||reduce) return;
    var cards=document.querySelectorAll('.card');
    for(var i=0;i<cards.length;i++){
      (function(c){
        c.classList.add('tilt');
        var raf=0,tx=0,ty=0;
        c.addEventListener('pointermove',function(e){
          var r=c.getBoundingClientRect();
          tx=(((e.clientY-r.top)/r.height)-0.5)*-6;
          ty=(((e.clientX-r.left)/r.width)-0.5)*6;
          if(!raf) raf=requestAnimationFrame(function(){
            raf=0;
            c.style.setProperty('--tx',tx.toFixed(2)+'deg');
            c.style.setProperty('--ty',ty.toFixed(2)+'deg');
          });
        });
        c.addEventListener('pointerleave',function(){
          c.style.setProperty('--tx','0deg');
          c.style.setProperty('--ty','0deg');
        });
      })(cards[i]);
    }
  }catch(e){}
})();
