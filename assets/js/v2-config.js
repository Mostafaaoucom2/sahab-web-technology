/* إعدادات صفحات v2 (staging) — نفس بيانات الإضافات بتاعة الموقع الحقيقي. */
window.SAHAB_ADDONS=(window.SAHAB_PRICES||{}).addons||{};
/* بيانات التحويل: تجريبية للمعاينة. بتتبدل من هنا بس. */
window.SAHAB_PAY={demo:false,viaWhatsapp:true,instapay:"",vodafone:"",holder:""};

/* باقات سحاب (المعتمدة من صاحب المشروع 19/12/2026) + إضافات مشتركة + تسليم مستعجل */
window.SAHAB_PACKAGES={
  "pkg-starter":{"slug":"pkg-starter","name":"باقة البداية","price":null,"tag":"صفحة هبوط",
    "desc":"صفحة واحدة بتحوّل الزائر لعميل: عرض الخدمة، أعمالك، وزرار تواصل. مناسبة للبداية السريعة.",
    "includes":["صفحة هبوط واحدة بتصميم مخصوص","كتابة المحتوى الأساسي","فورم تواصل/واتساب","ربط الدومين والاستضافة","تحسين سرعة وSEO أساسي"]},
  "pkg-growth":{"slug":"pkg-growth","name":"باقة النمو","price":null,"tag":"موقع 5 صفحات",
    "desc":"موقع كامل 5 صفحات: الرئيسية، خدماتك، أعمالك، عن الشركة، تواصل. الشكل اللي بيبني ثقة ويجيب طلبات.",
    "includes":["موقع 5 صفحات بتصميم مخصوص","كتابة محتوى الصفحات","معرض أعمال","فورم تواصل + واتساب","ربط الدومين والاستضافة","تحسين سرعة وSEO"]},
  "pkg-pro":{"slug":"pkg-pro","name":"باقة متقدم","price":null,"tag":"موقع متكامل",
    "desc":"موقع أكبر بإمكانيات بيع: صفحات أكتر، لوحة تحكم، وتكاملات جاهزة (دفع/شحن) حسب شغلك.",
    "includes":["موقع لحد 8 صفحات","لوحة تحكم لإدارة المحتوى","تكامل دفع أو شحن (حسب النشاط)","كتابة المحتوى","تحسين سرعة وSEO","دعم 30 يوم بعد التسليم"]}
};
/* الأسعار بتتجاب من ملف مولّد من data/promises.json — ممنوع رقم مكتوب هنا */
(function(){var S=window.SAHAB_PRICES||{};var Pk=S.packages||{};
 for(var k in window.SAHAB_PACKAGES){var x=Pk[k];if(x)window.SAHAB_PACKAGES[k].price=x.value;}})();

window.SAHAB_PKG_ADDONS=(window.SAHAB_PRICES||{}).pkgAddons||[];
window.SAHAB_URGENT=(window.SAHAB_PRICES||{}).urgent||{};
