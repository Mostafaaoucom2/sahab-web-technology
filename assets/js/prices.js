/* أسعار حيّة: الصفحة بتعرض القيم الثابتة أولاً (SSR)، وبعدها بتحدّثها من /api/pricebook.
   لو النداء فشل أو اتأخر، القيم الثابتة تفضل زي ما هي. */
(function () {
  var fmt = function (n) {
    return Number(n).toLocaleString('en-US').replace(/,/g, '٬').replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  };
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
        // بنعدّل أول عقدة نص بس — لو مسحنا كل النص، عنصر <small> اللي فيه المدة بيضيع ويلزق في السعر
        var node = null, kids = el.childNodes;
        for (var i = 0; i < kids.length; i++) { if (kids[i].nodeType === 3 && kids[i].nodeValue.trim()) { node = kids[i]; break; } }
        var txt = node ? node.nodeValue : el.textContent;
        var setTxt = function (v) { if (node) node.nodeValue = v; else el.textContent = v; };
        if (mode === 'from') {
          // "من 5,000 إلى 6,500" → يغيّر الرقم اللي بعد «من»
          setTxt(txt.replace(/(من\s*)([0-9][0-9,]*)/, function (m, p1) { return p1 + fmt(price); }));
        } else if (mode === 'to') {
          setTxt(txt.replace(/(إلى\s*)([0-9][0-9,]*)/, function (m, p1) { return p1 + fmt(price); }));
        } else {
          setTxt(fmt(price) + ' جنيه');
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
