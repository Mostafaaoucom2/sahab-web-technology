// Account / orders / admin pages. Built by build.mjs via authPages(ui).
// The heavy lifting is in assets/js/auth.js, account.js, admin.js — these are shells.

let CSSV = "1";

export function authPages(ui) {
  const { head, foot, band2 } = ui;
  CSSV = ui.cssv || "1";
  const S = (c) => c.T.auth;

  function loginPage(c) {
    const t = S(c);
    const body = `
${band2(c, `<span class="kicker">${t.kicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${t.title}</span></span></h1><p class="lead v2hero__lead">${t.lead}</p>`)}
<section class="section--tight"><div class="wrap wrap--narrow">
<div class="auth" data-auth-page="login">
  <div class="authtabs" role="tablist" aria-label="${t.tabsAria}">
    <button class="authtab is-on" type="button" role="tab" aria-selected="true" data-tab="signin">${t.tabSignin}</button>
    <button class="authtab" type="button" role="tab" aria-selected="false" data-tab="signup">${t.tabSignup}</button>
  </div>

  <form class="form-card" id="signinForm" novalidate autocomplete="on">
    <div class="hp" aria-hidden="true"><label>Website</label><input id="si-hp" name="website" type="text" tabindex="-1" autocomplete="off"></div>
    <div class="field"><label for="si-email">${t.emailLabel}</label><input id="si-email" name="email" type="email" autocomplete="email" required dir="ltr"></div>
    <div class="field" style="margin-top:14px"><label for="si-pass">${t.passLabel}</label><input id="si-pass" name="password" type="password" autocomplete="current-password" required minlength="8" dir="ltr"></div>
    <p class="authmsg" id="si-msg" role="status" aria-live="polite"></p>
    <button class="btn btn--coral btn--block" type="submit" style="margin-top:14px">${t.btnSignin}</button>
    <button class="authlink" type="button" id="forgotOpen" style="margin-top:12px">${t.forgotLink}</button>
  </form>

  <form class="form-card" id="forgotForm" novalidate hidden autocomplete="on">
    <h2 class="authh2">${t.forgotTitle}</h2>
    <p class="tiny muted" style="margin:6px 0 14px">${t.forgotLead}</p>
    <div class="field"><label for="fp-email">${t.emailLabel}</label><input id="fp-email" name="email" type="email" autocomplete="email" required dir="ltr"></div>
    <p class="authmsg" id="fp-msg" role="status" aria-live="polite"></p>
    <button class="btn btn--coral btn--block" type="submit" style="margin-top:14px">${t.forgotBtn}</button>
    <button class="authlink" type="button" id="forgotBack" style="margin-top:12px">${t.forgotBack}</button>
  </form>

  <form class="form-card" id="resetForm" novalidate hidden autocomplete="on">
    <h2 class="authh2">${t.resetTitle}</h2>
    <p class="tiny muted" style="margin:6px 0 14px">${t.resetLead}</p>
    <div class="field"><label for="rp-pass">${t.newPass}</label><input id="rp-pass" name="password" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></div>
    <div class="field" style="margin-top:14px"><label for="rp-rep">${t.repPass}</label><input id="rp-rep" name="password2" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></div>
    <p class="authmsg" id="rp-msg" role="status" aria-live="polite"></p>
    <button class="btn btn--coral btn--block" type="submit" style="margin-top:14px">${t.resetBtn}</button>
  </form>

  <form class="form-card" id="signupForm" novalidate hidden autocomplete="on">
    <div class="hp" aria-hidden="true"><label>Website</label><input id="su-hp" name="website" type="text" tabindex="-1" autocomplete="off"></div>
    <div class="field"><label for="su-name">${t.nameLabel}</label><input id="su-name" name="full_name" type="text" autocomplete="name" required maxlength="80"></div>
    <div class="field" style="margin-top:14px"><label for="su-email">${t.emailLabel}</label><input id="su-email" name="email" type="email" autocomplete="email" required dir="ltr"></div>
    <div class="field" style="margin-top:14px"><label for="su-phone">${t.phoneLabel}</label><input id="su-phone" name="phone" type="tel" autocomplete="tel" required dir="ltr" placeholder="01xxxxxxxxx"></div>
    <div class="field" style="margin-top:14px"><label for="su-pass">${t.passNewLabel}</label><input id="su-pass" name="password" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></div>
    <p class="authmsg" id="su-msg" role="status" aria-live="polite"></p>
    <button class="btn btn--coral btn--block" type="submit" style="margin-top:14px">${t.btnSignup}</button>
    <p class="tiny muted" style="margin-top:12px;text-align:center">${t.signupNote}</p>
  </form>

  <div class="form-card" id="authDone" hidden>
    <p class="authdone">${t.alreadyIn}</p>
    <div class="authdone__acts"><a class="btn btn--coral" href="${c.p("account.html")}">${t.goAccount}</a><button class="btn btn--ghost" type="button" id="signOutBtn">${t.signOut}</button></div>
  </div>

  <div class="panel authwhy">
    <h2>${t.whyTitle}</h2>
    <ul class="ticks">${t.why.map((x) => `<li>${x}</li>`).join("")}</ul>
  </div>
</div>
</div></section>`;
    return head(c, { title: t.metaTitle, desc: t.metaDesc, active: "login.html", noindex: true })
      + body + foot(c) + pageScripts(c, ["auth.js"]);
  }

  const SK_ORDER = (n) => Array.from({ length: n }, () => '<div class="skel"><i class="w40"></i><i class="w80"></i><i class="w60"></i><i class="w30"></i></div>').join("");
  const SK_STAT = (n) => Array.from({ length: n }, () => '<div class="skel skel--stat"><i class="big"></i><i class="w60"></i></div>').join("");
  function accountPage(c) {
    const t = S(c);
    const body = `
${band2(c, `<span class="kicker">${t.accKicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${t.accTitle}</span></span></h1><p class="lead v2hero__lead">${t.accLead}</p>`)}
<section class="section--tight"><div class="wrap">
<div class="authguard" id="authGuard" hidden>
  <div class="panel"><p>${t.guardText}</p><div class="authdone__acts"><a class="btn btn--coral" href="${c.p("login.html")}?next=account">${t.guardBtn}</a></div></div>
</div>
<div id="accountBody" hidden>
  <div class="accthead">
    <div class="acctava acctava--lg" id="avaBlock">
      <div class="acctava__pic" id="avaPic" aria-hidden="true">${t.avaInitials}</div>
      <button class="acctava__cam" type="button" id="avaBtn" aria-label="${t.avaPick}" title="${t.avaPick}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.2"/></svg>
      </button>
      <input id="avaInput" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile picture" hidden>
    </div>
    <div class="accthead__id">
      <h2 class="accthead__name" id="acctName">${t.avaInitials}</h2>
      <p class="accthead__mail"><bdi dir="ltr" id="acctMail">—</bdi></p>
      <p class="accthead__meta" id="acctMeta"></p>
      <p class="tiny muted acctava__msg" id="avaMsg" role="status" aria-live="polite">${t.avaHint}</p>
    </div>
    <div class="accthead__side">
      <button class="btn btn--ghost btn--sm" type="button" id="signOutHead">${t.signOut}</button>
    </div>
  </div>
  <div class="acctats">
    <div class="statcard"><b id="st-total">—</b><span>${t.stTotal}</span></div>
    <div class="statcard"><b id="st-active">—</b><span>${t.stActive}</span></div>
    <div class="statcard"><b id="st-done">—</b><span>${t.stDone}</span></div>
  </div>
  <div class="acccols">
    <div>
      <div class="form-card" id="notifCard" hidden>
        <h2 class="authh2">${t.notifTitle}</h2>
        <div id="notifList" style="margin-top:12px"></div>
        <button class="authlink" type="button" id="notifReadAll" hidden>${t.notifReadAll}</button>
      </div>
      <div class="acchead" style="margin-top:22px"><h2 class="authh2">${t.ordersTitle}</h2><a class="btn btn--coral btn--sm" href="${c.p("order.html")}">${t.newOrder}</a></div>
      <p class="tiny muted" id="ordersNote"></p>
      <div id="ordersList" class="orders">${SK_ORDER(3)}</div>
    </div>
    <div>
      <div class="form-card">
        <h2 class="authh2">${t.profileTitle}</h2>
        <form id="profileForm" novalidate>
          <div class="fgrid">
          <div class="field"><label for="pf-name">${t.nameLabel}</label><input id="pf-name" name="full_name" type="text" maxlength="80" required></div>
          <div class="field"><label for="pf-phone">${t.phoneLabel}</label><input id="pf-phone" name="phone" type="tel" dir="ltr" maxlength="25"></div>
          <div class="field" id="pf-company-wrap" hidden><label for="pf-company">${t.companyLabel}</label><input id="pf-company" name="company" type="text" maxlength="120"><p class="tiny muted" style="margin-top:6px">${t.companyHint}</p></div>
          <div class="field"><label>${t.emailLabel}</label><div class="readonly" id="pf-email" dir="ltr"></div></div>
          </div>
          <p class="tiny muted" style="margin-top:6px">${t.emailLocked}</p>
          <p class="authmsg" id="pf-msg" role="status" aria-live="polite"></p>
          <button class="btn btn--ghost btn--block" type="submit" style="margin-top:12px">${t.saveProfile}</button>
        </form>
        <button class="btn btn--ghost btn--block" type="button" id="signOutBtn" style="margin-top:10px">${t.signOut}</button>
      </div>
      <div class="form-card" style="margin-top:14px">
        <h2 class="authh2">${t.secTitle}</h2>
        <p class="tiny muted" style="margin:6px 0 14px">${t.secLead}</p>
        <form id="pwForm" novalidate>
          <div class="field"><label for="pw-cur">${t.curPass}</label><input id="pw-cur" name="current" type="password" autocomplete="current-password" required minlength="8" dir="ltr"></div>
          <div class="field" style="margin-top:14px"><label for="pw-new">${t.newPass}</label><input id="pw-new" name="password" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></div>
          <div class="field" style="margin-top:14px"><label for="pw-rep">${t.repPass}</label><input id="pw-rep" name="password2" type="password" autocomplete="new-password" required minlength="8" dir="ltr"></div>
          <p class="authmsg" id="pw-msg" role="status" aria-live="polite"></p>
          <button class="btn btn--ghost btn--block" type="submit" style="margin-top:12px">${t.savePass}</button>
        </form>
        <button class="btn btn--ghost btn--block" type="button" id="signOutAllBtn" style="margin-top:10px">${t.signOutAll}</button>
      </div>
    </div>
  </div>
</div>
</div></section>`;
    return head(c, { title: t.accMetaTitle, desc: t.accMetaDesc, active: "account.html", noindex: true })
      + body + foot(c) + pageScripts(c, ["account.js"]);
  }

  function adminPage(c) {
    const t = S(c);
    const body = `
${band2(c, `<span class="kicker">${t.admKicker}</span><h1 class="huge lines"><span class="ln"><span style="--i:0">${t.admTitle}</span></span></h1><p class="lead v2hero__lead">${t.admLead}</p>`)}
<section class="section--tight"><div class="wrap">
<div class="authguard" id="authGuard" hidden>
  <div class="panel"><p>${t.admGuard}</p><div class="authdone__acts"><a class="btn btn--coral" href="${c.p("login.html")}?next=admin">${t.guardBtn}</a></div></div>
</div>
<div id="adminBody" hidden>
  <p id="liveAlert" role="status" aria-live="polite" hidden></p>
  <div class="admhead"><h2 class="authh2">${t.analyticsTitle}</h2><span class="chip chip--green" id="gcStatus">GoatCounter</span></div>
  <div id="analytics" class="anwrap"><p class="tiny muted">${t.analyticsLoading}</p></div>
  <div class="statgrid" id="statGrid">${SK_STAT(5)}</div>
  <div class="admhead">
    <h2 class="authh2">${t.ordersTitle}</h2>
    <div class="admhead__acts">
      <select id="statusFilter" class="admselect"><option value="all">${t.allStatuses}</option><option value="new">${t.stNew}</option><option value="contacted">${t.stContacted}</option><option value="in_progress">${t.stProgress}</option><option value="done">${t.stDone}</option><option value="cancelled">${t.stCancelled}</option></select>
      <label class="admdate"><span>${c.lang === "ar" ? "من" : "From"}</span><input id="dateFrom" type="date" aria-label="${c.lang === "ar" ? "من تاريخ" : "From date"}"></label><label class="admdate"><span>${c.lang === "ar" ? "إلى" : "To"}</span><input id="dateTo" type="date" aria-label="${c.lang === "ar" ? "إلى تاريخ" : "To date"}"></label>
      <input id="orderSearch" class="admsearch" type="search" placeholder="${t.searchPlaceholder}">
      <button class="btn btn--ghost btn--sm" type="button" id="csvBtn">${t.exportCsv}</button>
      <button class="btn btn--ghost btn--sm" type="button" id="refreshBtn">${t.refresh}</button>
    </div>
  </div>
  <p class="tiny muted" id="adminNote"></p>
  <div id="adminOrders" class="orders orders--admin">${SK_ORDER(3)}</div>

</div>
</div></section>`;
    return head(c, { title: t.admMetaTitle, desc: t.admMetaDesc, active: "admin.html", noindex: true, noGC: true })
      + body + foot(c) + pageScripts(c, ["admin.js"]);
  }


  // Static prototype of the full customer page (preview only, sample data).
  function previewAccountPage(c) {
    const STEPS = ["new", "contacted", "in_progress", "done"];
    const LABEL = { new: "جديد", contacted: "اتكلمنا", in_progress: "شغال", done: "خلص", cancelled: "ملغي" };
    const ORDERS = [
      { name: "صفحة هبوط", price: "6,500 جنيه", when: "التسليم من 3 إلى 5 أيام", st: "in_progress" },
      { name: "متجر إلكتروني", price: "19,000 جنيه", when: "اتسلّم في 20 يوم", st: "done" },
    ];
    // the three numbers come from the same orders list, so they can never disagree
    const total = ORDERS.length;
    const active = ORDERS.filter((o) => o.st === "new" || o.st === "contacted" || o.st === "in_progress").length;
    const done = ORDERS.filter((o) => o.st === "done").length;
    function timeline(st) {
      // done: every step green with a tick, no coral anywhere. cancelled: all grey.
      if (st === "cancelled") {
        return `<div class="tl">${STEPS.map((step) => `<span class="tl__step is-off">${LABEL[step]}</span>`).join("")}</div>`;
      }
      const at = STEPS.indexOf(st);
      const finished = st === "done";
      return `<div class="tl">${STEPS.map((step, i) => {
        const state = finished ? "is-done" : i < at ? "is-done" : i === at ? "is-now" : "";
        const tick = finished && i === STEPS.length - 1 ? '<span class="tl__tick" aria-hidden="true">✓</span>' : "";
        return `<span class="tl__step ${state}">${LABEL[step]}${tick}</span>`;
      }).join("")}</div>`;
    }
    const order = (o) => `
<article class="ordercard ordercard--admin">
  <div class="ordercard__top"><b>${o.name}</b><span class="badge badge--${o.st}">${LABEL[o.st]}</span></div>
  <div class="ordercard__meta" style="margin-top:8px"><b>${o.price}</b> · ${o.when}</div>
  ${timeline(o.st)}
  <div class="ordercard__acts">
    <a class="btn btn--ghost btn--sm" href="#">تفاصيل الطلب</a>
    <a class="btn btn--wa btn--sm" href="#">كلّمنا عن الطلب</a>
    <a class="btn btn--ghost btn--sm" href="#">تحميل PDF</a>
  </div>
</article>`;
    const notif = (title, when) => `<div class="notif"><span class="notif__dot"></span><div><b>${title}</b><span>${when}</span></div></div>`;
    const body = `
${band2(c, `<h1 class="huge lines"><span class="ln"><span style="--i:0">حسابي</span></span></h1><p class="lead v2hero__lead">كل طلب بعتّه، حالته، وتفاصيله — وبياناتك وأمان حسابك في مكان واحد.</p>`)}
<section class="section--tight"><div class="wrap">
  <p class="tiny muted" style="margin-bottom:10px">نموذج توضيحي — بيانات عينة للعرض فقط.</p>
  <div class="acctats">
    <div class="statcard"><b>${total}</b><span>كل الطلبات</span></div>
    <div class="statcard"><b>${active}</b><span>شغال دلوقتي</span></div>
    <div class="statcard"><b>${done}</b><span>خلص</span></div>
  </div>
  <div class="acccols">
    <div>
      <div class="form-card">
        <h2 class="authh2">الإشعارات</h2>
        <div style="margin-top:12px">
          ${notif("شغالين على طلبك: صفحة هبوط", "النهاردة 10:20")}
          ${notif("طلبك خلص: متجر إلكتروني", "أمس 17:40")}
        </div>
      </div>
      <h2 class="authh2" style="margin:22px 0 10px">طلباتي</h2>
      ${ORDERS.map(order).join("")}
    </div>
    <div>
      <div class="form-card">
        <h2 class="authh2">بياناتي</h2>
        <div class="field" style="margin-top:14px"><label>اسمك</label><input value="أحمد محمود" type="text"></div>
        <div class="field" style="margin-top:14px"><label>رقم الموبايل (واتساب)</label><input value="01012345678" type="tel" dir="ltr"></div>
        <div class="field" style="margin-top:14px"><label>الشركة / النشاط</label><input value="متجر ملابس — القاهرة" type="text"></div>
        <div class="field" style="margin-top:14px"><label>الإيميل</label><div class="readonly" dir="ltr">ahmed@example.com</div></div>
        <p class="tiny muted" style="margin-top:6px">الإيميل مش بيتغيّر من هنا لأنه مربوط بحسابك وطلباتك. لو محتاج تغييره كلّمنا على واتساب.</p>
        <button class="btn btn--ghost btn--block" type="button" style="margin-top:12px">حفظ البيانات</button>
      </div>
      <div class="form-card" style="margin-top:14px">
        <h2 class="authh2">الأمان</h2>
        <div class="field" style="margin-top:12px"><label>الباسورد الحالي</label><input type="password" dir="ltr"></div>
        <div class="field" style="margin-top:14px"><label>الباسورد الجديد</label><input type="password" dir="ltr"></div>
        <div class="field" style="margin-top:14px"><label>تأكيد الباسورد الجديد</label><input type="password" dir="ltr"></div>
        <button class="btn btn--ghost btn--block" type="button" style="margin-top:12px">غيّر الباسورد</button>
        <button class="btn btn--ghost btn--block" type="button" style="margin-top:10px">تسجيل الخروج من كل الأجهزة</button>
      </div>
    </div>
  </div>
</div></section>`;
    return head(c, { title: "حسابي — نموذج توضيحي | " + c.brand, desc: "نموذج توضيحي لصفحة العميل.", active: "account.html", noindex: true })
      + body + foot(c) + pageScripts(c, []);
  }


  function orderDetailPage(c) {
    const t = S(c);
    const ar = c.lang === "ar";
    const body = `
${band2(c, `<h1 class="huge lines"><span class="ln"><span style="--i:0">${ar ? "تفاصيل الطلب" : "Order details"}</span></span></h1><p class="lead v2hero__lead">${ar ? "كل حاجة عن الطلب: الخدمة، حالته، وقت التسليم، ونص رسالتك." : "Everything about this order: the service, its status, the delivery window and your message."}</p>`)}
<section class="section--tight"><div class="wrap wrap--narrow">
  <div class="authguard" id="orderGuard" hidden>
    <div class="panel"><p>${ar ? "الطلب ده مش موجود أو محتاج تسجل دخول." : "This order is not here, or you need to sign in."}</p>
      <div class="authdone__acts"><a class="btn btn--coral" href="${c.p("login.html")}?next=account">${t.guardBtn}</a></div></div>
  </div>
  <div id="orderBody" hidden><article class="ordercard" id="orderCard"></article></div>
</div></section>`;
    return head(c, { title: (ar ? "تفاصيل الطلب | " : "Order details | ") + c.brand, desc: ar ? "تفاصيل طلبك في سحاب." : "Your order at Sahab.", active: "account.html", noindex: true })
      + body + foot(c) + pageScripts(c, ["order-detail.js"]);
  }

  function orderPrintPage(c) {
    const a = (p) => c.a(p);
    const ar = c.lang === "ar";
    return `<!doctype html>
<html lang="${c.htmlLang}" dir="${c.dir}">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow">
<title>${ar ? "ملف الطلب" : "Order sheet"} | ${c.brand}</title>
<meta name="description" content="${ar ? "ملف طلبك في سحاب ويب تكنولوجي: الخدمة، السعر، وقت التسليم وحالة الطلب — جاهز للطباعة أو الحفظ PDF." : "Your Sahab Web Technology order sheet: service, price, delivery window and status, ready to print or save as PDF."}">
<link rel="stylesheet" href="${a("assets/fonts/almarai.css")}">
<link rel="stylesheet" href="${a("assets/fonts/tajawal.css")}">
<link rel="stylesheet" href="${a("assets/css/order-print.css")}?v=${CSSV}">
</head>
<body class="pv-print">
<div class="sheet">
  <div class="top">
    <div class="brand"><div class="mark">S</div><div><b>${ar ? "سحاب ويب تكنولوجي" : "Sahab Web Technology"}</b><span>SAHAB WEB TECHNOLOGY</span></div></div>
    <div class="doc"><b>${ar ? "ملف طلب" : "Order sheet"}</b><span id="p-num"></span><span id="p-date"></span></div>
  </div>
  <h1 id="p-title"></h1>
  <p class="sub">${ar ? "مستند من سحاب ويب تكنولوجي — بيتولد من حسابك." : "Generated from your Sahab account."}</p>
  <div class="grid">
    <div class="cell"><i>${ar ? "اسم العميل" : "Customer"}</i><b id="p-name"></b></div>
    <div class="cell"><i>${ar ? "الموبايل" : "Phone"}</i><b class="ltr" id="p-phone"></b></div>
    <div class="cell"><i>${ar ? "الإيميل" : "Email"}</i><b class="ltr" id="p-email"></b></div>
    <div class="cell"><i>${ar ? "الخدمة" : "Service"}</i><b id="p-service"></b></div>
  </div>
  <div class="box"><h2>${ar ? "نص الطلب" : "Your message"}</h2><p id="p-details"></p></div>
  <div class="price">
    <div><i>${ar ? "السعر" : "Price"}</i><b id="p-price"></b></div>
    <div class="note">${ar ? "الرقم تقدير مبدئي، وبنأكد السعر في الاتفاقية قبل بدء الشغل. الدفع: فودافون كاش، إنستاباي، اتصالات كاش." : "The figure shown is an initial estimate; we confirm the price in the agreement before work starts. Payment: Vodafone Cash, InstaPay, Etisalat Cash."}</div>
  </div>
  <table>
    <tr><th>${ar ? "وقت التسليم" : "Delivery"}</th><th>${ar ? "تاريخ الطلب" : "Order date"}</th><th>${ar ? "حالة الطلب" : "Status"}</th></tr>
    <tr><td id="p-deadline"></td><td id="p-when"></td><td><span class="stamp" id="p-status"></span></td></tr>
  </table>
  <div class="foot">
    <span>${ar ? "سحاب ويب تكنولوجي — واتساب +20 110 132 9027" : "Sahab Web Technology — WhatsApp +20 110 132 9027"}</span>
    <span>${ar ? "رقم الطلب" : "Order"} <span id="p-foot-num"></span></span>
  </div>
</div>
<script>window.SAHAB_SUPABASE=${JSON.stringify(ui_conf())};window.SAHAB_LANG=${JSON.stringify(c.lang)};</script>
<script src="${a("assets/js/catalog.js")}?v=${CSSV}"></script>
<script src="${a("assets/js/vendor/supabase.js")}?v=${CSSV}"></script>
<script src="${a("assets/js/sahab-auth.js")}?v=${CSSV}"></script>
<script src="${a("assets/js/order-print.js")}?v=${CSSV}"></script>
</body>
</html>`;
  }

  return { loginPage, accountPage, adminPage, previewAccountPage, orderDetailPage, orderPrintPage };
}

// Config + scripts for the three account pages.
function pageScripts(c, files) {
  const a = (p) => c.a(p);
  return `
<script>window.SAHAB_SUPABASE=${JSON.stringify(ui_conf())};window.SAHAB_LANG=${JSON.stringify(c.lang)};</script>
<link rel="stylesheet" href="${a("assets/css/account.css")}?v=${CSSV}">
<script src="${a("assets/js/vendor/supabase.js")}?v=${CSSV}" defer></script>
<script src="${a("assets/js/sahab-auth.js")}?v=${CSSV}" defer></script>
${files.map((f) => `<script src="${a("assets/js/" + f)}?v=${CSSV}" defer></script>`).join("")}`;
}

// Public by design: the publishable key only works through RLS.
function ui_conf() {
  return {
    url: "https://toqxoobcldvwksmjotus.supabase.co",
    key: "sb_publishable_GE58Hh7bO_fU0qb2gfAHrw__u0EPD5e",
    gc: "https://sahab-web.goatcounter.com",
  };
}
