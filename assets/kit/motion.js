// Moving pieces: curved carousel, curved gallery, folders, peek list, scroll story, lit words, digit roll, buddies.
(() => {
  const K = window.Kit;
  const icon = d => `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="${d}"/></svg>`;
  const LEFT = icon('M12.5 4 6.5 10l6 6'), RIGHT = icon('m7.5 4 6 6-6 6'), PAUSE = icon('M7 4v12M13 4v12'), PLAY = icon('m6 4 10 6-10 6z');

  // ---- Curved carousel. The real cards sit in a native scroller (swipe, wheel, keys and screen readers all work);
  // what you see is the same cards cut into strips and bent towards you at the sides.
  // <div class="k-carousel" aria-label="Projects"><ul><li>card</li>...</ul></div>
  // loop: true runs for ever in both directions. auto: seconds between moves, stops for good once someone touches it. onchange(i) fires on each new card.
  K.carousel = (el, { start = 0, strips = 12, bend = 1.15, loop = false, auto = 0, spin = 0, onchange = null } = {}) => {
    if (spin) loop = true;                    // spin: photos a second, turning without a break until hold() is called
    const list = el.querySelector('ul,ol'), cards = [...list.children], n = cards.length; list.className = 'k-scroll'; list.tabIndex = 0;
    list.setAttribute('aria-label', el.getAttribute('aria-label') || 'Cards'); el.setAttribute('role', 'group');
    const stage = document.createElement('div'); stage.className = 'k-stage'; const view = document.createElement('div'); view.setAttribute('aria-hidden', 'true'); view.style.cssText = 'position:absolute;inset:0;transform-style:preserve-3d;pointer-events:none';
    list.before(stage); stage.append(view, list);
    const ctrl = document.createElement('div'); ctrl.className = 'k-ctrl'; ctrl.innerHTML = `<button type="button" aria-label="Previous">${LEFT}</button><output></output><button type="button" aria-label="Next">${RIGHT}</button>`; el.append(ctrl);
    const [prev, next] = ctrl.querySelectorAll('button'), out = ctrl.querySelector('output');
    const bits = cards.map(card => Array.from({ length: strips }, () => { const s = document.createElement('div'); s.className = 'k-strip'; s.innerHTML = card.innerHTML; s.querySelectorAll('img').forEach(x => x.loading = 'eager'); s.querySelectorAll('a,button,[tabindex]').forEach(x => x.tabIndex = -1); s.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); view.append(s); return s; }));
    if (loop) for (const side of ['prepend', 'append']) list[side](...cards.map(() => { const li = document.createElement('li'); li.setAttribute('aria-hidden', 'true'); return li; }));
    const base = loop ? n : 0, mod = v => ((v % n) + n) % n;
    let w = 0, sw = 0, now = -1, turning = false, held = false, touching = false, wait = 0, vp = 0, speed = 0; const pause = ms => { wait = Math.max(wait, performance.now() + ms); };
    const size = () => {
      w = cards[0].offsetWidth; sw = w / strips;
      bits.forEach(b => b.forEach((s, k) => { s.style.width = sw + 1.6 + 'px'; s.style.marginLeft = -sw / 2 + 'px'; [...s.children].forEach(c => c.style.left = -k * sw + 'px'); })); draw();
    };
    const step = () => w * 1.08, pos = () => turning ? vp : list.scrollLeft / w - base;
    const draw = () => {
      const p = pos(), flat = w * .5, R = w * bend, half = stage.clientWidth;
      bits.forEach((b, i) => { let off = i - p; if (loop) off = mod(off + n / 2) - n / 2; b.forEach((s, k) => {
        const u = off * step() + (k + .5) * sw - w / 2, a = Math.abs(u), th = a > flat ? Math.min(1.25, (a - flat) / R) : 0;
        const rest = a > flat ? Math.max(0, (a - flat) - 1.25 * R) : 0, x = Math.sign(u) * (Math.min(a, flat) + R * Math.sin(th) + rest * Math.cos(1.25)), z = R * (1 - Math.cos(th)) + rest * Math.sin(1.25);
        const show = a < half * 1.1 && z < 900; s.style.visibility = show ? '' : 'hidden';
        if (show) s.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-Math.sign(u) * th).toFixed(4)}rad)`;
      }); });
      const c = loop ? mod(Math.round(p)) : K.clamp(Math.round(p), 0, n - 1);
      if (c !== now) { now = c; out.textContent = `${c + 1} of ${n}`; if (!loop) { prev.disabled = !c; next.disabled = c === n - 1; } onchange?.(c); }
    };
    const to = (left, how) => list.scrollTo({ left, behavior: how || (K.reduced() ? 'auto' : 'smooth') });
    const go = i => { turning = false; if (spin) pause(1800); if (!loop) return to(K.clamp(i, 0, n - 1) * w); let d = mod(i - Math.round(pos())); if (d > n / 2) d -= n; to((Math.round(pos()) + d + base) * w); };
    let id = 0, seen = false; const rest = () => { clearInterval(id); id = 0; auto = 0; };
    const tick = () => { if (seen && !document.hidden && !el.matches(':hover')) go(now + 1); };
    if (auto && !K.reduced()) { id = setInterval(tick, auto * 1000); new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; }, { threshold: .4 }).observe(stage); for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) el.addEventListener(ev, e => { if (ev !== 'wheel' || Math.abs(e.deltaX) > Math.abs(e.deltaY)) rest(); }, { passive: true }); }
    let grab = null;
    if (spin) {
      list.style.scrollSnapType = 'none'; let last = 0, raf = 0;
      const turn = t => {
        raf = seen ? requestAnimationFrame(turn) : 0; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
        const go = !held && !touching && !grab && t > wait && !K.reduced();
        if (!go) { turning = false; speed = 0; return; }
        if (!turning) { vp = pos(); turning = true; }
        speed += (spin - speed) * Math.min(1, dt * 3); vp = mod(vp + speed * dt); list.scrollLeft = (vp + base) * w; draw();
      };
      new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(turn); } }).observe(stage);
      el.addEventListener('touchstart', () => { touching = true; turning = false; }, { passive: true });
      for (const ev of ['touchend', 'touchcancel']) el.addEventListener(ev, () => { touching = false; pause(900); }, { passive: true });
      list.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { turning = false; pause(900); } }, { passive: true });
    }
    prev.onclick = () => go(now - 1); next.onclick = () => go(now + 1);
    list.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); go(now + d); } });
    // a mouse can grab it and throw it
    list.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { turning = false; grab = { x: e.clientX, l: list.scrollLeft, v: 0, px: e.clientX }; } });
    addEventListener('pointermove', e => { if (!grab) return; grab.v = e.clientX - grab.px; grab.px = e.clientX; if (Math.abs(e.clientX - grab.x) > 4) { grab.moved = true; list.style.scrollSnapType = 'none'; list.style.cursor = 'grabbing'; list.scrollLeft = grab.l - (e.clientX - grab.x); } });
    addEventListener('pointerup', () => { if (!grab) return; const g = grab; grab = null; list.style.cursor = ''; if (spin) pause(g.moved ? 1100 : 300); if (g.moved) { to(Math.round((list.scrollLeft - g.v * 7) / w) * w); if (!spin) setTimeout(() => list.style.scrollSnapType = '', 520); } });
    let q = 0, idle = 0; list.addEventListener('scroll', () => { if (turning) return; if (spin) pause(350); if (!q) q = requestAnimationFrame(() => { q = 0; draw(); }); if (loop) { clearTimeout(idle); idle = setTimeout(() => { const p = pos(); if (!grab && !turning && (p < -n / 2 || p > n * 1.5 - 1)) to(list.scrollLeft - Math.floor(p / n) * n * w, 'instant'); }, 160); } }, { passive: true });
    new ResizeObserver(() => { const i = Math.max(0, now); size(); to((i + base) * w, 'instant'); draw(); }).observe(stage);
    size(); to((start + base) * w, 'instant'); draw(); return { go, stop: rest, hold() { held = true; turning = false; }, free(ms = 0) { held = false; wait = performance.now() + ms; } };
  };

  // ---- Curved gallery. Photos drift past on a bowed wall. Drag it, or pause it.
  // Kit.gallery(el, [{ src, alt }], { speed })
  K.gallery = (el, items, { speed = 34, bow = .34 } = {}) => {
    el.classList.add('k-gallery');
    el.innerHTML = `<canvas role="img" aria-label="${items.map(i => i.alt).join('. ').replace(/"/g, '&quot;')}"></canvas><button type="button" aria-pressed="false" aria-label="Pause the gallery">${PAUSE}</button>`;
    const cv = el.firstChild, x = cv.getContext('2d'), btn = el.lastChild, pics = items.map(i => { const im = new Image(); im.onload = () => loop.kick(); im.src = i.src; return im; });
    let off = 0, vel = 0, drag = null, stopped = K.reduced();
    const label = () => { btn.innerHTML = stopped ? PLAY : PAUSE; btn.setAttribute('aria-label', stopped ? 'Play the gallery' : 'Pause the gallery'); btn.setAttribute('aria-pressed', stopped); }; label(); btn.hidden = K.reduced();
    btn.onclick = () => { stopped = !stopped; label(); };
    const paint = () => {
      const d = Math.min(1.5, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
      if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); } if (cv.height !== Math.round(H * d)) cv.height = Math.round(H * d);
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
      const base = H / (1 + bow), iw = base * 1.32, gap = 14, span = (iw + gap) * pics.length, col = 2;
      for (let sx = 0; sx < W; sx += col) {
        const u = (sx + 1) / W * 2 - 1, world = off + (u - u * u * u * .13) * W / 2, m = ((world % span) + span) % span, i = Math.floor(m / (iw + gap)), at = m - i * (iw + gap), im = pics[i];
        if (at > iw || !im.naturalWidth) continue;
        const h = base * (1 + bow * u * u), r = im.naturalWidth / im.naturalHeight, want = 1.32, cw = r > want ? im.naturalHeight * want : im.naturalWidth, ch = r > want ? im.naturalHeight : im.naturalWidth / want;
        x.drawImage(im, (im.naturalWidth - cw) / 2 + at / iw * cw, (im.naturalHeight - ch) / 2, Math.max(1, col / iw * cw), ch, sx, (H - h) / 2, col + .5, h);
      }
    };
    cv.addEventListener('pointerdown', e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (drag === null) return; vel = drag - e.clientX; off += vel; drag = e.clientX; if (K.reduced()) paint(); });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => drag = null);
    const loop = K.loop(el, (t, dt) => { if (drag === null) { off += vel + (stopped ? 0 : speed * dt); vel *= .94; } paint(); });
    new ResizeObserver(loop.kick).observe(cv); return loop;
  };

  // ---- Folders open on hover and focus from CSS alone. This adds the tap for phones.
  K.folders = root => root.querySelectorAll('.k-folder').forEach(f => { f.setAttribute('aria-expanded', 'false'); f.addEventListener('click', () => { const o = f.getAttribute('aria-expanded') === 'true'; root.querySelectorAll('.k-folder').forEach(x => x.setAttribute('aria-expanded', 'false')); f.setAttribute('aria-expanded', !o); }); });

  // ---- Peek list. A picture follows the cursor down a list of names. On phones each picture sits under its name.
  // <ul class="k-peek"><li><a href><b>Name</b><span>Detail</span><img></a></li></ul>
  K.peek = list => {
    if (matchMedia('(hover: none)').matches) return;
    const box = document.createElement('div'); box.className = 'k-float'; box.setAttribute('aria-hidden', 'true');
    const links = [...list.querySelectorAll('a')], imgs = links.map(a => { const i = a.querySelector('img').cloneNode(); i.alt = ''; box.append(i); return i; }); document.body.append(box);
    let gx = 0, gy = 0, x = 0, y = 0, on = false, id = 0;
    const step = () => { x += (gx - x) * .16; y += (gy - y) * .16; box.style.transform = `translate(${x}px,${y}px) rotate(${K.clamp((gx - x) * .04, -7, 7)}deg)`; id = on || Math.abs(gx - x) > .5 ? requestAnimationFrame(step) : 0; };
    const place = e => { const w = box.offsetWidth, h = box.offsetHeight; gx = K.clamp(e.clientX + 28, 0, innerWidth - w - 12); gy = K.clamp(e.clientY - h / 2, 8, innerHeight - h - 8); };
    links.forEach((a, i) => a.addEventListener('pointerenter', () => imgs.forEach((m, j) => m.classList.toggle('now', i === j))));
    list.addEventListener('pointerenter', e => { place(e); x = gx; y = gy; on = true; box.classList.add('on'); if (!id) step(); });
    list.addEventListener('pointermove', place); list.addEventListener('pointerleave', () => { on = false; box.classList.remove('on'); });
  };

  // ---- Scroll story. The section pins; each .k-chapter shows in turn; onStep gets 0..1 every frame.
  // <section class="k-story"><div class="k-pin">object<div class="k-chapter">...</div></div></section>
  K.story = (sec, onStep, { screens = 1 } = {}) => {
    const ch = [...sec.querySelectorAll('.k-chapter')]; sec.style.height = `${(ch.length * screens + 1) * 100}svh`;
    let q = 0; const run = () => { q = 0; const r = sec.getBoundingClientRect(), p = K.clamp(-r.top / (r.height - innerHeight || 1), 0, 1); const n = Math.min(ch.length - 1, Math.floor(p * ch.length)); ch.forEach((c, i) => c.classList.toggle('now', i === n)); onStep?.(p, n); };
    addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(run); }, { passive: true }); addEventListener('resize', run); run();
  };

  // ---- A sentence that lights up word by word as it crosses the screen.
  K.lit = p => {
    const words = p.textContent.trim().split(/\s+/); p.classList.add('k-lit'); p.replaceChildren(...words.flatMap(w => { const s = document.createElement('span'); s.textContent = w; return [s, ' ']; }));
    const s = [...p.children], run = () => { const r = p.getBoundingClientRect(), k = K.clamp((innerHeight * .82 - r.top) / (innerHeight * .42 + r.height), 0, 1) * s.length; s.forEach((x, i) => x.classList.toggle('on', i < k)); };
    addEventListener('scroll', run, { passive: true }); run();
  };

  // ---- Digits roll into place like a rowing machine's meter. Kit.roll(el, 12400)
  K.roll = (el, value) => {
    const txt = Number(value).toLocaleString('en-GB'); el.classList.add('k-roll'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', txt);
    const old = el.children.length === txt.length; if (!old) el.innerHTML = [...txt].map(c => /\d/.test(c) ? `<span>${'0123456789'.replace(/./g, '<i>$&</i>')}</span>` : `<b>${c}</b>`).join('');
    const set = () => [...txt].forEach((c, i) => { if (/\d/.test(c)) { el.children[i].style.transitionDelay = i * 40 + 'ms'; el.children[i].style.transform = `translateY(-${c}em)`; } });
    if (old) return set(); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { requestAnimationFrame(set); io.disconnect(); } }); io.observe(el);
  };

  // ---- Buddies. Woolly pompoms for a footer: they watch the cursor, blink, and hop when you reach them.
  K.buddies = (cv, { count = 7 } = {}) => {
    const x = cv.getContext('2d'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A row of woolly pompoms that watch the cursor and hop');
    let W = 0, H = 0, d = 1, crew = [], ptr = null;
    const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
    const wool = (r, rgb) => {                               // drawn once, then only moved
      const c = document.createElement('canvas'), s = r * 2.9; c.width = c.height = s * d; const g = c.getContext('2d'); g.scale(d, d); g.translate(s / 2, s / 2); g.lineCap = 'round';
      for (let i = 0, N = Math.round(1500 + r * 14); i < N; i++) {
        const q = Math.sqrt(i / N), a = rnd() * 6.283, R = r * (1.12 - q * .55), len = r * (.2 + rnd() * .16), lit = .62 + .5 * (-Math.sin(a) * .5 * (1 - q) + .5 * q) + (rnd() - .5) * .22;
        const px = Math.cos(a) * R * (1 - q * .9), py = Math.sin(a) * R * (1 - q * .9), b = a + (rnd() - .5) * 1.1;
        g.strokeStyle = `rgb(${rgb.map(v => Math.min(255, v * 255 * lit)).join()})`; g.lineWidth = Math.max(1, r * .035);
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(b) * len * .5, py + Math.sin(b) * len * .5, px + Math.cos(a) * len, py + Math.sin(a) * len + len * .12); g.stroke();
      } return c;
    };
    const build = () => {
      d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; if (!W) return; cv.width = W * d; cv.height = H * d;
      const n = W < 600 ? Math.min(5, count) : count, cols = ['--signal', '--s2', '--ink', '--s3', '--signal', '--s4', '--s2'].map(t => K.rgb(cv, t)), size = [1, .7, .86, .62, .95, .74, .84], unit = Math.min(W / n * .56, H * .34);
      crew = Array.from({ length: n }, (_, i) => { const r = unit * size[i % 7]; return { r, x: W * (i + .5) / n, y: 0, v: 0, sq: 0, blink: 1 + rnd() * 5, img: wool(r, cols[i % 7]), ex: 0, ey: 0 }; }); loop.kick();
    };
    const move = e => { const b = cv.getBoundingClientRect(); ptr = [e.clientX - b.left, e.clientY - b.top]; crew.forEach(c => { if (!c.y && Math.hypot(ptr[0] - c.x, ptr[1] - (H - c.r)) < c.r * 1.1) c.v = -H * (1.9 + c.r / H); }); };
    addEventListener('pointermove', move, { passive: true }); cv.addEventListener('pointerdown', move);
    const loop = K.loop(cv, (t, dt) => {
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
      for (const c of crew) {
        c.v += H * 6.2 * dt; c.y += c.v * dt; if (c.y >= 0) { if (c.v > H * .6) c.sq = .2; c.y = 0; c.v = 0; } c.sq *= .86;
        const up = -c.y / H, sx = 1 + c.sq - up * .12, sy = 1 - c.sq + up * .12 + Math.sin(t * 1.7 + c.x) * .012, cy = H - c.r * 1.16 * sy + c.y;
        x.fillStyle = `rgb(0 0 0/${.28 * (1 - Math.min(.8, up * 2))})`; x.beginPath(); x.ellipse(c.x, H - 5, c.r * (1 - up * .5), 5, 0, 0, 7); x.fill();
        const s = c.r * 2.9; x.save(); x.translate(c.x, cy); x.scale(sx, sy); x.drawImage(c.img, -s / 2, -s / 2, s, s);
        const dx = ptr ? ptr[0] - c.x : 0, dy = ptr ? ptr[1] - cy : 0, l = Math.hypot(dx, dy) || 1, k = Math.min(1, l / 160); c.ex += (dx / l * k - c.ex) * .15; c.ey += (dy / l * k - c.ey) * .15;
        c.blink -= dt; if (c.blink < -.12) c.blink = 2 + rnd() * 5; const lid = c.blink < 0 ? .12 : 1, er = c.r * .17;
        for (const side of [-1, 1]) { const X = side * c.r * .27 + c.ex * c.r * .16, Y = -c.r * .1 + c.ey * c.r * .14; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(X, Y, er, er * lid, 0, 0, 7); x.fill(); if (lid === 1) { x.fillStyle = '#0a1020'; x.beginPath(); x.arc(X + c.ex * er * .42, Y + c.ey * er * .42, er * .52, 0, 7); x.fill(); } }
        x.restore();
      }
    });
    new ResizeObserver(() => { if (cv.clientWidth !== W || cv.clientHeight !== H) build(); }).observe(cv); addEventListener('kit:colour', build); build(); return loop;
  };
})();
