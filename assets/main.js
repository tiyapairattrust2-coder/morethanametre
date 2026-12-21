// More Than a Metre: main page. All content comes from data.json, which the admin page edits.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf1 = new Intl.NumberFormat('en-GB', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const f1 = n => nf1.format(n);
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const colours = ['#f3eee6', '#ef6005', '#7aa7ff', '#8fd3bd'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const demo = /demo/.test(location.search);

// Placeholder pictures for ?demo, drawn locally so the preview needs no downloads.
const pic = (label, hue, w = 800, h = 1000) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = `hsl(${hue} 35% 30%)`; x.fillRect(0, 0, w, h);
  x.fillStyle = `hsl(${hue} 30% 42%)`; x.beginPath(); x.arc(w / 2, h * .42, w * .2, 0, 7); x.fill(); x.fillRect(w * .22, h * .66, w * .56, h * .4);
  x.fillStyle = 'rgba(255,255,255,.7)'; x.font = `600 ${w * .07}px sans-serif`; x.fillText(label, w * .06, h * .94);
  return c.toDataURL('image/jpeg', .7);
};
const sample = D => {
  D.settings.raised = 1135;
  D.log = [[11.2,9.6,10.4,8.1],[10.8,10.1,9.9,9.6],[12.4,8.8,10.6,10.9],[9.5,10.3,11.1,11.8],[11.9,9.2,10.2,12.6],[10.6,10.7,9.4,12.1],[12.2,9.9,10.8,13.0]]
    .map((km, d) => ({ day: d + 1, km, min: km.map((k, i) => +(k * (4.6 + i * 0.12 - d * 0.03)).toFixed(1)) }));
  D.updates = [{ day: 1, title: 'Day one done', text: 'Sample entry. A two-line summary of the day goes here.', link: '#' }];
  [...D.rowers, D.cox].forEach((r, i) => r.photo ||= pic(r.name, 200 + i * 35));
  if (!(D.gallery || []).length) D.gallery = Array.from({ length: 9 }, (_, i) => ({ id: 'd' + i, src: pic('Photo ' + (i + 1), 190 + i * 22), caption: 'Sample caption', day: (i % 7) + 1 }));
};

// Live JustGiving total (via /api/raised). Falls back to the number saved in the admin page.
const live = Promise.race([
  fetch('/api/raised').then(r => r.ok ? r.json() : null).catch(() => null),
  new Promise(r => setTimeout(() => r(null), 2500))
]);
Promise.all([fetch('data.json?v=' + Date.now()).then(r => r.json()), live]).then(([D, L]) => {
  if (L && typeof L.raised === 'number' && !demo) { D.settings.raised = Math.max(L.raised, 0); D._donations = L.donations; }
  render(D);
}).catch(() => {
  $('dayLabel').textContent = 'Could not load the latest numbers. Refresh to try again.';
});

splitHeadline();

function render(D) {
  const S = D.settings;
  if (demo) { sample(D); $('demo').hidden = false; }
  const log = (D.log || []).slice().sort((a, b) => a.day - b.day);
  const jg = S.justgiving;
  const show = S.show || {};

  const R = D.rowers.map((r, i) => {
    const km = log.map(d => +d.km?.[i] || 0);
    const min = log.map(d => +d.min?.[i] || 0);
    const total = km.reduce((a, b) => a + b, 0);
    return { ...r, i, km, min, total, best: Math.max(0, ...km), rowed: km.filter(x => x > 0).length };
  });
  const rowTotal = R.reduce((a, r) => a + r.total, 0);
  const G = (D.guests || []).filter(g => g.name && +g.km > 0);
  const guestKm = G.reduce((a, g) => a + (+g.km || 0), 0);
  const total = rowTotal + guestKm; // guests' metres count towards the 600km
  const done = log.length;
  const left = Math.max(0, S.target - total);
  const daysLeft = Math.max(0, S.days - done);

  // ---------- hero ----------
  const full = (S.target * 1000).toLocaleString('en-GB');
  const pad = n => { const s = Math.round(n).toLocaleString('en-GB'); const lead = full.slice(0, Math.max(0, full.length - s.length)).replace(/\d/g, '0'); return (lead ? `<span>${lead}</span>` : '') + s; };
  const run = (to, ms, draw) => {
    if (reduce || !to) return draw(to);
    const t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / ms); draw(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  run(total * 1000, 1800, v => $('m').innerHTML = pad(v));
  $('unit').textContent = `metres rowed so far, out of ${full}` + (total ? '' : '. Day 1 is coming.');

  // countdown to Day 1 (midnight UK time), then the day count once we've started
  const lab = $('dayLabel');
  if (done >= S.days) lab.innerHTML = '<span class="cd-l">Challenge complete. Thank you.</span>';
  else if (done) lab.innerHTML = `<span class="cd-l">Day ${done} of ${S.days} done</span><span class="cd-sep"></span><span class="cd-t"><span><b>${f1(left / Math.max(1, daysLeft))}</b><i>km a day to finish</i></span></span>`;
  else if (S.start) {
    const [y, mo, d] = S.start.split('-').map(Number), t0 = Date.UTC(y, mo - 1, d);
    const two = n => String(n).padStart(2, '0');
    const tick = () => {
      const ms = t0 - Date.now();
      if (ms <= 0) { lab.innerHTML = '<span class="cd-l">Day 1 is today</span>'; return false; }
      const sec = Math.floor(ms / 1000), D = Math.floor(sec / 86400), H = Math.floor(sec / 3600) % 24, M = Math.floor(sec / 60) % 60, Sx = sec % 60;
      lab.innerHTML = `<span class="cd-l">Day 1 starts in</span><span class="cd-t"><span><b>${two(D)}</b><i>days</i></span><span><b>${two(H)}</b><i>hrs</i></span><span><b>${two(M)}</b><i>min</i></span><span><b>${two(Sx)}</b><i>sec</i></span></span>`;
      return true;
    };
    if (tick() && !reduce) { const h = setInterval(() => { if (!tick()) clearInterval(h); }, 1000); }
    lab.setAttribute('aria-label', `Day 1 starts ${new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(y, mo - 1, d))}`);
  }
  if (S.charity) $('lede').textContent = `Christmas holidays, one erg each, wherever we happen to be. We row until it adds up to 600km. The money goes to ${S.charity}, and we want ${gbp(S.goal)}.`;
  $('left').textContent = f1(left);
  $('daysLeft').textContent = daysLeft;
  $('pace').textContent = daysLeft ? f1(left / daysLeft) : '0';
  $('raisedS').textContent = gbp(S.raised);
  $('raisedOf').textContent = `raised of ${gbp(S.goal)}`;
  document.querySelectorAll('.ruler span[data-k]').forEach(s => s.classList.toggle('done', total >= +s.dataset.k));
  const grow = (el, frac) => el && requestAnimationFrame(() => requestAnimationFrame(() => el.style.transform = `scaleX(${Math.min(1, Math.max(0, frac))})`));
  grow($('fill'), total / S.target);
  grow($('mbar'), S.raised / S.goal);
  grow($('hbar'), S.raised / S.goal);
  $('hRaised').textContent = gbp(S.raised);
  $('hOf').textContent = `raised of ${gbp(S.goal)}` + (D._donations ? ` from ${D._donations} ${D._donations === 1 ? 'person' : 'people'}` : '');
  const nextM = (D.milestones || []).filter(m => S.raised < m.amount).sort((a, b) => a.amount - b.amount)[0];
  const unlock = nextM ? ` <b>${gbp(nextM.amount)}</b> unlocks: ${esc(nextM.text.split('. ')[0].replace(/\.$/, ''))}.` : '';
  if (!S.raised) $('hNext').innerHTML = 'Be the first to donate.' + unlock;
  else if (nextM) $('hNext').innerHTML = `${gbp(nextM.amount - S.raised)} to the next milestone.` + unlock;
  else if (S.raised < S.goal) $('hNext').textContent = `${gbp(S.goal - S.raised)} to go. Thank you to everyone who’s given so far.`;
  else if (S.raised >= S.goal) $('hNext').textContent = 'Target hit. Thank you. Anything extra still goes to the charity.';

  // ---------- crew ----------
  const ranked = rowTotal ? [...R].sort((a, b) => b.total - a.total) : R;
  const top = ranked[0]?.total || 0;
  const people = [...ranked.map((r, k) => ({ ...r, rank: rowTotal ? k + 1 : '' })), { ...D.cox, total: 0, cam: true }];
  $('board').innerHTML = people.map((r, k) => {
    const lead = !r.cam && top > 0 && r.total === top;
    const pct = top ? r.total / top : 0;
    let bio = r.bio || '', st = '';
    if (!r.cam && rowTotal) {
      const mins = r.min.reduce((a, b) => a + b, 0);
      const split = mins && r.total ? ` Average split ${mmss(mins * 60 / (r.total * 2))}/500m.` : '';
      const minD = S.minDaily || 7, hit = r.km.filter(x => x >= minD).length;
      const pos = lead ? 'In the lead.' : `${f1(top - r.total)}km behind ${ranked[0].name}.`;
      st = `${pos} Hit the ${minD}km minimum on ${hit} of ${done} days. Best day ${f1(r.best)}km.${split}`;
    }
    return `<li class="cr${lead ? ' lead' : ''}${r.cam ? ' cam' : ''}" data-k="${k}">
      <span class="rk">${r.rank ?? ''}</span>
      <div><h3 class="nm">${esc(r.name)}</h3><p class="bio">${esc(bio)}</p>${st ? `<p class="bio st">${esc(st)}</p>` : ''}</div>
      <div class="km">${r.cam ? '0' : f1(r.total)}<small>${r.cam ? 'km, behind the camera' : `km, ${S.minDaily || 7}km a day minimum`}</small></div>
      ${r.cam ? '' : `<div class="bar"><i data-f="${pct}"></i></div>`}
    </li>`;
  }).join('');
  $('board').classList.toggle('norank', !rowTotal);

  // ---------- join us: guest leaderboard ----------
  const gs = [...G].sort((a, b) => b.km - a.km);
  $('glist').innerHTML = gs.length
    ? gs.map((g, k) => { const m = +g.min || 0, sp = m ? ` · ${mmss(m * 60 / (g.km * 2))}/500m` : ''; return `<li><span class="rk">${k + 1}</span><b>${esc(g.name)}</b><span class="gkm">${f1(+g.km)}km<small>${m ? fmtMin(m) : ''}${sp}</small></span>${g.link ? `<a class="tlink" href="${esc(g.link)}" target="_blank" rel="noopener">Watch</a>` : '<span></span>'}</li>`; }).join('')
    : '<li class="empty">Nobody yet. Be the first.</li>';
  if (gs.length) $('gSum').textContent = `${gs.length} ${gs.length === 1 ? 'person has' : 'people have'} rowed ${f1(guestKm)}km with us so far.`;
  if (S.instagram) $('joinIg').href = S.instagram;
  document.querySelectorAll('.cr .bar i').forEach(i => grow(i, +i.dataset.f));
  const withPhotos = people.map((p, k) => p.photo ? k : -1).filter(k => k >= 0);
  if (withPhotos.length) {
    $('ghost').innerHTML = people.map((p, k) => p.photo ? `<img data-k="${k}" src="${esc(p.photo)}" alt="" loading="lazy" decoding="async">` : '').join('');
    ghosts();
  }

  // hero faces
  const faced = [...D.rowers, D.cox].filter(r => r.photo);
  if (faced.length) $('faces').innerHTML = `<span class="st">${faced.map(r => `<span class="fr"><img src="${esc(r.photo)}" alt="" decoding="async"></span>`).join('')}</span><span>${esc(D.rowers.map(r => r.name).join(', ').replace(/, ([^,]*)$/, ' and $1'))}, with ${esc(D.cox.name)}</span>`;

  // crew photo strip: the set is repeated twice so the loop is seamless
  const strip = (D.strip || []).filter(x => x.src);
  if (strip.length) {
    const one = strip.map(x => `<img src="${esc(x.src)}" alt="${esc(x.alt || 'One of the crew')}" loading="lazy" decoding="async">`).join('');
    $('belt').innerHTML = one + one.replace(/alt="[^"]*"/g, 'alt="" aria-hidden="true"');
    $('belt').style.setProperty('--dur', Math.max(30, strip.length * 7) + 's');
    $('strip').hidden = false;
  }

  // ---------- why ----------
  if (S.charity) $('charity').innerHTML = `<b>${esc(S.charity)}</b>${S.charityNumber ? `<small>Registered charity ${esc(S.charityNumber)}</small>` : ''}<p>${esc(S.charityWhat || '')} Donations go through JustGiving straight to them.</p>`;
  if (S.photo) { $('photoImg').src = S.photo; $('photoImg').alt = S.photoCaption || 'The More Than a Metre team'; $('photoCap').textContent = S.photoCaption || ''; $('photo').hidden = false; }

  // ---------- stats ----------
  const blocks = [];
  if (done && show.cumulative !== false) {
    blocks.push({ id: 'c-team', title: 'Team distance', cap: `Total km rowed against the pace needed to reach ${S.target}km on Day ${S.days}.`, draw: svg => {
      let c = 0; const pts = [[0, 0], ...log.map(d => [d.day, c += (d.km || []).reduce((a, b) => a + (+b || 0), 0)])];
      lineChart(svg, { xMax: S.days, yMax: S.target, yFmt: v => v + 'km', series: [{ name: 'Team', color: 'var(--ink)', pts }], ref: { pts: [[0, 0], [S.days, S.target]], name: 'On schedule' } });
    }});
    blocks.push({ id: 'c-each', title: 'Distance by rower', cap: 'Each person’s running total, day by day.', draw: svg => {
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
  if (blocks.length && $('charts')) {
    $('charts').innerHTML = blocks.map(b => `<div class="chart-blk rv" id="${b.id}"><h3>${b.title}</h3><p class="cap">${b.cap}</p><svg role="img" aria-label="${b.title} chart"></svg></div>`).join('');
    const draws = blocks.map(b => () => b.draw($(b.id).querySelector('svg')));
    draws.forEach(f => f());
    let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 40) { w = innerWidth; draws.forEach(f => f()); } });
  }

  // ---------- milestones and challenges ----------
  const ms = (D.milestones || []).slice().sort((a, b) => a.amount - b.amount);
  const CH = D.challenges || {};
  const showMs = ms.length && show.milestones !== false, showCh = (CH.menu || []).length && show.challenges !== false;
  if (showMs) {
    $('msWrap').hidden = false;
    const nextI = ms.findIndex(m => S.raised < m.amount);
    $('mlist').innerHTML = ms.map((m, k) => {
      const un = S.raised >= m.amount, nx = k === nextI, prev = k ? ms[k - 1].amount : 0;
      const frac = nx ? Math.max(0, Math.min(1, (S.raised - prev) / (m.amount - prev))) : 0;
      const tag = un ? (m.done ? (m.link ? `<a href="${esc(m.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Unlocked') : nx ? `${gbp(m.amount - S.raised)} to go` : 'Locked';
      return `<li class="mi${un ? ' un' : ''}${nx ? ' next' : ''}"><div class="mrow"><span class="amt">${gbp(m.amount)}</span><span class="tag">${tag}</span></div><h4>${esc(m.text)}</h4>${nx ? `<div class="trk"><i style="transform:scaleX(${frac})"></i></div><p class="sub">${gbp(S.raised)} raised so far</p>` : ''}${un && !m.done ? '<p class="sub">Coming soon on our Instagram.</p>' : ''}</li>`;
    }).join('');
  }
  if (showCh) {
    $('chWrap').hidden = false;
    $('menu').innerHTML = CH.menu.slice().sort((a, b) => a.price - b.price).map(c => `<li class="item"><span class="pr">${gbp(c.price)}</span><h4>${esc(c.title)}</h4><p>${esc(c.text)}</p></li>`).join('');
    $('chHow1').innerHTML = jg ? `Give the amount on <a href="${esc(jg)}" target="_blank" rel="noopener">our JustGiving page</a>.` : 'Give the amount on JustGiving once our page is live.';
    const cl = (CH.log || []).slice().reverse();
    $('chLog').innerHTML = cl.length ? `<h3 class="done-h">Requested so far</h3><ul class="dl">${cl.map(c => `<li><div><b>${esc(c.what)}</b><br><span>${c.from ? 'Requested by ' + esc(c.from) : 'Anonymous request'}${c.who ? ', for ' + esc(c.who) : ''}</span></div><span class="tag${c.done ? ' d' : ''}">${c.done ? (c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Coming up'}</span></li>`).join('')}</ul>` : '';
  }
  if (showMs || showCh) $('challenges').hidden = false;
  else document.querySelector('nav a[href="#challenges"]')?.remove();

  // ---------- photos ----------
  const gal = (D.gallery || []).slice().reverse();
  if (gal.length && show.gallery !== false) {
    $('photos').hidden = false;
    $('rail').innerHTML = gal.slice(0, 12).map(g => `<a href="gallery.html#${esc(g.id)}"><img src="${esc(g.src)}" alt="${esc(g.caption || 'Photo from the challenge')}" loading="lazy" decoding="async"><p>${g.day ? `<b>Day ${esc(g.day)}</b>` : ''}${esc(g.caption)}</p></a>`).join('')
      + `<a href="gallery.html"><div class="end">See all ${gal.length} photos</div></a>`;
    sideways();
  } else document.querySelector('nav a[href="#photos"]')?.remove();

  // ---------- diary ----------
  const ups = D.updates || [];
  if (show.diary === false) { $('diary').hidden = true; document.querySelector('nav a[href="#diary"]')?.remove(); }
  $('entries').innerHTML = ups.length
    ? [...ups].sort((a, b) => b.day - a.day).map(u => `<article class="entry rv"><div class="d">Day ${esc(u.day)}</div><div><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p></div>${u.link ? `<a class="tlink" href="${esc(u.link)}" target="_blank" rel="noopener">Watch</a>` : '<span></span>'}</article>`).join('')
    : `<div class="entry empty"><div class="d">Day 1</div><div><h3>Nothing here yet</h3><p>The first entry goes up after the first session. Follow us on Instagram to see it as soon as it lands.</p></div></div>`;

  // ---------- donate ----------
  $('mHead').textContent = gbp(S.raised);
  $('mOf').textContent = `raised of our ${gbp(S.goal)} target`;
  if (S.raised >= S.goal) $('mNote').textContent = 'We hit the target. Thank you. Anything extra still goes straight to the charity.';
  else if (!jg) $('mNote').textContent = `Donations open as soon as our charity partner confirms. When they do, ${Math.ceil(S.goal / 10)} people giving £10 gets us there.`;
  else $('mNote').textContent = `If ${Math.ceil((S.goal - S.raised) / 10)} more people give £10, we’re there.`;
  const ext = a => Object.assign(a, { href: jg, target: '_blank', rel: 'noopener' });
  if (jg) { document.querySelectorAll('.primary, .navd').forEach(ext); ext($('jg')); }
  else {
    $('jg').textContent = 'JustGiving coming soon'; $('jg').setAttribute('aria-disabled', 'true');
    if (S.instagram) document.querySelectorAll('.primary').forEach(a => Object.assign(a, { href: S.instagram, textContent: 'Follow for Day 1', target: '_blank', rel: 'noopener' }));
  }
  if (S.charity) $('charityFact').innerHTML = `<b>${esc(S.charity)}${S.charityNumber ? `, registered charity ${esc(S.charityNumber)}` : ''}</b>${esc(S.charityWhat || 'Our official charity partner.')}`;

  const shareUrl = location.origin + location.pathname;
  const shareText = `Four of us are rowing ${S.target}km in ${S.days} days for mental health. Follow along or chip in:`;
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl);
  const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); };
  const copy = async () => { try { await navigator.clipboard.writeText(shareUrl); toast('Link copied'); } catch { toast('Copy the link from your address bar'); } };
  $('copy').addEventListener('click', copy);
  $('share3').addEventListener('click', () => { if (navigator.share) navigator.share({ title: 'More Than a Metre', text: shareText, url: shareUrl }).catch(() => {}); else copy(); });
  $('share2').addEventListener('click', () => { if (navigator.share) navigator.share({ title: 'More Than a Metre', text: shareText, url: shareUrl }).catch(() => {}); else copy(); });
  const socials = [['Instagram', S.instagram], ['TikTok', S.tiktok]].filter(s => s[1]);
  $('follow').innerHTML = socials.map(([n, u]) => `<a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
  $('soc').innerHTML = [...socials, ['JustGiving', jg], ['Photos', 'gallery.html']].filter(s => s[1]).map(([n, u]) => `<a href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${n}</a>`).join('');

  reveal();
  litWords();
}

// ---------- hero headline: each word rises out of a mask ----------
function splitHeadline() {
  const h = $('h1'); if (!h || reduce) return;
  const words = h.textContent.trim().split(/\s+/);
  h.setAttribute('aria-label', h.textContent.trim());
  h.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><span style="transition-delay:${80 + i * 45}ms">${esc(w)}</span></span>`).join(' ');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.hero').classList.add('ready')));
}

// ---------- crew: a translucent photo fades in behind the name you're on ----------
function ghosts() {
  const list = $('board'), ghost = $('ghost'), rows = [...list.querySelectorAll('.cr')];
  let cur = -1;
  const set = k => {
    if (k === cur) return; cur = k;
    list.classList.toggle('focus', k >= 0);
    rows.forEach(r => r.classList.toggle('on', +r.dataset.k === k));
    ghost.querySelectorAll('img').forEach(i => i.classList.toggle('on', +i.dataset.k === k));
    if (k >= 0) { const r = rows[k]; ghost.style.top = (r.offsetTop + r.offsetHeight / 2) + 'px'; }
  };
  if (fine) {
    rows.forEach(r => r.addEventListener('mouseenter', () => set(+r.dataset.k)));
    list.addEventListener('mouseleave', () => set(-1));
  } else if ('IntersectionObserver' in window) {
    // On phones there is no hover, so the row crossing the middle of the screen gets its photo.
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(+e.target.dataset.k); else if (+e.target.dataset.k === cur) set(-1); }), { rootMargin: '-42% 0px -42% 0px' });
    rows.forEach(r => io.observe(r));
  }
}

// ---------- why: the opening line lights up word by word as you scroll ----------
let litUpdate = () => {};
function litWords() {
  const el = $('lit'); if (!el || reduce) return;
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map(w => `<span class="wd">${esc(w)}</span>`).join(' ');
  const spans = [...el.children]; let n = -1;
  litUpdate = () => {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    const p = (vh * .85 - r.top) / (r.height + vh * .35);
    const k = Math.round(Math.max(0, Math.min(1, p)) * spans.length);
    if (k !== n) { n = k; spans.forEach((s, i) => s.classList.toggle('on', i < k)); }
  };
  litUpdate();
}

// ---------- photos: scrolling down moves the strip to the left (wide screens only) ----------
let sideUpdate = () => {};
function sideways() {
  const sec = $('photos'), tr = $('rail');
  const mq = matchMedia('(min-width: 900px) and (prefers-reduced-motion: no-preference)');
  let dist = 0;
  const setup = () => {
    tr.style.transform = ''; sec.style.height = ''; sec.classList.remove('pinned');
    if (!mq.matches) return;
    sec.classList.add('pinned');
    const last = tr.lastElementChild, pad = parseFloat(getComputedStyle(tr).paddingLeft);
    dist = last.getBoundingClientRect().right - tr.getBoundingClientRect().left + pad - tr.clientWidth;
    if (dist < 40) { sec.classList.remove('pinned'); return; }
    sec.style.height = (innerHeight + dist) + 'px';
    sideUpdate();
  };
  sideUpdate = () => {
    if (!sec.classList.contains('pinned')) return;
    const p = Math.max(0, Math.min(1, -sec.getBoundingClientRect().top / dist));
    tr.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
  };
  setup();
  let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 20) { w = innerWidth; setup(); } });
  mq.addEventListener?.('change', setup);
  tr.querySelectorAll('img').forEach(i => i.complete || i.addEventListener('load', setup, { once: true }));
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
    add('text', { x: x(e[0]) + 6, y: y(e[1]) + 4, class: 'lbl', style: 'fill:var(--or)' }, o.ref.name);
  }
  const ends = [];
  o.series.forEach(s => {
    if (!s.pts.length) return;
    const p = add('path', { class: 'ln draw', d: s.pts.map((p, i) => (i ? 'L' : 'M') + x(p[0]) + ' ' + y(p[1])).join('') });
    p.style.stroke = s.color;
    p.style.setProperty('--len', p.getTotalLength());
    if (o.dots) s.pts.forEach(q => { const c = add('circle', { cx: x(q[0]), cy: y(q[1]), r: 3 }); c.style.fill = s.color; });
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
    const r = add('rect', { class: 'bar', x: x(d) - bw / 2, y: y(v), width: bw, height: y(0) - y(v), rx: 1 });
    r.style.fill = v >= o.ref ? 'var(--or)' : 'var(--ink)';
    r.style.transitionDelay = i * 60 + 'ms';
  });
  add('line', { class: 'tgt', x1: P.l, x2: W - P.r, y1: y(o.ref), y2: y(o.ref) });
}

// ---------- scroll ----------
function reveal() {
  const els = [...document.querySelectorAll('.rv, .chart-blk')];
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  els.forEach(e => { e.classList.add('rv'); if (e.getBoundingClientRect().top < innerHeight * .9) e.classList.add('in'); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
  els.forEach(e => io.observe(e));
}
{
  const prog = $('prog');
  let ticking = false;
  const upd = () => {
    const h = document.documentElement;
    prog.style.setProperty('--p', h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight));
    litUpdate(); sideUpdate();
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  upd();
}
}

function fmtMin(m) { const t = Math.round(m * 60), h = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60; return h ? `${h}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`; }
