/* أسعار حيّة: الصفحة بتعرض القيم الثابتة أولاً (SSR)، وبعدها بتحدّثها من /api/pricebook.
   لو النداء فشل أو اتأخر، القيم الثابتة تفضل زي ما هي. */
(function () {
  var fmt = function (n) { return Number(n).toLocaleString('en-US'); };
  fetch('/api/pricebook', { headers: { 'Accept': 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.ok) return;
      var map = d.services || {};
      document.querySelectorAll('[data-pk]').forEach(function (el) {
        var slug = el.getAttribute('data-pk');
        var price = map[slug];
        if (typeof price !== 'number') return;
        var mode = el.getAttribute('data-pk-mode') || 'from';
        var txt = el.textContent;
        if (mode === 'from') {
          // "من 5,000 إلى 6,500" → يغيّر الرقم اللي بعد «من»
          el.textContent = txt.replace(/(من\s*)([0-9][0-9,]*)/, function (m, p1) { return p1 + fmt(price); });
        } else if (mode === 'to') {
          el.textContent = txt.replace(/(إلى\s*)([0-9][0-9,]*)/, function (m, p1) { return p1 + fmt(price); });
        } else {
          el.textContent = fmt(price) + ' جنيه';
        }
      });
      document.querySelectorAll('option[data-pk]').forEach(function (op) {
        var price = map[op.getAttribute('data-pk')];
        if (typeof price !== 'number') return;
        var label = op.getAttribute('data-label') || op.textContent.replace(/\s*—.*$/, '');
        op.textContent = label + ' — من ' + fmt(price) + ' جنيه';
      });
    })
    .catch(function () { /* القيم الثابتة هي الاحتياطي */ });
})();
