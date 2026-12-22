// The scroll set. Load after core.js.
// Kit.smooth()                       wheel scrolling glides to a stop. Touch, keyboard and reduced motion stay native
// Kit.flood()                        <section data-to="orange"> washes the whole page to that ground as it arrives
// Kit.slip()                         <img data-slip="-.15"> drifts against the scroll
// Kit.track(section)                 .k-track>.k-rail moves sideways while you scroll down. On phones it is a swipe row
// Kit.marquee(el, { speed: 60 })     a row of words that speeds up and leans with your scroll, and turns round with it
// Kit.progress(el, p => {})          p goes 0 to 1 while a tall section passes
(() => {
  const K = window.Kit;
  K.smooth = ({ ease = 7.5 } = {}) => {
    if (K.reduced() || matchMedia('(pointer:coarse)').matches) return null;
    let to = scrollY, now = scrollY, id = 0, last = 0;
    const top = () => document.documentElement.scrollHeight - innerHeight;
    const step = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; now += (to - now) * (1 - Math.exp(-dt * ease)); if (Math.abs(to - now) < .4) now = to; scrollTo({ top: now, behavior: 'instant' }); id = now === to ? 0 : requestAnimationFrame(step); };
    addEventListener('wheel', e => {
      if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      for (let n = e.target; n && n !== document.body && n.nodeType === 1; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 1 && (e.deltaY < 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return; }
      e.preventDefault(); if (!id) now = to = scrollY; to = K.clamp(to + e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1), 0, top()); if (!id) { last = performance.now(); id = requestAnimationFrame(step); }
    }, { passive: false });
    addEventListener('keydown', () => { cancelAnimationFrame(id); id = 0; }); addEventListener('pointerdown', () => { cancelAnimationFrame(id); id = 0; });
    return { to(y) { now = scrollY; to = K.clamp(y, 0, top()); if (!id) { last = performance.now(); id = requestAnimationFrame(step); } } };
  };
  K.flood = (sel = '[data-to]') => {
    const all = [...document.querySelectorAll(sel)], root = document.documentElement; let is = '', id = 0;
    const look = () => { id = 0; const mid = innerHeight * .55; let to = all[0]?.dataset.to; for (const s of all) if (s.getBoundingClientRect().top <= mid) to = s.dataset.to; if (to && to !== is) { is = to; root.dataset.flood = to; setTimeout(K.recolour, 620); } };
    addEventListener('scroll', () => { id ||= requestAnimationFrame(look); }, { passive: true }); look();
  };
  K.slip = (sel = '[data-slip]') => {
    if (K.reduced()) return; const all = [...document.querySelectorAll(sel)].map(el => ({ el, k: +el.dataset.slip || .1, on: false })); let id = 0;
    const io = new IntersectionObserver(es => es.forEach(e => { all.find(a => a.el === e.target).on = e.isIntersecting; go(); }), { rootMargin: '30%' }); all.forEach(a => io.observe(a.el));
    const go = () => { id ||= requestAnimationFrame(() => { id = 0; const small = innerWidth < 700 ? .5 : 1; for (const a of all) if (a.on) { const p = a.el.parentElement.getBoundingClientRect(); a.el.style.translate = `0 ${((p.top + p.height / 2 - innerHeight / 2) * a.k * small).toFixed(1)}px`; } }); };
    addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); go();
  };
  K.progress = (el, fn) => { let id = 0; const go = () => { id ||= requestAnimationFrame(() => { id = 0; const b = el.getBoundingClientRect(); fn(K.clamp(-b.top / Math.max(1, b.height - innerHeight), 0, 1), b); }); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); go(); };
  K.track = el => {
    const rail = el?.querySelector('.k-rail'); if (!rail) return; const swipe = () => K.reduced() || innerWidth < 760;
    const size = () => { const s = swipe(); el.classList.toggle('swipe', s); rail.style.translate = ''; el.style.height = s ? '' : innerHeight + rail.scrollWidth - innerWidth + 'px'; }; size(); addEventListener('resize', size); new ResizeObserver(size).observe(rail);
    K.progress(el, p => { if (!swipe()) rail.style.translate = `${-(p * (rail.scrollWidth - innerWidth)).toFixed(1)}px 0`; });
    rail.addEventListener('focusin', e => { if (!swipe()) { const max = rail.scrollWidth - innerWidth; scrollTo({ top: el.offsetTop + K.clamp(e.target.offsetLeft - innerWidth * .2, 0, max), behavior: 'instant' }); } });
  };
  K.marquee = (el, { speed = 50 } = {}) => {
    if (!el) return; const one = el.firstElementChild; while (el.scrollWidth < innerWidth * 2.2 && el.children.length < 12) { const c = one.cloneNode(true); c.setAttribute('aria-hidden', 'true'); el.append(c); }
    if (K.reduced()) return; let x = 0, was = scrollY, v = 0;
    K.loop(el, (t, dt) => { v += ((scrollY - was) / Math.max(dt, .008) - v) * .12; was = scrollY; const w = one.getBoundingClientRect().width || 1; x -= (speed + v * .35) * dt; x = ((x % w) - w) % w; for (const c of el.children) c.style.transform = `translateX(${x.toFixed(1)}px) skewX(${K.clamp(-v * .004, -9, 9).toFixed(2)}deg)`; });
  };
})();
