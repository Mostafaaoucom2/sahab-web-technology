/* Login / signup page. */
(function () {
  var S = window.Sahab, sb = S.sb;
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

  // Already signed in? Say so instead of showing the forms.
  S.session().then(function (session) {
    if (!session) return;
    signinForm.hidden = true;
    signupForm.hidden = true;
    done.hidden = false;
  });

  document.getElementById("signOutBtn").addEventListener("click", function () {
    S.signOut("index.html");
  });

  signinForm.addEventListener("submit", async function (e) {
    e.preventDefault();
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

  signupForm.addEventListener("submit", async function (e) {
    e.preventDefault();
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
