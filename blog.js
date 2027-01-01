// المدونة العامة: تقرأ المنشور فقط (pub: true) من الأرشيف، بدون تسجيل دخول.
(() => {
const TYPES = ['essay', 'issue']; // المقالات فقط، وبطاقات السوشل ميديا ما تنعرض
const el = document.getElementById('main'), esc = richEsc;
const ROOT = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`, KEY = '?key=' + FIREBASE.apiKey;
// الخط والريشة ملفهم كبير، فيتحمّل بالتوازي وما يأخّر المقالات
const dress = () => { document.getElementById('quill').src = window.QUILL; new FontFace('Hail', `url(${window.HAIL})`).load().then(f => document.fonts.add(f)).catch(() => {}); };

const val = v => 'arrayValue' in v ? (v.arrayValue.values || []).map(val) : 'integerValue' in v ? +v.integerValue : Object.values(v)[0];
const flat = d => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, val(v)])) });
const pic = u => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const day = d => hijri(d);
let list = null, turn = 0;
// ---------- شكل المدونة: الأصلي، وفوقه اللي حفظته الكاتبتان ----------
const PV = new URLSearchParams(location.search).has('preview') && parent !== window, $ = i => document.getElementById(i);
let C = siteClean(); try { C = siteClean(JSON.parse(localStorage.getItem('shadharat:site') || '{}')); } catch {}
const NET = ['kitabh', 'substack', 'instagram', 'whatsapp'], joinOn = () => C.joinOn && (PV || window.MAIL_OPEN && !!window.MAIL);
const isHome = () => /^\/blog\/?$/.test(location.pathname) && !/^#(sub|no)=/.test(location.hash);
function dressUp() {
  const st = document.documentElement.style, D = siteClean(), put = (k, v) => v ? st.setProperty('--' + k, v) : st.removeProperty('--' + k);
  for (const k of ['c1', 'c2', 'c3', 'cream']) put(k, C[k]);
  for (const [k, n] of [['bg', 'Bg'], ['ink', 'Ink'], ['red', 'Red'], ['soft', 'Soft']]) put(k, `light-dark(${C['day' + n]},${C['night' + n]})`);
  // الألوان الثانوية تتبع ألوانهما إذا تغيّرت
  const own = ['Bg', 'Ink', 'Red', 'Soft'].some(n => C['day' + n] !== D['day' + n] || C['night' + n] !== D['night' + n]);
  const mix = n => `light-dark(color-mix(in oklab,${C.dayInk} ${n}%,${C.dayBg}),color-mix(in oklab,${C.nightInk} ${n}%,${C.nightBg}))`;
  put('mute', own && mix(74)); put('line', own && mix(24)); put('paper', own && mix(4)); put('on', own && `light-dark(${C.dayBg},${C.nightBg})`);
  put('ts', String(C.titleSize / 100)); put('bs', C.bodySize + 'px'); put('cols', String(C.cols));
  const nav = [['navAll', '/blog#all', 1], ['navAbout', '/blog/about', C.aboutOn], ['navAsk', '#suggest', C.askOn]].filter(x => x[2] && C[x[0]]);
  $('nav').innerHTML = nav.map(([k, u]) => `<a href="${u}" data-k="${k}">${esc(C[k])}</a>`).join('');
  $('flip').hidden = !C.flip; $('quill').hidden = !C.quill;
  document.querySelectorAll('body>section [data-k],footer [data-k]:not(img):not(a),#motto').forEach(e => { e.textContent = C[e.dataset.k]; });
  document.querySelector('footer .line').hidden = !C.footLine;
  $('links').innerHTML = (C.aboutOn && C.navAbout ? `<a href="/blog/about" data-k="navAbout">${esc(C.navAbout)}</a>` : '') + NET.filter(k => C[k] && C[k + 'Url']).map(k => `<a href="${esc(C[k + 'Url'])}" target="_blank" rel="noopener" data-k="${k}">${esc(C[k])}</a>`).join('');
  const box = { motto: $('motto'), shelf: $('mainBox'), join: $('join'), ask: $('suggest') }, foot = document.querySelector('footer'), home = isHome();
  // في الرئيسية بالترتيب اللي تختارانه، وفي باقي الصفحات المحتوى أول
  const seq = home ? C.order : ['shelf', ...C.order.filter(k => k !== 'shelf')];
  if (seq.some((k, i) => box[k].nextElementSibling !== (box[seq[i + 1]] || foot))) seq.forEach(k => foot.before(box[k]));
  box.motto.hidden = !home || !C.mottoOn || !C.motto; box.ask.hidden = !C.askOn; if (isHome() || !/^#(sub|no)=/.test(location.hash)) box.join.hidden = !joinOn();
}
// المحفوظ من آخر زيارة يطلع فورًا، والجديد يوصل بعده
const fresh = PV ? Promise.resolve() : fetch(`${ROOT}/shots/site${KEY}`).then(r => r.ok ? r.json() : r.status === 404 || r.status === 403 ? null : Promise.reject()).then(d => {
  const j = d?.fields?.json?.stringValue || '{}'; C = siteClean(JSON.parse(j)); try { localStorage.setItem('shadharat:site', j); } catch {}
}).catch(() => {});

let asking = null;
const load = () => list ? Promise.resolve(list) : asking ||= ask().finally(() => { asking = null; });
async function pull(fields) {
  const select = { fields: fields.map(fieldPath => ({ fieldPath })) };
  const r = await fetch(ROOT + ':runQuery' + KEY, { method: 'POST', body: JSON.stringify({ structuredQuery: { select, from: [{ collectionId: 'archive' }], where: { compositeFilter: { op: 'AND', filters: [
    { fieldFilter: { field: { fieldPath: 'pub' }, op: 'EQUAL', value: { booleanValue: true } } },
    { fieldFilter: { field: { fieldPath: 'type' }, op: 'IN', value: { arrayValue: { values: TYPES.map(stringValue => ({ stringValue })) } } } }] } } } }) });
  if (!r.ok) throw r.status;
  return (await r.json()).filter(x => x.document).map(x => flat(x.document));
}
async function ask() {
  list = (await pull(['type', 'title', 'sub', 'date', 'gone', 'pics', 'social', 'pos'])).filter(x => !x.gone && TYPES.includes(x.type))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.type === 'essay' ? -1 : 1));
  return list;
}
async function one(c, id, only) {
  const r = await fetch(`${ROOT}/${c}/${encodeURIComponent(id)}${KEY}${only ? '&mask.fieldPaths=' + only : ''}`);
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw r.status;
  return flat(await r.json());
}
const top$ = document.getElementById('front');
function head(small) {
  $('home').innerHTML = `<${small ? 'p' : 'h1'} data-k="name">${esc(C.name)}</${small ? 'p' : 'h1'}>`; dressUp();
  if (small) top$.hidden = true;
}
// صورة العدد الأصلية، بدون بطاقات السوشل ميديا
const photo = x => (x.pics || []).find(k => !(x.social || []).includes(k));
const shotOf = async (x, k = photo(x)) => k == null ? '' : x['s' + k] ||= pic((await one('shots', `${x.id}~${+k}`))?.src);
function front(x, inner) {
  top$.innerHTML = `<div class="shotbox" aria-hidden="true"><b>ش</b></div><div class="in">${inner}</div>`;
  top$.classList.toggle('bare', photo(x) == null); top$.hidden = false;
  const box = top$.querySelector('.shotbox');
  shotOf(x).then(s => { if (!s || !box.isConnected) return; const i = new Image(); i.alt = ''; i.src = s; if (x.pos != null) i.style.objectPosition = `50% ${+x.pos}%`; box.replaceChildren(i); }).catch(() => {});
}
const card = x => `<span class="cover"><span class="nopic" aria-hidden="true" data-cover="${esc(x.id)}">ش</span><span class="mast" aria-hidden="true"><span class="nm">شَذرات المِحبرة</span><span class="ln"><span class="tt${(x.title || '').length > 18 ? ' long' : ''}">${esc(x.title || '')}</span><span class="mo">${esc(day(x.date))}</span></span></span></span>`;
// العناوين تطلع أول، والأغلفة تتحمّل لما يوصل لها القارئ. الصورة العريضة ينجاب أصلها عشان ما تطلع مغبّشة
function covers(root) {
  const see = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; see.unobserve(e.target);
    const x = list.find(y => y.id === e.target.dataset.cover); if (!x) return;
    try { x.thumb ??= pic((await one('archive', x.id, 'thumb'))?.thumb); } catch { return; }
    if (!x.thumb) return;
    const i = new Image(); i.alt = ''; i.src = x.thumb; e.target.replaceWith(i);
    try { await i.decode(); if (i.naturalWidth > i.naturalHeight) { const s = await shotOf(x); if (s) i.src = s; } } catch {}
  }), { rootMargin: '300px' });
  root.querySelectorAll('[data-cover]').forEach(c => see.observe(c));
}
const joinLink = () => !C.joinGo ? '' : joinOn() ? `<a class="btn line" href="#join" data-k="joinGo">${esc(C.joinGo)}</a>` : C.kitabhUrl ? `<a class="btn line" href="${esc(C.kitabhUrl)}" target="_blank" rel="noopener" data-k="joinGo">${esc(C.joinGo)}</a>` : '';
function shelf() {
  const x = list.find(y => y.id === C.pin) || list[0], rest = list.filter(y => y !== x), url = x && `/blog/${encodeURIComponent(x.id)}`;
  if (x) {
    front(x, `<p class="when">${[C.when && `<span data-k="when">${esc(C.when)}</span>`, esc(day(x.date))].filter(Boolean).join('، ')}</p><h2><a href="${url}">${esc(x.title || '')}</a></h2>${x.sub ? `<p class="sub">${esc(x.sub)}</p>` : ''}<p class="lead" hidden></p><div class="row"><a class="btn" href="${url}" data-k="read">${esc(C.read)}</a>${joinLink()}</div>`);
    const p = top$.querySelector('.lead');
    if (C.lead) (x.html ? Promise.resolve(x) : one('archive', x.id, 'html')).then(a => { x.html = a?.html || ''; const t = richPlain(richClean(x.html.replace(/⟦\d+⟧/g, ''))).split('\n').map(l => l.trim()).find(l => l.length > 60); if (!t) return; p.textContent = t.length > 170 ? t.slice(0, 170).replace(/\s+\S*$/, '') + '..' : t; p.hidden = false; }).catch(() => {});
  } else top$.hidden = true;
  el.innerHTML = `${list.length ? '' : '<p>لم يُنشر شيءٌ بعد.. مُرّ علينا قريبًا.</p>'}${rest.length ? `<h2 class="sec" id="all" data-k="shelf">${esc(C.shelf)}</h2>
  ${C.find.trim() ? `<input class="find" id="find" type="search" data-k="find" placeholder="${esc(C.find)}" aria-label="${esc(C.find)}" autocomplete="off" enterkeyhint="search">` : ''}<div id="found" aria-live="polite"><div class="shelf">${rest.map(tile).join('')}</div></div>` : ''}`;
  covers(el); document.getElementById('find')?.addEventListener('input', e => find(e.target.value, rest));
  if (location.hash === '#all') document.getElementById('all')?.scrollIntoView();
}
const tile = x => `<a class="past" href="/blog/${encodeURIComponent(x.id)}">${card(x)}<h3 class="sr">${esc(x.title || '')}، ${esc(day(x.date))}</h3>${x.sub && C.subs ? `<p class="tag two">${esc(x.sub)}</p>` : ''}</a>`;
// البحث: العناوين فورًا، ونصوص الأعداد تنجاب مرة وحدة أول ما يبدأ القارئ يبحث
let words = null, found = false;
async function find(t, rest) {
  const box = document.getElementById('found'), q = bare(t).trim(), same = () => box.isConnected && bare(document.getElementById('find').value).trim() === q;
  const put = (l, done) => { if (!same()) return; box.innerHTML = l.length ? `<div class="shelf">${l.map(tile).join('')}</div>` : done ? '<p>لم نجد ما تبحث عنه.. جرّب كلمةً أخرى.</p>' : '<p>نبحث لك..</p>'; covers(box); };
  if (!q) return put(rest, true); if (!found) { found = true; tally({ a: 'act', k: 'find' }); }
  const hit = () => list.filter(x => bare([x.title, x.sub, x.words].join(' ')).includes(q));
  if (!list.every(x => x.words != null)) {
    put(hit());
    try { await (words ||= pull(['html', 'pen']).then(l => l.forEach(a => { const x = list.find(y => y.id === a.id); if (x) x.words = `${a.pen || ''} ${(a.html || '').replace(/⟦\d+⟧/g, '')}`; }))); } catch { words = null; }
  }
  put(hit(), true);
}
function article(a) {
  const shot = k => `<img data-shot="${esc(a.id)}~${+k}" alt="${esc(`${a.title}${a.sub ? '، ' + a.sub : ''}`)}">`;
  const own = (a.pics || []).filter(k => !(a.social || []).includes(k)).slice(1); // الأولى صارت صورة الواجهة
  const pics = own.length ? `<div class="pics">${own.map(shot).join('')}</div>` : '';
  front(a, `<p class="when">${esc(day(a.date))}${a.pen ? `، ${esc(a.pen)}` : ''}${C.mins ? `، قراءة ${readMins(a.html)} د` : ''}</p><h1>${esc(a.title || '')}</h1>${a.sub ? `<p class="sub">${esc(a.sub)}</p>` : ''}`);
  el.innerHTML = `<article class="read">${pics}<div class="body">${richLinks(richClean(a.html || '')).replace(/⟦(\d+)⟧/g, (_, k) => shot(k))}</div></article>
  <div class="after"><div class="row"><button class="btn" id="share" data-k="share">${esc(C.share)}</button>${joinLink().replace(' line', '')}<a class="btn" href="/blog" data-k="allBtn">${esc(C.allBtn)}</a></div><nav class="turn" aria-label="أعداد أخرى"></nav></div>`;
  const here = el.querySelector('.turn'), side = (x, w) => x ? `<a class="past" href="/blog/${encodeURIComponent(x.id)}"><p>${w}</p>${card(x)}<span class="sr">${esc(x.title || '')}</span></a>` : '';
  load().then(l => { const n = l.findIndex(x => x.id === a.id); if (n < 0) return; here.innerHTML = side(l[n + 1], esc(C.prev)) + side(l[n - 1], esc(C.next)); covers(here); }).catch(() => {});
  document.getElementById('share').addEventListener('click', async e => {
    const url = location.origin + location.pathname, b = e.currentTarget; tally({ a: 'act', k: 'share', p: a.id });
    if (navigator.share) { try { await navigator.share({ title: `${a.title} | شَذرات المِحبرة`, url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); b.textContent = 'نُسخ الرابط، شاركه مع من تحب'; } catch { b.textContent = 'لم يُنسخ الرابط'; }
  });
  el.querySelectorAll('img[data-shot]').forEach(async i => { try { const s = pic((await one('shots', i.dataset.shot))?.src); if (s) return i.src = s; } catch {} i.remove(); });
}
// روابط الرسائل: تأكيد الاشتراك وإلغاؤه. المفتاح بعد # فما يوصل لسجلات أحد، والضغطة لازمة عشان فاحص الروابط ما يأكّد بدالهم
// الاشتراك والتأكيد والإلغاء ما يتكررون في الأداة، فالإعادة عند انقطاع الشبكة آمنة
const mail = async d => { for (let n = 4; ; n--) try { const r = await fetch(window.MAIL, { method: 'POST', body: JSON.stringify(d) }); if (!r.ok) throw r.status; return await r.json(); } catch (x) { if (n < 2) throw x; } };
function letter() {
  const m = /^#(sub|no)=([0-9a-f]{64})$/.exec(location.hash); if (!m || !window.MAIL) return false;
  const on = m[1] === 'sub'; turn++; head(true);
  el.innerHTML = `<div class="read"><h1>${on ? 'خطوةٌ وتصلك شَذراتنا..' : 'إلغاء الاشتراك'}</h1><p>${on ? 'أكّد اشتراكك، ليصلك كلّ عددٍ فور نشره.' : 'لن تصلك أعدادنا بعد الآن، ونحذف بريدك من عندنا. وبابنا مفتوحٌ لك متى عدت..'}</p><p><button class="btn" id="letterGo">${on ? 'تأكيد الاشتراك' : 'إلغاء اشتراكي'}</button></p></div>`;
  document.getElementById('join').hidden = true; scrollTo(0, 0);
  document.getElementById('letterGo').addEventListener('click', async e => {
    const b = e.target, p = b.parentNode; b.disabled = true; b.textContent = 'لحظة…';
    let r; try { r = await mail({ a: on ? 'ok' : 'no', key: m[2] }); } catch { r = {}; }
    if (!r.ok && r.err !== 'old') { b.disabled = false; b.textContent = 'لم يتمّ، جرّب مرةً أخرى'; return; }
    history.replaceState(null, '', '/blog');
    const [h, t] = r.err ? ['انتهت صلاحية هذا الرابط', 'اشترك من جديد من أسفل المدونة.'] : on ? ['تمّ اشتراكك، أهلًا بك..', 'سعدنا بانضمامك لشَذراتنا، ونلتقي في العدد القادم.'] : ['أُلغي اشتراكك', 'كن بخير..'];
    el.querySelector('h1').textContent = h; p.previousElementSibling.textContent = t;
    p.innerHTML = `<a class="btn" href="/blog">${esc(C.allBtn)}</a>`; $('join').hidden = !joinOn() || (!r.err && on);
  });
  return true;
}
// عدّاد الزيارات: مجاميع فقط. ما نرسل اسم ولا رقم جهاز ولا أي شي يدل على القارئ
const Q = new URLSearchParams(location.search).get('from');
const SRC = { mail: 0, insta: /(^|\.)instagram\.com$/, wa: /(^|\.)(whatsapp\.com|wa\.me)$/, kitabh: /(^|\.)kitabh\.com$/, substack: /(^|\.)substack\.com$/, x: /(^|\.)(t\.co|x\.com|twitter\.com)$/, search: /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com)$/ };
const ZONES = { Riyadh: 'SA', Dubai: 'AE', Kuwait: 'KW', Qatar: 'QA', Bahrain: 'BH', Muscat: 'OM', Aden: 'YE', Baghdad: 'IQ', Amman: 'JO', Beirut: 'LB', Damascus: 'SY', Gaza: 'PS', Hebron: 'PS', Cairo: 'EG', Khartoum: 'SD', Tripoli: 'LY', Tunis: 'TN', Algiers: 'DZ', Casablanca: 'MA', Nouakchott: 'MR', Istanbul: 'TR', London: 'GB' };
function source() {
  if (Object.hasOwn(SRC, Q || '')) return Q;
  if (/Instagram/.test(navigator.userAgent)) return 'insta';
  let h = ''; try { h = new URL(document.referrer).hostname; } catch {}
  return !h || h === location.hostname ? 'direct' : Object.keys(SRC).find(k => SRC[k] && SRC[k].test(h)) || 'other';
}
const device = () => /iPad|Tablet/.test(navigator.userAgent) || (/Android/.test(navigator.userAgent) && !/Mobile/.test(navigator.userAgent)) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1 && innerWidth > 700) ? 'tablet' : /Mobi|Android|iPhone/.test(navigator.userAgent) ? 'phone' : 'desktop';
const place = () => { let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {} return ZONES[z.split('/').pop()] || (/^Europe/.test(z) ? 'EU' : /^America/.test(z) ? 'AM' : 'ZZ'); };
const counting = () => { if (!window.MAIL || PV) return false; try { return !localStorage.getItem('shadharat:writer'); } catch { return true; } };
const tally = d => { if (counting()) fetch(window.MAIL, { method: 'POST', keepalive: true, body: JSON.stringify(d) }).catch(() => {}); };
let from = Q === 'mail', entered = false, reading = null, lastMove = 0;
function visit(p, a) {
  leavePage();
  const was = from, src = source(), inn = !entered; from = false; entered = true;
  if (Q && inn) history.replaceState(null, '', location.pathname + location.hash);
  if (!counting()) return;
  let first = false, neu = false; const day = new Date(Date.now() + 108e5).toISOString().slice(0, 10);
  try { const d = localStorage.getItem('shadharat:day'); first = d !== day; neu = !d; if (first) localStorage.setItem('shadharat:day', day); } catch {}
  tally({ a: 'hit', p, first, mail: was, ...(inn && { in: true, src, dev: device(), cc: place(), neu }) });
  reading = { p, s: 0, all: 0, n: 0, end: false, need: a ? Math.max(10, readCount(a.html) * 15) : 1e9 }; lastMove = Date.now();
}
// مدة القراءة: تنحسب والصفحة قدّام القارئ وهو يتحرك فيها، وتوقف بعد دقيقة ونص سكون
for (const ev of ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchmove']) addEventListener(ev, () => { lastMove = Date.now(); }, { passive: true });
setInterval(() => {
  if (!reading || document.hidden || Date.now() - lastMove > 90000) return; reading.s += 5; reading.all += 5;
  const b = el.querySelector('.after')?.getBoundingClientRect(); if (b && b.top < innerHeight) reading.end = true;
}, 5000);
function leavePage(hold) {
  const r = reading; if (!r) return; if (!hold) reading = null;
  if (r.s < 5 || r.n > 5) return;
  const f = r.end && !r.f && r.all >= r.need; if (f) r.f = true; // كمّله: وصل آخره وأخذ وقت معقول، مو سحبة سريعة
  tally({ a: 'end', p: r.p, s: Math.min(1800, r.s), n: !r.n, f }); r.s = 0; r.n++;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) leavePage(true); }); addEventListener('pagehide', () => leavePage(true));
document.addEventListener('click', e => { const k = e.target.closest('a[data-k]')?.dataset.k; if (NET.includes(k)) tally({ a: 'act', k }); else if (k === 'joinGo') tally({ a: 'act', k: 'join' }); });
const ABOUT = 'about';
function about() {
  $('front').hidden = true;
  front({}, `<h1 data-k="aboutTitle">${esc(C.aboutTitle)}</h1>`);
  el.innerHTML = `<div class="about"><h2 data-k="aboutHead">${esc(C.aboutHead)}</h2><div data-k="aboutText">${C.aboutText.split(/\n\s*\n/).filter(t => t.trim()).map(t => `<p>${esc(t.trim())}</p>`).join('')}</div><p class="sign" data-k="aboutSign">${esc(C.aboutSign)}</p><div class="row"><a class="btn" href="/blog" data-k="allBtn">${esc(C.allBtn)}</a>${joinLink().replace(' line', '')}</div></div>`;
}
async function show(top) {
  await Promise.race([fresh, new Promise(r => setTimeout(r, 1500))]);
  if (letter()) return;
  const me = ++turn, id = decodeURIComponent(location.pathname.replace(/^\/blog\/?/, '').replace(/\/$/, ''));
  head(!!id); if (top) el.innerHTML = '<p>نفتح المِحبرة…</p>';
  if (id === ABOUT && C.aboutOn) { about(); document.title = `${C.aboutTitle} | ${C.name}`; visit(ABOUT); if (top) scrollTo(0, 0); return; }
  try {
    const more = load(); more.catch(() => {});
    const a = id ? await one('archive', id) : await more && 0;
    if (me !== turn) return;
    if (!id || (a && !a.gone && TYPES.includes(a.type))) visit(id, a);
    if (!id) shelf(); else if (a && !a.gone && TYPES.includes(a.type)) article(a); else el.innerHTML = `<p>لم نجد هذا العدد، ربما تغيّر رابطه أو لم يعد منشورًا.</p><p><a class="btn" href="/blog">${esc(C.allBtn)}</a></p>`;
    document.title = id && a ? `${a.title} | ${C.name}` : C.name;
    if (top) scrollTo(0, 0);
  } catch { if (me === turn) el.innerHTML = '<p>تعذّر فتح المدونة الآن. تأكد من اتصالك ثم حدّث الصفحة.</p>'; }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/blog"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); show(true);
});
if (window.HAIL) dress(); else document.addEventListener('load', e => { if (e.target.id === 'art') dress(); }, true);
// الاشتراك بالبريد
if (window.MAIL) {
  const f = document.getElementById('joinForm'), i = document.getElementById('joinMail'), w = document.getElementById('joinName'), s = document.getElementById('joinSay');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = f.querySelector('button'), email = i.value.trim(), name = arName(w.value);
    if (!name) { s.textContent = w.value.trim() ? 'اكتب اسمك الأول بحروفٍ عربية، مثل نورة' : 'اكتب اسمك الأول، لنناديك به..'; return w.focus(); }
    if (!email || !i.checkValidity()) { s.textContent = 'تأكد من كتابة بريدك، مثل name@example.com'; return i.focus(); }
    b.disabled = true; s.textContent = 'لحظة…';
    let r; try { r = await mail({ a: 'join', email, name, site: document.getElementById('joinSite').value }); } catch { r = {}; }
    b.disabled = false; if (r.ok) i.value = w.value = '';
    s.textContent = r.ok ? `تمّ اشتراكك، أهلًا بك يا ${name}.. وسيصلك كلّ عددٍ فور نشره.` : r.err === 'email' ? 'تأكد من كتابة بريدك، مثل name@example.com' : r.err === 'full' ? 'اكتمل استقبال المشتركين لهذا اليوم. عُد إلينا غدًا..' : 'لم يصلنا بريدك. تأكد من اتصالك وجرّب بعد قليل.';
  });
}
// اقتراحات القراء: تنكتب في القاعدة، وما يقدر يقراها إلا الكاتبتان
const say = document.getElementById('askSay');
document.getElementById('askForm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = document.getElementById('askText'), n = document.getElementById('askName'), b = e.target.querySelector('button'), text = t.value.trim();
  if (text.length < 3) { say.textContent = 'اكتب اقتراحك أولًا.'; return t.focus(); }
  if (text.length > 50000) { say.textContent = 'النص أطول مما نستقبله دفعةً واحدة. قسّمه على اقتراحين.'; return t.focus(); } // سقف أمان فقط
  let last = 0; try { last = +localStorage.getItem('shadharat:asked') || 0; } catch {}
  if (Date.now() - last < 20000) { say.textContent = 'وصلنا اقتراحك قبل لحظات. انتظر قليلًا ثم أرسل الثاني.'; return; }
  if (document.getElementById('askSite').value) { say.textContent = 'وصل اقتراحك، شكرًا لك..'; return; }
  b.disabled = true; say.textContent = 'نرسله…';
  try {
    // لكل يوم ١٠٠ خانة فقط، والقاعدة نفسها ترفض الزيادة، فما يقدر أحد يغرق الموقع
    let r; const d = new Date(), day = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()].join('-'), first = Math.floor(Math.random() * 100);
    for (let k = 0; k < 8 && !r?.ok; k++) { const id = `${day}-${(first + k * 37) % 100}`; r = await fetch(ROOT + ':commit' + KEY, { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: `projects/${FIREBASE.projectId}/databases/(default)/documents/suggest/${id}`, fields: { text: { stringValue: text }, name: { stringValue: n.value.trim().slice(0, 60) } } }, updateTransforms: [{ fieldPath: 'sent', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) }); if (![200, 403, 409].includes(r.status)) break; }
    if (!r.ok) throw r.status;
    try { localStorage.setItem('shadharat:asked', Date.now()); } catch {}
    tally({ a: 'act', k: 'ask' }); t.value = ''; say.textContent = 'وصل اقتراحك، شكرًا لك..';
  } catch { say.textContent = 'لم يصل اقتراحك. تأكد من اتصالك وجرّب بعد قليل، وكلامك باقٍ مكانه.'; }
  b.disabled = false;
});
// معاينة صفحة «شكل المدونة»: التعديل يوصل من موقعكما نفسه فقط، والضغط على أي كلام يفتح خانته
if (PV) {
  document.body.classList.add('pv'); let was = '', busy = null, held = null;
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin || !e.data) return;
    if (busy) { held = { ...held, ...e.data }; if ('go' in e.data) busy.stop?.(); return; } // ما نعيد الرسم وهي تكتب
    take(e.data);
  });
  const take = data => {
    const e = { data };
    if (e.data.theme) document.documentElement.dataset.theme = e.data.theme === 'dark' ? 'dark' : 'light';
    if (e.data.go != null) { history.replaceState(null, '', '/blog' + (/^[\w-]{1,60}$/.test(e.data.go) ? '/' + e.data.go : '') + '?preview'); was = ''; }
    if (e.data.site) C = siteClean(e.data.site);
    const now = JSON.stringify([C.pin, C.when, C.read, C.joinGo, C.joinOn, C.lead, C.shelf, C.subs, C.find, C.mins, C.share, C.allBtn, C.prev, C.next, C.kitabhUrl, C.name, Object.entries(C).filter(x => x[0].startsWith('about'))]);
    if (now !== was) { const go = e.data.go != null; was = now; show(go); } else dressUp();
    if (e.data.at) document.querySelector(`[data-k="${CSS.escape(e.data.at)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const TYPE = Object.fromEntries(SITE_PARTS.flatMap(p => p[2]).map(f => [f[0], f[2]]));
  document.addEventListener('click', e => {
    e.preventDefault(); e.stopImmediatePropagation(); if (busy?.contains(e.target)) return; busy?.stop?.();
    const t = e.target, at = s => t.closest(s), el = at('[data-k]') || at('#front .when')?.querySelector('[data-k]');
    const k = el?.dataset.k || (at('#front') ? at('h1,h2') ? 'title' : at('.when') && at('#front').querySelector('h1') ? 'meta' : 'front' : at('.body') ? 'body' : at('.shelf') ? 'covers' : at('#join') ? 'joinTitle' : at('#suggest') ? 'askTitle' : at('footer') ? 'foot' : 'page');
    const r = (el || at('h1,h2') || t).getBoundingClientRect(), spot = el || k === 'title' ? r : { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY };
    if (el && isWords(TYPE[k]) && el.tagName !== 'INPUT') {
      const mine = busy = inlineEdit(el, k, TYPE[k], C[k], v => { C[k] = v; parent.postMessage({ set: k, v }, location.origin); }, () => setTimeout(() => { if (busy !== mine) return; busy = null; const h = held; held = null; if (h) take(h); parent.postMessage({ typed: k }, location.origin); }));
    }
    parent.postMessage({ edit: k, spot: { left: spot.left, right: spot.right, top: spot.top, bottom: spot.bottom } }, location.origin);
  }, true);
  parent.postMessage({ ready: 1 }, location.origin);
}
addEventListener('popstate', () => show()); addEventListener('hashchange', () => letter());
dressUp(); if (!PV) show();
})();
