// More Than a Metre: main page. All content comes from data.json, which the admin page edits.
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf1 = new Intl.NumberFormat('en-GB', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const f1 = n => nf1.format(n);
const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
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

// ---------- shape of the page: works before the numbers arrive ----------
Kit.stretch($('h1'), { max: innerWidth > 1000 ? innerHeight * .165 : 230 });
const togo = Kit.stretch($('togo'), { max: innerHeight * .5, grow: .6 }), pot = Kit.stretch($('mHead'), { max: innerHeight * .5, grow: .6 });
Kit.stretch($('slA'), { max: innerHeight * .4, grow: 0 }); Kit.stretch($('slB'), { max: innerHeight * .4, grow: 0 });
const slogan = $('slogan'), wipe = Kit.reveal(slogan, { under: 'sky', size: 1.25 });
if (!wipe?.live) slogan.classList.add('both');
Kit.smooth(); boat();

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
  if (S.charity) $('lede').textContent = `Christmas holidays, one erg each, wherever we happen to be. We row until it adds up to 600km. The money goes to ${S.charity}, and we want ${gbp(S.goal)}.`;
  // ---------- distance ----------
  const km = n => (Number.isInteger(+n.toFixed(1)) ? Math.round(n) : f1(n)) + 'km';
  togo.set([left ? `${km(left)} to go` : `${S.target}km done`]);
  document.querySelector('.course').style.setProperty('--at', Math.min(1, total / S.target));
  $('pace').textContent = !left ? `We rowed ${km(total)}. Never again.`
    : done ? `${km(total)} rowed. ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left, so that’s ${km(left / Math.max(1, daysLeft))} a day between us.`
    : `That’s ${km(left / Math.max(1, daysLeft))} a day between four of us, for ${daysLeft} days. Some of us have never rowed.`;
  metres(total, S.target);
  const grow = (el, frac) => el && requestAnimationFrame(() => requestAnimationFrame(() => el.style.transform = `scaleX(${Math.min(1, Math.max(0, frac))})`));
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
    let bio = r.bio || '', st = '';
    if (!r.cam && rowTotal) {
      const mins = r.min.reduce((a, b) => a + b, 0);
      const split = mins && r.total ? ` Average split ${mmss(mins * 60 / (r.total * 2))}/500m.` : '';
      const minD = S.minDaily || 7, hit = r.km.filter(x => x >= minD).length;
      const pos = lead ? 'In the lead.' : `${f1(top - r.total)}km behind ${ranked[0].name}.`;
      st = `${pos} Hit the ${minD}km minimum on ${hit} of ${done} days. Best day ${f1(r.best)}km.${split}`;
    }
    const km = r.cam ? '' : rowTotal ? `<span class="km">${f1(r.total)}km</span>` : '';
    return `<li class="cr${lead ? ' lead' : ''}" data-k="${k}"><h3 class="nm">${esc(r.name)}</h3>${km}<p class="bio">${esc(bio)}</p>${st ? `<p class="bio st">${esc(st)}</p>` : ''}${r.photo ? `<img src="${esc(r.photo)}" alt="" loading="lazy" decoding="async">` : ''}</li>`;
  }).join('');

  // ---------- join us: guest leaderboard ----------
  const gs = [...G].sort((a, b) => b.km - a.km);
  $('glist').innerHTML = gs.length
    ? gs.map((g, k) => { const m = +g.min || 0, sp = m ? ` · ${mmss(m * 60 / (g.km * 2))}/500m` : ''; return `<li><span class="rk">${k + 1}</span><b>${esc(g.name)}</b><span class="gkm">${f1(+g.km)}km<small>${m ? fmtMin(m) : ''}${sp}</small></span>${g.link ? `<a class="tlink" href="${esc(g.link)}" target="_blank" rel="noopener">Watch</a>` : '<span></span>'}</li>`; }).join('')
    : '';
  if (gs.length) $('gSum').textContent = `${gs.length} ${gs.length === 1 ? 'person' : 'people'}, ${f1(guestKm)}km so far.`;
  if (S.instagram) $('joinIg').href = S.instagram;
  const withPhotos = people.map((p, k) => p.photo ? k : -1).filter(k => k >= 0);
  if (withPhotos.length) {
    $('ghost').innerHTML = people.map((p, k) => p.photo ? `<img data-k="${k}" src="${esc(p.photo)}" alt="" loading="lazy" decoding="async">` : '').join('');
    ghosts();
  }

  // hero faces
  const faced = [...D.rowers, D.cox].filter(r => r.photo);
  if (faced.length) $('faces').innerHTML = faced.map(r => `<figure><img src="${esc(r.photo)}" alt="${esc(r.name)}" decoding="async"><figcaption>${esc(r.name)}</figcaption></figure>`).join('');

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

  // ---------- milestones and challenges ----------
  const ms = (D.milestones || []).slice().sort((a, b) => a.amount - b.amount);
  const CH = D.challenges || {};
  const showMs = ms.length && show.milestones !== false, showCh = (CH.menu || []).length && show.challenges !== false;
  // one ladder of prices: what one person can buy, then what everyone unlocks together
  const first = t => { const m = /^(.+?[.!?])\s+(.+)$/s.exec(t); return m ? [m[1], m[2]] : [t, '']; };
  const nextI = ms.findIndex(m => S.raised < m.amount);
  $('prices').innerHTML = [
    ...(showCh ? CH.menu.slice().sort((a, b) => a.price - b.price).map(c => `<li><span class="pr">${gbp(c.price)}</span><div><small>If you give it</small><p class="b">${esc(c.title)}</p><p>${esc(c.text)}</p></div></li>`) : []),
    ...(showMs ? ms.map((m, k) => {
      const un = S.raised >= m.amount, [a, b] = first(m.text);
      const tag = un ? (m.done ? (m.link ? `Done. <a href="${esc(m.link)}" target="_blank" rel="noopener">Watch it</a>` : 'Done') : 'Unlocked. Coming soon on our Instagram') : k === nextI ? `If we all get there. ${gbp(m.amount - S.raised)} to go` : 'If we all get there';
      return `<li><span class="pr">${gbp(m.amount)}</span><div><small>${tag}</small><p class="b">${esc(a)}</p>${b ? `<p>${esc(b)}</p>` : ''}${k === nextI && S.raised ? `<div class="bar"><i style="transform:scaleX(${S.raised / m.amount})"></i></div>` : ''}</div></li>`;
    }) : [])].join('');
  $('chHow').hidden = !showCh;
  $('chHow').innerHTML = `Donate on ${jg ? `<a href="${esc(jg)}" target="_blank" rel="noopener">our JustGiving page</a>` : 'JustGiving once our page is live'} and write the challenge in your message, like “£20: Michael rows in a Santa suit”. We do it within 48 hours and post it on our Instagram.`;
  if (showCh) {
    const cl = (CH.log || []).slice().reverse();
    $('chLog').innerHTML = cl.length ? `<h3 class="done-h">Requested so far</h3><ul class="dl">${cl.map(c => `<li><div><b>${esc(c.what)}</b><br><span>${c.from ? 'Requested by ' + esc(c.from) : 'Anonymous request'}${c.who ? ', for ' + esc(c.who) : ''}</span></div><span>${c.done ? (c.link ? `<a href="${esc(c.link)}" target="_blank" rel="noopener">Done. Watch</a>` : 'Done') : 'Coming up'}</span></li>`).join('')}</ul>` : '';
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
  if (show.diary === false || !ups.length) document.querySelector('nav a[href="#diary"]')?.remove(); // appears by itself with the first entry
  else {
    $('diary').hidden = false;
    $('entries').innerHTML = [...ups].sort((a, b) => b.day - a.day).map(u => `<article class="entry"><div class="d">Day ${esc(u.day)}</div><div><h3>${esc(u.title)}</h3><p>${esc(u.text)}</p></div>${u.link ? `<a href="${esc(u.link)}" target="_blank" rel="noopener">Watch</a>` : ''}</article>`).join('');
  }

  // ---------- donate ----------
  pot.set([`${gbp(S.raised)} of ${gbp(S.goal)}`]);
  if (S.raised >= S.goal) $('mNote').textContent = 'We hit the target. Thank you. Anything extra still goes straight to the charity.';
  else if (!jg) $('mNote').textContent = `Donations open as soon as our charity partner confirms. When they do, ${Math.ceil(S.goal / 10)} people giving £10 gets us there.`;
  else $('mNote').textContent = `If ${Math.ceil((S.goal - S.raised) / 10)} more people give £10, we’re there.`;
  const ext = a => Object.assign(a, { href: jg, target: '_blank', rel: 'noopener' });
  if (jg) { document.querySelectorAll('.primary, .navd').forEach(ext); ext($('jg')); }
  else {
    $('jg').textContent = 'JustGiving coming soon'; $('jg').setAttribute('aria-disabled', 'true');
    if (S.instagram) document.querySelectorAll('.primary').forEach(a => Object.assign(a, { href: S.instagram, textContent: 'Follow for Day 1', target: '_blank', rel: 'noopener' }));
  }
  if (S.charity) $('fine').textContent = `Donations go through JustGiving straight to ${S.charity}${S.charityNumber ? `, registered charity ${S.charityNumber}` : ''}. We never handle the money. This is our entry for Eton College’s Social Impact Challenge.`;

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

// ---------- crew: the photo beside the list follows the name you're on ----------
function ghosts() {
  const list = $('board'), ghost = $('ghost'), rows = [...list.querySelectorAll('.cr')]; let cur = -1;
  const set = k => {
    if (k === cur || k < 0) return; cur = k;
    rows.forEach(r => r.classList.toggle('on', +r.dataset.k === k));
    ghost.querySelectorAll('img').forEach(i => i.classList.toggle('on', +i.dataset.k === k));
  };
  set(0);
  if (fine) rows.forEach(r => r.addEventListener('mouseenter', () => set(+r.dataset.k)));
  const near = () => { if (innerWidth < 760) return; const mid = innerHeight * .4; let k = 0; rows.forEach(r => { if (r.getBoundingClientRect().top < mid) k = +r.dataset.k; }); set(k); };
  addEventListener('scroll', () => requestAnimationFrame(near), { passive: true });
}

// ---------- the boat: four rowers facing backwards and Justin steering, drawn on a 64 by 24 grid ----------
function boat() {
  const c = $('boat'), x = c.getContext('2d'), HAIR = ['#1a120d', '#1a120d', '#0d0906', '#1a120d'], SKIN = ['#e2b08a', '#d9a27a', '#6b4430', '#e2b08a'];
  const draw = f => { // f: 0 reach forward, 1 pull, 2 lean back, 3 slide in
    const p = (col, X, Y, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); }, lean = [3, 1, -2, 0][f], hand = [8, 5, 2, 5][f], blade = [-5, 0, 5, 0][f], up = f === 3 ? 4 : 0;
    x.clearRect(0, 0, 64, 24);
    for (let i = 0; i < 4; i++) {
      const X = 8 + i * 12;                                               // seat
      p('#041635', X + 2, 13, 7, 2);                                      // legs
      for (let k = 0; k < 6; k++) p('#ef6005', X + lean * k / 5, 12 - k, 4, 1);  // back, leaning
      p(SKIN[i], X + lean, 3, 4, 4); p(HAIR[i], X + lean - 1, 2, 5, 2); p(HAIR[i], X + lean - 1, 4, 1, 2); // head, looking right
      for (let k = 0; k <= 4; k++) p(SKIN[i], X + lean + 2 + (hand - lean - 2) * k / 4, 8 + k * .5, 1, 1); // arms
      for (let k = 0; k <= 11; k++) p('#4a5672', X + hand + blade * k / 11, 10 + k * (1 - up / 11), 1, 1);  // oar
      p('#041635', X + hand + blade - 1, 20 - up, 3, 3);                  // blade
    }
    p('#4a5672', 56, 8, 4, 7); p('#d9a27a', 56, 4, 4, 4); p('#1a120d', 56, 3, 5, 2);                        // Justin
    p('#041635', 1, 15, 62, 1); p('#ef6005', 3, 16, 58, 1); p('#041635', 6, 17, 52, 1);
  };
  draw(3); if (reduce) return;
  const T = [260, 170, 240, 520]; let f = 0, id = 0, on = false;
  const go = () => { draw(f); id = setTimeout(() => { f = (f + 1) % 4; go(); }, T[f]); };
  new IntersectionObserver(e => { on = e.at(-1).isIntersecting; clearTimeout(id); if (on) go(); }).observe(c);
}

// ---------- how far you have scrolled, in real metres ----------
let metres = () => {};
{
  const run = $('run'), end = $('runEnd'), perM = (fine ? 96 : 155) / .0254, help = $('support'); let far = 0, rowed = 0, goal = 600;
  metres = (t, g) => { rowed = t; goal = g; say(); };
  const say = () => {
    far = Math.max(far, scrollY / perM);
    run.textContent = far < .05 ? '' : far <= 1 ? `${far.toFixed(2)}m scrolled` : `${far.toFixed(2)}m. More than a metre`;
    run.style.opacity = help.getBoundingClientRect().top < innerHeight * .6 ? 0 : 1; // not next to the helplines
    end.hidden = far < .05; end.textContent = `You’ve scrolled ${far.toFixed(1)} metres. We’ve got ${Math.round(Math.max(0, goal - rowed) * 1000).toLocaleString('en-GB')} to go.`;
  };
  addEventListener('scroll', () => requestAnimationFrame(say), { passive: true });
}

// the slogan turns over as it passes the middle of the screen, so nobody misses the second half
if (wipe?.live) { let on = false; addEventListener('scroll', () => requestAnimationFrame(() => { const b = slogan.getBoundingClientRect(), mid = (b.top + b.height / 2) / innerHeight; const want = on ? mid < .62 : mid < .4; if (want !== on) { on = want; wipe.flip(on); } }), { passive: true }); }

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
}

function fmtMin(m) { const t = Math.round(m * 60), h = Math.floor(t / 3600), mm = Math.floor(t % 3600 / 60), ss = t % 60; return h ? `${h}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`; }
