/* حساب السعر: باقة + إضافات + تسليم مستعجل (+30%) — مستخدم في الحاسبة وصفحة الطلب و«اطلب في دقيقة» */
(function(){
  var P=window.SAHAB_PACKAGES||{}, A=window.SAHAB_PKG_ADDONS||[], U=window.SAHAB_URGENT||{pct:0.3,normalDays:5,urgentDays:3};
  function isPkg(slug){return !!P[slug]}
  function addonsFor(slug){return isPkg(slug)?A:null}
  function money(n){return Number(n||0).toLocaleString('en-US')}
  function quote(o){
    var base=Number(o&&o.base||0);
    var add=(o&&o.addons||[]).reduce(function(s,a){return s+Number(a.price||0)},0);
    var sub=base+add;
    var fee=o&&o.urgent?Math.round(sub*U.pct):0;
    return {base:base,addons:add,subtotal:sub,urgentFee:fee,urgentPct:Math.round(U.pct*100),total:sub+fee,
            days:o&&o.urgent?U.urgentDays:U.normalDays,
            deadline:(o&&o.urgent?'تسليم مستعجل — ':'تسليم عادي — ')+(o&&o.urgent?U.urgentDays:U.normalDays)+' أيام'};
  }
  function pick(o){
    var bp=o&&o.budget||'', goal=o&&o.goal||'', biz=o&&o.biz||'';
    var s={};
    ['pkg-starter','pkg-growth','pkg-pro'].forEach(function(k){s[k]=0});
    if(bp==='low') s['pkg-starter']+=3; else if(bp==='mid') s['pkg-growth']+=3; else if(bp==='high') s['pkg-pro']+=3;
    if(goal==='sell'){s['pkg-growth']+=1;s['pkg-pro']+=1}
    if(goal==='leads'){s['pkg-starter']+=1;s['pkg-growth']+=1}
    if(goal==='trust'){s['pkg-growth']+=1;s['pkg-pro']+=1}
    if(biz==='store'){s['pkg-growth']+=1;s['pkg-pro']+=1}
    if(biz==='company'){s['pkg-pro']+=2}
    if(biz==='personal'){s['pkg-starter']+=1}
    var best='pkg-starter';
    ['pkg-starter','pkg-growth','pkg-pro'].forEach(function(k){if(s[k]>s[best])best=k});
    return best;
  }
  window.SAHAB_PRICING={isPkg:isPkg,addonsFor:addonsFor,money:money,quote:quote,pick:pick,urgent:U};
})();
