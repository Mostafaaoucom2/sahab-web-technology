/* =======================================================================
   بيانات البروتوتايب — تبديلها من هنا وبس (مكان واحد)
   ======================================================================= */
// placeholder — replace with real numbers
var STATS = [
  { value: '+١٢٠', label: 'مشروع منفّذ' },
  { value: '+٩٥',  label: 'عميل' },
  { value: '٩٨٪',  label: 'رضا العملاء' },
  { value: '٣٢',   label: 'خدمة بسعر معلن' }   /* 32 خدمة = رقم حقيقي من الموقع */
];

// placeholder — replace with real client reviews
// placeholder — replace with real client reviews when they exist (kept per the user's decision)
var TESTIMONIALS = [
  { quote: 'السعر بيتقال قبل الشغل، ومفيش مبلغ بيتضاف من غير موافقتك.', name: 'سعر معلن', role: 'من شروط الشغل', initials: '01' },
  { quote: 'اتفاقية تنفيذ بتتوقع من الطرفين قبل أول خطوة في الشغل.', name: 'اتفاقية مكتوبة', role: 'من شروط الشغل', initials: '02' },
  { quote: 'ضمان 30 يوم على عيوب الشغل، وأول تعديل مجاني.', name: 'ضمان وتعديل', role: 'من شروط الشغل', initials: '03' }
];
;
(function(){
  var h=document.getElementById('header');
  var onScroll=function(){ if(!h) return; h.classList.toggle('is-stuck', window.scrollY>8); };
  onScroll(); window.addEventListener('scroll',onScroll,{passive:true});

  var navLinks=[].slice.call(document.querySelectorAll('.nav a'));
  var secs=navLinks.map(function(a){var h=a.getAttribute('href');if(!h||h.charAt(0)!=='#'||h.length<2)return null;try{return document.querySelector(h);}catch(e){return null;}});
  var spy=function(){
    var y=window.scrollY+150, cur=0;
    secs.forEach(function(sec,i){ if(sec && sec.offsetTop<=y) cur=i; });
    navLinks.forEach(function(a,i){ a.classList.toggle('is-active', i===cur); });
  };
  if(secs.some(Boolean)){ window.addEventListener('scroll',spy,{passive:true}); spy(); }
  else { navLinks.forEach(function(a){ a.classList.remove('is-active'); }); }

  var burger=document.getElementById('burger'), nav=document.getElementById('nav');
  if(burger&&nav){
    burger.addEventListener('click',function(){
      var open=nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded',open?'true':'false');
    });
    nav.addEventListener('click',function(e){
      if(e.target.tagName==='A'){nav.classList.remove('is-open');burger.setAttribute('aria-expanded','false');}
    });
  }

  var items=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target);} });
    },{rootMargin:'0px 0px -8% 0px',threshold:.08});
    items.forEach(function(el){io.observe(el);});
  } else { items.forEach(function(el){el.classList.add('in');}); }

  var form=document.getElementById('briefForm');
  if(form){
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var g=function(id){return (document.getElementById(id).value||'').trim();};
      var name=g('f-name'), phone=g('f-phone'), email=g('f-email'), details=g('f-details');
      var st=document.getElementById('formStatus'), bad=[];
      var setErr=function(id,on){
        var el=document.getElementById('err-'+id); if(el) el.hidden=!on;
        var inp=document.getElementById('f-'+id); if(inp) inp.setAttribute('aria-invalid',on?'true':'false');
        if(on) bad.push(id);
      };
      var digits=phone.replace(/[\s\-()]/g,'').replace(/^\+?20/,'0').replace(/^0020/,'0');
      setErr('name', !name);
      setErr('phone', !/^01[0125][0-9]{8}$/.test(digits));
      setErr('details', details.length<10);
      if(bad.length){
        st.textContent='ناقص '+bad.length+' خانة فوق.';
        var first=document.getElementById('f-'+bad[0]); if(first) first.focus();
        return;
      }
      var msg='السلام عليكم سحاب\nعايز أبدأ مشروع.\nالاسم: '+name+'\nواتساب: '+digits+(email?'\nالإيميل: '+email:'')+'\nالتفاصيل: '+details;
      var url='https://wa.me/201101329027?text='+encodeURIComponent(msg);
      var fb=document.getElementById('waFallback'); if(fb) fb.href=url;
      st.textContent='فاتح واتساب برسالتك. ابعت الرسالة هناك ونرد عليك في نفس اليوم.';
      window.open(url,'_blank','noopener');
    });
  }
  /* ---- الأرقام: مصدر واحد = STATS ---- */
  if (typeof STATS !== 'undefined') {
    var setStat = function (sel, key) {
      document.querySelectorAll(sel).forEach(function (el) {
        var i = parseInt(el.getAttribute(key), 10);
        if (STATS[i]) el.textContent = STATS[i][key === 'data-stat' ? 'value' : 'label'];
      });
    };
    setStat('[data-stat]', 'data-stat');
    setStat('[data-stat-label]', 'data-stat-label');
  }

  /* ---- فلتر الأعمال ---- */
  var grid = document.getElementById('workGrid');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.fchip'));
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var f = chip.getAttribute('data-filter');
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      Array.prototype.forEach.call(grid.querySelectorAll('.work-card'), function (card) {
        var show = f === 'all' || card.getAttribute('data-cat') === f;
        card.hidden = !show;
      });
    });
  });

  /* ---- كاروسيل التقييمات ---- */
  var track = document.getElementById('tstTrack');
  if (track && typeof TESTIMONIALS !== 'undefined' && TESTIMONIALS.length) {
    var star = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
    track.innerHTML = TESTIMONIALS.map(function (t) {
      return '<article class="tst__slide">' +
        '<div class="tst__stars" aria-label="مبدأ من شروط الشغل">' + star + star + star + '</div>' +
        '<p class="tst__quote">' + t.quote + '</p>' +
        '<div class="tst__who"><span class="tst__ava">' + (t.initials || '؟') + '</span>' +
        '<div><b>' + t.name + '</b><span>' + t.role + '</span></div></div>' +
        '</article>';
    }).join('');

    track.setAttribute('role','region');
    track.setAttribute('aria-roledescription','carousel');
    track.setAttribute('aria-live','polite');
    var slides = track.children.length, idx = 0;
    var dots = document.getElementById('tstDots');
    dots.innerHTML = '';
    for (var d = 0; d < slides; d++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tst__dot';
      b.setAttribute('aria-label', 'التقييم رقم ' + (d + 1));
      b.setAttribute('aria-current', d === 0 ? 'true' : 'false');
      (function (n) { b.addEventListener('click', function () { go(n); }); })(d);
      dots.appendChild(b);
    }
    function go(n) {
      idx = (n + slides) % slides;
      track.style.transform = 'translateX(' + (idx * 100) + '%)';
      Array.prototype.forEach.call(dots.children, function (dot, i) {
        dot.setAttribute('aria-current', i === idx ? 'true' : 'false');
      });
    }
    document.getElementById('tstNext').addEventListener('click', function () { go(idx + 1); });
    document.getElementById('tstPrev').addEventListener('click', function () { go(idx - 1); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { go(idx + 1); }
      if (e.key === 'ArrowRight') { go(idx - 1); }
    });
    var sx = null;
    track.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) { go(dx > 0 ? idx + 1 : idx - 1); }
      sx = null;
    });
  }

})();
;
(function(){
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small  = window.matchMedia('(max-width:760px)').matches;
  var hover  = window.matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* --- stagger 60ms --- */
  document.querySelectorAll('.cards,.steps,.plans,.faq__list,.stats__box').forEach(function(g){
    Array.prototype.forEach.call(g.children, function(c,i){ c.style.setProperty('--d',(i*60)+'ms'); });
  });

  /* --- counters --- */
  function countTo(el, final, dur){
    var m = String(final).match(/^(\D*)(\d[\d,]*)(\D*)$/);
    if(!m){ return; }
    var pre=m[1], num=parseInt(m[2].replace(/,/g,''),10), post=m[3], t0=null;
    function tick(ts){
      if(!t0) t0=ts;
      var p=Math.min(1,(ts-t0)/dur), e=1-Math.pow(1-p,3);
      el.textContent = pre + Math.round(num*e) + post;
      if(p<1) requestAnimationFrame(tick); else el.textContent = final;
    }
    requestAnimationFrame(tick);
  }
  var box=document.getElementById('statsBox');
  if(box && 'IntersectionObserver' in window){
    var done=false;
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(e.isIntersecting && !done){
          done=true;
          Array.prototype.forEach.call(box.querySelectorAll('.stat__n'), function(el){
            if(reduce){ return; }
            countTo(el, el.textContent.trim(), 1500);
          });
          io.disconnect();
        }
      });
    },{threshold:.35});
    io.observe(box);
  }

  /* --- hero 3D tilt (desktop only) --- */
  var mock=document.querySelector('.mock');
  if(mock && !reduce && !small && hover){
    var lap=mock.querySelector('.laptop'), ph=mock.querySelector('.phone'), bg=mock.querySelector('.hero__badgewrap');
    var raf=null, tx=0, ty=0;
    var apply=function(){
      raf=null;
      if(lap) lap.style.transform='rotateY('+(tx*7).toFixed(2)+'deg) rotateX('+(-ty*5).toFixed(2)+'deg)';
      if(ph)  ph.style.transform ='rotateY('+(tx*11).toFixed(2)+'deg) rotateX('+(-ty*7).toFixed(2)+'deg)';
      if(bg)  bg.style.transform ='translate3d('+(tx*16).toFixed(1)+'px,'+(ty*10).toFixed(1)+'px,0)';
    };
    mock.addEventListener('pointermove',function(e){
      var r=mock.getBoundingClientRect();
      tx=(e.clientX-r.left)/r.width-.5; ty=(e.clientY-r.top)/r.height-.5;
      if(!raf) raf=requestAnimationFrame(apply);
    });
    mock.addEventListener('pointerleave',function(){
      if(lap) lap.style.transform=''; if(ph) ph.style.transform=''; if(bg) bg.style.transform='';
    });
  }

  /* --- service card spotlight --- */
  if(!reduce && !small && hover){
    document.querySelectorAll('.card,.plan').forEach(function(c){
      c.addEventListener('pointermove',function(e){
        var r=c.getBoundingClientRect();
        c.style.setProperty('--mx',(e.clientX-r.left)+'px');
        c.style.setProperty('--my',(e.clientY-r.top)+'px');
      });
    });
  }

  /* --- back to top --- */
  var toTop=document.getElementById('toTop');
  if(toTop){
    var show=function(){ toTop.classList.toggle('is-on', window.scrollY>600); };
    window.addEventListener('scroll',show,{passive:true}); show();
    toTop.addEventListener('click',function(){
      window.scrollTo({top:0, behavior: reduce ? 'auto' : 'smooth'});
    });
  }
})();
;
(function(){
  var burger=document.getElementById('burger'), nav=document.getElementById('nav');
  if(burger && nav){
    var scrim=document.createElement('div'); scrim.className='nav-scrim'; scrim.hidden=true;
    document.body.appendChild(scrim);
    var setOpen=function(open){
      nav.classList.toggle('is-open',open);
      burger.setAttribute('aria-expanded',open?'true':'false');
      document.body.classList.toggle('nav-open',open);
      scrim.hidden=!open;
    };
    burger.addEventListener('click',function(){ setOpen(!nav.classList.contains('is-open')); });
    scrim.addEventListener('click',function(){ setOpen(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') setOpen(false); });
    nav.addEventListener('click',function(e){ if(e.target.tagName==='A') setOpen(false); });
  }
  var track=document.getElementById('tstTrack');
  if(track){
    var box=track.closest('.tst');
    if(box){ box.setAttribute('tabindex','0');
      box.addEventListener('keydown',function(e){
        if(e.key==='ArrowLeft'){ var n=document.getElementById('tstNext'); if(n) n.click(); }
        if(e.key==='ArrowRight'){ var p=document.getElementById('tstPrev'); if(p) p.click(); }
      });
    }
  }
})();


/* شبكة أمان: ممنوع أي محتوى يفضل مخفي للأبد. */
(function(){
  var reveal=function(){
    var els=document.querySelectorAll('.reveal:not(.in)');
    for(var i=0;i<els.length;i++){
      var r=els[i].getBoundingClientRect();
      if(r.top < window.innerHeight*1.15 || r.bottom < 0){ els[i].classList.add('in'); }
    }
  };
  window.__revealSweep=reveal;
  document.addEventListener('DOMContentLoaded',reveal);
  window.addEventListener('load',reveal);
  window.addEventListener('scroll',reveal,{passive:true});
  setTimeout(function(){ reveal(); var all=document.querySelectorAll('.reveal:not(.in)'); for(var i=0;i<all.length;i++){ all[i].classList.add('in'); } },1200);
})();

/* كود الخصم من لينك الإشعار */
document.addEventListener('DOMContentLoaded',function(){
  try{
    var cp=new URLSearchParams(location.search).get('coupon');
    var box=document.getElementById('couponField'), inp=document.getElementById('f-coupon');
    if(box) box.hidden=false;
    if(cp&&inp){ inp.value=cp.slice(0,24); }
  }catch(e){}
});

/* ملخص الطلب في صفحة /order */
document.addEventListener('DOMContentLoaded',function(){
  var sel=document.getElementById('f-service'), dl=document.getElementById('f-deadline');
  var out=document.getElementById('sum-service');
  if(!out) return;
  var prices={};
  var arabic=function(n){ return String(n).replace(/[0-9]/g,function(x){return '٠١٢٣٤٥٦٧٨٩'[+x];}); };
  var money=function(n){ return arabic(Number(n).toLocaleString('en-US').replace(/,/g,'٬')); };
  function upd(){
    if(!sel) return;
    var op=sel.options[sel.selectedIndex];
    var label=(op&&(op.getAttribute('data-label')||op.textContent.split('—')[0])||'').trim();
    var p=prices[sel.value];
    if(!sel.value){ out.textContent='اختار الخدمة'; document.getElementById('sum-price').textContent='—'; document.getElementById('sum-total').textContent='—'; return; }
    out.textContent=label||'—';
    var txt=(typeof p==='number')?money(p)+' جنيه':'بيتحدد في عرض السعر';
    document.getElementById('sum-price').textContent=txt;
    document.getElementById('sum-total').textContent=txt;
    var dv=(dl&&dl.value||'').trim();
    document.getElementById('sum-date').textContent=dv||'مش محدد';
    var has=!!(label||typeof p==='number');
    var body=document.getElementById('sum-body'), hint=document.getElementById('sum-hint');
    if(body) body.hidden=!has;
    if(hint) hint.hidden=has;
  }
  fetch('/api/pricebook',{headers:{'Accept':'application/json'}}).then(function(r){return r.ok?r.json():null;}).then(function(d){
    if(d&&d.ok&&d.services) prices=d.services; upd();
  }).catch(function(){});
  if(sel) sel.addEventListener('change',upd);
  if(dl) dl.addEventListener('input',upd);
  upd();
});

/* اختيار الخدمة من رابط /order?service=slug */
document.addEventListener('DOMContentLoaded',function(){
  try{
    var want=new URLSearchParams(location.search).get('service');
    if(!want) return;
    var sel=document.getElementById('f-service');
    if(!sel) return;
    for(var i=0;i<sel.options.length;i++){
      if(sel.options[i].value===want){ sel.value=want; sel.dispatchEvent(new Event('change',{bubbles:true})); break; }
    }
  }catch(e){}
});
