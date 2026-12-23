// Liquid reveal. A second version of the section sits underneath. Your cursor or finger pushes real simulated water
// and wherever it is wet, the hidden version shows with a crisp edge, then it dries.
// Idea studied on landonorris.com (a face with a helmet under it). This is our own code, on the textbook "stable fluids" method.
//
// <section class="k-reveal" id="hero">
//   <h1 data-over data-behind>Trust</h1>     data-behind puts the word behind the picture
//   <p data-over>Serious line</p>
//   <h1 data-under data-behind>Also Trust</h1> <p data-under>Silly line</p>     data-hot draws it in the signal colour
// </section>
// const r = Kit.reveal(hero, { under: 'orange', picture: canvasOrImg, pixel: 7 });
//   picture  shown on top as it is, and as pixel art underneath. Or give underPicture for a different one.
//   box      () => [x, y, w, h] in px, where the picture sits. Default: the picture element's own place
//   r.flip() floods the whole section with the other side, from the last touched point. Works with reduced motion too.
(() => {
  const K = window.Kit, SIM = 128;
  const VS = '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const H = '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;';
  const FS = {
    push: H + 'uniform sampler2D a;uniform vec2 at,at0;uniform vec3 add;uniform float r,asp;float seg(vec2 q,vec2 b,vec2 c){vec2 d=c-b,e=q-b;return length(e-d*clamp(dot(e,d)/max(dot(d,d),1e-6),0.,1.));}void main(){vec2 s=vec2(asp,1.);float d=seg(v*s,at0*s,at*s);o=texture(a,v)+vec4(add*exp(-d*d/(r*r)),0.);}',
    move: H + 'uniform sampler2D a,vel;uniform float dt,keep;void main(){o=texture(a,v-dt*texture(vel,v).xy)*keep;}',
    div: H + 'uniform sampler2D vel;uniform vec2 px;void main(){float l=texture(vel,v-vec2(px.x,0.)).x,r=texture(vel,v+vec2(px.x,0.)).x,b=texture(vel,v-vec2(0.,px.y)).y,t=texture(vel,v+vec2(0.,px.y)).y;if(v.x<px.x)l=-r;if(v.x>1.-px.x)r=-l;if(v.y<px.y)b=-t;if(v.y>1.-px.y)t=-b;o=vec4(.5*(r-l+t-b),0.,0.,1.);}',
    press: H + 'uniform sampler2D a,d;uniform vec2 px;void main(){o=vec4((texture(a,v-vec2(px.x,0.)).x+texture(a,v+vec2(px.x,0.)).x+texture(a,v-vec2(0.,px.y)).x+texture(a,v+vec2(0.,px.y)).x-texture(d,v).x)*.25,0.,0.,1.);}',
    grad: H + 'uniform sampler2D a,vel;uniform vec2 px;void main(){vec2 u=texture(vel,v).xy-.5*vec2(texture(a,v+vec2(px.x,0.)).x-texture(a,v-vec2(px.x,0.)).x,texture(a,v+vec2(0.,px.y)).x-texture(a,v-vec2(0.,px.y)).x);o=vec4(u,0.,1.);}',
    show: H + `uniform sampler2D wet,vel,ta,tb,pic,pic2;uniform vec2 res,from;uniform vec4 box;uniform vec3 ga,ia,sa,gb,ib,sb;uniform float cell,flood,hasPic,hasPic2,t;
float bay(vec2 p){ivec2 i=ivec2(mod(p,4.));int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[i.y*4+i.x])+.5)/16.;}
vec4 pick(sampler2D s,vec2 p){vec2 q=(p-box.xy)/box.zw;return any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))?vec4(0.):texture(s,q);}
void main(){
  vec2 p=vec2(v.x,1.-v.y)*res,uv=vec2(v.x,1.-v.y);vec2 vl=texture(vel,v).xy;
  float w=texture(wet,v).x;
  float far=length(res),d=distance(p,from)+24.*sin(atan(p.y-from.y,p.x-from.x)*5.+t*2.);
  if(flood>0.)w=max(w,smoothstep(0.,1.,(flood*far*1.15-d)/90.+.5));
  float a=max(fwidth(w),.004)*1.1,k=smoothstep(.42-a,.42+a,w);
  float rim=smoothstep(.0,.42,w)*(1.-k);vec2 bend=vl*vec2(1.,-1.)*rim*.035;
  vec4 A=texture(ta,uv+bend),P=hasPic>.5?pick(pic,p+bend*res):vec4(0.);
  vec3 top=mix(ga,ia,A.r);top=top*(1.-P.a)+P.rgb;top=mix(top,ia,A.g);top=mix(top,sa,A.b);
  vec4 B=texture(tb,uv);vec3 low=mix(gb,ib,B.r);
  if(hasPic2>.5){vec4 Q=pick(pic2,p);low=low*(1.-Q.a)+Q.rgb;}
  else if(hasPic>.5){vec2 c=floor(p/cell),q=(c+.5)*cell;vec4 Q=pick(pic,q);float l=pow(dot(Q.rgb/max(Q.a,.01),vec3(.3,.55,.15)),.8)*3.+(bay(c)-.5)*.9;
    vec3 col=l<.75?mix(ib,vec3(0.),.15):l<1.6?mix(ib,sb,.45):l<2.35?sb:mix(sb,vec3(1.),.75);low=mix(low,col,step(.5,Q.a));}
  low=mix(low,ib,B.g);low=mix(low,sb,B.b);
  o=vec4(mix(top,low,k),1.);
}` };

  // Draws the words of an element exactly where the page puts them.
  const KW = [[50, 'ultra-condensed'], [62.5, 'extra-condensed'], [75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded']];
  const ink = (ox, el, home, colour) => {
    const g = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; n = walk.nextNode();) {
      const cs = getComputedStyle(n.parentElement), st = parseFloat(cs.fontStretch) || 100, kw = KW.reduce((a, b) => Math.abs(b[0] - st) < Math.abs(a[0] - st) ? b : a)[1];
      ox.font = `${cs.fontStyle} ${cs.fontWeight} ${kw} ${cs.fontSize} ${cs.fontFamily}`; ox.textBaseline = 'alphabetic'; ox.fillStyle = colour;
      const m = ox.measureText('M'), asc = m.fontBoundingBoxAscent, tall = asc + m.fontBoundingBoxDescent, up = cs.textTransform === 'uppercase', sp = parseFloat(cs.letterSpacing) || 0;
      for (let i = 0; i < n.length; i++) {
        const ch = up ? n.data[i].toUpperCase() : n.data[i]; if (!ch.trim()) continue;
        g.setStart(n, i); g.setEnd(n, i + 1); const r = g.getClientRects()[0]; if (!r) continue;
        const has = ox.measureText(ch).width || r.width;
        ox.save(); ox.translate(r.left - home.left, r.top - home.top + (r.height - tall) / 2 + asc); ox.scale((r.width - sp) / has, 1); ox.fillText(ch, 0, 0); ox.restore();
      }
    }
  };

  K.reveal = (sec, { under = 'orange', picture = null, underPicture = null, pixel = 7, box = null, size = 1, drift = true, dry = .982 } = {}) => {
    if (!sec) return null;
    const plain = { flip(on = !sec.classList.contains('flip')) { sec.classList.toggle('flip', on); if (on) sec.dataset.flood = under; else delete sec.dataset.flood; K.recolour(); return on; }, frame() {}, repaint() {}, live: false };
    sec.dataset.underFlood = under;
    if (K.reduced()) return plain;
    const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); cv.className = 'k-water'; sec.prepend(cv);
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { cv.remove(); return plain; }
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn('reveal:', gl.getShaderInfoLog(x)); return x; };
    const vs = sh(gl.VERTEX_SHADER, VS), P = {};
    for (const k in FS) { const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS[k])); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return plain; } P[k] = { pr, u: {} }; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (lin = true) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); const f = lin ? gl.LINEAR : gl.NEAREST; for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
    const fbo = (w, h) => { const x = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f, w, h }; };
    const pair = (w, h) => { let a = fbo(w, h), b = fbo(w, h); return { get r() { return a; }, get w() { return b; }, swap() { [a, b] = [b, a]; } }; };
    const run = (k, out, set) => {
      const { pr, u } = P[k]; gl.useProgram(pr); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : cv.width, out ? out.h : cv.height); let unit = 0;
      for (const n in set) { const loc = u[n] ??= gl.getUniformLocation(pr, n), v = set[n]; if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(loc, unit++); } else if (typeof v === 'number') gl.uniform1f(loc, v); else gl[`uniform${v.length}fv`](loc, v); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const tA = tex(), tB = tex(), tP = tex(), tQ = tex(), off = document.createElement('canvas'), ox = off.getContext('2d');
    for (const x of [tP, tQ]) { gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    let W = 0, Hh = 0, vel, wet, dv, pr, col = {}, hasP = 0, hasQ = 0;
    const put = (x, src) => { gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
    const still = src => src && !(src instanceof HTMLCanvasElement);
    const paint = () => {
      const home = sec.getBoundingClientRect(); if (!home.width) return;
      const d = Math.min(2, devicePixelRatio || 1); W = home.width; Hh = home.height; cv.width = Math.round(W * d); cv.height = Math.round(Hh * d);
      const c = (el, t) => K.rgb(el, '--' + t), probe = document.createElement('i'); probe.dataset.flood = under; probe.hidden = true; sec.append(probe);
      col = { ga: c(sec, 'ground'), ia: c(sec, 'ink'), sa: c(sec, 'signal'), gb: c(probe, 'ground'), ib: c(probe, 'ink'), sb: c(probe, 'signal') }; probe.remove();
      sec.classList.remove('on');
      for (const [side, t] of [['over', tA], ['under', tB]]) {
        off.width = cv.width; off.height = cv.height; ox.setTransform(d, 0, 0, d, 0, 0); ox.fillStyle = '#000'; ox.fillRect(0, 0, W, Hh); ox.globalCompositeOperation = 'lighter';
        for (const el of sec.querySelectorAll(`[data-${side}]`)) ink(ox, el, home, el.hasAttribute('data-behind') ? '#f00' : el.hasAttribute('data-hot') ? '#00f' : '#0f0');
        ox.globalCompositeOperation = 'source-over'; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
      }
      if (still(picture) && picture.naturalWidth) { put(tP, picture); hasP = 1; } if (still(underPicture) && underPicture.naturalWidth) { put(tQ, underPicture); hasQ = 1; }
      const a = W / Hh, w = Math.round(a > 1 ? SIM * a : SIM), h = Math.round(a > 1 ? SIM : SIM / a);
      if (!vel || vel.r.w !== w || vel.r.h !== h) { vel = pair(w, h); wet = pair(w * 2, h * 2); dv = fbo(w, h); pr = pair(w, h); }
      sec.classList.add('on');
    };
    const hand = { x: .5, y: .5, px: .5, py: .5, on: 0, last: -9 }, from = [0, 0]; let flood = 0, want = 0, idle = 0;
    const at = e => { const b = sec.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, 1 - (e.clientY - b.top) / b.height]; };
    const go = e => { const [x, y] = at(e); if (performance.now() - hand.last > 250) { hand.px = x; hand.py = y; } hand.x = x; hand.y = y; hand.on = 1; hand.last = performance.now(); from[0] = x * W; from[1] = (1 - y) * Hh; };
    for (const ev of ['pointermove', 'pointerdown']) sec.addEventListener(ev, go, { passive: true });
    const coarse = matchMedia('(pointer: coarse)').matches;
    for (const ev of ['touchstart', 'touchmove']) sec.addEventListener(ev, e => { const t = e.touches[0]; if (t) go(t); }, { passive: true });
    const splash = (x, y, x0, y0, dt, r, amt) => {
      const asp = W / Hh, f = Math.min(1 / Math.max(dt, .008), 60) * .55;
      run('push', vel.w, { a: vel.r.x, at: [x, y], at0: [x0, y0], add: [(x - x0) * f, (y - y0) * f, 0], r: r * .9, asp }); vel.swap();
      run('push', wet.w, { a: wet.r.x, at: [x, y], at0: [x0, y0], add: [amt, 0, 0], r, asp }); wet.swap();
    };
    const step = (t, dt) => {
      if (!W) return; const s = Math.min(dt, .033) * 60, px = [1 / vel.r.w, 1 / vel.r.h], R = K.clamp(.085 * size * Math.sqrt(900 / Math.max(500, Hh)), .06, .14 * size) ;
      if (hand.on) { splash(hand.x, hand.y, hand.px, hand.py, dt, R, .34 * s); hand.px = hand.x; hand.py = hand.y; if (performance.now() - hand.last > 120) hand.on = 0; idle = 0; }
      else if (drift && (idle += dt) > (coarse ? .2 : 1.2)) { const q = t * .55, x = .5 + .3 * Math.sin(q * 1.3), y = .52 + .24 * Math.sin(q * 2.1 + .6), x0 = .5 + .3 * Math.sin((q - .009 * s) * 1.3), y0 = .52 + .24 * Math.sin((q - .009 * s) * 2.1 + .6); splash(x, y, x0, y0, dt, R * (coarse ? 1 : .8), (coarse ? .3 : .16) * s); }
      run('move', vel.w, { a: vel.r.x, vel: vel.r.x, dt: dt, keep: Math.pow(.985, s) }); vel.swap();
      run('div', dv, { vel: vel.r.x, px });
      for (let i = 0; i < 10; i++) { run('press', pr.w, { a: pr.r.x, d: dv.x, px }); pr.swap(); }
      run('grad', vel.w, { a: pr.r.x, vel: vel.r.x, px }); vel.swap();
      run('move', wet.w, { a: wet.r.x, vel: vel.r.x, dt: dt, keep: Math.pow(dry, s) }); wet.swap();
      flood += (want - flood) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(want - flood) < .002) flood = want;
      const b = box ? box(W, Hh) : pictureBox();
      run('show', null, { wet: wet.r.x, vel: vel.r.x, ta: tA, tb: tB, pic: tP, pic2: tQ, res: [W, Hh], from, box: b, ...col, cell: pixel, flood, hasPic: hasP, hasPic2: hasQ, t });
    };
    const pictureBox = () => { if (!picture?.isConnected) return [0, 0, W, Hh]; const a = picture.getBoundingClientRect(), s = sec.getBoundingClientRect(); return [a.left - s.left, a.top - s.top, a.width, a.height]; };
    let quiet = 0; const loop = K.loop(sec, (t, dt) => step(t, dt));
    const later = () => { clearTimeout(quiet); quiet = setTimeout(paint, 60); };
    paint(); document.fonts?.ready.then(paint); document.fonts?.addEventListener?.('loadingdone', later); new ResizeObserver(later).observe(sec); addEventListener('kit:colour', later);
    if (still(picture) && !picture.complete) picture.addEventListener('load', paint, { once: true }); if (still(underPicture) && !underPicture.complete) underPicture.addEventListener('load', paint, { once: true });
    return { live: true, repaint: paint, stop: loop.stop,
      frame(src) { put(tP, src); hasP = 1; },                           // call right after drawing a live canvas, e.g. model3d's onframe
      flip(on = !want) { want = on ? 1 : 0; sec.classList.toggle('flip', on); if (!from[0]) { from[0] = W / 2; from[1] = Hh / 2; } return on; } };
  };
})();
