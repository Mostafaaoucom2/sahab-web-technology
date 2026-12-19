/* Order page: when the visitor is signed in, the same order is also saved
   to their account (the WhatsApp button keeps working exactly as before). */
(function () {
  var form = document.getElementById("orderForm");
  if (!form) return;
  var cfg = window.SAHAB_SUPABASE || {};
  if (!cfg.url || !window.supabase) return;
  var sb = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  var AR = (window.SAHAB_LANG || "ar") === "ar";
  var T = AR
    ? { saved: "طلبك اتحفظ في حسابك ✓ هتلاقيه في «طلباتي».", saving: "بنحفظ طلبك في حسابك…",
        fail: "الطلب مش اتحفظ في حسابك دلوقتي.", failCta: "ابعته على واتساب دلوقتي", inAcc: "الطلب ده هيتحفظ في حسابك كمان، وتقدر تتابعه من «طلباتي».",
        guest: "عندك حساب؟ ", signin: "سجّل دخول", guest2: "عشان طلبك يتحفظ وتتابعه.",
        pdf: "تحميل ملف الطلب PDF", acc: "افتح الطلب في حسابي" }
    : { saved: "Saved to your account ✓ — see it in “My orders”.", saving: "Saving to your account…",
        fail: "Could not save this order to your account.", failCta: "Send it on WhatsApp now", inAcc: "This order is also saved to your account, so you can follow it.",
        guest: "Have an account? ", signin: "Sign in", guest2: "so your order is saved and you can follow it.",
        pdf: "Download the order PDF", acc: "Open it in my account" };

  var bar = document.createElement("p");
  bar.className = "wa-note orderbar";
  form.insertBefore(bar, form.firstChild.nextSibling);

  var session = null;
  function note(text) { bar.textContent = text || ""; }

  function serviceName(slug) {
    var c = window.SAHAB_CATALOG || {};
    var l = c[window.SAHAB_LANG] || c.ar || {};
    return (l[slug] && l[slug].name) || slug;
  }

  function nameField() { return document.getElementById("name"); }
  function phoneField() { return document.getElementById("phone"); }
  function needField() { return document.getElementById("need"); }

  (async function init() {
    var r = await sb.auth.getSession();
    session = r.data ? r.data.session : null;
    if (!session) {
      bar.innerHTML = T.guest + '<a href="login.html" style="font-weight:700;text-decoration:underline">' + T.signin + "</a> " + T.guest2;
      return;
    }
    note(T.inAcc);
    var p = await sb.from("profiles").select("full_name,phone").maybeSingle();
    if (p.data && p.data.full_name && nameField() && !nameField().value) {
      nameField().value = p.data.full_name;
      nameField().dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (p.data && p.data.phone && phoneField() && !phoneField().value) {
      phoneField().value = p.data.phone;
      phoneField().dispatchEvent(new Event("input", { bubbles: true }));
    }
  })();

  // ---- add-ons: checkboxes for the selected service, live total ----
  var addWrap = document.getElementById("addonWrap");
  var addBox = document.getElementById("addonBox");
  var addTotal = document.getElementById("addonTotal");
  var AD = window.SAHAB_ADDONS || {};
  function addOnPicked() {
    if (!addBox) return [];
    return [].slice.call(addBox.querySelectorAll("input:checked")).map(function (i) {
      return { id: i.value, ar: i.getAttribute("data-ar"), en: i.getAttribute("data-en"), price: parseInt(i.getAttribute("data-price"), 10) || 0 };
    });
  }
  function addOnSum() { return addOnPicked().reduce(function (n, a) { return n + a.price; }, 0); }
  function addOnPaint() {
    if (!addBox) return;
    var svcSel = document.getElementById("svc");
    var list = (svcSel && AD[svcSel.value]) || [];
    if (!list.length) { if (addWrap) addWrap.hidden = true; return; }
    if (addWrap) addWrap.hidden = false;
    addBox.innerHTML = list.map(function (a) {
      var label = AR ? a.ar : a.en;
      return '<label class="addon"><input type="checkbox" value="' + a.id + '" data-price="' + a.price +
        '" data-ar="' + String(a.ar).replace(/"/g, "&quot;") + '" data-en="' + String(a.en).replace(/"/g, "&quot;") + '">' +
        '<span>' + label + '</span><b>' + a.price.toLocaleString("en-US") + '</b></label>';
    }).join("");
    addOnTotal();
  }
  function addOnTotal() {
    var sum = addOnSum();
    var base = 0;
    var svcSel = document.getElementById("svc");
    if (svcSel && svcSel.selectedIndex >= 0) {
      var opt = svcSel.options[svcSel.selectedIndex];
      base = parseInt(opt.getAttribute("data-price") || "", 10) || 0;
    }
    if (addTotal) addTotal.textContent = sum ? ((AR ? "الإضافات: +" : "Add-ons: +") + sum.toLocaleString("en-US") + (AR ? " جنيه" : " EGP")) : "";
    var sp = document.getElementById("sumPrice");
    if (sp && base) sp.textContent = (base + sum).toLocaleString("en-US") + (AR ? " جنيه" : " EGP");
  }
  if (addBox) {
    addBox.addEventListener("change", addOnTotal);
    var svcEl = document.getElementById("svc");
    if (svcEl) svcEl.addEventListener("change", addOnPaint);
    addOnPaint();
  }

  var sending = false;
  form.addEventListener("submit", async function () {
    if (!session || sending) return;
    var need = needField();
    var acc = document.getElementById("acceptTerms");
    var honey = form.querySelector('input[name="_honey"]');
    if (!need || !need.value.trim()) return;
    if (acc && !acc.checked) return;
    if (honey && honey.value) return;

    var svc = document.getElementById("svc");
    var slug = svc ? svc.value : "";
    var phone = (phoneField() && phoneField().value.trim()) || "";
    if (!phone) return;
    sending = true;
    note(T.saving);
    var whenField = document.getElementById("when");
    var clientWhen = whenField && whenField.value ? whenField.value.trim() : "";
    var opt = svc && svc.selectedIndex >= 0 ? svc.options[svc.selectedIndex] : null;
    var svcTime = opt ? (opt.getAttribute("data-time") || "") : "";
    var deadline = [clientWhen, svcTime ? (AR ? "مدة الخدمة على الموقع: " + svcTime : "Site delivery window: " + svcTime) : ""]
      .filter(Boolean).join(" · ") || null;
    var CATALOG = window.SAHAB_CATALOG || {};
    var CAT = CATALOG[AR ? "ar" : "en"] || CATALOG.ar || {};
    var item = CAT[slug] || null;
    var unit = item && typeof item.price === "number" ? item.price : null;
    var optPrice = opt ? parseInt(opt.getAttribute("data-price") || "", 10) : NaN;
    if (!isNaN(optPrice)) unit = optPrice;
    var picks = addOnPicked();
    var addTxt = picks.length ? picks.map(function (a) { return (AR ? a.ar : a.en) + " (+" + a.price + ")"; }).join("، ") : "";
    var payload = {
      service_slug: slug,
      service_name: serviceName(slug),
      details: need.value.trim() + (addTxt ? "\n" + (AR ? "خدمات إضافية: " : "Add-ons: ") + addTxt : ""),
      phone: phone,
      deadline: deadline,
    };
    var withValue = Object.assign({ estimate_total: (unit || 0) + addOnSum(), qty: 1 }, payload);
    withValue.addons = picks.length ? JSON.stringify(picks) : null;
    var res = await sb.from("orders").insert(withValue).select("id");
    // The value columns are optional: never lose an order because they are missing.
    if (res.error && /estimate_total|qty|addons|column/i.test(res.error.message || "")) {
      res = await sb.from("orders").insert(payload).select("id");
    }
    sending = false;
    if (res.error) {
      // Saving to the account can fail (database not accepting writes yet).
      // The order must never be lost: hand it straight to WhatsApp instead.
      var wa = (window.SAHAB_WA || "") || "";
      var lines = [
        AR ? "طلب جديد من الموقع" : "New order from the site",
        (AR ? "الخدمة: " : "Service: ") + serviceName(slug),
        (AR ? "الاسم: " : "Name: ") + ((nameField() && nameField().value.trim()) || "—"),
        (AR ? "الموبايل: " : "Phone: ") + phone,
        (AR ? "المطلوب: " : "Details: ") + need.value.trim(),
      ];
      if (deadline) lines.push((AR ? "التوقيت: " : "Timing: ") + deadline);
      var url = "https://wa.me/" + wa + "?text=" + encodeURIComponent(lines.join("\n"));
      bar.innerHTML = T.fail + ' <a href="' + url + '" target="_blank" rel="noopener noreferrer" style="font-weight:700;text-decoration:underline">' + T.failCta + "</a>";
      return;
    }
    var oid = res.data && res.data[0] && res.data[0].id;
    if (oid) {
      // straight from the order to the printable sheet (print-to-PDF)
      bar.innerHTML = T.saved + ' <a href="order-print.html?order=' + encodeURIComponent(oid) + '" style="font-weight:700;text-decoration:underline">' + T.pdf + '</a>' +
        ' · <a href="order-detail.html?order=' + encodeURIComponent(oid) + '" style="font-weight:700;text-decoration:underline">' + T.acc + '</a>';
    } else {
      note(T.saved);
    }
  });
})();
