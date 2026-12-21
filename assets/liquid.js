// Liquid cursor for the orange slogan band.
// The band's words are drawn into a texture, then a small WebGL shader swirls and ripples them
// around the cursor and pours a wobbling navy blob that follows it, swapping the colours inside.
// Runs only while the band is on screen. Falls back to the plain text if WebGL or motion is off.
(() => {
  const sec = document.getElementById('slogan'), cv = document.getElementById('liquid');
  if (!sec || !cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const gl = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
uniform sampler2D tx;uniform vec2 res;uniform vec2 m;uniform vec2 vel;uniform float t;uniform float hov;uniform float sw;uniform float R;uniform float dpr;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,res.y*dpr-gl_FragCoord.y)/dpr;
  vec2 d=p-m;float r=length(d);
  // swirl: twist the letters around the cursor, stronger the faster you move
  float a=sw*exp(-r*r/(R*R*1.6));
  float c=cos(a),s=sin(a);
  vec2 q=m+mat2(c,-s,s,c)*d;
  // ripple outwards from the cursor
  q+=(r>0.?d/r:vec2(0.))*sin(r*.045-t*5.)*7.*exp(-r/(R*1.3))*hov;
  // drag the letters along with the cursor's motion
  q-=vel*.9*exp(-r*r/(R*R*.9));
  // slow idle wave so the band never looks frozen
  q.x+=sin(p.y*.008+t*.9)*1.6;q.y+=cos(p.x*.006+t*.7)*1.2;
  float ink=texture2D(tx,q/res).a;
  // the blob: a noisy circle stretched along the direction of travel
  vec2 v=vel;float sp=length(v);vec2 dir=sp>.001?v/sp:vec2(1,0);
  float along=dot(d,dir),across=dot(d,vec2(-dir.y,dir.x));
  float st=1.+min(sp*.02,.6);
  float rr=length(vec2(along/st,across*st*.9));
  float ang=atan(d.y,d.x);
  float edge=R*(.82+.22*n(vec2(ang*1.6,t*.8))+.08*sin(ang*3.+t*2.));
  float blob=smoothstep(edge+1.5,edge-1.5,rr)*hov;
  vec3 orange=vec3(.937,.376,.02),navy=vec3(.016,.086,.208);
  vec3 bg=mix(orange,navy,blob),fg=mix(navy,orange,blob);
  gl_FragColor=vec4(mix(bg,fg,ink),1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ['tx', 'res', 'm', 'vel', 't', 'hov', 'sw', 'R', 'dpr'].forEach(k => U[k] = gl.getUniformLocation(pr, k));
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
  const move = e => { const b = sec.getBoundingClientRect(); target.x = e.clientX - b.left; target.y = e.clientY - b.top; if (!inside) { pos.x = target.x; pos.y = target.y; } inside = true; kick(); };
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
    const R = Math.max(90, Math.min(W, H) * .2);
    gl.uniform1i(U.tx, 0); gl.uniform2f(U.res, W, H); gl.uniform2f(U.m, pos.x, pos.y);
    gl.uniform2f(U.vel, vel.x, vel.y); gl.uniform1f(U.t, (now - t0) / 1000); gl.uniform1f(U.hov, hov);
    gl.uniform1f(U.sw, sw); gl.uniform1f(U.R, R); gl.uniform1f(U.dpr, dpr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(frame);
  };
  const kick = () => { if (visible && !running) { running = true; requestAnimationFrame(frame); } };

  const fit = () => { paint(); kick(); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(sec);
  let rw = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - rw) > 10) { rw = innerWidth; fit(); } });
  (document.fonts?.ready || Promise.resolve()).then(fit);
})();
