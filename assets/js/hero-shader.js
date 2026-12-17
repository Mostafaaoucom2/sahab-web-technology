/* Home hero: one animated green light field behind the headline.
   No libraries. Static frame when the user asks for reduced motion,
   pauses when the hero is off screen or the tab is hidden, and the
   canvas resolution is capped so a mid-range phone keeps its frame rate. */
(function () {
  var cv = document.getElementById("heroShader");
  if (!cv) return;
  var gl = cv.getContext("webgl", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!gl) { cv.style.display = "none"; return; }   /* CSS ground stays visible */

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform vec2 u_res;uniform float u_t;",
    "float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);",
    " float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+vec2(1.,1.));",
    " return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    "float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}",
    "void main(){",
    " vec2 uv=gl_FragCoord.xy/u_res;",
    " vec2 p=(gl_FragCoord.xy-.5*u_res)/u_res.y;",
    " float t=u_t*.05;",
    " vec2 q=vec2(fbm(p*1.15+vec2(t*1.2,0.)),fbm(p*1.15+vec2(0.,-t)+5.2));",
    " vec2 r=vec2(fbm(p*1.7+q*1.9+vec2(1.7,9.2)+t*.6),fbm(p*1.7+q*1.9+vec2(8.3,2.8)-t*.45));",
    " float m=fbm(p*2.3+r*2.6);",
    " float band=exp(-pow((uv.y-.72-.075*sin(t*2.6+r.x*2.2))*8.0,2.));",
    " vec3 dark=vec3(.014,.030,.028);",
    " vec3 green=vec3(.050,.38,.235);",
    " vec3 hot=vec3(.52,.95,.70);",
    " vec3 col=dark;",
    " col=mix(col,green,pow(m,1.5)*.90);",
    " col+=hot*band*(.16+.50*m);",
    " col*= .34+.58*smoothstep(0.,1.,m);",
    " float v=smoothstep(1.30,.22,length(p*vec2(.70,.96)));",
    " col*=mix(.34,1.,v);",
    " float g=hash(gl_FragCoord.xy+fract(u_t)*137.);",
    " col+=(g-.5)*.032;",
    " gl_FragColor=vec4(col,1.);",
    "}"
  ].join("\n");

  function sh(type, src) {
    var o = gl.createShader(type);
    gl.shaderSource(o, src);
    gl.compileShader(o);
    return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null;
  }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { cv.style.display = "none"; return; }
  var pr = gl.createProgram();
  gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.style.display = "none"; return; }
  gl.useProgram(pr);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uRes = gl.getUniformLocation(pr, "u_res"), uT = gl.getUniformLocation(pr, "u_t");

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var raf = 0, t0 = 0, last = 0, visible = true, onScreen = true;

  function size() {
    var w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
    /* keep the canvas around 0.75 MP so the noise stays cheap on phones */
    var scale = Math.min(1, Math.sqrt(760000 / Math.max(1, w * h)));
    scale = Math.max(0.5, scale);
    cv.width = Math.max(320, Math.floor(w * scale));
    cv.height = Math.max(240, Math.floor(h * scale));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uRes, cv.width, cv.height);
    if (reduce) frame(9.4);
  }
  function frame(t) { gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!t0) t0 = ts;
    if (ts - last < 33) return;            /* ~30fps cap */
    last = ts;
    frame((ts - t0) / 1000);
  }
  function play() {
    if (reduce || raf || !visible || !onScreen) return;
    t0 = 0; last = 0; raf = requestAnimationFrame(loop);
  }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  size();
  if (reduce) { frame(9.4); } else { play(); }

  var rt = 0;
  addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(size, 180);
  }, { passive: true });
  document.addEventListener("visibilitychange", function () {
    visible = !document.hidden;
    if (visible) play(); else stop();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      onScreen = es[0].isIntersecting;
      if (onScreen) play(); else stop();
    }, { rootMargin: "120px" }).observe(cv);
  }
})();
