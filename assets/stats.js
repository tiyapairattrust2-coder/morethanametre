// More Than a Metre: stats page. Reads data.json (what the admin page saves).
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf = (n, d = 1) => new Intl.NumberFormat('en-GB', {minimumFractionDigits: d, maximumFractionDigits: d}).format(n);
const int = n => Math.round(n).toLocaleString('en-GB');
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const hm = min => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`;
// Validated for the navy surface (fixed order, never cycled). Every line is also named at its end.
const COL = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const demo = /demo/.test(location.search);

const sample = D => {
  D.log = [[11.2,9.6,10.4,8.1],[10.8,10.1,9.9,9.6],[12.4,8.8,10.6,10.9],[9.5,10.3,11.1,11.8],[11.9,9.2,10.2,12.6],[10.6,10.7,9.4,12.1],[12.2,9.9,10.8,13.0]]
    .map((km, d) => ({ day: d + 1, km, min: km.map((k, i) => +(k * (4.6 + i * 0.12 - d * 0.03)).toFixed(1)) }));
};

fetch('data.json?v=' + Date.now()).then(r => r.json()).then(D => { if (demo) { sample(D); $('demo').hidden = false; } render(D); })
  .catch(() => { $('out').innerHTML = '<div class="panel empty"><h2>Couldn’t load the numbers</h2><p>Refresh the page to try again.</p></div>'; });

// ---------- tooltip ----------
const tip = $('tip');
const showTip = (html, e) => { tip.innerHTML = html; tip.classList.add('on'); moveTip(e); };
const moveTip = e => { const x = Math.min(innerWidth - tip.offsetWidth - 12, e.clientX + 14), y = Math.min(innerHeight - tip.offsetHeight - 12, e.clientY + 14); tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
const hideTip = () => tip.classList.remove('on');
document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (t) showTip(t.dataset.tip, e); else if (!e.target.closest?.('.hit')) hideTip(); });

// ---------- every single row, straight from the erg screens ----------
// data.json "rows": who, m (metres), s (seconds), and optional splits as [label, seconds, metres]
// rounds .05 down, like the Concept2 screen does
const tenths = s => { const t = Math.ceil(s * 10 - .501); return `${Math.floor(t / 600)}:${String(Math.floor(t % 600 / 10)).padStart(2, '0')}.${t % 10}`; };
const pace = (s, m) => tenths(s / m * 500);
const clock = s => Math.abs(s - Math.round(s)) > .04 ? tenths(s) : mmss(s);
function everyRow(D) {
  const rows = (D.rows || []).filter(r => r.m > 0 && r.s > 0); if (!rows.length || demo) return '';
  const who = [...new Set(rows.map(r => r.who))].map(n => { const l = rows.filter(r => r.who === n); return { n, l, m: l.reduce((a, r) => a + r.m, 0), s: l.reduce((a, r) => a + r.s, 0) }; }).sort((a, b) => b.m - a.m);
  return `<section class="blk"><h2>Every row</h2><p class="sub">Each time and split, straight off the erg screens. A split is how long 500m takes, so lower is faster.</p>
    <div class="rows">${who.map(w => { const best = w.l.length > 1 ? Math.min(...w.l.map(r => r.s / r.m)) : 0; return `<article class="panel"><header><h3>${esc(w.n)}</h3><p>${int(w.m)}m in ${w.s < 3600 ? Math.round(w.s / 60) + 'm' : hm(w.s / 60)}</p></header>
      <div class="tw"><table><thead><tr><th>Row</th><th>Distance</th><th>Time</th><th>Split</th></tr></thead><tbody>${w.l.map((r, i) =>
        `<tr${best && r.s / r.m === best ? ' class="best"' : ''}><td>${i + 1}</td><td>${int(r.m)}m</td><td>${clock(r.s)}</td><td>${pace(r.s, r.m)}</td></tr>`
        + (r.splits || []).map(x => `<tr class="sp"><td>${esc(x[0])}</td><td>${int(x[2])}m</td><td>${clock(x[1])}</td><td>${pace(x[1], x[2])}</td></tr>`).join('')).join('')}</tbody></table></div></article>`; }).join('')}</div></section>`;
}

function render(D) {
  const S = D.settings, log = (D.log || []).slice().sort((a, b) => a.day - b.day);
  const loose = demo ? [] : (D.rows || []).filter(x => x.m > 0 && x.s > 0 && !x.day); // rows that aren't part of a logged day still count
  if (!log.length && !loose.length) {
    $('out').innerHTML = `<div class="panel empty"><h2>Day 1 is on ${new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(S.start))}</h2>
      <p>Nothing to show yet. As soon as we log the first session, this page fills up with who’s rowed the most, how long it took, our splits and a few silly comparisons.</p>
      <a href="stats.html?demo">See what it’ll look like, with made-up numbers</a></div>`;
    return;
  }
  const R = D.rowers.map((r, i) => {
    const km = log.map(d => +d.km?.[i] || 0), min = log.map(d => +d.min?.[i] || 0);
    const sessions = km.map((k, j) => ({ day: log[j].day, km: k, min: min[j], split: k && min[j] ? min[j] * 60 / (k * 2) : null })).filter(s => s.km > 0);
    const own = loose.filter(x => x.who === r.name).map(x => ({ km: x.m / 1000, min: x.s / 60, split: x.s / x.m * 500 })), base = own.reduce((a, x) => a + x.km, 0);
    const total = km.reduce((a, b) => a + b, 0) + base, mins = min.reduce((a, b) => a + b, 0) + own.reduce((a, x) => a + x.min, 0);
    const timed = [...sessions.filter(s => s.split), ...own];
    const tKm = timed.reduce((a, s) => a + s.km, 0), tMin = timed.reduce((a, s) => a + s.min, 0);
    const mean = sessions.length ? (total - base) / sessions.length : 0;
    const sd = sessions.length > 1 ? Math.sqrt(sessions.reduce((a, s) => a + (s.km - mean) ** 2, 0) / sessions.length) : 0;
    // Concept2's own display formulas: watts = 2.80 / pace³ (pace in seconds per metre); kcal per hour = 4 × watts + 300
    const kcal = timed.reduce((a, s) => { const p = s.split / 500, w = 2.8 / p ** 3; return a + (4 * w + 300) * s.min / 60; }, 0);
    return { ...r, base, own, count: sessions.length + own.length, i, col: COL[i % 4], km, min, sessions, total, mins, split: tKm ? tMin * 60 / (tKm * 2) : null, kcal, sd, mean };
  });
  const guestKm = (D.guests || []).reduce((a, g) => a + (g.name ? +g.km || 0 : 0), 0); // people who joined us count towards the 600km
  const total = R.reduce((a, r) => a + r.total, 0) + guestKm, mins = R.reduce((a, r) => a + r.mins, 0);
  const tAll = R.flatMap(r => [...r.sessions.filter(s => s.split), ...r.own]);
  const avgSplit = tAll.length ? tAll.reduce((a, s) => a + s.min, 0) * 60 / (tAll.reduce((a, s) => a + s.km, 0) * 2) : null;
  const sessions = R.reduce((a, r) => a + r.count, 0), kcal = R.reduce((a, r) => a + r.kcal, 0);

  $('intro').textContent = !log.length ? 'Every metre, minute and split so far, updated as each of us logs a row.' : `Day ${log.length} of ${S.days}. Every metre, minute and split so far, updated as each of us logs a session.`;

  const far = [
    [total / 2, 'laps of Dorney Lake'],
    [total / 33, 'English Channel crossings'],
    [total / 42.195, 'marathons'],
    [total / 346 * 100, '% of the Thames']
  ];

  $('out').innerHTML = `
  <section class="blk" aria-label="Totals"><div class="tiles">
    <div class="panel tile big"><b>${int(total * 1000)}</b><small>metres of ${int(S.target * 1000)}${guestKm ? `, ${int(guestKm * 1000)} from people who joined us` : ''}</small></div>
    <div class="panel tile"><b>${Math.round(mins / 60)}h</b><small>on the erg</small></div>
    <div class="panel tile"><b>${avgSplit ? mmss(avgSplit) : '–'}</b><small>average 500m split</small></div>
    <div class="panel tile"><b>${sessions}</b><small>sessions logged</small></div>
    <div class="panel tile"><b>${int(kcal)}</b><small>calories burned</small></div>
  </div></section>

  <section class="blk"><h2>How far is that?</h2>
    <div class="far">${far.map(([v, t]) => `<div><b>${nf(v, v < 10 ? 1 : 0)}</b><span>${t}</span></div>`).join('')}</div></section>

  <section class="blk"><h2>Who’s done what</h2>
    <div class="two">
      <div class="panel cp"><h3>Metres rowed</h3><p class="cap">Total per person</p><svg id="cMetres"></svg></div>
      <div class="panel cp"><h3>Time taken</h3><p class="cap">Hours on the erg per person</p><svg id="cTime"></svg></div>
    </div></section>

  ${everyRow(D)}

  ${!log.length ? '' : `<section class="blk"><h2>The race</h2><p class="sub">Running total for each of us, day by day. The dashed line is the ${S.minDaily || 7}km a day minimum. There's no cap, so whoever rows the most wins.</p>
    <div class="panel cp"><svg id="cRace"></svg>${legend(R)}<button class="btn ghost rbtn" type="button" id="replay">Replay the race</button></div></section>

  <section class="blk"><h2>Splits</h2><p class="sub">Average time per 500m in each session. Lower is faster.</p>
    <div class="panel cp"><svg id="cSplit"></svg>${legend(R)}</div></section>

  <section class="blk"><h2>Every session</h2><p class="sub">Kilometres rowed by each of us on each day. Brighter blue means further. Empty squares are days still to come.</p>
    <div class="panel cp" id="heat"></div></section>

  <section class="blk"><h2>Awards so far</h2><p class="sub">Handed out automatically. Arguments go in the group chat.</p>
    <ul class="panel aw" style="padding-top:0;padding-bottom:0">${awards(R, log)}</ul></section>

  <section class="blk"><details><summary>Show every number as a table</summary><div class="tw">${table(R, log)}</div></details></section>`}`;

  const draw = () => {
    hbars($('cMetres'), R.map(r => ({ name: r.name, col: r.col, v: r.total * 1000, label: int(r.total * 1000) + 'm', tip: `<b>${esc(r.name)}</b><br>${int(r.total * 1000)}m in ${r.count} ${r.count === 1 ? 'session' : 'sessions'}<br>${r.target}km is the minimum` })));
    hbars($('cTime'), R.map(r => ({ name: r.name, col: r.col, v: r.mins, label: hm(r.mins), tip: `<b>${esc(r.name)}</b><br>${hm(r.mins)} on the erg${r.split ? `<br>Average split ${mmss(r.split)}/500m` : ''}` })));
    if (!log.length) return;
    race($('cRace'), R, log, S, log.length);
    splits($('cSplit'), R, log, S);
    heat($('heat'), R, log, S);
  };
  draw();
  let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 30) { w = innerWidth; draw(); } });
  if ($('replay')) $('replay').onclick = () => {
    let d = 0; const btn = $('replay'); btn.disabled = true;
    const step = () => { d++; race($('cRace'), R, log, S, d); if (d < log.length) setTimeout(step, reduce ? 0 : 450); else btn.disabled = false; };
    step();
  };
}

const legend = R => `<div class="legend">${R.map(r => `<span><i style="background:${r.col}"></i>${esc(r.name)}</span>`).join('')}</div>`;

// ---------- svg helpers ----------
function svgEl(svg, H) {
  const W = svg.clientWidth || svg.parentNode.clientWidth || 600;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = '';
  const add = (tag, attrs, text, parent = svg) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; parent.appendChild(e); return e; };
  return { W, add };
}
function nice(range, n = 4) { const p = 10 ** Math.floor(Math.log10(range / n)), f = range / n / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

// horizontal bars, rounded only at the data end, colour follows the person
function hbars(svg, rows) {
  const rh = 34, gap = 14, H = rows.length * (rh + gap);
  const { W, add } = svgEl(svg, H);
  const L = 74, Rr = 92, max = Math.max(...rows.map(r => r.v), 1);
  rows.forEach((r, i) => {
    const y = i * (rh + gap), w = Math.max(r.v ? 4 : 0, (W - L - Rr) * r.v / max);
    add('text', { x: 0, y: y + rh / 2 + 5, class: 'nm' }, r.name);
    add('rect', { x: L, y, width: W - L - Rr, height: rh, fill: 'rgba(243,238,230,.04)', rx: 4 });
    if (w) add('path', { d: `M${L},${y}h${w - 4}a4,4 0 0 1 4,4v${rh - 8}a4,4 0 0 1 -4,4h${-(w - 4)}z`, fill: r.col });
    add('text', { x: L + w + 10, y: y + rh / 2 + 5, class: 'v' }, r.label);
    add('rect', { x: 0, y: y - gap / 2, width: W, height: rh + gap, class: 'hit', 'data-tip': r.tip });
  });
}

// line chart with crosshair tooltip and names at the line ends
function lines(svg, o) {
  const H = Math.max(240, Math.min(380, (svg.parentNode.clientWidth || 600) * .45));
  const { W, add } = svgEl(svg, H);
  const P = { l: 52, r: W < 520 ? 70 : 96, t: 12, b: 26 };
  const st = nice(o.yMax - o.yMin), yMax = Math.ceil(o.yMax / st) * st, yMin = o.yMin;
  const x = v => P.l + (v - o.xMin) / (o.xMax - o.xMin) * (W - P.l - P.r);
  const y = v => H - P.b - (v - yMin) / (yMax - yMin || 1) * (H - P.t - P.b);
  for (let v = yMin; v <= yMax + 1e-9; v += st) { add('line', { class: 'grid', x1: P.l, x2: W - P.r, y1: y(v), y2: y(v) }); add('text', { x: P.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, o.yFmt(v)); }
  for (let d = Math.max(1, Math.ceil(o.xMin)); d <= o.xMax; d += W < 520 ? 2 : 1) add('text', { x: x(d), y: H - 6, 'text-anchor': 'middle' }, d);
  (o.refs || []).forEach(rf => add('path', { class: 'tgt', d: `M${x(rf[0][0])} ${y(rf[0][1])}L${x(rf[1][0])} ${y(rf[1][1])}`, style: `stroke:${rf[2] || 'var(--or)'};opacity:.45` }));
  const ends = [];
  o.series.forEach(s => {
    if (!s.pts.length) return;
    add('path', { class: 'ln', d: s.pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]) + ' ' + y(p[1])).join(''), style: `stroke:${s.col}` });
    s.pts.forEach(p => add('circle', { cx: x(p[0]), cy: y(p[1]), r: 4, fill: s.col, stroke: '#0a2149', 'stroke-width': 2 }));
    const e = s.pts[s.pts.length - 1]; ends.push({ x: x(e[0]), y: y(e[1]), name: s.name });
  });
  ends.sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 16) ends[i].y = ends[i - 1].y + 16;
  ends.forEach(e => add('text', { x: e.x + 10, y: e.y + 4, class: 'nm' }, e.name));
  // crosshair: one wide hit column per day, tooltip lists everyone that day
  const xh = add('line', { class: 'xh', y1: P.t, y2: H - P.b });
  const days = [...new Set(o.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
  const colW = (W - P.l - P.r) / Math.max(1, o.xMax - o.xMin);
  days.forEach(d => {
    const r = add('rect', { x: x(d) - colW / 2, y: P.t, width: colW, height: H - P.t - P.b, class: 'hit' });
    const rows = o.series.map(s => ({ s, p: s.pts.find(p => p[0] === d) })).filter(z => z.p).sort((a, b) => o.better(b.p[1], a.p[1]));
    const html = `<b>Day ${d}</b>` + rows.map(z => `<div class="r"><span><i style="background:${z.s.col}"></i>${esc(z.s.name)}</span><b>${o.yFmt(z.p[1], true)}</b></div>`).join('');
    r.addEventListener('pointerenter', e => { xh.setAttribute('x1', x(d)); xh.setAttribute('x2', x(d)); xh.style.opacity = .6; showTip(html, e); });
    r.addEventListener('pointermove', moveTip);
    r.addEventListener('pointerleave', () => { xh.style.opacity = 0; hideTip(); });
  });
}

function race(svg, R, log, S, upTo) {
  const series = R.map(r => { let c = r.base; return { name: r.name, col: r.col, pts: [[0, c], ...log.slice(0, upTo).map((d, j) => [d.day, c += r.km[j]])] }; });
  lines(svg, { xMin: 0, xMax: S.days, yMin: 0, yMax: Math.max(...R.map(r => r.target || 0), ...R.map(r => r.total), 1),
    yFmt: (v, t) => t ? nf(v) + 'km' : v + 'km', series, better: (a, b) => a - b,
    refs: R.map(r => [[0, 0], [S.days, r.target || S.target / R.length], r.col]).filter((rf, i, a) => a.findIndex(z => z[1][1] === rf[1][1]) === i).map(rf => [rf[0], rf[1], 'var(--soft)']) });
}

function splits(svg, R, log, S) {
  const series = R.map(r => ({ name: r.name, col: r.col, pts: r.sessions.filter(s => s.split).map(s => [s.day, s.split]) })).filter(s => s.pts.length);
  if (!series.length) { svg.outerHTML = '<p class="cap">Splits show up once we log erg times as well as distances.</p>'; return; }
  const all = series.flatMap(s => s.pts.map(p => p[1]));
  lines(svg, { xMin: 1, xMax: Math.max(S.days, 2), yMin: Math.floor(Math.min(...all) / 10) * 10 - 10, yMax: Math.ceil(Math.max(...all) / 10) * 10 + 10,
    yFmt: v => mmss(v), series, better: (a, b) => b - a });
}

function heat(el, R, log, S) {
  const max = Math.max(...R.flatMap(r => r.km), 1);
  // one hue, five steps, dim to bright on the navy surface
  const steps = ['#0c2a5c', '#14407f', '#1f5aa8', '#338ced', '#7db8ff'];
  const shade = v => v <= 0 ? 'rgba(243,238,230,.05)' : steps[Math.min(4, Math.floor(v / max * 4.999))];
  const cols = S.days;
  let h = `<div class="hm" style="grid-template-columns:auto repeat(${cols},minmax(0,1fr))"><span></span>${Array.from({ length: cols }, (_, i) => `<span class="h">${i + 1}</span>`).join('')}`;
  R.forEach(r => {
    h += `<span class="n">${esc(r.name)}</span>` + Array.from({ length: cols }, (_, i) => {
      const j = log.findIndex(d => d.day === i + 1);
      if (j < 0) return '<span class="c fut"></span>';
      const k = r.km[j], m = r.min[j];
      return `<span class="c" style="background:${shade(k)}" data-tip="<b>${esc(r.name)}, Day ${i + 1}</b><br>${k ? nf(k) + 'km' + (m ? ` in ${mmss(m * 60)}` : '') : 'Rest day'}"></span>`;
    }).join('');
  });
  h += `</div><div class="scale">Less <span>${steps.map(c => `<i style="background:${c}"></i>`).join('')}</span> More</div>`;
  el.innerHTML = '<h3>Day by day</h3><p class="cap">Hover a square for the distance and time.</p>' + h;
}

function awards(R, log) {
  const all = R.flatMap(r => r.sessions.map(s => ({ ...s, who: r.name })));
  const out = [];
  const longest = all.sort((a, b) => b.km - a.km)[0];
  if (longest) out.push(['Longest session', `${esc(longest.who)} on Day ${longest.day}`, nf(longest.km) + 'km']);
  const fastest = all.filter(s => s.split).sort((a, b) => a.split - b.split)[0];
  if (fastest) out.push(['Fastest split', `${esc(fastest.who)} on Day ${fastest.day}`, mmss(fastest.split)]);
  const ergRat = [...R].sort((a, b) => b.mins - a.mins)[0];
  if (ergRat?.mins) out.push(['Erg rat', `Most time on the machine: ${esc(ergRat.name)}`, hm(ergRat.mins)]);
  const steady = R.filter(r => r.sessions.length > 2).sort((a, b) => a.sd / a.mean - b.sd / b.mean)[0];
  if (steady) out.push(['Most consistent', `${esc(steady.name)}’s daily distance barely changes`, '±' + nf(steady.sd) + 'km']);
  const imp = R.map(r => { const t = r.sessions.filter(s => s.split); return t.length > 1 ? { name: r.name, d: t[0].split - t[t.length - 1].split } : null; }).filter(Boolean).sort((a, b) => b.d - a.d)[0];
  if (imp && imp.d > 0) out.push(['Most improved', `${esc(imp.name)}’s split, first session to latest`, '−' + nf(imp.d, 1) + 's']);
  const streak = R.map(r => { let best = 0, cur = 0; r.km.forEach(k => { cur = k > 0 ? cur + 1 : 0; best = Math.max(best, cur); }); return { name: r.name, best }; }).sort((a, b) => b.best - a.best)[0];
  if (streak?.best > 1) out.push(['Longest streak', `${esc(streak.name)}, days in a row without a rest`, streak.best + ' days']);
  return out.map(([t, p, v]) => `<li><div><h3>${t}</h3><p>${p}</p></div><b>${v}</b></li>`).join('');
}

function table(R, log) {
  return `<table><thead><tr><th>Day</th>${R.map(r => `<th>${esc(r.name)} km</th><th>${esc(r.name)} time</th>`).join('')}<th>Team km</th></tr></thead><tbody>${log.map((d, j) => `<tr><td>${d.day}</td>${R.map(r => `<td>${r.km[j] ? nf(r.km[j]) : '–'}</td><td>${r.min[j] ? mmss(r.min[j] * 60) : '–'}</td>`).join('')}<td>${nf(R.reduce((a, r) => a + r.km[j], 0))}</td></tr>`).join('')}</tbody></table>`;
}

}
