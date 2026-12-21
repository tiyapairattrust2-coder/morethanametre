// Liquid cursor for the orange slogan band.
// The band's words are drawn into a texture, then a small WebGL shader swirls and ripples them
// around the cursor and pours a wobbling navy blob that follows it, swapping the colours inside.
// Runs only while the band is on screen. Falls back to the plain text if WebGL or motion is off.
(() => {
  const sec = document.getElementById('slogan'), cv = document.getElementById('liquid');
  if (!sec || !cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // The band is hidden on touch screens and narrow windows (see home.css), so don't run there.
  if (matchMedia('(hover: none), (max-width: 760px)').matches) return;
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const N = 8; // trail length
  const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform sampler2D tx;uniform vec2 res;uniform vec2 m;uniform vec2 vel;uniform float t;uniform float hov;uniform float sw;uniform float R;uniform float dpr;uniform float scv;
uniform vec3 tr[${N}];
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  // wobble the shape a little with noise so the edge looks like liquid, not a circle
  vec2 wp=p+vec2(n(p*.012+t*.6)-.5,n(p*.012-t*.5+7.)-.5)*R*.35;
  // metaballs: the head plus a tail of smaller drops that merge together
  float f=0.;
  for(int i=0;i<${N};i++){vec2 d=wp-tr[i].xy;f+=tr[i].z*tr[i].z/(dot(d,d)+1.);}
  float aa=fwidth(f)*1.2;
  float blob=smoothstep(1.-aa,1.+aa,f)*hov;
  vec2 d=p-m;float r=length(d);
  // swirl around the cursor, stronger the faster you move
  float a=sw*exp(-r*r/(R*R*1.8));
  float c=cos(a),s=sin(a);
  vec2 q=m+mat2(c,-s,s,c)*d;
  // lens: letters inside the blob are magnified
  q=mix(q,m+(q-m)*.78,blob);
  // ripple outwards from the cursor
  q+=(r>0.?d/r:vec2(0.))*sin(r*.045-t*5.)*6.*exp(-r/(R*1.3))*hov;
  // drag the letters along with the cursor's motion
  q-=vel*.8*exp(-r*r/(R*R*.9));
  // scrolling makes the band wobble like a liquid surface
  q.y+=sin(p.x*.006+t*2.)*scv*.9;q.x+=sin(p.y*.01+t*1.5)*scv*.35;
  // slow idle wave so the band never looks frozen
  q.x+=sin(p.y*.008+t*.9)*1.4;q.y+=cos(p.x*.006+t*.7)*1.;
  float ink=texture2D(tx,q/res).a;
  vec3 orange=vec3(.937,.376,.02),navy=vec3(.016,.086,.208),cream=vec3(.953,.933,.902);
  vec3 bg=mix(orange,navy,blob),fg=mix(navy,orange,blob);
  vec3 col=mix(bg,fg,ink);
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  gl.getExtension('OES_standard_derivatives');
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['tx', 'res', 'm', 'vel', 't', 'hov', 'sw', 'R', 'dpr', 'scv', 'tr'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));

  // Draw every visible word of the band into an offscreen canvas, letter by letter at the exact spot the page puts it.
  const words = [...sec.querySelectorAll('.srow > span, .sl span')];
  const off = document.createElement('canvas'), ox = off.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const paint = () => {
    const box = sec.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    W = box.width; H = box.height;
    cv.width = off.width = Math.round(W * dpr); cv.height = off.height = Math.round(H * dpr);
    ox.setTransform(dpr, 0, 0, dpr, 0, 0); ox.clearRect(0, 0, W, H); ox.fillStyle = '#fff'; ox.textBaseline = 'alphabetic';
    const range = document.createRange();
    words.forEach(el => {
      const cs = getComputedStyle(el); ox.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const asc = ox.measureText('M').fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * .9;
      const node = el.firstChild; if (!node || node.nodeType !== 3) return;
      for (let i = 0; i < node.length; i++) {
        const ch = node.data[i]; if (ch === ' ') continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getClientRects()[0]; if (!r) continue;
        ox.fillText(ch, r.left - box.left, r.top - box.top + asc);
      }
    });
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
    gl.viewport(0, 0, cv.width, cv.height);
    sec.classList.add('liquid-on');
  };

  // Cursor state, eased so the blob trails behind like liquid.
  const target = { x: -999, y: -999 }, pos = { x: -999, y: -999 }, vel = { x: 0, y: 0 };
  let inside = false, hov = 0, sw = 0, running = false, visible = false, t0 = performance.now();
  const trail = Array.from({ length: N }, () => ({ x: -999, y: -999 })), trf = new Float32Array(N * 3);
  let lastY = scrollY, scv = 0;
  const move = e => { const b = sec.getBoundingClientRect(); target.x = e.clientX - b.left; target.y = e.clientY - b.top; if (!inside) { pos.x = target.x; pos.y = target.y; trail.forEach(p => { p.x = target.x; p.y = target.y; }); } inside = true; kick(); };
  sec.addEventListener('pointermove', move, { passive: true });
  sec.addEventListener('pointerdown', move, { passive: true });
  sec.addEventListener('pointerleave', () => { inside = false; });

  const frame = now => {
    if (!visible) { running = false; return; }
    const px = pos.x, py = pos.y;
    pos.x += (target.x - pos.x) * .14; pos.y += (target.y - pos.y) * .14;
    vel.x += ((pos.x - px) - vel.x) * .25; vel.y += ((pos.y - py) - vel.y) * .25;
    hov += ((inside ? 1 : 0) - hov) * .08;
    const speed = Math.hypot(vel.x, vel.y);
    sw += (Math.min(1.4, speed * .05) * Math.sign(vel.x || 1) - sw) * .1;
    const R = Math.max(90, Math.min(W, H) * .18);
    trail[0].x += (pos.x - trail[0].x) * .5; trail[0].y += (pos.y - trail[0].y) * .5;
    for (let i = 1; i < N; i++) { trail[i].x += (trail[i - 1].x - trail[i].x) * .32; trail[i].y += (trail[i - 1].y - trail[i].y) * .32; }
    trail.forEach((p, i) => { trf[i * 3] = p.x; trf[i * 3 + 1] = p.y; trf[i * 3 + 2] = R * (i ? .42 * (1 - i / N) : .78); });
    const dy = scrollY - lastY; lastY = scrollY;
    scv += (Math.max(-30, Math.min(30, dy)) - scv) * .12;
    gl.uniform1i(U.tx, 0); gl.uniform2f(U.res, W, H); gl.uniform2f(U.m, pos.x, pos.y);
    gl.uniform2f(U.vel, vel.x, vel.y); gl.uniform1f(U.t, (now - t0) / 1000); gl.uniform1f(U.hov, hov);
    gl.uniform1f(U.sw, sw); gl.uniform1f(U.R, R); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.scv, scv); gl.uniform3fv(U.tr, trf);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(frame);
  };
  const kick = () => { if (visible && !running) { running = true; requestAnimationFrame(frame); } };

  const fit = () => { paint(); kick(); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(sec);
  let rw = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 10) { rw = innerWidth; fit(); } });
  // Wait for the exact faces the band uses, or the canvas draws the letters in a fallback font.
  const faces = () => words.map(el => { const cs = getComputedStyle(el); return `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; });
  (document.fonts ? Promise.all(faces().map(f => document.fonts.load(f).catch(() => {}))).then(() => document.fonts.ready) : Promise.resolve()).then(fit);
  document.fonts?.addEventListener?.('loadingdone', () => fit());
})();
