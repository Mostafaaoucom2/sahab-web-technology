/* أدوات الهيدر: الوضع فاتح/غامق + تبديل اللغة + اسم الحساب */
(function () {
  var root = document.documentElement;
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function applyTheme(t) {
    if (t === 'light') root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    var b = document.getElementById('hdTheme');
    if (b) {
      b.setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
      b.setAttribute('aria-label', t === 'light' ? 'الوضع الغامق' : 'الوضع الفاتح');
      b.setAttribute('title', t === 'light' ? 'الوضع الغامق' : 'الوضع الفاتح');
    }
  }

  function initTheme() {
    var saved = read('sah_theme');
    if (saved === 'light' || saved === 'dark') applyTheme(saved);
    else applyTheme('dark');
    var b = document.getElementById('hdTheme');
    if (!b) return;
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      store('sah_theme', next);
    });
  }

  function initLang() {
    var a = document.getElementById('hdLang');
    if (!a) return;
    var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '');
    if (p.indexOf('/en') === 0) {
      var rest = p.slice(3) || '/';
      a.setAttribute('href', rest);
      a.setAttribute('hreflang', 'ar');
      a.setAttribute('lang', 'ar');
      a.textContent = 'ع';
      a.setAttribute('aria-label', 'النسخة العربية');
    } else {
      var map = { '/': '/en/', '/services': '/en/services', '/pricing': '/en/pricing', '/portfolio': '/en/portfolio',
        '/contact': '/en/contact', '/order': '/en/order', '/account': '/en/account', '/login': '/en/login',
        '/signup': '/en/signup', '/reset': '/en/reset', '/status': '/en/status', '/agreement': '/en/agreement' };
      a.setAttribute('href', map[p] || '/en/');
      a.textContent = 'EN';
    }
  }

  function initAccount() {
    var a = document.getElementById('hdAccount');
    if (!a) return;
    var en = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 || location.pathname.indexOf('/en/') === 0;
    if (read('sah_token')) {
      a.textContent = en ? 'My account' : 'حسابي';
      a.setAttribute('href', en ? '/en/account' : '/account');
    }
  }

  function boot() { initTheme(); initLang(); initAccount(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
