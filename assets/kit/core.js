// Shared helpers. Load this before any other kit file.
(() => {
  const K = window.Kit = window.Kit || {};
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  K.reduced = () => rm.matches;
  K.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  K.lerp = (a, b, t) => a + (b - a) * t;

  // Any CSS colour or token to [r,g,b] in 0..1. Read through a real pixel, so every colour format works.
  const px = document.createElement('canvas'); px.width = px.height = 1;
  const pc = px.getContext('2d', { willReadFrequently: true });
  K.rgb = (el, token) => {
    pc.clearRect(0, 0, 1, 1); pc.fillStyle = '#000';
    pc.fillStyle = getComputedStyle(el).getPropertyValue(token).trim() || token;
    pc.fillRect(0, 0, 1, 1); return [...pc.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255);
  };
  // Call this after changing data-brand so canvases pick up the new colours.
  K.recolour = () => dispatchEvent(new Event('kit:colour'));

  // Runs draw(seconds, dt) only while the element is on screen and the tab is visible.
  // With reduced motion it draws one still frame, and again only when asked.
  K.loop = (el, draw) => {
    let on = false, id = 0, last = 0, t = 0;
    const step = now => { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; t += dt; draw(t, dt); id = on && !K.reduced() ? requestAnimationFrame(step) : 0; };
    const kick = () => { if (!id && on && !document.hidden) { last = performance.now(); id = requestAnimationFrame(step); } };
    const io = new IntersectionObserver(es => { on = es.at(-1).isIntersecting; if (!on) { cancelAnimationFrame(id); id = 0; } else kick(); }, { rootMargin: '80px' });
    const vis = () => { if (document.hidden) { cancelAnimationFrame(id); id = 0; } else kick(); };
    io.observe(el); document.addEventListener('visibilitychange', vis); addEventListener('kit:colour', kick);
    return { kick, stop() { on = false; cancelAnimationFrame(id); io.disconnect(); document.removeEventListener('visibilitychange', vis); removeEventListener('kit:colour', kick); } };
  };

  // Full-canvas fragment shader. Returns null when WebGL is missing so the CSS fallback stays.
  K.shader = (canvas, frag, { maxDpr = 1.5 } = {}) => {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('Kit shader:', gl.getShaderInfoLog(s)); return null; } return s; };
    gl.getExtension('OES_standard_derivatives');
    const v = make(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
    const f = make(gl.FRAGMENT_SHADER, '#extension GL_OES_standard_derivatives : enable\nprecision highp float;\n' + frag);
    if (!v || !f) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}, S = { gl, w: 0, h: 0, dpr: 1 };
    S.set = (name, val) => {
      const u = U[name] ??= gl.getUniformLocation(pr, name); if (!u) return;
      if (typeof val === 'number') gl.uniform1f(u, val);
      else if (val.length === 2) gl.uniform2fv(u, val); else gl.uniform3fv(u, val); // longer arrays are vec3[]
    };
    S.fit = () => {
      const d = Math.min(maxDpr, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      const W = Math.round(w * d), H = Math.round(h * d);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      S.w = w; S.h = h; S.dpr = W / w; gl.viewport(0, 0, W, H); return true;
    };
    S.draw = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return S;
  };
})();
