/* مشاركة صفحة الخدمة — واتساب/فيسبوك/نسخ اللينك */
(function () {
  document.querySelectorAll('[data-share]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var u = location.origin + location.pathname;
      var t = document.title.split('|')[0].trim();
      var href = a.getAttribute('data-share') === 'fb'
        ? 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(u)
        : 'https://wa.me/?text=' + encodeURIComponent(t + ' — ' + u);
      window.open(href, '_blank', 'noopener,width=640,height=560');
    });
  });
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    var label = b.textContent;
    b.addEventListener('click', function () {
      var u = location.origin + location.pathname;
      var ok = function () { b.textContent = 'اتنسخ ✓'; setTimeout(function () { b.textContent = label; }, 1800); };
      var bad = function () { b.textContent = 'انسخ من فوق'; setTimeout(function () { b.textContent = label; }, 1800); };
      var legacy = function () {
        try {
          var ta = document.createElement('textarea');
          ta.value = u; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
          document.body.appendChild(ta); ta.select();
          var yes = document.execCommand('copy');
          document.body.removeChild(ta);
          yes ? ok() : bad();
        } catch (e) { bad(); }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(ok, legacy);
      } else { legacy(); }
    });
  });
})();
