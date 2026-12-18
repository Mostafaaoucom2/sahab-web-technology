/* Login / signup page. */
(function () {
  var S = window.Sahab, sb = S.sb;
  // Password-recovery token: read it before supabase-js clears the hash, and keep it
  // around because the session check below resolves later and would hide the form.
  var HASH = (window.__SAHAB_HASH !== undefined ? window.__SAHAB_HASH : (location.hash || ""));
  var RECOVERY = HASH.indexOf("type=recovery") !== -1 || /[#&]access_token=/.test(HASH);
  var RECOVERY_ERR = /error_code=otp_expired|error=access_denied|error_description=/.test(HASH);
  var tabs = document.querySelectorAll("[data-tab]");
  var signinForm = document.getElementById("signinForm");
  var signupForm = document.getElementById("signupForm");
  var done = document.getElementById("authDone");

  var next = (new URLSearchParams(location.search).get("next") || "").toLowerCase();
  var dest = next === "admin" ? "admin.html" : next === "account" ? "account.html" : "account.html";

  function showTab(which) {
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-tab") === which;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    signinForm.hidden = which !== "signin";
    signupForm.hidden = which !== "signup";
  }
  tabs.forEach(function (t) {
    t.addEventListener("click", function () { showTab(t.getAttribute("data-tab")); });
  });
  if (next === "admin" || next === "account") showTab("signin");

  function busy(btn, on, label) {
    if (!btn) return;
    btn.disabled = on;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label; }
    else if (btn.dataset.label) btn.textContent = btn.dataset.label;
  }

  // Already signed in? Say so instead of showing the forms — except on a recovery
  // link, where that session is exactly what lets the user set a new password.
  S.session().then(function (session) {
    if (!session || RECOVERY) return;
    signinForm.hidden = true;
    signupForm.hidden = true;
    done.hidden = false;
  });

  document.getElementById("signOutBtn").addEventListener("click", function () {
    S.signOut("index.html");
  });

  signinForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if ((document.getElementById("si-hp") || {}).value) return;
    var msg = document.getElementById("si-msg");
    var btn = signinForm.querySelector("button[type=submit]");
    var email = document.getElementById("si-email").value.trim();
    var pass = document.getElementById("si-pass").value;
    if (!email || !pass) return S.say(msg, S.lang === "ar" ? "اكتب الإيميل والباسورد." : "Enter your email and password.", "err");
    S.say(msg, S.lang === "ar" ? "بندخّلك…" : "Signing in…");
    busy(btn, true, S.lang === "ar" ? "لحظة…" : "One moment…");
    var r = await sb.auth.signInWithPassword({ email: email, password: pass });
    busy(btn, false);
    if (r.error) return S.say(msg, S.errorText(r.error), "err");
    location.href = dest;
  });

  // ---- forgot / reset password ----
  var forgotForm = document.getElementById("forgotForm");
  var resetForm = document.getElementById("resetForm");
  var tabsBox = document.querySelector(".authtabs");
  function L(a, b) { return S.lang === "ar" ? a : b; }
  function showOnly(which) {
    if (tabsBox) tabsBox.hidden = which === "forgot" || which === "reset";
    signinForm.hidden = which !== "signin";
    signupForm.hidden = which !== "signup";
    forgotForm.hidden = which !== "forgot";
    resetForm.hidden = which !== "reset";
    done.hidden = which !== "done";
  }
  document.getElementById("forgotOpen").addEventListener("click", function () { showOnly("forgot"); });
  document.getElementById("forgotBack").addEventListener("click", function () { showOnly("signin"); });

  forgotForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    var msg = document.getElementById("fp-msg");
    var btn = forgotForm.querySelector("button[type=submit]");
    var email = document.getElementById("fp-email").value.trim();
    if (!email) return S.say(msg, L("اكتب إيميلك.", "Enter your email."), "err");
    busy(btn, true, L("بنبعت…", "Sending…"));
    var r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    busy(btn, false);
    if (r.error) return S.say(msg, S.errorText(r.error), "err");
    S.say(msg, L("لو الإيميل ده مسجل عندنا، اللينك في طريقه لإيميلك. راجع الوارد والسبام كمان.", "If that email is registered, the link is on its way. Check your inbox and spam."), "ok");
  });

  // the recovery link comes back with the session in the URL hash
  if (RECOVERY_ERR) {
    showOnly("forgot");
    var fpmsg = document.getElementById("fp-msg");
    if (fpmsg) S.say(fpmsg, L("اللينك ده انتهى أو اتستخدم قبل كده. اطلب لينك جديد من تحت.", "This link expired or was already used. Request a new one below."), "err");
  } else if (RECOVERY) {
    showOnly("reset");
  }
  try {
    sb.auth.onAuthStateChange(function (ev) {
      if (ev === "PASSWORD_RECOVERY") showOnly("reset");
    });
  } catch (e) {}
  // The client is created with detectSessionInUrl:false, so the recovery token in the
  // hash never becomes a session by itself — build it here or updateUser() fails.
  if (RECOVERY && !RECOVERY_ERR) {
    var q = {};
    HASH.replace(/^#/, "").split("&").forEach(function (kv) {
      var i = kv.indexOf("=");
      if (i < 0) return;
      q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1));
    });
    if (q.access_token && q.refresh_token) {
      sb.auth.setSession({ access_token: q.access_token, refresh_token: q.refresh_token }).then(function (r) {
        if (!r || !r.error) return;
        showOnly("forgot");
        var m2 = document.getElementById("fp-msg");
        if (m2) S.say(m2, L("اللينك ده انتهى أو اتستخدم قبل كده. اطلب لينك جديد من تحت.", "This link expired or was already used. Request a new one below."), "err");
      });
    }
  }

  resetForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    var msg = document.getElementById("rp-msg");
    var btn = resetForm.querySelector("button[type=submit]");
    var p1 = document.getElementById("rp-pass").value;
    var p2 = document.getElementById("rp-rep").value;
    if (p1.length < 8) return S.say(msg, L("الباسورد لازم 8 حروف على الأقل.", "Password must be at least 8 characters."), "err");
    if (p1 !== p2) return S.say(msg, L("الباسوردين مش زي بعض.", "The two passwords do not match."), "err");
    busy(btn, true, L("بنحفظ…", "Saving…"));
    var cur = null;
    try { cur = (await sb.auth.getSession()).data.session; } catch (e2) { cur = null; }
    if (!cur) {
      busy(btn, false);
      return S.say(msg, L("اللينك ده انتهى أو اتستخدم قبل كده. اطلب لينك جديد من فوق.", "This link expired or was already used. Request a new one above."), "err");
    }
    var r = await sb.auth.updateUser({ password: p1 });
    busy(btn, false);
    if (r.error) return S.say(msg, S.errorText(r.error), "err");
    S.say(msg, L("اتغيّر الباسورد. تقدر تدخل بيه دلوقتي.", "Password changed. You can sign in with it now."), "ok");
    setTimeout(function () { location.href = "account.html"; }, 1400);
  });

  signupForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if ((document.getElementById("su-hp") || {}).value) return;
    var msg = document.getElementById("su-msg");
    var btn = signupForm.querySelector("button[type=submit]");
    var name = document.getElementById("su-name").value.trim();
    var email = document.getElementById("su-email").value.trim();
    var phone = document.getElementById("su-phone").value.trim();
    var pass = document.getElementById("su-pass").value;

    if (name.length < 2) return S.say(msg, S.lang === "ar" ? "اكتب اسمك." : "Enter your name.", "err");
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return S.say(msg, S.lang === "ar" ? "صيغة الإيميل غلط." : "That email address is not valid.", "err");
    if (!/^[0-9+\s()-]{8,20}$/.test(phone)) return S.say(msg, S.lang === "ar" ? "اكتب رقم موبايل صح." : "Enter a valid phone number.", "err");
    if (pass.length < 8) return S.say(msg, S.lang === "ar" ? "الباسورد لازم ٨ حروف على الأقل." : "Password must be at least 8 characters.", "err");

    S.say(msg, S.lang === "ar" ? "بنعمل الحساب…" : "Creating your account…");
    busy(btn, true, S.lang === "ar" ? "لحظة…" : "One moment…");
    var r = await sb.auth.signUp({
      email: email,
      password: pass,
      options: { data: { full_name: name, phone: phone } },
    });
    busy(btn, false);
    if (r.error) return S.say(msg, S.errorText(r.error), "err");
    if (!r.data.session) {
      return S.say(msg, S.lang === "ar" ? "اتعمل الحساب. سجّل الدخول بنفس البيانات." : "Account created. Sign in with the same details.", "ok");
    }
    location.href = dest;
  });
})();
