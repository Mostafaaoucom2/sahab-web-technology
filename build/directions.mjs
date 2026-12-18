// Local-only design directions for the home page below the hero.
// Not part of the build; deploy.py skips every top-level file starting with "_".
import fs from "node:fs";
import path from "node:path";
import { WORK, VIDEOS, HOME_SERVICES } from "./data.mjs";

const ROOT = "/downloads/sahab-site";
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "data/services.json"), "utf8"));
const T = JSON.parse(fs.readFileSync(path.join(ROOT, "data/locales/ar.json"), "utf8"));
const S = DATA.services;
const pick = (slug) => S.find((s) => s.slug === slug);
const feat = HOME_SERVICES.map(pick);
const shot = WORK.filter((w) => w.img);
const price = (s) => (s.priceFrom ? "من " : "") + s.price + " ج.م" + (s.unit || "");
const money = (s) => s.price + (s.unit || "");

// the previews reuse the real site header verbatim (lang switch + light/dark toggle), so nothing is missing vs the live page
const LIVE = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const REAL_HEADER = LIVE.match(/<header class="header"[\s\S]*?<\/header>/)[0];
const THEME_PRE = `<script>try{if(localStorage.getItem("sahab-theme")==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}</script>`;
const THEME_JS = `<script>(function(){var root=document.documentElement;function paint(on){if(on)root.setAttribute("data-theme","light");else root.removeAttribute("data-theme");["themeToggle","themeTogglePanel"].forEach(function(id){var b=document.getElementById(id);if(!b)return;b.setAttribute("aria-pressed",on?"true":"false");});}paint(root.getAttribute("data-theme")==="light");["themeToggle","themeTogglePanel"].forEach(function(id){var b=document.getElementById(id);if(!b)return;b.addEventListener("click",function(){var on=root.getAttribute("data-theme")!=="light";paint(on);try{localStorage.setItem("sahab-theme",on?"light":"dark");}catch(e){}});});})();</script>`;

const head = (title, extra) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${THEME_PRE}
<link rel="stylesheet" href="assets/css/style.css">
<style>${extra}</style></head><body class="dir-body">`;

const nav = REAL_HEADER;

const hero = `<section class="hero"><div class="wrap">
<h1 class="h1">بنبني مواقع<br><span class="accent">بتشتغل</span> وهي واقفة.</h1>
<p class="lead hero__lead">${T.home.lead}</p>
<div class="hero__actions"><a class="btn btn--coral" href="order.html">${T.home.cta1}</a><a class="btn btn--ghost" href="services.html">${T.home.cta2}</a></div>
</div></section>`;

const foot = `<footer class="footer"><div class="wrap"><div class="footer__bottom"><span>© ٢٠٢٦ سحاب ويب تكنولوجي — كل الحقوق محفوظة.</span><span>اتعمل بعناية في مصر</span></div></div></footer>${THEME_JS}</body></html>`;

/* ---------------- direction 1: طبقات — editorial layers ---------------- */
const d1css = `
.dir-body{--gap:clamp(18px,3vw,34px)}
.dir1 .sec{padding:clamp(56px,7vw,110px) 0;position:relative}
.dir1 .sec+.sec{border-top:1px solid rgba(255,255,255,.07)}
.dir1 .head{display:grid;grid-template-columns:auto 1fr;gap:22px;align-items:start;margin-bottom:34px}
.dir1 .num{font-size:12px;font-weight:700;letter-spacing:2px;color:#EE6A4C;padding-top:10px}
.dir1 .head h2{font-size:clamp(1.6rem,3.4vw,2.6rem);line-height:1.25;letter-spacing:-1px}
.dir1 .head p{color:var(--text-2);margin-top:10px;max-width:54ch;font-size:15px}
.dir1 .rows{display:grid;gap:14px}
.dir1 .row{display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center;padding:24px 26px;border-radius:20px;background:linear-gradient(140deg,rgba(255,255,255,.07),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 60px -40px #000;transition:transform .2s,box-shadow .2s}
.dir1 .row:hover{transform:translateY(-3px);box-shadow:0 40px 70px -40px #000}
.dir1 .row h3{font-size:1.15rem;margin-bottom:6px}
.dir1 .row p{color:var(--text-2);font-size:14px;max-width:56ch}
.dir1 .num-big{font-size:clamp(1.6rem,3vw,2.2rem);font-weight:700;letter-spacing:-1.5px;white-space:nowrap}
.dir1 .num-big small{display:block;font-size:11px;font-weight:700;color:var(--text-2);letter-spacing:.4px;text-align:center;margin-top:4px}
.dir1 .split{display:grid;grid-template-columns:1fr 1fr;gap:var(--gap)}
.dir1 .shot{border-radius:22px;overflow:hidden;border:1px solid rgba(255,255,255,.1);background:#0A1626;box-shadow:0 40px 80px -50px #000}
.dir1 .shot img{display:block;width:100%;height:100%;object-fit:cover}
.dir1 .stack{display:grid;gap:16px;align-content:center}
.dir1 .quote{font-size:clamp(1.3rem,2.6vw,1.9rem);line-height:1.5;font-weight:700;letter-spacing:-.6px}
.dir1 .mini{display:flex;gap:10px;flex-wrap:wrap;margin-top:6px}
.dir1 .band2{margin-top:8px;border-radius:26px;padding:clamp(28px,4vw,54px);background:radial-gradient(120% 140% at 100% 0%,rgba(238,106,76,.35),transparent 55%),linear-gradient(160deg,#152A4D,#0A1626);border:1px solid rgba(238,106,76,.35)}
.dir1 .band2 h2{font-size:clamp(1.4rem,3vw,2.2rem);line-height:1.3}
@media (max-width:820px){.dir1 .split{grid-template-columns:1fr}.dir1 .row{grid-template-columns:1fr;gap:12px}.dir1 .head{grid-template-columns:1fr}}
`;

const d1 = head("اتجاه 1 — طبقات", d1css) + `<div class="dir1">` + nav + hero + `
<section class="sec"><div class="wrap">
<div class="head"><span class="num">01 — الخدمات</span><div><h2>${T.home.servicesTitle.replace("{n}", feat.length)}</h2><p>${T.services.lead}</p></div></div>
<div class="rows">${feat.map((s) => `<a class="row" href="services/${s.slug}.html"><div><h3>${s.name}</h3><p>${s.short}</p></div><div class="num-big">${price(s)}<small>${s.delivery}</small></div></a>`).join("")}</div>
</div></section>
<section class="sec"><div class="wrap">
<div class="head"><span class="num">02 — نماذج</span><div><h2>${T.home.workTitle}</h2><p>${T.home.workNote}</p></div></div>
<div class="split"><div class="shot"><img src="assets/img/work/${shot[0].img}" alt=""></div>
<div class="stack"><p class="quote">${WORK[0].title}</p><p class="lead" style="font-size:15px">${WORK[0].text}</p><div class="mini"><span class="chip chip--green">${WORK[0].badgeText}</span><span class="chip">${WORK[1].badgeText}</span></div><a class="btn btn--ghost btn--sm" href="work.html" style="justify-self:start">${T.home.workAll}</a></div></div>
</div></section>
<section class="sec"><div class="wrap">
<div class="head"><span class="num">03 — فيديو</span><div><h2>${T.home.videosTitle}</h2><p>${T.videos.lead}</p></div></div>
<div class="split" style="grid-template-columns:repeat(3,1fr)">${VIDEOS.map((v) => `<div class="shot"><img src="assets/video/${v.poster}" alt=""></div>`).join("")}</div>
<div class="band2" style="margin-top:26px"><h2>${T.home.offerTitle}</h2><p class="lead" style="margin-top:10px">${T.home.offerText}</p><a class="btn btn--coral" href="https://wa.me/201101329027" style="margin-top:18px">${T.home.offerCta}</a></div>
</div></section>` + foot;

/* ---------------- direction 2: بينتو — bento grid ---------------- */
const d2css = `
.dir2 .sec{padding:clamp(48px,6vw,88px) 0}
.dir2 .bento{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.dir2 .cell{border-radius:22px;padding:22px;background:linear-gradient(150deg,rgba(255,255,255,.09),rgba(255,255,255,.035));border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 30px 60px -45px #000;display:flex;flex-direction:column;justify-content:space-between;min-height:170px;transition:transform .18s,border-color .18s}
.dir2 .cell:hover{transform:translateY(-3px);border-color:rgba(238,106,76,.5)}
.dir2 .big{grid-column:span 2;grid-row:span 2;min-height:auto;background:linear-gradient(150deg,#203A66,#0B1829);border-color:rgba(238,106,76,.35)}
.dir2 .wide{grid-column:span 2}
.dir2 .tall{grid-row:span 2}
.dir2 .cell h3{font-size:1.05rem;line-height:1.4}
.dir2 .cell p{color:var(--text-2);font-size:13.5px;margin-top:8px}
.dir2 .pr{font-size:1.35rem;font-weight:700;letter-spacing:-.6px;margin-top:14px;white-space:nowrap}
.dir2 .pr small{font-size:11px;font-weight:700;color:var(--text-2);display:block;letter-spacing:.4px;margin-top:4px}
.dir2 .workrow{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.dir2 .wcard{border-radius:22px;overflow:hidden;border:1px solid rgba(255,255,255,.12);background:linear-gradient(150deg,rgba(255,255,255,.07),rgba(255,255,255,.03));box-shadow:0 34px 70px -50px #000;display:flex;flex-direction:column}
.dir2 .wcard img{display:block;width:100%;height:210px;object-fit:cover}
.dir2 .wcard .b{padding:18px}
.dir2 .wcard h3{font-size:1rem}
.dir2 .wcard p{color:var(--text-2);font-size:13px;margin-top:6px}
@media (max-width:900px){.dir2 .workrow{grid-template-columns:1fr}}
.dir2 .stat{display:grid;place-items:center;text-align:center;background:linear-gradient(160deg,#FFFDF8,#F0E5D1);color:#0E1E36;border:0}
.dir2 .stat b{font-size:clamp(2.4rem,5vw,3.4rem);letter-spacing:-2px;line-height:1}
.dir2 .stat span{font-size:12px;font-weight:700;color:#4A5670;margin-top:6px}
.dir2 .mark{display:grid;place-items:center;background:linear-gradient(150deg,#16294A,#0A1626)}
.dir2 .mark .ring{width:96px;height:96px;border-radius:50%;background:linear-gradient(150deg,#EDEFF2,#B9C1CC 45%,#F6F7F9 70%,#AEB7C3);display:grid;place-items:center;box-shadow:inset 0 0 0 6px rgba(255,255,255,.42),0 20px 36px -16px #000}
.dir2 .mark .ring b{font-size:44px;color:#0E1E36}
.dir2 .img{border-radius:18px;overflow:hidden;margin-top:14px}
.dir2 .img img{display:block;width:100%;height:100%;object-fit:cover}
.dir2 h2.bh{font-size:clamp(1.4rem,2.8vw,2rem);letter-spacing:-.8px;margin-bottom:20px}
@media (max-width:900px){.dir2 .bento{grid-template-columns:repeat(2,1fr)}.dir2 .big,.dir2 .wide{grid-column:span 2}}
`;

const d2 = head("اتجاه 2 — بينتو", d2css) + `<div class="dir2">` + nav + hero + `
<section class="sec"><div class="wrap">
<h2 class="bh">${T.home.servicesTitle.replace("{n}", feat.length)}</h2>
<div class="bento">
<div class="cell big"><div><h3 style="font-size:1.3rem">${feat[0].name}</h3><p>${feat[0].short}</p></div><div><div class="pr">${price(feat[0])}<small>${feat[0].delivery}</small></div><a class="btn btn--ghost btn--sm" href="services/${feat[0].slug}.html" style="align-self:flex-start;margin-top:14px">التفاصيل</a></div></div>
<div class="cell"><h3>${feat[1].name}</h3><div class="pr">${price(feat[1])}<small>${feat[1].delivery}</small></div></div>
<div class="cell"><h3>${feat[2].name}</h3><div class="pr">${price(feat[2])}<small>${feat[2].delivery}</small></div></div>
<div class="cell stat"><b>18</b><span>${T.home.stat1}</span></div>
<div class="cell mark"><div class="ring"><b>S</b></div></div>
<div class="cell wide"><h3>${feat[3].name}</h3><p>${feat[3].short}</p><div class="pr">${price(feat[3])}<small>${feat[3].delivery}</small></div></div>
<div class="cell"><h3>${T.home.stat2}</h3><p>${T.home.stat2Note}</p></div>
<div class="cell"><h3>${feat[4].name}</h3><div class="pr">${price(feat[4])}<small>${feat[4].delivery}</small></div></div>
</div></div></section>
<section class="sec"><div class="wrap">
<h2 class="bh">${T.home.workTitle}</h2>
<div class="workrow">${[WORK[0], WORK[2], WORK[5]].map((wk, i) => `<div class="wcard"><img src="assets/img/work/${shot[i].img}" alt=""><div class="b"><h3>${wk.title}</h3><p>${wk.text}</p><span class="chip ${wk.badge === "demo" ? "chip--coral" : "chip--green"}" style="margin-top:12px">${wk.badgeText}</span></div></div>`).join("")}</div>
</div></section>
<section class="sec"><div class="wrap"><h2 class="bh">${T.home.videosTitle}</h2>
<div class="bento" style="grid-template-columns:repeat(3,1fr)">${VIDEOS.map((v) => `<div class="cell" style="padding:0;overflow:hidden"><div class="img" style="margin:0;height:100%"><img src="assets/video/${v.poster}" alt=""></div></div>`).join("")}</div>
</div></section>` + foot;

/* ---------------- direction 3: سينمائي — editorial list ---------------- */
const d3css = `
.dir3 .sec{padding:clamp(50px,6vw,96px) 0}
.dir3 .kicker-row{display:flex;align-items:center;gap:14px;margin-bottom:26px}
.dir3 .kicker-row i{flex:1;height:1px;background:linear-gradient(to left,rgba(238,106,76,.6),transparent)}
.dir3 h2{font-size:clamp(1.5rem,3.2vw,2.3rem);letter-spacing:-1px;line-height:1.3}
.dir3 .list{border-top:1px solid rgba(255,255,255,.12)}
.dir3 .li{display:grid;grid-template-columns:auto 1fr auto auto;gap:22px;align-items:center;padding:20px 4px;border-bottom:1px solid rgba(255,255,255,.12);transition:background .18s,padding .18s}
.dir3 .li:hover{background:rgba(255,255,255,.04);padding-inline:16px}
.dir3 .li .n{font-size:11px;font-weight:700;color:#EE6A4C;letter-spacing:1px;width:26px}
.dir3 .li h3{font-size:1.05rem}
.dir3 .li p{color:var(--text-2);font-size:13px;margin-top:3px}
.dir3 .li .t{font-size:12px;color:var(--text-2);white-space:nowrap}
.dir3 .li .p{font-size:1.25rem;font-weight:700;letter-spacing:-.8px;white-space:nowrap}
.dir3 .cine{position:relative;border-radius:24px;overflow:hidden;border:1px solid rgba(255,255,255,.1)}
.dir3 .cine img{display:block;width:100%;height:clamp(260px,42vw,460px);object-fit:cover}
.dir3 .cine .cap{position:absolute;inset:auto 0 0 0;padding:clamp(18px,3vw,34px);background:linear-gradient(to top,rgba(6,14,26,.96),rgba(6,14,26,.55) 65%,transparent)}
.dir3 .flat{background:linear-gradient(150deg,rgba(255,255,255,.07),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.12);border-radius:20px;overflow:hidden;box-shadow:0 30px 60px -45px #000}
.dir3 .flat img{display:block;width:100%;height:clamp(150px,18vw,210px);object-fit:cover}
.dir3 .flat .b{padding:16px 18px}
.dir3 .flat h3{font-size:1rem}
.dir3 .flat p{color:var(--text-2);font-size:13px;margin-top:5px}
.dir3 .cine h3{font-size:clamp(1.1rem,2.2vw,1.6rem)}
.dir3 .cine p{color:#C3CDDC;font-size:14px;margin-top:6px;max-width:52ch}
.dir3 .pair{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}
.dir3 .cols{display:grid;grid-template-columns:1fr 1fr;gap:clamp(20px,4vw,60px);align-items:start}
.dir3 .faq details{border-bottom:1px solid rgba(255,255,255,.1)}
.dir3 .faq summary{padding:16px 0;font-weight:700;cursor:pointer}
.dir3 .faq p{color:var(--text-2);font-size:14px;padding-bottom:14px}
@media (max-width:820px){.dir3 .pair,.dir3 .cols{grid-template-columns:1fr}.dir3 .li{grid-template-columns:auto 1fr auto}.dir3 .li .t{display:none}}
`;

const d3 = head("اتجاه 3 — سينمائي", d3css) + `<div class="dir3">` + nav + hero + `
<section class="sec"><div class="wrap">
<div class="kicker-row"><span class="kicker">الخدمات</span><i></i></div>
<h2 style="margin-bottom:26px">${T.home.servicesTitle.replace("{n}", feat.length)}</h2>
<div class="list">${feat.map((s, i) => `<a class="li" href="services/${s.slug}.html"><span class="n">0${i + 1}</span><span><h3>${s.name}</h3><p>${s.short}</p></span><span class="t">${s.delivery}</span><span class="p">${price(s)}</span></a>`).join("")}</div>
</div></section>
<section class="sec"><div class="wrap">
<div class="kicker-row"><span class="kicker">أعمالنا</span><i></i></div>
<div class="cine"><img src="assets/img/work/${shot[0].img}" alt=""><div class="cap"><h3>${WORK[0].title}</h3><p>${WORK[0].text}</p><span class="chip chip--green" style="margin-top:10px">${WORK[0].badgeText}</span></div></div>
<div class="pair"><div class="flat"><img src="assets/img/work/${shot[1].img}" alt=""><div class="b"><h3>${WORK[2].title}</h3><p>${WORK[2].text}</p></div></div><div class="flat"><img src="assets/img/work/${shot[2].img}" alt=""><div class="b"><h3>${WORK[5].title}</h3><p>${WORK[5].text}</p></div></div></div>
</div></section>
<section class="sec"><div class="wrap"><div class="cols">
<div><div class="kicker-row"><span class="kicker">أسئلة</span><i></i></div><h2 style="margin-bottom:16px">${T.home.faqTitle}</h2><div class="faq">${T.faq.slice(0, 3).map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div></div>
<div><div class="kicker-row"><span class="kicker">فيديو</span><i></i></div><h2 style="margin-bottom:16px">${T.home.videosTitle}</h2><div class="flat"><img src="assets/video/${VIDEOS[0].poster}" alt="" style="height:clamp(220px,26vw,320px)"><div class="b"><h3>${VIDEOS[0].title}</h3><p>${VIDEOS[0].text}</p></div></div></div>
</div></div></section>` + foot;

fs.writeFileSync(path.join(ROOT, "_dir1.html"), d1);
fs.writeFileSync(path.join(ROOT, "_dir2.html"), d2);
fs.writeFileSync(path.join(ROOT, "_dir3.html"), d3);
console.log("directions written");
