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
  <div class="acctop">
    <div class="form-card">
      <h2 class="authh2">${t.profileTitle}</h2>
      <form id="profileForm" novalidate>
        <div class="field"><label for="pf-name">${t.nameLabel}</label><input id="pf-name" name="full_name" type="text" maxlength="80" required></div>
        <div class="field" style="margin-top:14px"><label for="pf-phone">${t.phoneLabel}</label><input id="pf-phone" name="phone" type="tel" dir="ltr" maxlength="25"></div>
        <div class="field" style="margin-top:14px"><label>${t.emailLabel}</label><div class="readonly" id="pf-email" dir="ltr"></div></div>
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
    </div>
    <div class="acctop__orders">
      <div class="acchead"><h2 class="authh2">${t.ordersTitle}</h2><a class="btn btn--coral btn--sm" href="${c.p("order.html")}">${t.newOrder}</a></div>
      <p class="tiny muted" id="ordersNote"></p>
      <div id="ordersList" class="orders">${SK_ORDER(3)}</div>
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
  <div class="statgrid" id="statGrid">${SK_STAT(4)}</div>
  <div class="admhead">
    <h2 class="authh2">${t.ordersTitle}</h2>
    <div class="admhead__acts">
      <select id="statusFilter" class="admselect"><option value="all">${t.allStatuses}</option><option value="new">${t.stNew}</option><option value="contacted">${t.stContacted}</option><option value="in_progress">${t.stProgress}</option><option value="done">${t.stDone}</option><option value="cancelled">${t.stCancelled}</option></select>
      <input id="orderSearch" class="admsearch" type="search" placeholder="${t.searchPlaceholder}">
      <button class="btn btn--ghost btn--sm" type="button" id="refreshBtn">${t.refresh}</button>
    </div>
  </div>
  <p class="tiny muted" id="adminNote"></p>
  <div id="adminOrders" class="orders orders--admin">${SK_ORDER(3)}</div>

  <div class="admhead" style="margin-top:34px"><h2 class="authh2">${t.analyticsTitle}</h2><span class="chip chip--green" id="gcStatus">GoatCounter</span></div>
  <div id="analytics" class="anwrap"><p class="tiny muted">${t.analyticsLoading}</p></div>
</div>
</div></section>`;
    return head(c, { title: t.admMetaTitle, desc: t.admMetaDesc, active: "admin.html", noindex: true, noGC: true })
      + body + foot(c) + pageScripts(c, ["admin.js"]);
  }

  return { loginPage, accountPage, adminPage };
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
