/* موافقة الكوكيز — إشعار مرة واحدة، والاختيار بيتخزن محليًا. مفيش كوكيز تتبع أصلًا،
   فالإشعار بيوثّق الاختيار ويوصّل لسياسة الخصوصية وإمكانية تغيير الاختيار. */
(function () {
  var KEY = 'sah_consent_v1';
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  var box = null;

  function build() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'consent';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'إشعار الكوكيز');
    box.innerHTML =
      '<p class="consent__txt">بنستخدم تخزين محلي ضروري بس (الوضع الفاتح/الغامق، ولغة الواجهة) — من غير أي كوكيز. ' +
      'لو دوست «تمام» بنسجل كمان زيارة مجهولة (الصفحة ومصدر الوصول) عشان نعرف إيه اللي بيفيد. مفيش إعلانات ولا بيع بيانات. ' +
      'التفاصيل في <a href="/privacy#cookies">سياسة الخصوصية</a>.</p>' +
      '<div class="consent__actions">' +
      '<button type="button" class="btn btn--primary btn--sm" data-consent="all">تمام</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" data-consent="necessary">الضروري بس</button>' +
      '</div>';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-consent]');
      if (!b) return;
      try { localStorage.setItem(KEY, JSON.stringify({ v: 1, choice: b.getAttribute('data-consent'), at: new Date().toISOString() })); } catch (err) {}
      hide();
    });
    return box;
  }
  function hide() { if (box) { box.classList.add('is-hidden'); setTimeout(function () { box.remove(); box = null; }, 250); } }
  function show() { build().classList.remove('is-hidden'); }

  // رابط «إعدادات الكوكيز» في أي صفحة
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-consent-open]');
    if (!t) return;
    e.preventDefault();
    try { localStorage.removeItem(KEY); } catch (err) {}
    show();
  });

  if (!saved) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
    else show();
  }
})();
