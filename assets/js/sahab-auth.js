/* Sahab — shared client for the account pages.
   The publishable key is public by design: every table is protected by RLS. */
(function () {
  var cfg = window.SAHAB_SUPABASE || {};
  var sb = window.supabase.createClient(cfg.url, cfg.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  var L = window.SAHAB_LANG || "ar";

  var STATUS = {
    new: { ar: "جديد", en: "New" },
    contacted: { ar: "اتكلمنا", en: "Contacted" },
    in_progress: { ar: "شغال", en: "In progress" },
    done: { ar: "خلص", en: "Done" },
    cancelled: { ar: "ملغي", en: "Cancelled" },
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function catalog() {
    var c = window.SAHAB_CATALOG || {};
    return c[L] || c.ar || {};
  }

  function serviceName(slug, fallback) {
    var s = catalog()[slug];
    return s ? s.name : (fallback || slug || "");
  }

  function servicePrice(slug) {
    var s = catalog()[slug];
    if (!s) return "";
    var n = String(Number(s.price || 0)); // ASCII digits, same as the catalogue
    return (s.from ? (L === "ar" ? "من " : "from ") : "") + n + " " + (L === "ar" ? "جنيه" : "EGP") + (s.unit || "");
  }

  // One readable order number everywhere: SAH- + first 6 characters of the id.
  function orderNo(id) {
    return "SAH-" + String(id == null ? "" : id).replace(/[^0-9a-zA-Z]/g, "").slice(0, 6).toUpperCase();
  }

  function statusLabel(s) {
    var o = STATUS[s] || STATUS.new;
    return o[L] || o.ar;
  }

  // A delivery date is stored as YYYY-MM-DD (or free text from the order form):
  // show it the same way as every other date on the site, dd/mm/yyyy.
  function fmtDay(v) {
    if (!v) return "";
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] + "/" + m[1] : String(v);
  }

  function fmtDate(iso) {
    try {
      var d = new Date(iso);
      var day = d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
      var time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
      // date first, then time, always in this order (callers wrap it in dir="ltr")
      return day + " · " + time;
    } catch (e) { return iso || ""; }
  }

  function say(el, text, kind) {
    if (!el) return;
    el.textContent = text || "";
    el.className = "authmsg" + (kind ? " authmsg--" + kind : "");
  }

  // Human-readable message for the errors Supabase returns.
  function errorText(err) {
    var m = (err && (err.message || err.error_description || err.msg)) || "";
    var map = {
      "Invalid login credentials": L === "ar" ? "الإيميل أو الباسورد غلط." : "Wrong email or password.",
      "Email not confirmed": L === "ar" ? "الإيميل مش متفعل." : "Email not confirmed.",
      "User already registered": L === "ar" ? "الإيميل ده متسجل بالفعل. جرّب تسجيل الدخول." : "This email is already registered.",
      "Password should be at least 6 characters": L === "ar" ? "الباسورد لازم 10 حروف على الأقل، وفيه حرف كبير وصغير ورقم ورمز." : "Password must be at least 10 characters, with upper and lower case, a digit and a symbol.",
      "Password should be at least 10 characters.": L === "ar" ? "الباسورد لازم 10 حروف على الأقل، وفيه حرف كبير وصغير ورقم ورمز." : "Password must be at least 10 characters, with upper and lower case, a digit and a symbol.",
      "Unable to validate email address: invalid format": L === "ar" ? "صيغة الإيميل غلط." : "That email address is not valid.",
      "Email rate limit exceeded": L === "ar" ? "محاولات كتير، استنى شوية." : "Too many attempts, wait a bit.",
    };
    if (map[m]) return map[m];
    if (/password/i.test(m) && /(weak|character|least|symbol|strength)/i.test(m)) {
      return L === "ar"
        ? "الباسورد لازم 10 حروف على الأقل، وفيه حرف كبير وصغير ورقم ورمز (زي Sahab!2026x)."
        : "The password needs 10+ characters with upper and lower case, a digit and a symbol (like Sahab!2026x).";
    }
    if (/rate limit/i.test(m)) return L === "ar" ? "محاولات كتير، استنى شوية." : "Too many attempts, wait a bit.";
    if (/is invalid|unable to validate email|invalid format/i.test(m)) return L === "ar" ? "الإيميل ده مش صالح — اتأكد منه وجرب تاني." : "That email address is not valid, check it and try again.";
    if (/for security purposes/i.test(m)) {
      var sec = m.match(/(\d+)\s*second/i);
      return L === "ar"
        ? (sec ? "استنى " + sec[1] + " ثانية قبل ما تجرب تاني." : "استنى شوية قبل ما تجرب تاني.")
        : (sec ? "Wait " + sec[1] + " seconds before trying again." : "Wait a moment before trying again.");
    }
    if (/duplicate key|already exists/i.test(m)) return L === "ar" ? "الإيميل ده متسجل بالفعل." : "This email is already registered.";
    return m || (L === "ar" ? "حصلت مشكلة، جرّب تاني." : "Something went wrong, try again.");
  }

  window.Sahab = {
    sb: sb, cfg: cfg, lang: L,
    esc: esc, serviceName: serviceName, servicePrice: servicePrice,
    statusLabel: statusLabel, fmtDate: fmtDate, fmtDay: fmtDay, orderNo: orderNo, say: say, errorText: errorText,
    STATUS: STATUS,
    async session() {
      var r = await sb.auth.getSession();
      return r.data ? r.data.session : null;
    },
    async profile(id) {
      var uid = id;
      if (!uid) { var s = await sb.auth.getSession(); uid = s && s.data && s.data.session && s.data.session.user.id; }
      if (!uid) return null;
      // select("*") so optional columns (company) arrive once the DB upgrade runs
      var r = await sb.from("profiles").select("*").eq("id", uid).maybeSingle();
      return r.data || null;
    },
    async signOut(redirect) {
      await sb.auth.signOut();
      location.href = redirect || "index.html";
    },
  };
})();
