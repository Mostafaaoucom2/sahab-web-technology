/* One cohesive glass mass: metaball field -> hard-ish silhouette, rim light, specular, caustic.
   No libraries. Respects prefers-reduced-motion. */
window.Glass = function (cv, o) {
  var cx = cv.getContext('2d');
  var LW = o.lw || 360, LH = 240, ar = 1;
  var mc = document.createElement('canvas'), mctx = mc.getContext('2d');
  var t1 = document.createElement('canvas'), c1 = t1.getContext('2d');
  var t2 = document.createElement('canvas'), c2 = t2.getContext('2d');
  var t3 = document.createElement('canvas'), c3 = t3.getContext('2d');
  var t4 = document.createElement('canvas'), c4 = t4.getContext('2d');
  var img = null, blobs = o.blobs, W = 0, H = 0;

  function prep() {
    LH = Math.max(120, Math.round(LW * (H / W)));
    [mc, t1, t2, t3, t4].forEach(function (c) { c.width = LW; c.height = LH; });
    img = mctx.createImageData(LW, LH);
  }
  function maskInto(ctx, fill, alpha) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, LW, LH);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, LW, LH);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mc, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  function field(t) {
    var d = img.data, i, x, y, f, b, bx, by, dx, dy, idx, a;
    for (y = 0; y < LH; y++) {
      var ny = y / LH;
      for (x = 0; x < LW; x++) {
        var nx = (x / LW) * ar;
        f = 0;
        for (i = 0; i < blobs.length; i++) {
          b = blobs[i];
          bx = b.x + Math.sin(t * b.sx + b.ph) * b.ax;
          by = b.y + Math.cos(t * b.sy + b.ph * 1.31) * b.ay;
          dx = nx - bx; dy = ny - by;
          f += (b.r * b.r) / (dx * dx + dy * dy + 0.0008);
        }
        a = (f - 0.94) / 0.14;
        a = a < 0 ? 0 : a > 1 ? 1 : a;
        a = a * a * (3 - 2 * a);
        idx = (y * LW + x) * 4;
        d[idx] = 255; d[idx + 1] = 255; d[idx + 2] = 255; d[idx + 3] = a * 255;
      }
    }
    mctx.putImageData(img, 0, 0);
  }
  function rimLayer(ctx, dx, dy, color) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, LW, LH);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, LW, LH);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mc, dx, dy);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(mc, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  function paint(t) {
    field(t);
    cx.clearRect(0, 0, W, H);
    var g, sp;
    /* body first: the mass itself */
    g = c2.createLinearGradient(0, LH * 0.05, 0, LH * 1.05);
    g.addColorStop(0, o.top);
    g.addColorStop(0.55, o.mid);
    g.addColorStop(1, o.bottom);
    maskInto(c2, g, 1);
    cx.drawImage(t2, 0, 0, W, H);
    /* specular inside the glass, kept near the top of the mass */
    sp = c3.createRadialGradient(LW * 0.34, LH * 0.30, 0, LW * 0.34, LH * 0.30, LW * 0.34);
    sp.addColorStop(0, o.spec);
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    maskInto(c3, sp, 1);
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = o.specAlpha == null ? 0.5 : o.specAlpha;
    cx.drawImage(t3, 0, 0, W, H);
    cx.globalCompositeOperation = 'source-over';
    cx.globalAlpha = 1;
    /* hard lit edge: crescent only, so the silhouette reads as a real edge */
    rimLayer(c1, -LW * 0.0085, -LH * 0.012, o.rim);
    cx.globalAlpha = o.rimAlpha == null ? 1 : o.rimAlpha;
    cx.drawImage(t1, 0, 0, W, H);
    /* thickness: the same edge, sunk inside the body, much dimmer */
    rimLayer(c4, LW * 0.006, LH * 0.011, o.rim);
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = o.innerAlpha == null ? 0.26 : o.innerAlpha;
    cx.drawImage(t4, 0, 0, W, H);
    cx.globalCompositeOperation = 'source-over';
    cx.globalAlpha = 1;
    /* caustic: light pooling low in the mass */
    sp = c3.createRadialGradient(LW * 0.60, LH * 0.94, 0, LW * 0.60, LH * 0.94, LW * 0.34);
    sp.addColorStop(0, o.caustic);
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    maskInto(c3, sp, 1);
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = o.causticAlpha == null ? 0.34 : o.causticAlpha;
    cx.drawImage(t3, 0, 0, W, H);
    cx.globalCompositeOperation = 'source-over';
    cx.globalAlpha = 1;
  }
  function size() {
    var s = Math.min(1.5, window.devicePixelRatio || 1);
    W = cv.width = Math.max(320, Math.floor(window.innerWidth * s));
    H = cv.height = Math.max(320, Math.floor(window.innerHeight * s));
    ar = W / H;
    if (o.make) blobs = o.make(ar);
    prep();
  }
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, raf = 0, last = 0, t0 = 0;
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!t0) t0 = ts;
    if (ts - last < 32) return;   /* ~30fps */
    last = ts;
    paint((ts - t0) / 1000);
  }
  size();
  if (reduce) { paint(3.2); } else { raf = requestAnimationFrame(loop); }
  addEventListener('resize', function () { size(); if (reduce) paint(3.2); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!reduce && !raf) { raf = requestAnimationFrame(loop); }
  });
  return { paint: paint, size: size };
};
