// More Than a Metre: main page. All content comes from data.json, which the admin page edits.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf1 = new Intl.NumberFormat('en-GB', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const f1 = n => nf1.format(n);
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const colours = ['#ef6005', '#2f6fde', '#1aa37a', '#b24ad6'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const sample = () => ({
  raised: 1135,
  log: [[11.2,9.6,10.4,8.1],[10.8,10.1,9.9,9.6],[12.4,8.8,10.6,10.9],[9.5,10.3,11.1,11.8],[11.9,9.2,10.2,12.6],[10.6,10.7,9.4,12.1],[12.2,9.9,10.8,13.0]]
    .map((km, d) => ({ day: d + 1, km, min: km.map((k, i) => +(k * (4.6 + i * 0.12 - d * 0.03)).toFixed(1)) })),
  updates: [{ day: 1, title: 'Day one done', text: 'Sample entry. A two-line summary of the day goes here.', link: '#' }]
});

// Live JustGiving total (via /api/raised). Falls back to the number saved in the admin page.
const live = Promise.race([
  fetch('/api/raised').then(r => r.ok ? r.json() : null).catch(() => null),
  new Promise(r => setTimeout(() => r(null), 2500))
]);
Promise.all([fetch('data.json?v=' + Date.now()).then(r => r.json()), live]).then(([D, L]) => {
  if (L && typeof L.raised === 'number' && !/demo/.test(location.search)) D.settings.raised = Math.max(L.raised, 0);
  render(D);
}).catch(() => {
  $('dayLabel').textContent = 'Could not load the latest numbers. Refresh to try again.';
});

function render(D) {
  const S = D.settings;
  if (/demo/.test(location.search)) { const x = sample(); S.raised = x.raised; D.log = x.log; D.updates = x.updates; $('demo').hidden = false; }
  const log = (D.log || []).slice().sort((a, b) => a.day - b.day);
  const jg = S.justgiving;

  const R = D.rowers.map((r, i) => {
    const km = log.map(d => +d.km?.[i] || 0);
    const min = log.map(d => +d.min?.[i] || 0);
    const total = km.reduce((a, b) => a + b, 0);
    return { ...r, i, km, min, total, best: Math.max(0, ...km), rowed: km.filter(x => x > 0).length };
  });
  const total = R.reduce((a, r) => a + r.total, 0);
  const done = log.length;
  const left = Math.max(0, S.target - total);
  const daysLeft = Math.max(0, S.days - done);

  // Hero
  const pad = n => { const s = Math.round(n).toLocaleString('en-GB'); const full = (S.target * 1000).toLocaleString('en-GB'); const lead = full.slice(0, Math.max(0, full.length - s.length)).replace(/\d/g, '0'); return (lead ? `<span>${lead}</span>` : '') + s; };
  const run = (to, ms, draw) => {
    if (reduce || !to) return draw(to);
    const t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / ms); draw(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  run(total * 1000, 1800, v => $('m').innerHTML = pad(v));
  $('unit').textContent = `metres rowed so far, out of ${(S.target * 1000).toLocaleString('en-GB')}` + (total ? '' : '. Day 1 is coming.');

  let label = done >= S.days ? 'Challenge complete' : done ? `Day ${done} of ${S.days}` : 'Starting soon';
  if (!done && S.start) {
    const [y, mo, d] = S.start.split('-').map(Number);
    const s = new Date(y, mo - 1, d), now = new Date(); now.setHours(0, 0, 0, 0);
    const diff = Math.round((s - now) / 864e5);
    const when = new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long'}).format(s);
    label = diff > 1 ? `Starts in ${diff} days, on ${when}` : diff === 1 ? 'Starts tomorrow' : diff === 0 ? 'Day 1 is today' : label;
  }
  $('dayLabel').textContent = label;
  $('left').textContent = f1(left);
  $('daysLeft').textContent = daysLeft;
  $('pace').textContent = daysLeft ? f1(left / daysLeft) : '–';
  $('raisedS').textContent = gbp(S.raised);
  document.querySelectorAll('.ruler span[data-k]').forEach(s => s.classList.toggle('done', total >= +s.dataset.k));
  const grow = (el, frac) => el && requestAnimationFrame(() => requestAnimationFrame(() => el.style.transform = `scaleX(${Math.min(1, Math.max(0, frac))})`));
  grow($('fill'), total / S.target);
  grow($('mbar'), S.raised / S.goal);

  // Standings
  const ranked = [...R].sort((a, b) => b.total - a.total);
  const top = ranked[0]?.total || 0;
  $('board').innerHTML = ranked.map((r, k) => {
    const lead = top > 0 && r.total === top;
    const pct = r.target ? Math.round(r.total / r.target * 100) : 0;
    const mins = r.min.reduce((a, b) => a + b, 0);
    const split = mins && r.total ? ` Avg split ${mmss(mins * 60 / (r.total * 2))}/500m.` : '';
    const meta = `${pct}% of ${r.target}km target. Best day ${f1(r.best)}km. ${r.rowed} ${r.rowed === 1 ? 'session' : 'sessions'}.${split}`;
    return `<div class="row${lead ? ' lead' : ''}">
      <div class="top"><div><h3>${total ? `<span class="rk">${['1st','2nd','3rd','4th'][k] || (k + 1) + 'th'}</span>` : ''}${esc(r.name)}</h3><p class="bio">${esc(r.bio)}</p></div>
      <div class="km">${f1(r.total)}<small>/ ${esc(r.target)} km</small></div></div>
      <div class="track"><i data-f="${Math.min(1, pct / 100)}"></i></div>
      ${total ? `<p class="meta">${meta}</p>` : ''}
    </div>`;
  }).join('');
  document.querySelectorAll('.track i').forEach(i => grow(i, +i.dataset.f));
  $('crew').textContent = `${D.cox.name} – 0km`;

  // Stats
  const show = S.show || {};
  const blocks = [];
  if (done && show.cumulative !== false) {
    blocks.push({ id: 'c-team', title: 'Team distance', cap: `Total km rowed against the pace needed to reach ${S.target}km on Day ${S.days}.`, draw: svg => {
      let c = 0; const pts = [[0, 0], ...log.map(d => [d.day, c += (d.km || []).reduce((a, b) => a + (+b || 0), 0)])];
      lineChart(svg, { xMax: S.days, yMax: S.target, yFmt: v => v + 'km', series: [{ name: 'Team', color: 'var(--hl)', pts }], ref: { pts: [[0, 0], [S.days, S.target]], name: 'On schedule' } });
    }});
    blocks.push({ id: 'c-each', title: 'Distance by rower', cap: 'Each person\u2019s running total, day by day.', draw: svg => {
      const series = R.map((r, i) => { let c = 0; return { name: r.name, color: colours[i % 4], pts: [[0, 0], ...log.map((d, j) => [d.day, c += r.km[j]])] }; });
      lineChart(svg, { xMax: S.days, yMax: Math.max(...R.map(r => r.target), ...R.map(r => r.total)), yFmt: v => v + 'km', series });
    }});
  }
  if (done && show.daily !== false) {
    blocks.push({ id: 'c-daily', title: 'Daily distance', cap: `Team km each day. The dashed line is the ${f1(S.target / S.days)}km a day needed.`, draw: svg => {
      barChart(svg, { xMax: S.days, vals: log.map(d => [d.day, (d.km || []).reduce((a, b) => a + (+b || 0), 0)]), ref: S.target / S.days, yFmt: v => v + 'km' });
    }});
  }
  const anyMin = log.some(d => (d.min || []).some(m => +m > 0));
  if (done && anyMin && show.pace !== false) {
    blocks.push({ id: 'c-pace', title: 'Average pace', cap: 'Average 500m split for each session. Lower is faster.', draw: svg => {
      const series = R.map((r, i) => ({ name: r.name, color: colours[i % 4], pts: log.map((d, j) => r.km[j] && r.min[j] ? [d.day, r.min[j] * 60 / (r.km[j] * 2)] : null).filter(Boolean) })).filter(s => s.pts.length);
      const all = series.flatMap(s => s.pts.map(p => p[1]));
      lineChart(svg, { xMax: S.days, xMin: 1, yMin: Math.floor(Math.min(...all) / 10) * 10 - 10, yMax: Math.ceil(Math.max(...all) / 10) * 10 + 10, yFmt: mmss, series, dots: true });
    }});
  }
  if (blocks.length) {
    $('charts').innerHTML = blocks.map(b => `<div class="chart-blk rv" id="${b.id}"><h3>${b.title}</h3><p class="cap">${b.cap}</p><svg role="img" aria-label="${b.title} chart"></svg></div>`).join('');
    const draws = blocks.map(b => () => b.draw($(b.id).querySelector('svg')));
    draws.forEach(f => f());
    let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; draws.forEach(f => f()); } });
  } else {
    $('stats').hidden = true;
    document.querySelector('nav a[href="#stats"]')?.remove();
  }

  // Diary
  const ups = D.updates || [];
  if (show.diary === false) $('diary').hidden = true;
  $('entries').innerHTML = ups.length
    ? [...ups].sort((a, b) => b.day - a.day).map(u => `<article class="entry rv"><div class="d">Day ${esc(u.day)}</div><div><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p></div>${u.link ? `<a href="${esc(u.link)}" target="_blank" rel="noopener">Watch</a>` : '<span></span>'}</article>`).join('')
    : `<div class="entry empty"><div class="d">Day 1</div><div><h3>Nothing here yet</h3><p>The first entry goes up after the first session. Follow us on Instagram to see it as soon as it lands.</p></div></div>`;

  // Photos
  const gal = (D.gallery || []).slice().reverse();
  if (gal.length && show.gallery !== false) {
    $('photos').hidden = false;
    $('rail').innerHTML = gal.slice(0, 10).map(g => `<a href="gallery.html#${esc(g.id)}"><img src="${esc(g.src)}" alt="${esc(g.caption)}" loading="lazy"><p>${g.day ? `Day ${esc(g.day)}. ` : ''}${esc(g.caption)}</p></a>`).join('');
  } else document.querySelector('nav a[href="gallery.html"]')?.toggleAttribute('hidden', !gal.length);

  // Milestones
  const ms = (D.milestones || []).slice().sort((a, b) => a.amount - b.amount);
  if (ms.length && show.milestones !== false) {
    $('milestones').hidden = false;
    const nextI = ms.findIndex(m => S.raised < m.amount);
    $('mlist').innerHTML = ms.map((m, k) => {
      const un = S.raised >= m.amount, nx = k === nextI, prev = k ? ms[k - 1].amount : 0;
      const frac = nx ? Math.max(0, Math.min(1, (S.raised - prev) / (m.amount - prev))) : 0;
      const tag = un ? (m.done ? (m.link ? `<a href="${esc(m.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Unlocked') : nx ? `${gbp(m.amount - S.raised)} to go` : 'Locked';
      return `<li class="mi${un ? ' un' : ''}${nx ? ' next' : ''}"><div class="amt">${gbp(m.amount)}</div><div class="body"><h3>${esc(m.text)}</h3>${nx ? `<div class="trk"><i style="transform:scaleX(${frac})"></i></div>` : ''}${un && !m.done ? '<p class="sub">Coming soon on our Instagram.</p>' : ''}</div><span class="tag">${tag}</span></li>`;
    }).join('');
  }

  // Challenges
  const CH = D.challenges || {};
  if ((CH.menu || []).length && show.challenges !== false) {
    $('challenges').hidden = false;
    $('menu').innerHTML = CH.menu.slice().sort((a, b) => a.price - b.price).map(c => `<div class="item"><div class="pr">${gbp(c.price)}</div><div><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></div></div>`).join('');
    $('chHow1').innerHTML = jg ? `Give the amount on <a href="${esc(jg)}" target="_blank" rel="noopener">our JustGiving page</a>.` : 'Give the amount on JustGiving. Our page opens as soon as our charity partner confirms.';
    const cl = (CH.log || []).slice().reverse();
    $('chLog').innerHTML = cl.length ? `<h3 class="done-h">Requested so far</h3><ul class="dl">${cl.map(c => `<li><div><b>${esc(c.what)}</b><br><span>${c.from ? 'Requested by ' + esc(c.from) : 'Anonymous request'}${c.who ? ', for ' + esc(c.who) : ''}</span></div><span class="st${c.done ? ' d' : ''}">${c.done ? (c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Coming up'}</span></li>`).join('')}</ul>` : '';
  } else document.querySelector('nav a[href="#challenges"]')?.remove();

  // Help: give, share, follow
  $('mHead').textContent = `${gbp(S.raised)} raised of ${gbp(S.goal)}`;
  if (S.raised >= S.goal) $('mNote').textContent = 'We hit the target. Thank you. Anything extra still goes straight to the charity.';
  else if (!jg) $('mNote').textContent = `Donations open as soon as our charity partner confirms. When they do, ${Math.ceil(S.goal / 10)} people giving £10 gets us there.`;
  else $('mNote').textContent = `If ${Math.ceil((S.goal - S.raised) / 10)} more people give £10, we\u2019re there.`;
  document.querySelectorAll('.primary').forEach(a => {
    if (jg) { a.href = jg; a.textContent = 'Donate'; a.target = '_blank'; a.rel = 'noopener'; }
    else if (S.instagram) { a.href = S.instagram; a.textContent = a.closest('.hero') ? 'Follow for Day 1' : 'Follow'; a.target = '_blank'; a.rel = 'noopener'; }
  });
  document.querySelectorAll('.navd').forEach(a => { if (jg) { a.href = jg; a.target = '_blank'; a.rel = 'noopener'; } });
  if (jg && S.instagram) Object.assign($('second'), { textContent: 'Follow for Day 1', href: S.instagram, target: '_blank', rel: 'noopener' });
  if (S.charity) $('charityFact').innerHTML = `<b>${esc(S.charity)}${S.charityNumber ? ` (registered charity ${esc(S.charityNumber)})` : ''}</b>${esc(S.charityWhat || 'Our official charity partner.')}`;
  if (S.photo) { $('photoImg').src = S.photo; $('photoImg').alt = S.photoCaption || 'The More Than a Metre team'; $('photoCap').textContent = S.photoCaption || ''; $('photo').hidden = false; }
  if (jg) Object.assign($('jg'), { href: jg, target: '_blank', rel: 'noopener' });
  else { $('jg').textContent = 'JustGiving coming soon'; $('jg').setAttribute('aria-disabled', 'true'); $('giveTxt').textContent = 'The donate button goes live here once the charity confirms.'; }
  if (S.charity) $('charity').innerHTML = `Every penny goes to <b style="color:var(--ink)">${esc(S.charity)}</b>.`;

  const shareUrl = location.origin + location.pathname;
  const shareText = `Four of us are rowing ${S.target}km in ${S.days} days for mental health. Follow along or chip in:`;
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl);
  const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); };
  const copy = async () => { try { await navigator.clipboard.writeText(shareUrl); toast('Link copied'); } catch { toast('Copy the link from your address bar'); } };
  $('copy').addEventListener('click', copy);
  $('share2').addEventListener('click', () => { if (navigator.share) navigator.share({ title: 'More Than a Metre', text: shareText, url: shareUrl }).catch(() => {}); else copy(); });
  const socials = [['Instagram', S.instagram], ['TikTok', S.tiktok]].filter(s => s[1]);
  $('follow').innerHTML = socials.map(([n, u], i) => `<a class="wbtn${i ? ' o' : ''}" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
  $('soc').innerHTML = [...socials, ['JustGiving', jg]].filter(s => s[1]).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('');

  reveal();
}

// ---------- charts ----------
function svgEl(svg) {
  const W = svg.clientWidth || 600, H = svg.clientHeight || 300;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = '';
  const add = (tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; svg.appendChild(e); return e; };
  return { W, H, add };
}
function nice(range) { const p = 10 ** Math.floor(Math.log10(range / 4)), f = range / 4 / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function axes(add, W, H, P, xMin, xMax, yMin, yMax0, yFmt) {
  const st = nice(yMax0 - yMin || 1), yMax = Math.ceil(yMax0 / st) * st;
  const x = v => P.l + (v - xMin) / (xMax - xMin) * (W - P.l - P.r);
  const y = v => H - P.b - (v - yMin) / (yMax - yMin || 1) * (H - P.t - P.b);
  for (let v = yMin; v <= yMax + 1e-9; v += st) {
    add('line', { class: 'grid', x1: P.l, x2: W - P.r, y1: y(v), y2: y(v) });
    add('text', { x: P.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, yFmt(Math.round(v)));
  }
  const step = W < 520 ? 2 : 1;
  for (let d = Math.max(1, xMin); d <= xMax; d += step) add('text', { x: x(d), y: H - 6, 'text-anchor': 'middle' }, d);
  return { x, y };
}
function lineChart(svg, o) {
  const { W, H, add } = svgEl(svg);
  const P = { l: 52, r: W < 520 ? 64 : 96, t: 14, b: 26 };
  const xMin = o.xMin ?? 0, yMin = o.yMin ?? 0;
  const { x, y } = axes(add, W, H, P, xMin, o.xMax, yMin, o.yMax, o.yFmt);
  if (o.ref) {
    add('path', { class: 'tgt', d: o.ref.pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]) + ' ' + y(p[1])).join('') });
    const e = o.ref.pts[o.ref.pts.length - 1];
    add('text', { x: x(e[0]) + 6, y: y(e[1]) + 4, class: 'lbl', fill: 'var(--or)', style: 'fill:var(--or)' }, o.ref.name);
  }
  const ends = [];
  o.series.forEach(s => {
    if (!s.pts.length) return;
    const p = add('path', { class: 'ln draw', stroke: s.color, d: s.pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]) + ' ' + y(p[1])).join('') });
    p.style.stroke = s.color;
    const len = p.getTotalLength(); p.style.setProperty('--len', len);
    if (o.dots) s.pts.forEach(q => { const c = add('circle', { cx: x(q[0]), cy: y(q[1]), r: 3.5 }); c.style.fill = s.color; });
    const e = s.pts[s.pts.length - 1];
    ends.push({ x: x(e[0]), y: y(e[1]), name: s.name, color: s.color });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  ends.forEach(e => { const t = add('text', { x: e.x + 8, y: e.y + 4, class: 'lbl' }, e.name); t.style.fill = e.color; });
}
function barChart(svg, o) {
  const { W, H, add } = svgEl(svg);
  const P = { l: 52, r: 16, t: 14, b: 26 };
  const yMax = Math.ceil(Math.max(o.ref * 1.3, ...o.vals.map(v => v[1])) / 10) * 10;
  const { x, y } = axes(add, W, H, P, 0.5, o.xMax + 0.5, 0, yMax, o.yFmt);
  const bw = (W - P.l - P.r) / o.xMax * 0.62;
  o.vals.forEach(([d, v], i) => {
    const r = add('rect', { class: 'bar', x: x(d) - bw / 2, y: y(v), width: bw, height: y(0) - y(v), rx: 3 });
    r.style.fill = v >= o.ref ? 'var(--or)' : 'var(--hl)';
    r.style.transitionDelay = i * 60 + 'ms';
  });
  add('line', { class: 'tgt', x1: P.l, x2: W - P.r, y1: y(o.ref), y2: y(o.ref) });
}

// ---------- scroll ----------
function reveal() {
  const els = [...document.querySelectorAll('.rv, .chart-blk, main section:not([hidden]) .head, .row, .mi, .item, .how > div, .way, .facts li, .slogan .big, .hl, .about .txt, .stats > div')];
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  els.forEach((e, i) => { e.classList.add('rv'); if (e.getBoundingClientRect().top < innerHeight * .9) e.classList.add('in'); else if (e.matches('.row, .way, .facts li, .stats > div, .hl')) e.style.transitionDelay = (i % 4) * 70 + 'ms'; });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  els.forEach(e => io.observe(e));
}
{
  const prog = document.getElementById('prog');
  let ticking = false;
  const upd = () => { const h = document.documentElement; prog.style.setProperty('--p', h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)); ticking = false; };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  upd();
}
}
