/* محتوى الموقع من اللوحة: شريط إعلان + وضع صيانة + لينكات تواصل */
(function(){
  function el(tag, cls, html){ var e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
  function bar(text){
    var b=el('div','site-announce');
    b.setAttribute('role','status');
    b.textContent=text;
    document.body.insertBefore(b, document.body.firstChild);
    document.body.classList.add('has-announce');
    var h=b.offsetHeight;
    document.documentElement.style.setProperty('--announce-h', h+'px');
    var hd=document.getElementById('header');
    if(hd) hd.style.top=h+'px';
    window.addEventListener('resize',function(){
      var nh=b.offsetHeight;
      document.documentElement.style.setProperty('--announce-h', nh+'px');
      if(hd) hd.style.top=nh+'px';
    });
  }
  function maintenance(msg){
    var o=el('div','site-maint');
    o.innerHTML='<div class="site-maint__box"><h2>الموقع تحت الصيانة</h2><p></p></div>';
    o.querySelector('p').textContent=msg||'بنحدّث الموقع وراجعين حالًا.';
    document.body.appendChild(o);
  }
  fetch('/api/content', {cache:'no-store'})
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(d){
      var c=(d&&d.items)||{};
      if(c.announce_on==='1' && c.announce_text) bar(c.announce_text);
      if(c.maintenance_on==='1') maintenance(c.maintenance_msg);
      if(c.contact_phone){ document.querySelectorAll('[data-contact="phone"]').forEach(function(a){ a.textContent=c.contact_phone; a.href='tel:'+c.contact_phone.replace(/\s/g,''); }); }
      if(c.contact_whatsapp){ document.querySelectorAll('[data-contact="whatsapp"]').forEach(function(a){ a.href='https://wa.me/'+c.contact_whatsapp.replace(/[^0-9]/g,''); }); }
      if(c.contact_email){ document.querySelectorAll('[data-contact="email"]').forEach(function(a){ a.textContent=c.contact_email; a.href='mailto:'+c.contact_email; }); }
      var socials={facebook:c.social_facebook,instagram:c.social_instagram,tiktok:c.social_tiktok};
      Object.keys(socials).forEach(function(k){ if(socials[k]) document.querySelectorAll('[data-contact="'+k+'"]').forEach(function(a){ a.href=socials[k]; }); });
    })
    .catch(function(){});
  // صور الهيرو من اللوحة
  fetch('/api/content',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    var c=(d&&d.items)||{};
    if(c.hero_image){
      document.querySelectorAll('[data-hero]').forEach(function(img){ img.src=c.hero_image; img.removeAttribute('srcset'); });
    }
    if(c.hero_image_mobile){
      document.querySelectorAll('[data-hero="mobile"]').forEach(function(img){ img.src=c.hero_image_mobile; img.removeAttribute('srcset'); });
    }
  }).catch(function(){});
  // آراء العملاء
  var revBox=document.getElementById('reviewsList');
  if(revBox){
    fetch('/api/items?kind=testimonial',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
      var items=(d&&d.items)||[];
      var sec=document.getElementById('reviews');
      if(!items.length){ if(sec) sec.hidden=true; return; }
      if(sec) sec.hidden=false;
      items.forEach(function(it){
        var card=el('article','review-card');
        var q=el('p','review-card__text'); q.textContent='«'+(it.body||'')+'»'; card.appendChild(q);
        var who=el('div','review-card__who');
        var nm=el('strong'); nm.textContent=it.title||''; who.appendChild(nm);
        if(it.meta){ var role=el('span'); role.textContent=' · '+it.meta; who.appendChild(role); }
        card.appendChild(who); revBox.appendChild(card);
      });
    }).catch(function(){});
  }
  // نشرة بريدية في الفوتر
  var nl=document.getElementById('newsletterForm');
  if(nl){
    nl.addEventListener('submit',function(e){
      e.preventDefault();
      var inp=nl.querySelector('input[type=email]'); var msg=nl.querySelector('.nl-msg');
      fetch('/api/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:inp.value,source:'footer'})})
        .then(function(r){return r.json();}).then(function(d){
          if(d&&d.ok){ msg.textContent='اتسجلت، شكرًا!'; inp.value=''; }
          else msg.textContent='اكتب إيميل صحيح.';
        }).catch(function(){ msg.textContent='مش قادرين نسجّل دلوقتي.'; });
    });
  }
  // إشعار منبثق
  fetch('/api/content',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    var c=(d&&d.items)||{};
    if(c.popup_on!=='1'||!c.popup_text) return;
    if(sessionStorage.getItem('sahab_popup')==='1') return;
    sessionStorage.setItem('sahab_popup','1');
    var code=(c.popup_text.match(/[A-Z]{2,}[0-9]+[A-Z0-9]*/)||[''])[0];
    setTimeout(function(){
    var o=el('div','site-popup');
    o.style.cssText='position:fixed;inset:0;z-index:9998;background:rgba(6,8,16,.62);display:flex;align-items:center;justify-content:center;padding:20px';
    var box=el('div','site-popup__box');
    box.style.cssText='position:relative;max-width:420px;width:100%;background:#15151f;border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:26px 22px;color:#eee;text-align:center;font-size:1rem;line-height:1.9;box-shadow:0 30px 60px -20px #000';
    var p=el('p'); p.style.cssText='margin:0 0 16px'; p.setAttribute('dir','rtl');
    if(code){ var parts=c.popup_text.split(code); p.appendChild(document.createTextNode(parts[0]));
      var bd=document.createElement('bdi'); bd.style.cssText='font-weight:700;letter-spacing:.5px'; bd.textContent=code; p.appendChild(bd);
      p.appendChild(document.createTextNode(parts.slice(1).join(code))); }
    else { p.textContent=c.popup_text; }
    box.appendChild(p);
    var go=el('a','btn btn--primary'); go.textContent=code?'استخدم الكود واطلب':'اطلب الآن';
    go.setAttribute('href','/order'+(code?'?coupon='+encodeURIComponent(code):''));
    go.style.cssText='display:inline-block;text-decoration:none;padding:12px 26px;border-radius:999px;background:#f5c451;color:#101018;font-weight:700';
    box.appendChild(go);
    var b=el('button','site-popup__x','×'); b.setAttribute('aria-label','إغلاق');
    b.style.cssText='position:absolute;top:6px;inset-inline-end:10px;background:transparent;border:0;color:#bbb;font-size:1.6rem;cursor:pointer;line-height:1';
    box.appendChild(b);
    o.appendChild(box); document.body.appendChild(o);
    b.addEventListener('click',function(){ o.remove(); });
    o.addEventListener('click',function(e){ if(e.target===o) o.remove(); });
    },2600);
  }).catch(function(){});
  // SEO لكل صفحة
  fetch('/api/content',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    var c=(d&&d.items)||{};
    var path=location.pathname.replace(/\/$/,'')||'/';
    var map={'/':'home','/services':'services','/pricing':'pricing','/order':'order'};
    var k=map[path]; if(!k) return;
    var t=c['seo_'+k+'_title'], ds=c['seo_'+k+'_desc'];
    if(t) document.title=t;
    if(ds){
      var m=document.querySelector('meta[name="description"]');
      if(!m){ m=document.createElement('meta'); m.setAttribute('name','description'); document.head.appendChild(m); }
      m.setAttribute('content',ds);
    }
    if(t){ var og=document.querySelector('meta[property="og:title"]'); if(og) og.setAttribute('content',t); }
    if(ds){ var ogd=document.querySelector('meta[property="og:description"]'); if(ogd) ogd.setAttribute('content',ds); }
  }).catch(function(){});
  // أعمال إضافية من اللوحة على صفحة /portfolio
  var workGrid=document.getElementById('workGrid');
  if(workGrid){
    fetch('/api/items?kind=portfolio',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
      ((d&&d.items)||[]).forEach(function(it){
        var art=el('article','work-card');
        if(it.image_url){
          var media=el('div','work-card__media');
          var img=document.createElement('img'); img.src=it.image_url; img.alt=it.title||''; img.loading='lazy'; img.decoding='async';
          media.appendChild(img); art.appendChild(media);
        }
        var body=el('div','work-card__body');
        var h3=el('h3'); h3.textContent=it.title||''; body.appendChild(h3);
        if(it.body){ var pp=el('p'); pp.textContent=it.body; body.appendChild(pp); }
        if(it.meta){ var a=el('a','work-card__link'); a.href=it.meta; a.target='_blank'; a.rel='noopener'; a.textContent='شوف الشغل'; body.appendChild(a); }
        art.appendChild(body);
        workGrid.appendChild(art);
      });
    }).catch(function(){});
  }
  // أسئلة شائعة إضافية من اللوحة
  var faqBox=document.querySelector('#faq .faq');
  if(faqBox){
    fetch('/api/items?kind=faq',{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){
      ((d&&d.items)||[]).forEach(function(it){
        var det=el('details','acc');
        var sum=el('summary');
        var h3=el('h3'); h3.textContent=it.title||''; sum.appendChild(h3);
        sum.appendChild(el('span','ic','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'));
        det.appendChild(sum);
        var body=el('div','acc__body'); body.textContent=it.body||''; det.appendChild(body);
        faqBox.appendChild(det);
      });
    }).catch(function(){});
  }
})();

  // تسجيل الزيارة (بما فيها UTM) — بس بعد ما الزائر يوافق على «تمام» في إشعار الكوكيز.
  // مفيش أي طلب بيتشحن قبل كده، و«الضروري بس» معناه مفيش تتبع.
  (function(){
    var KEY='sah_consent_v1';
    function choice(){
      try{ var v=JSON.parse(localStorage.getItem(KEY)||'null'); return v&&v.choice?v.choice:''; }catch(e){ return ''; }
    }
    function send(){
      if(choice()!=='all') return;
      try{
        var q=new URLSearchParams(location.search);
        var body={path:location.pathname,ref:document.referrer||'',
          utm_source:q.get('utm_source')||'',utm_medium:q.get('utm_medium')||'',utm_campaign:q.get('utm_campaign')||''};
        var payload=JSON.stringify(body);
        if(navigator.sendBeacon){ navigator.sendBeacon('/api/track', new Blob([payload],{type:'application/json'})); }
        else { fetch('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:payload,keepalive:true}).catch(function(){}); }
      }catch(e){}
    }
    send(); // لو وافق قبل كده في نفس المتصفح
    document.addEventListener('click',function(e){
      var b=e.target.closest('[data-consent]');
      if(b && b.getAttribute('data-consent')==='all') setTimeout(send,0);
    });
  })();
