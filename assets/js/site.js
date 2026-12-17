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

  function render() {
    var p = picked();
    sumName.textContent = p.label;
    sumPrice.textContent = p.priceAr;
    sumTime.textContent = p.time;
    preview.textContent = message();
  }

  [svc, need, name, when].forEach(function (el) {
    el.addEventListener("input", render);
    el.addEventListener("change", render);
  });
  render();

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!need.value.trim()) {
      need.focus();
      need.style.borderColor = "#D6533A";
      need.setAttribute("placeholder", "اكتب احتياجك الأول عشان الطلب يبقى واضح");
      return;
    }
    window.open(WA + encodeURIComponent(message()), "_blank", "noopener");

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
})();
