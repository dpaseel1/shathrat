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

let asking = null;
const load = () => list ? Promise.resolve(list) : asking ||= ask().finally(() => { asking = null; });
async function ask() {
  const select = { fields: ['type', 'title', 'sub', 'date', 'gone'].map(fieldPath => ({ fieldPath })) };
  const r = await fetch(ROOT + ':runQuery' + KEY, { method: 'POST', body: JSON.stringify({ structuredQuery: { select, from: [{ collectionId: 'archive' }], where: { compositeFilter: { op: 'AND', filters: [
    { fieldFilter: { field: { fieldPath: 'pub' }, op: 'EQUAL', value: { booleanValue: true } } },
    { fieldFilter: { field: { fieldPath: 'type' }, op: 'IN', value: { arrayValue: { values: TYPES.map(stringValue => ({ stringValue })) } } } }] } } } }) });
  if (!r.ok) throw r.status;
  list = (await r.json()).filter(x => x.document).map(x => flat(x.document)).filter(x => !x.gone && TYPES.includes(x.type))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.type === 'essay' ? -1 : 1));
  return list;
}
async function one(c, id, only) {
  const r = await fetch(`${ROOT}/${c}/${encodeURIComponent(id)}${KEY}${only ? '&mask.fieldPaths=' + only : ''}`);
  if (r.status === 404 || r.status === 403) return null;
  if (!r.ok) throw r.status;
  return flat(await r.json());
}
function head(small) {
  document.getElementById('top').classList.toggle('small', small);
  document.getElementById('home').innerHTML = small ? '<p>شَذرات المِحبرة</p>' : '<h1>شَذرات المِحبرة</h1>';
}
function shelf() {
  el.innerHTML = `${list.length ? '' : '<p>ما نُشر شيء بعد. مرّوا علينا قريبًا.</p>'}
  <div class="shelf">${list.map(x => `<a class="past" href="/blog/${encodeURIComponent(x.id)}"><span class="cover">${pic(x.thumb) ? `<img src="${pic(x.thumb)}" alt="">` : `<span class="nopic" aria-hidden="true" data-cover="${esc(x.id)}">ش</span>`}<span class="mast" aria-hidden="true"><span class="nm">شَذرات المِحبرة</span><span class="ln"><span class="tt${(x.title || '').length > 18 ? ' long' : ''}">${esc(x.title || '')}</span><span class="mo">${esc(day(x.date))}</span></span></span></span><p class="tag">${esc(day(x.date))}</p><h2>${esc(x.title || '')}</h2>${x.sub ? `<p class="tag two">${esc(x.sub)}</p>` : ''}</a>`).join('')}</div>`;
  // العناوين تطلع أول، والأغلفة تتحمّل لما يوصل لها القارئ
  const see = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; see.unobserve(e.target);
    const x = list.find(y => y.id === e.target.dataset.cover); if (!x || x.bare) return;
    try { x.thumb = pic((await one('archive', x.id, 'thumb'))?.thumb); x.bare = !x.thumb; } catch { return; }
    if (x.thumb) { const i = new Image(); i.alt = ''; i.src = x.thumb; e.target.replaceWith(i); }
  }), { rootMargin: '300px' });
  el.querySelectorAll('[data-cover]').forEach(c => see.observe(c));
}
function article(a) {
  const link = (x, w) => x ? `<a class="btn" href="/blog/${encodeURIComponent(x.id)}">${w}: ${esc(x.title || '')}</a>` : '';
  const shot = k => `<img data-shot="${esc(a.id)}~${+k}" alt="${esc(`${a.title}${a.sub ? '، ' + a.sub : ''}`)}">`;
  const own = (a.pics || []).filter(k => !(a.social || []).includes(k));
  const pics = own.length ? `<div class="pics">${own.map(shot).join('')}</div>` : '';
  el.innerHTML = `<article class="read"><p class="tag">${esc(day(a.date))}${a.pen ? `، ${esc(a.pen)}` : ''}</p><h1>${esc(a.title || '')}</h1>${a.sub ? `<p class="sub">${esc(a.sub)}</p>` : ''}
  ${pics}<div class="body">${richLinks(richClean(a.html || '')).replace(/⟦(\d+)⟧/g, (_, k) => shot(k))}</div>
  <nav class="turn" aria-label="أعداد أخرى"><a class="btn" href="/blog">كل الأعداد</a></nav></article>`;
  const here = el.querySelector('.turn');
  load().then(l => { const n = l.findIndex(x => x.id === a.id); if (n >= 0) here.innerHTML = `${link(l[n + 1], 'السابق')}<a class="btn" href="/blog">كل الأعداد</a>${link(l[n - 1], 'التالي')}`; }).catch(() => {});
  el.querySelectorAll('img[data-shot]').forEach(async i => { try { const s = pic((await one('shots', i.dataset.shot))?.src); if (s) return i.src = s; } catch {} i.remove(); });
}
// روابط الرسائل: تأكيد الاشتراك وإلغاؤه. المفتاح بعد # فما يوصل لسجلات أحد، والضغطة لازمة عشان فاحص الروابط ما يأكّد بدالهم
// الاشتراك والتأكيد والإلغاء ما يتكررون في الأداة، فالإعادة عند انقطاع الشبكة آمنة
const mail = async d => { for (let n = 4; ; n--) try { const r = await fetch(window.MAIL, { method: 'POST', body: JSON.stringify(d) }); if (!r.ok) throw r.status; return await r.json(); } catch (x) { if (n < 2) throw x; } };
function letter() {
  const m = /^#(sub|no)=([0-9a-f]{64})$/.exec(location.hash); if (!m || !window.MAIL) return false;
  const on = m[1] === 'sub'; turn++; head(true);
  el.innerHTML = `<div class="read"><h1>${on ? 'خطوةٌ وتصلكم شَذراتنا..' : 'إلغاء الاشتراك'}</h1><p>${on ? 'أكّدوا اشتراككم، ليصلكم كلّ عددٍ فور نشره.' : 'لن تصلكم أعدادنا بعد الآن، ونحذف بريدكم من عندنا. وبابنا مفتوحٌ لكم متى عدتم..'}</p><p><button class="btn" id="letterGo">${on ? 'تأكيد الاشتراك' : 'إلغاء اشتراكي'}</button></p></div>`;
  document.getElementById('join').hidden = true; scrollTo(0, 0);
  document.getElementById('letterGo').addEventListener('click', async e => {
    const b = e.target, p = b.parentNode; b.disabled = true; b.textContent = 'لحظة…';
    let r; try { r = await mail({ a: on ? 'ok' : 'no', key: m[2] }); } catch { r = {}; }
    if (!r.ok && r.err !== 'old') { b.disabled = false; b.textContent = 'ما تمّ، جرّبوا مرة ثانية'; return; }
    history.replaceState(null, '', '/blog');
    const [h, t] = r.err ? ['انتهت صلاحية هذا الرابط', 'اشتركوا من جديد من أسفل المدونة.'] : on ? ['تمّ اشتراككم..', 'يسعدنا انضمامكم لشَذراتنا، ونلتقي في العدد القادم.'] : ['أُلغي اشتراككم', 'كونوا بخير..'];
    el.querySelector('h1').textContent = h; p.previousElementSibling.textContent = t;
    p.innerHTML = '<a class="btn" href="/blog">كل الأعداد</a>'; document.getElementById('join').hidden = !window.MAIL_OPEN || (!r.err && on);
  });
  return true;
}
// عدّاد الزيارات: رقم فقط، بدون اسم ولا جهاز ولا أي شي عن القارئ
let from = new URLSearchParams(location.search).get('from') === 'mail';
function visit(p) {
  const was = from; from = false; if (was) history.replaceState(null, '', location.pathname + location.hash);
  if (!window.MAIL) return;
  let first = false; const day = new Date(Date.now() + 108e5).toISOString().slice(0, 10);
  try { if (localStorage.getItem('shadharat:writer')) return; first = localStorage.getItem('shadharat:day') !== day; if (first) localStorage.setItem('shadharat:day', day); } catch {}
  fetch(window.MAIL, { method: 'POST', keepalive: true, body: JSON.stringify({ a: 'hit', p, first, mail: was }) }).catch(() => {});
}
async function show(top) {
  if (letter()) return;
  const me = ++turn, id = decodeURIComponent(location.pathname.replace(/^\/blog\/?/, '').replace(/\/$/, ''));
  head(!!id);
  try {
    const more = load(); more.catch(() => {});
    const a = id ? await one('archive', id) : await more && 0;
    if (me !== turn) return;
    if (!id || (a && !a.gone && TYPES.includes(a.type))) visit(id);
    if (!id) shelf(); else if (a && !a.gone && TYPES.includes(a.type)) article(a); else el.innerHTML = '<p>ما لقينا هذا العدد. يمكن تغيّر رابطه أو ما عاد منشورًا.</p><p><a class="btn" href="/blog">كل الأعداد</a></p>';
    document.title = id && a ? `${a.title} | شَذرات المِحبرة` : 'شَذرات المِحبرة';
    if (top) scrollTo(0, 0);
  } catch { if (me === turn) el.innerHTML = '<p>ما قدرنا نفتح المدونة الآن. تأكدوا من الاتصال وحدّثوا الصفحة.</p>'; }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/blog"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); show(true);
});
if (window.HAIL) dress(); else document.addEventListener('load', e => { if (e.target.id === 'art') dress(); }, true);
// روابط الحسابات
const L = window.LINKS || {};
document.getElementById('links').innerHTML = [['kitabh', 'النشرة على كتابة'], ['substack', 'سبستاك'], ['instagram', 'انستغرام'], ['whatsapp', 'قناة الواتس']].filter(([k]) => /^https:\/\//.test(L[k] || '')).map(([k, n]) => `<a href="${esc(L[k])}" target="_blank" rel="noopener">${n}</a>`).join('');
// الاشتراك بالبريد
if (window.MAIL && window.MAIL_OPEN) {
  const f = document.getElementById('joinForm'), i = document.getElementById('joinMail'), s = document.getElementById('joinSay');
  document.getElementById('join').hidden = false;
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = f.querySelector('button'), email = i.value.trim();
    if (!email || !i.checkValidity()) { s.textContent = 'تأكدوا من كتابة البريد، مثل name@example.com'; return i.focus(); }
    b.disabled = true; s.textContent = 'لحظة…';
    let r; try { r = await mail({ a: 'join', email, site: document.getElementById('joinSite').value }); } catch { r = {}; }
    b.disabled = false; if (r.ok) i.value = '';
    s.textContent = r.ok ? 'أرسلنا لكم رسالة، افتحوها وأكّدوا اشتراككم.. وإن غابت، فابحثوا عنها في البريد غير المرغوب.' : r.err === 'email' ? 'تأكدوا من كتابة البريد، مثل name@example.com' : r.err === 'full' ? 'اكتمل استقبال المشتركين لهذا اليوم. عودوا إلينا غدًا..' : 'ما وصلنا بريدكم. تأكدوا من الاتصال وجرّبوا بعد قليل.';
  });
}
// اقتراحات القراء: تنكتب في القاعدة، وما يقدر يقراها إلا الكاتبتان
const say = document.getElementById('askSay');
document.getElementById('askForm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = document.getElementById('askText'), n = document.getElementById('askName'), b = e.target.querySelector('button'), text = t.value.trim();
  if (text.length < 3) { say.textContent = 'اكتبوا الاقتراح أول.'; return t.focus(); }
  if (text.length > 50000) { say.textContent = 'النص أطول من اللي نقدر نستقبله مرة وحدة. قسّموه على اقتراحين.'; return t.focus(); } // سقف أمان فقط
  let last = 0; try { last = +localStorage.getItem('shadharat:asked') || 0; } catch {}
  if (Date.now() - last < 20000) { say.textContent = 'وصلنا اقتراحكم قبل لحظات. انتظروا شوي وأرسلوا الثاني.'; return; }
  if (document.getElementById('askSite').value) { say.textContent = 'وصل اقتراحكم، شكرًا لكم.'; return; }
  b.disabled = true; say.textContent = 'نرسله…';
  try {
    // لكل يوم ١٠٠ خانة فقط، والقاعدة نفسها ترفض الزيادة، فما يقدر أحد يغرق الموقع
    let r; const d = new Date(), day = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()].join('-'), first = Math.floor(Math.random() * 100);
    for (let k = 0; k < 8 && !r?.ok; k++) { const id = `${day}-${(first + k * 37) % 100}`; r = await fetch(ROOT + ':commit' + KEY, { method: 'POST', body: JSON.stringify({ writes: [{ update: { name: `projects/${FIREBASE.projectId}/databases/(default)/documents/suggest/${id}`, fields: { text: { stringValue: text }, name: { stringValue: n.value.trim().slice(0, 60) } } }, updateTransforms: [{ fieldPath: 'sent', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }) }); if (![200, 403, 409].includes(r.status)) break; }
    if (!r.ok) throw r.status;
    try { localStorage.setItem('shadharat:asked', Date.now()); } catch {}
    t.value = ''; say.textContent = 'وصل اقتراحكم، شكرًا لكم.';
  } catch { say.textContent = 'ما وصل الاقتراح. تأكدوا من الاتصال وجرّبوا بعد شوي، وكلامكم باقي مكانه.'; }
  b.disabled = false;
});
addEventListener('popstate', () => show()); addEventListener('hashchange', () => letter());
show();
})();
