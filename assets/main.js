// More Than a Metre: main page. All content comes from data.json, which the admin page edits.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf1 = new Intl.NumberFormat('en-GB', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const f1 = n => nf1.format(n);
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
var boatTo = () => {};   // set by boat(); called once the distance is known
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

// ---------- shape of the page: works before the numbers arrive ----------
// The first screen fits the window exactly: the headline breaks into 4, 3 or 2 lines, whichever fills the space that's left.
const LINES = [['we’re rowing', '600k in 15', 'days for', 'mental health.'], ['we’re rowing 600k', 'in 15 days for', 'mental health.'], ['we’re rowing 600k in 15', 'days for mental health.']];
const head = Kit.stretch($('h1'), { max: 200 }), hook = () => {
  const box = $('h1').parentElement, cs = getComputedStyle(box), small = innerWidth < 760;
  const room = innerHeight - 64 - document.querySelector('.deck').offsetHeight - $('dayLabel').offsetHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 26;
  for (const l of small ? [LINES[1]] : LINES) { head.set(l); if (head.limit(Math.max(40, room / l.length / .86)) <= room + 6 || l === LINES[2]) break; }
};
let hw = 0; addEventListener('resize', () => { if (Math.abs(innerWidth - hw) > 2 || innerWidth > 1000) { hw = innerWidth; hook(); } });
const raised = Kit.stretch($('hRaised'), { max: 240, grow: .6 });
const togo = Kit.stretch($('togo'), { max: 240, grow: .6 }), pot = Kit.stretch($('mHead'), { max: innerHeight * .5, grow: .6 });
Kit.stretch($('slA'), { max: innerHeight * .4, grow: 0 }); Kit.stretch($('slB'), { max: innerHeight * .4, grow: 0 });
const slogan = $('slogan'), wipe = Kit.reveal(slogan, { under: 'navy', size: innerWidth < 700 ? 1.6 : 1.25 });
if (!wipe?.live) slogan.classList.add('both');
Kit.smooth(); boat(); erg(); simPan(); reel(); hook(); document.fonts?.ready.then(hook);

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
  // countdown to Day 1 (midnight UK time), then the day count once we've started
  const lab = $('dayLabel');
  if (done >= S.days) lab.textContent = 'Challenge complete. Thank you.';
  else if (done) lab.innerHTML = `Day ${done} of ${S.days} done <span>${f1(left / Math.max(1, daysLeft))}km a day to finish</span>`;
  else if (S.start) {
    const [y, mo, d] = S.start.split('-').map(Number), t0 = Date.UTC(y, mo - 1, d);
    const two = n => String(n).padStart(2, '0');
    const tick = () => {
      const ms = t0 - Date.now();
      if (ms <= 0) { lab.textContent = 'Day 1 is today'; return false; }
      const sec = Math.floor(ms / 1000), D = Math.floor(sec / 86400), H = Math.floor(sec / 3600) % 24, M = Math.floor(sec / 60) % 60, Sx = sec % 60;
      lab.innerHTML = `Day 1 starts in <span>${D ? D + (D === 1 ? ' day ' : ' days ') : ''}${two(H)}:${two(M)}:${two(Sx)}</span>`;
      return true;
    };
    if (tick() && !reduce) { const h = setInterval(() => { if (!tick()) clearInterval(h); }, 1000); }
    lab.setAttribute('aria-label', `Day 1 starts ${new Intl.DateTimeFormat('en-GB', {weekday: 'long', day: 'numeric', month: 'long'}).format(new Date(y, mo - 1, d))}`);
  }
  // ---------- distance ----------
  const km = n => (Number.isInteger(+n.toFixed(1)) ? Math.round(n) : f1(n)) + 'km';
  togo.set([left ? `${km(left)} to go` : `${S.target}km done`]);
  document.querySelector('.deck').style.setProperty('--at', Math.min(1, total / S.target));
  boatTo(Math.min(1, total / S.target));
  $('pace').textContent = !left ? `We rowed ${km(total)}. Never again.`
    : done ? `${km(total)} rowed. ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left, so that’s ${km(left / Math.max(1, daysLeft))} a day between us.`
    : `We all erg over Christmas, about ${Math.round(left / Math.max(1, daysLeft))}k a day.`;
  metres(total, S.target);
  const grow = (el, frac) => el && requestAnimationFrame(() => requestAnimationFrame(() => el.style.transform = `scaleX(${Math.min(1, Math.max(0, frac))})`));
  grow($('hbar'), S.raised / S.goal);
  raised.set([`${gbp(S.raised)} of ${gbp(S.goal)}`]);
  const from = D._donations ? `${D._donations} ${D._donations === 1 ? 'person has' : 'people have'} given so far. ` : '';
  const nextM = (D.milestones || []).filter(m => S.raised < m.amount).sort((a, b) => a.amount - b.amount)[0];
  // the bar at the top: how far to the next thing we have to do, £250 first, then the full target
  const step = nextM ? nextM.amount : S.goal, need = Math.max(0, step - S.raised);
  $('fundT').innerHTML = need ? `<span>${gbp(need)} to go</span><span>${gbp(step)}</span>` : `<span>${gbp(S.raised)} raised</span>`;
  $('fund').setAttribute('aria-label', need ? `${gbp(need)} to go until ${gbp(step)}. See what we have to do` : `${gbp(S.raised)} raised`);
  grow($('fundB'), S.raised / step);
  const unlock = nextM ? ` <b>${gbp(nextM.amount)}</b> unlocks: ${esc(nextM.text.split('. ')[0].replace(/\.$/, ''))}.` : '';
  if (!S.raised) $('hNext').innerHTML = 'Be the first to donate.' + unlock;
  else if (nextM) $('hNext').innerHTML = from + (nextM.short ? `${gbp(nextM.amount - S.raised)} more and ${esc(nextM.short)}.` : `${gbp(nextM.amount - S.raised)} more and we have to do this on camera: ${esc(nextM.text.split('. ')[0].replace(/ on camera$/, '').replace(/\.$/, ''))}.`);
  else if (S.raised < S.goal) $('hNext').textContent = `${gbp(S.goal - S.raised)} to go. Thank you to everyone who’s given so far.`;
  else if (S.raised >= S.goal) $('hNext').textContent = 'Target hit. Thank you. Anything extra still goes to the charity.';

  hook();

  // ---------- crew ----------
  const ranked = rowTotal ? [...R].sort((a, b) => b.total - a.total) : R;
  const top = ranked[0]?.total || 0;
  const people = [...ranked.map((r, k) => ({ ...r, rank: rowTotal ? k + 1 : '' })), { ...D.cox, total: 0, cam: true }];
  people.forEach(r => {
    if (r.cam || !rowTotal) return;
    const mins = r.min.reduce((a, b) => a + b, 0), minD = S.minDaily || 7, hit = r.km.filter(x => x >= minD).length;
    const split = mins && r.total ? ` Average split ${mmss(mins * 60 / (r.total * 2))}/500m.` : '';
    r.st = `${r.total === top ? 'In the lead.' : `${f1(top - r.total)}km behind ${ranked[0].name}.`} Hit the ${minD}km minimum on ${hit} of ${done} days. Best day ${f1(r.best)}km.${split}`;
  });
  crew(people, (D.strip || []).filter(x => x.src), rowTotal);
  scatter((D.strip || []).filter(x => x.src));

  // ---------- join us: guest leaderboard ----------
  const gs = [...G].sort((a, b) => b.km - a.km);
  $('glist').innerHTML = gs.length
    ? gs.map((g, k) => { const m = +g.min || 0, sp = m ? ` · ${mmss(m * 60 / (g.km * 2))}/500m` : ''; return `<li><span class="rk">${k + 1}</span><b>${esc(g.name)}</b><span class="gkm">${f1(+g.km)}km<small>${m ? fmtMin(m) : ''}${sp}</small></span>${g.link ? `<a class="tlink" href="${esc(g.link)}" target="_blank" rel="noopener">Watch</a>` : '<span></span>'}</li>`; }).join('')
    : '';
  if (gs.length) $('gSum').textContent = `${gs.length} ${gs.length === 1 ? 'person' : 'people'}, ${f1(guestKm)}km so far.`;
  if (S.instagram) $('joinIg').href = S.instagram;

  // ---------- why ----------
  if (S.charity) $('charity').innerHTML = `<span class="lbl">Our chosen charity</span><a class="simlink" href="https://www.sportinmind.org" target="_blank" rel="noopener"><img class="simlogo" src="images/sport-in-mind.png" alt="${esc(S.charity)}" width="631" height="200"></a>${S.charityNumber ? `<small>Registered charity ${esc(S.charityNumber)}</small>` : ''}<p>${esc(S.charityWhat || '')} Donations go through JustGiving straight to them.</p>`;
  if (S.photo) { $('photoImg').src = S.photo; $('photoImg').alt = S.photoCaption || 'The More Than a Metre team'; $('photoCap').textContent = S.photoCaption || ''; $('photo').hidden = false; }

  // ---------- milestones and challenges ----------
  const ms = (D.milestones || []).slice().sort((a, b) => a.amount - b.amount);
  const CH = D.challenges || {};
  const showMs = ms.length && show.milestones !== false, showCh = (CH.menu || []).length && show.challenges !== false;
  // one donation fills the section at a time: what one person can buy, then what everyone unlocks together
  const give = jg ? `<a class="btn" href="${esc(jg)}" target="_blank" rel="noopener">Donate</a>` : '', big = n => `<p class="pr">${gbp(n)}</p>`;
  const first = t => { const m = /^(.+?[.!?])\s+(.+)$/s.exec(t); return m ? [m[1], m[2]] : [t, '']; };
  const nextI = ms.findIndex(m => S.raised < m.amount);
  $('prices').innerHTML = [
    ...(showCh ? CH.menu.slice().sort((a, b) => a.price - b.price).map(c => `<li>${big(c.price)}<div><small>If you give it</small><p class="b">${esc(c.title)}</p><p>${esc(c.text)}</p>${give}</div></li>`) : []),
    ...(showMs ? ms.map((m, k) => {
      const un = S.raised >= m.amount, [a, b] = first(m.text);
      const tag = un ? (m.done ? (m.link ? `Done. <a href="${esc(m.link)}" target="_blank" rel="noopener">Watch it</a>` : 'Done') : 'Unlocked. Coming soon on our Instagram') : k === nextI ? `If we all get there. ${gbp(m.amount - S.raised)} to go` : 'If we all get there';
      return `<li>${big(m.amount)}<div><small>${tag}</small><p class="b">${esc(a)}</p>${b ? `<p>${esc(b)}</p>` : ''}${k === nextI && S.raised ? `<div class="bar"><i style="transform:scaleX(${S.raised / m.amount})"></i></div>` : ''}${give}</div></li>`;
    }) : [])].join('');
  $('chHow').hidden = !showCh;
  $('chHow').innerHTML = `Donate on ${jg ? `<a href="${esc(jg)}" target="_blank" rel="noopener">our JustGiving page</a>` : 'JustGiving once our page is live'} and write the challenge in your message, like “£45: [x] rows in [whatever you choose]”. We do it within 48 hours and post it on our Instagram - nothing TOO stupid please.`;
  if (showCh) {
    const cl = (CH.log || []).slice().reverse();
    $('chLog').innerHTML = cl.length ? `<h3 class="done-h">Requested so far</h3><ul class="dl">${cl.map(c => `<li><div><b>${esc(c.what)}</b><br><span>${c.from ? 'Requested by ' + esc(c.from) : 'Anonymous request'}${c.who ? ', for ' + esc(c.who) : ''}</span></div><span>${c.done ? (c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Coming up'}</span></li>`).join('')}</ul>` : '';
  }
  if (showMs || showCh) { $('challenges').hidden = false; const d = dares(); $('fund').addEventListener('click', () => nextI >= 0 && d((showCh ? CH.menu.length : 0) + nextI)); }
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
  if (show.diary === false || !ups.length) document.querySelector('nav a[href="#diary"]')?.remove(); // appears by itself with the first entry
  else {
    $('diary').hidden = false;
    $('entries').innerHTML = [...ups].sort((a, b) => b.day - a.day).map(u => `<article class="entry"><div class="d">Day ${esc(u.day)}</div><div><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p></div>${u.link ? `<a href="${esc(u.link)}" target="_blank" rel="noopener">Watch</a>` : ''}</article>`).join('');
  }

  // ---------- donate ----------
  const tens = Math.ceil((S.goal - S.raised) / 10);
  pot.set([S.raised >= S.goal ? 'We did it' : `${tens} more ${tens === 1 ? 'tenner' : 'tenners'}`]);
  if (S.raised >= S.goal) $('mNote').textContent = 'We hit the target. Thank you. Anything extra still goes straight to the charity.';
  else if (!jg) $('mNote').textContent = `Donations open as soon as our JustGiving page is live. When it is, ${Math.ceil(S.goal / 10)} people giving £10 gets us there.`;
  else $('mNote').textContent = `That’s what gets us from ${gbp(S.raised)} to ${gbp(S.goal)}.`;
  const ext = a => Object.assign(a, { href: jg, target: '_blank', rel: 'noopener' });
  if (jg) { document.querySelectorAll('.primary, .navd').forEach(ext); ext($('jg')); }
  else {
    $('jg').textContent = 'JustGiving coming soon'; $('jg').setAttribute('aria-disabled', 'true');
    if (S.instagram) document.querySelectorAll('.primary').forEach(a => Object.assign(a, { href: S.instagram, textContent: 'Follow for Day 1', target: '_blank', rel: 'noopener' }));
  }
  if (S.charity) $('fine').textContent = `Donations go through JustGiving straight to ${S.charity}${S.charityNumber ? `, registered charity ${S.charityNumber}` : ''}.`;

  const shareUrl = location.origin + location.pathname;
  const shareText = `Four of us are rowing ${S.target}km in ${S.days} days for mental health. Follow along or chip in:`;
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + shareUrl);
  const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2200); };
  const copy = async () => { try { await navigator.clipboard.writeText(shareUrl); toast('Link copied'); } catch { toast('Copy the link from your address bar'); } };
  $('copy').addEventListener('click', copy);
  $('share3').addEventListener('click', () => { if (navigator.share) navigator.share({ title: 'More Than a Metre', text: shareText, url: shareUrl }).catch(() => {}); else copy(); });
  $('share2').addEventListener('click', () => { if (navigator.share) navigator.share({ title: 'More Than a Metre', text: shareText, url: shareUrl }).catch(() => {}); else copy(); });
  const socials = [['Instagram', S.instagram], ['TikTok', S.tiktok]].filter(s => s[1]);
  $('follow').innerHTML = socials.map(([n, u]) => `<a class="txt" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join('');
  $('soc').innerHTML = [...socials, ['JustGiving', jg], ['Photos', 'gallery.html']].filter(s => s[1]).map(([n, u]) => `<a href="${esc(u)}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${n}</a>`).join('');

}

// ---------- crew: a carousel of photos. The names underneath light up with whoever is in front, and jump to them when tapped ----------
function crew(people, strip, started) {
  const has = (x, p) => (x.alt || '').toLowerCase().includes(p.name.toLowerCase());
  const shots = strip.length ? strip : people.filter(p => p.photo).map(p => ({ src: p.photo, alt: p.name }));
  if (!shots.length) return $('wheel').remove();
  const first = x => { const k = people.findIndex(p => has(x, p)); return k < 0 ? 99 : k; };
  const deck = [...shots].sort((a, b) => first(a) - first(b)); // everyone's photos sit together
  $('cards').innerHTML = deck.map(x => `<li><img src="${esc(x.src)}" alt="${esc(x.alt || 'One of the crew')}" decoding="async" draggable="false"></li>`).join('');
  $('names').innerHTML = people.map((p, k) => `<button type="button" data-k="${k}">${esc(p.name)}${started && !p.cam ? `<small>${f1(p.total)}km</small>` : ''}</button>`).join('');
  const tabs = [...$('names').children];
  const bio = p => (p.bioImg ? `<img class="bioimg" src="${esc(p.bioImg)}" alt="${esc(p.bio || '')}" decoding="async">` : `<p class="b">${esc(p.bio || '')}</p>`) + `${p.st ? `<p>${esc(p.st)}</p>` : ''}`;
  let held = -1, now = 0;                       // held: the person you clicked, or -1 while it's turning
  const show = i => {
    now = i; const who = held >= 0 ? [people[held]] : people.filter(p => has(deck[i], p));
    tabs.forEach((b, k) => { b.classList.toggle('on', who.includes(people[k])); b.setAttribute('aria-pressed', held === k); });
    $('about').innerHTML = bio(who[0] || people[0]);
    const one = who[0] || people[0], big = $('who1');
    if (big.dataset.k !== one.name) { big.dataset.k = one.name; big.innerHTML = `${esc(one.name)}${started && !one.cam ? `<small>${f1(one.total)}km</small>` : ''}`; big.classList.remove('in'); void big.offsetWidth; big.classList.add('in'); }
  };
  const w = Kit.carousel($('wheel'), { spin: .34, bend: innerWidth < 700 ? 1.1 : 2.3, strips: 12, onchange: show });
  // keep room for the longest bio, so the page below never jumps as the names change
  const room = () => { const a = $('about'); a.style.minHeight = ''; a.style.minHeight = Math.max(...people.map(p => { a.innerHTML = bio(p); return a.offsetHeight; })) + 'px'; show(now); };
  room(); document.fonts?.ready.then(room); let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; room(); } });
  // click a name and it stops on that person; move off the name (or tap anywhere else) and it carries on
  const leave = () => { if (held < 0) return; held = -1; show(now); w.free(250); };
  tabs.forEach((b, k) => {
    b.onclick = () => {
      if (held === k) return leave();
      const i = [deck.findIndex(x => first(x) === k), deck.findIndex(x => has(x, people[k]))].find(j => j >= 0);
      held = k; w.hold(); if (i >= 0) w.go(i); show(i >= 0 ? i : now);
    };
    b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && held === k) leave(); });
    b.addEventListener('blur', () => { if (held === k) leave(); });
  });
  document.addEventListener('pointerdown', e => { if (held >= 0 && !$('names').contains(e.target)) leave(); });
  new IntersectionObserver(e => { if (!e.at(-1).isIntersecting) leave(); }).observe($('crew'));
}

// ---------- make us suffer: one at a time, with arrows, a swipe or the arrow keys ----------
function dares() {
  const box = $('dares'), list = $('prices'), n = list.children.length;
  const at = () => Math.round(list.scrollLeft / list.clientWidth), go = i => list.scrollTo({ left: ((i + n) % n) * list.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  if (n > 1) {
    const c = document.createElement('div'), arrow = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
    c.className = 'k-ctrl'; c.innerHTML = `<output aria-live="polite"></output><button type="button" aria-label="Previous donation">${arrow('M12.5 4 6.5 10l6 6')}</button><button type="button" aria-label="Next donation">${arrow('m7.5 4 6 6-6 6')}</button>`;
    box.append(c); const [out, prev, next] = c.children;
    const say = () => { const t = `${at() + 1} of ${n}`; if (out.textContent !== t) out.textContent = t; };
    prev.onclick = () => go(at() - 1); next.onclick = () => go(at() + 1); list.addEventListener('scroll', say, { passive: true }); say();
    list.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.target === list) { e.preventDefault(); go(at() + d); } });
    let w = list.clientWidth, i = 0; list.addEventListener('scrollend', () => { i = at(); }); new ResizeObserver(() => { if (list.clientWidth !== w) { w = list.clientWidth; list.scrollLeft = i * w; } }).observe(list);
  }
  return go;
}

// ---------- join us: photos dropped on the floor. A mouse can push them about ----------
function scatter(strip) {
  const pick = ['justin-1', 'jeffrey-3', 'michael-2', 'james-2', 'trust-2', 'james-jeffrey'], find = k => strip.find(x => x.src.includes(`/${k}.`));
  // only photos still in the photo strip, so taking one out in admin takes it out here too
  const set = [...new Set([...pick.map(find).filter(Boolean), ...strip])].slice(0, 6), box = $('scatter'); if (!set.length) return box.remove();
  const spot = [[0, 4, 38, -7], [33, 0, 31, 5], [59, 9, 41, -4], [3, 50, 43, 6], [41, 43, 28, -9], [62, 54, 37, 8]]; // left %, top %, width %, tilt
  box.innerHTML = set.map((x, i) => `<img src="${esc(x.src)}" alt="${esc(x.alt || 'One of the crew')}" loading="lazy" decoding="async" draggable="false" style="left:${spot[i][0]}%;top:${spot[i][1]}%;width:${spot[i][2]}%;--r:${spot[i][3]}deg">`).join('');
  let z = 6; for (const el of box.children) {
    let x = 0, y = 0, from = null;
    el.addEventListener('pointerdown', e => { el.style.zIndex = ++z; if (e.pointerType !== 'mouse' || e.button) return; from = [e.clientX - x, e.clientY - y]; el.setPointerCapture(e.pointerId); el.classList.add('up'); });
    el.addEventListener('pointermove', e => { if (from) { x = e.clientX - from[0]; y = e.clientY - from[1]; el.style.translate = `${x}px ${y}px`; } });
    for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, () => { from = null; el.classList.remove('up'); });
  }
}

// ---------- one rower on an erg, drawn on a 48 by 24 grid, rowing slowly ----------
function erg() {
  const c = $('erg'); if (!c) return; const x = c.getContext('2d');
  const NAVY = '#041635', SHIRT = '#ef6005', SKIN = '#d9a27a', HAIR = '#2a1d16', LEG = '#4a5672';
  const p = (col, X, Y, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); };
  const line = (col, a, b, c2, d) => { const n = Math.max(Math.abs(c2 - a), Math.abs(d - b)) || 1; for (let i = 0; i <= n; i++) p(col, a + (c2 - a) * i / n, b + (d - b) * i / n); };
  // 0 catch, 1 drive, 2 finish, 3 recovery
  const S = [{ seat: 20, lean: 3, hand: [36, 13] }, { seat: 14, lean: 1, hand: [30, 13] }, { seat: 8, lean: -3, hand: [15, 12] }, { seat: 13, lean: 0, hand: [27, 13] }];
  const draw = f => {
    const s = S[f]; x.clearRect(0, 0, 48, 24);
    p(NAVY, 3, 20, 38, 1); p(NAVY, 4, 21, 1, 2); p(NAVY, 38, 21, 1, 2);            // rail and legs
    p(NAVY, 39, 11, 6, 9); p('#8f9bbb', 40, 12, 4, 7);                               // flywheel housing
    p(NAVY, 41, 6, 1, 5); p(NAVY, 39, 4, 5, 3);                                      // monitor
    p(NAVY, 34, 16, 2, 4);                                                           // foot stretcher
    p(NAVY, s.seat - 1, 18, 5, 2);                                                   // seat
    const hx = s.seat + 1, hy = 17, sx = hx + s.lean, sy = 9;                        // hips, shoulders
    const kx = (hx + 34) / 2 + (f === 2 ? 0 : 1), ky = f === 2 ? 17 : 17 - (34 - hx) / 4;   // knees rise as the seat comes forward
    line(LEG, hx, hy, kx, ky); line(LEG, kx, ky, 34, 17);                           // legs
    for (let k = 0; k <= 8; k++) p(SHIRT, hx + (sx - hx) * k / 8 - 1, hy - k, 3, 1); // back
    p(SKIN, sx - 1, 4, 3, 4); p(HAIR, sx - 1, 3, 4, 2);                              // head
    line(SKIN, sx + 1, 10, s.hand[0], s.hand[1]);                                    // arms
    line('#8f9bbb', s.hand[0], s.hand[1], 40, 14);                                   // chain
    p(NAVY, s.hand[0] - 1, s.hand[1] - 1, 1, 3);                                     // handle
  };
  draw(0); if (reduce) return;
  const T = [300, 260, 340, 700]; let f = 0, id = 0;
  const go = () => { draw(f); id = setTimeout(() => { f = (f + 1) % 4; go(); }, T[f]); };
  new IntersectionObserver(e => { clearTimeout(id); if (e.at(-1).isIntersecting) go(); }).observe(c);
}

// ---------- intro reel: plays muted while on screen, pauses when you scroll away; tap to pause, button for sound ----------
function reel() {
  const v = $('reelVid'), b = $('reelSnd'); if (!v) return;
  let mine = false;                                     // true once someone has paused it themselves
  if (reduce) { v.controls = true; b.hidden = true; return; }
  new IntersectionObserver(e => {
    const on = e.at(-1).isIntersecting;
    if (on && !mine) { v.preload = 'auto'; v.play().catch(() => { v.controls = true; }); } else if (!on) v.pause();
  }, { threshold: .5 }).observe(v);
  v.addEventListener('click', () => { if (v.paused) { mine = false; v.play(); } else { mine = true; v.pause(); } });
  b.addEventListener('click', () => {
    v.muted = !v.muted; b.setAttribute('aria-pressed', String(!v.muted)); b.textContent = v.muted ? 'Sound on' : 'Sound off';
    if (!v.muted) { if (v.currentTime > 47) v.currentTime = 0; mine = false; v.play(); }
  });
}

// ---------- the boat: four rowers facing backwards and Justin steering, drawn on a 64 by 24 grid ----------
function boat() {
  const c = $('boat'), x = c.getContext('2d'), CAP = '#f3eee6', SKIN = ['#e2b08a', '#6b4430', '#d9a27a', '#e2b08a']; // bow to stroke: Jeffery, Michael, James, Trust
  const draw = f => { // f: 0 reach forward, 1 pull, 2 lean back, 3 slide in
    const p = (col, X, Y, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); }, lean = [3, 1, -2, 0][f], hand = [8, 5, 2, 5][f], blade = [-5, 0, 5, 0][f], up = f === 3 ? 4 : 0;
    x.clearRect(0, 0, 64, 24);
    for (let i = 0; i < 4; i++) {
      const X = 8 + i * 12;                                               // seat
      p('#8f9bbb', X + 2, 13, 7, 2);                                      // legs
      for (let k = 0; k < 6; k++) p('#ef6005', X + lean * k / 5, 12 - k, 4, 1);  // back, leaning
      p(SKIN[i], X + lean, 3, 4, 4); p(CAP, X + lean - 1, 2, 5, 2); p(CAP, X + lean - 1, 4, 1, 2); // head, looking right
      for (let k = 0; k <= 4; k++) p(SKIN[i], X + lean + 2 + (hand - lean - 2) * k / 4, 8 + k * .5, 1, 1); // arms
      for (let k = 0; k <= 11; k++) p('#8f9bbb', X + hand + blade * k / 11, 10 + k * (1 - up / 11), 1, 1);  // oar
      p('#ef6005', X + hand + blade - 1, 20 - up, 3, 3);                  // blade
    }
    p('#8f9bbb', 56, 8, 4, 7); p('#d9a27a', 56, 4, 4, 4); p('#ef6005', 56, 3, 5, 2);                        // Justin
    p('#f3eee6', 1, 15, 62, 1); p('#ef6005', 3, 16, 58, 1); p('#ef6005', 6, 17, 52, 1);
  };
  draw(3);
  // stroke speed: normal, quicker while the boat rows in, quickest when Justin shouts
  const T = [260, 170, 240, 520]; let f = 0, id = 0, on = false, pace = 1;
  const go = () => { draw(f); id = setTimeout(() => { f = (f + 1) % 4; go(); }, T[f] / pace); };
  if (!reduce) new IntersectionObserver(e => { on = e.at(-1).isIntersecting; clearTimeout(id); if (on) go(); }).observe(c);

  // ---------- rows in from the left, then along the course to however far we've got ----------
  const deck = c.closest('.deck'); let target = null, started = false;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const run = () => {
    started = true;
    if (reduce) { deck.style.setProperty('--bat', target); deck.style.setProperty('--enter', '0%'); return; }
    const dur = 1700 + 2600 * target, t0 = performance.now(); pace = 1.8;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p), entry = Math.min(1, p / .45);
      deck.style.setProperty('--enter', `${(-160 * (1 - ease(entry))).toFixed(2)}%`);   // glides in from off screen to the 0 mark
      deck.style.setProperty('--bat', (target * e).toFixed(4));                           // then on to today's distance
      if (p < 1) requestAnimationFrame(step); else pace = 1;
    };
    requestAnimationFrame(step);
  };
  deck.style.setProperty('--enter', reduce ? '0%' : '-160%');
  boatTo = v => { target = v; if (!started) run(); else deck.style.setProperty('--bat', v); };

  // ---------- hover a rower to see who it is; click Justin and he shouts ----------
  const WHO = ['Jeffery', 'Michael', 'James', 'Trust'], course = c.parentElement;
  const tag = document.createElement('div'); tag.className = 'who'; course.append(tag);
  const SHOUTS = ['ROW!'];
  let last = -1, shouting = 0;
  const who = ev => {
    const r = c.getBoundingClientRect(), gx = (ev.clientX - r.left) / r.width * 64, gy = (ev.clientY - r.top) / r.height * 24;
    if (gy < 0 || gy > 16) return null;
    if (gx >= 54 && gx < 62) return { name: 'Justin', cox: true, mid: 58 };
    for (let i = 0; i < 4; i++) { const X = 8 + i * 12; if (gx >= X - 2 && gx < X + 9) return { name: WHO[i], mid: X + 2 }; }
    return null;
  };
  const show = (text, mid, loud) => {
    const r = c.getBoundingClientRect(), b = course.getBoundingClientRect();
    tag.textContent = text; tag.classList.toggle('shout', !!loud); tag.classList.add('on');
    tag.style.left = `${r.left - b.left + mid / 64 * r.width}px`; tag.style.top = `${r.top - b.top}px`;
  };
  const hide = () => { if (!shouting) tag.classList.remove('on'); };
  c.addEventListener('pointermove', ev => {
    const m = who(ev); c.classList.toggle('cox', !!m?.cox);
    if (shouting) return; m ? show(m.name, m.mid) : hide();
  });
  c.addEventListener('pointerleave', () => { c.classList.remove('cox'); hide(); });
  c.addEventListener('click', ev => {
    const m = who(ev); if (!m) return;
    if (!m.cox) { show(m.name, m.mid); return; }                       // on a phone, tapping a rower names them
    const k = 0;
    clearTimeout(shouting); show(SHOUTS[k], 58, true);
    pace = 2.6; if (!reduce && on) { clearTimeout(id); go(); }          // the crew panics and speeds up
    shouting = setTimeout(() => { shouting = 0; pace = 1; tag.classList.remove('on', 'shout'); }, 1400);
  });
}

// ---------- how far you have scrolled, in real metres ----------
let metres = () => {};
{
  const end = $('runEnd'), perM = (fine ? 96 : 155) / .0254, help = $('support'), nav = $('nav'), fund = $('fund'); let far = 0, rowed = 0, goal = 600;
  metres = (t, g) => { rowed = t; goal = g; say(); };
  const say = () => {
    far = Math.max(far, scrollY / perM);
    fund.classList.toggle('off', help.getBoundingClientRect().top < innerHeight * .6); // no fundraising next to the helplines
    // the bar at the top is navy over navy parts of the page and ivory over the light parts
    const y = nav.getBoundingClientRect().bottom + 2, light = [...document.querySelectorAll('[data-flood], .deck')].some(x => { const b = x.getBoundingClientRect(); return b.top <= y && b.bottom > y && b.left < innerWidth * .3 && b.right > innerWidth * .3; });
    nav.classList.toggle('light', light);
    end.textContent = far < .05 ? '\u00a0' : `You’ve scrolled ${far.toFixed(1)} metres. We’ve got ${Math.round(Math.max(0, goal - rowed) * 1000).toLocaleString('en-GB')} to go.`;
  };
  addEventListener('scroll', () => requestAnimationFrame(say), { passive: true });
}

// the slogan turns over as it passes the middle of the screen, so nobody misses the second half
if (wipe?.live) { let on = false; addEventListener('scroll', () => requestAnimationFrame(() => { const b = slogan.getBoundingClientRect(), mid = (b.top + b.height / 2) / innerHeight; const want = on ? mid < .62 : mid < .4; if (want !== on) { on = want; wipe.flip(on); } }), { passive: true }); }

// ---------- photos: scrolling down moves the strip to the left (wide screens only) ----------
let sideUpdate = () => {};
function sideways() {
  const sec = $('photos'), tr = $('rail');
  const mq = matchMedia('(prefers-reduced-motion: no-preference)');
  let dist = 0, navH = 64, rate = .8;
  const setup = () => {
    tr.style.transform = ''; sec.style.height = ''; sec.classList.remove('pinned');
    if (!mq.matches) return;
    sec.classList.add('pinned');
    const last = tr.lastElementChild, pad = parseFloat(getComputedStyle(tr).paddingLeft);
    dist = last.getBoundingClientRect().right - tr.getBoundingClientRect().left + pad - tr.clientWidth;
    if (dist < 40) { sec.classList.remove('pinned'); return; }
    sec.style.height = (innerHeight - 64 + dist) + 'px';
    sideUpdate();
  };
  sideUpdate = () => {
    if (!sec.classList.contains('pinned')) return;
    const p = Math.max(0, Math.min(1, (64 - sec.getBoundingClientRect().top) / dist));
    tr.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
  };
  setup();
  let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 20) { w = innerWidth; setup(); } });
  mq.addEventListener?.('change', setup);
  tr.querySelectorAll('img').forEach(i => i.complete || i.addEventListener('load', setup, { once: true }));
}

addEventListener('scroll', () => requestAnimationFrame(sideUpdate), { passive: true });

// ---------- Sport In Mind: scrolling down slides the three panels to the left (wide screens only) ----------
var simUpdate; // set inside simPan(), which runs before this line is reached
function simPan() {
  const sec = $('sim'), tr = $('simTrack'); if (!sec) return;
  const mq = matchMedia('(prefers-reduced-motion: no-preference)');
  let dist = 0;
  const setup = () => {
    tr.style.transform = ''; sec.style.height = ''; sec.classList.remove('pinned');
    if (!mq.matches) return;
    sec.classList.add('pinned');
    dist = tr.scrollWidth - tr.clientWidth;
    if (dist < 40) { sec.classList.remove('pinned'); return; }
    navH = document.querySelector('nav').offsetHeight;
    rate = innerWidth < 900 ? .6 : .8;            // scroll this many px per px of sideways movement
    sec.style.height = (innerHeight - navH + dist * rate) + 'px';
    simUpdate();
  };
  simUpdate = () => {
    if (!sec.classList.contains('pinned')) return;
    const p = Math.max(0, Math.min(1, (navH - sec.getBoundingClientRect().top) / (dist * rate)));
    tr.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
    sec.style.setProperty('--p', p.toFixed(3)); const w0 = tr.firstElementChild.offsetWidth; sec.style.setProperty('--p0', Math.min(1, p * dist / w0).toFixed(3)); sec.style.setProperty('--p1', Math.min(1, p * dist / w0).toFixed(3));
  };
  setup();
  let w = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - w) > 20) { w = innerWidth; setup(); } });
  mq.addEventListener?.('change', setup);
  document.fonts?.ready.then(setup);
  addEventListener('scroll', () => requestAnimationFrame(simUpdate), { passive: true });
}
}

function fmtMin(m) { const t = Math.round(m * 60), h = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60; return h ? `${h}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`; }
