// Stretch. Every line of a headline fills its column exactly by changing letter width, not size or spacing.
// Letters near the cursor swell and the rest squeeze to make room, so the block's edges never move.
// Needs a font with a width axis: Archivo, 62 to 125.
// <h1 class="stretch"><span>Make distance</span><span>make a difference</span></h1>      one span per line
// Kit.stretch(h1, { min: 40, max: 300, grow: 1 })       grow 0 = no movement
(() => {
  const K = window.Kit, LO = 62, HI = 125;
  K.stretch = (el, { min = 28, max = 420, grow = 1, reach = .16 } = {}) => {
    if (!el) return null;
    const src = [...el.children].map(c => ({ text: c.textContent, cls: c.className })); if (!src.length) src.push({ text: el.textContent, cls: '' });
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', src.map(l => l.text).join(' ')); if (!/^H[1-6]$/.test(el.tagName)) el.setAttribute('role', el.getAttribute('role') || 'img');
    el.textContent = '';
    const make = src => src.map(l => { const row = document.createElement('span'); row.className = 'k-row ' + l.cls; row.setAttribute('aria-hidden', 'true'); const ch = [...l.text].map(c => { const s = document.createElement('span'); s.textContent = c === ' ' ? '\u00a0' : c; row.append(s); return s; }); el.append(row); return { row, ch, a: [], b: [], m: [] }; });
    let lines = make(src);
    const measure = () => { for (const l of lines) { l.row.style.fontSize = '100px'; for (const [k, w] of [['a', LO], ['m', 94], ['b', HI]]) { l.ch.forEach(s => s.style.fontStretch = w + '%'); l[k] = l.ch.map(s => s.getBoundingClientRect().width / 100); } } };
    const adv = (l, i, w) => w < 94 ? l.a[i] + (l.m[i] - l.a[i]) * (w - LO) / (94 - LO) : l.m[i] + (l.b[i] - l.m[i]) * (w - 94) / (HI - 94);
    const sum = (l, f) => l.ch.reduce((t, _, i) => t + adv(l, i, K.clamp(f(i), LO, HI)), 0);
    const solve = (l, W, bump) => { let a = LO - 70, b = HI; for (let k = 0; k < 16; k++) { const c = (a + b) / 2; sum(l, i => c + bump(i)) * l.size > W ? b = c : a = c; } l.ch.forEach((s, i) => { const w = K.clamp(a + bump(i), LO, HI).toFixed(1) + '%'; if (s.style.fontStretch !== w) s.style.fontStretch = w; }); };
    let W = 0; const fit = () => {
      W = el.clientWidth - .5; if (W < 1) return; measure();
      const share = K.clamp(parseFloat(getComputedStyle(el).getPropertyValue('--size')) || Math.max(...lines.map(l => W / sum(l, () => 88))), min, max);
      for (const l of lines) { l.size = K.clamp(share, W / sum(l, () => HI), W / sum(l, () => LO)); l.row.style.fontSize = l.size + 'px'; solve(l, W, () => 0); l.at = l.ch.map(s => (s.offsetLeft + s.offsetWidth / 2) / W); }
    };
    let x = -1, y = 0, heat = 0, hot = 0; const box = () => el.getBoundingClientRect();
    const loop = grow && !K.reduced() ? K.loop(el, (t, dt) => {
      heat += ((hot > performance.now() ? 1 : 0) - heat) * Math.min(1, dt * 7); if (heat < .004 && lines[0].flat) return;
      let top = 0; for (const l of lines) { const h = l.row.offsetHeight, near = Math.exp(-(((y - top - h / 2) / (h * 1.1)) ** 2)); top += h; solve(l, W, i => grow * 60 * heat * near * Math.exp(-(((l.at[i] - x) / reach) ** 2))); l.flat = heat < .004; }
    }) : null;
    el.addEventListener('pointermove', e => { const b = box(); x = x < 0 ? (e.clientX - b.left) / b.width : x + ((e.clientX - b.left) / b.width - x) * .35; y = e.clientY - b.top; hot = performance.now() + 180; loop?.kick(); }, { passive: true });
    if (matchMedia('(hover:none)').matches) addEventListener('scroll', () => { const b = box(), p = 1 - (b.top + b.height / 2) / innerHeight; if (p > 0 && p < 1) { x = p; y = b.height * p; hot = performance.now() + 160; loop?.kick(); } }, { passive: true });
    fit(); document.fonts?.ready.then(fit); new ResizeObserver(() => { if (Math.abs(el.clientWidth - .5 - W) > 1) fit(); }).observe(el);
    // set(['New', 'words']) swaps the text and fits it again
    // limit(px) changes the largest letter size and fits again
    return { fit, limit(v) { max = v; fit(); return el.offsetHeight; }, set(words) { el.textContent = ''; el.setAttribute('aria-label', words.join(' ')); lines = make(words.map((text, i) => ({ text, cls: src[i]?.cls || '' }))); fit(); } };
  };
})();
