{
const $ = s => document.querySelector(s), main = $('#main');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ls = { get(k) { try { return localStorage.getItem('shadharat:' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('shadharat:' + k, v); } catch {} } };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const nice = d => hijri(d, true);
const count = wordsIn;

const COLLS = ['issues', 'sheets', 'cards', 'notes', 'ideas', 'people', 'remarks'];
const S = Object.fromEntries(COLLS.map(c => [c, new Map()]));   // ما وصل من القاعدة
S.archive = new Map(); // يتحمّل أول ما تنفتح صفحته، عشان الموقع يفتح بسرعة
S.suggest = new Map(); // اقتراحات القراء من المدونة
const pend = {};                                                // تعديلات ما انحفظت بعد
// أربعة أماكن بس. وصفحات العدد الثلاث خطوات تطلع لما ينفتح عدد
const PLACES = [['الأعداد', 'M4 3h9l3 3v11H4zM7 8h6M7 11h6M7 14h3', ['home', 'archive']], ['الأفكار', 'M10 3a5 5 0 0 1 3 9v2H7v-2a5 5 0 0 1 3-9zM8 17h4', ['ideas', 'asks']], ['المدونة', 'M3 4h14v12H3zM3 8h14M8 8v8', ['look', 'stats']], ['النشرة', 'M3 5h14v10H3zM3 6l7 5 7-5', ['letter', 'people']]];
const TABS = { home: 'الحالية', archive: 'السابقة', write: 'الكتابة', images: 'الفقرات والصور', publish: 'النشر', ideas: 'أفكارنا', asks: 'من القرّاء', look: 'تعديل المدونة', stats: 'الأرقام', letter: 'تعديل النشرة', people: 'المشتركون' };
const ISSUE_TABS = ['write', 'images', 'publish'];
const DESKS = ['look', 'letter'];
const FOUR = ['athar', 'jathwa', 'wamda', 'mazeed'];
let db, user, downloads, room, uid = 'me', names = {}, peers = [], loaded = false, readOnly = false;
let cur = ls.get('issue'), pick = '', side = 'me', size = SIZES[ls.get('size')] ? ls.get('size') : '3x4';
const tab = () => Object.hasOwn(TABS, location.hash.slice(1)) ? location.hash.slice(1) : 'home';

// ---------- البيانات ----------
const get = (c, id) => { const a = S[c].get(id), b = pend[c + '/' + id]; return a || b ? { ...a, ...b, id } : null; };
const all = c => { const ids = new Set(S[c].keys()); for (const k in pend) if (k.startsWith(c + '/')) ids.add(k.slice(c.length + 1)); return [...ids].map(i => get(c, i)).filter(d => d && !d.gone); };
const issues = () => all('issues').filter(i => !i.id.startsWith('arc-')).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0));
// قطعة من الأرشيف تنفتح لحالها: عددها يرجع لها مؤقتًا، ولما تطلعين يرجع العدد الحالي. والقديم اللي ما له عدد رقمه arc-
let solo = null;
const arcId = () => cur?.startsWith('arc-') ? cur.slice(4) : '', arcDoc = () => get('archive', arcId());
const issue = () => { const i = get('issues', cur), a = arcId() && arcDoc(); return a ? { topic: a.title, date: a.date, kind: 'topic', idea: a.sub || '', ...i, id: cur } : i; };
const mine = () => `${cur}~${uid}`;
// كل كاتبة تنشر عددها لحالها: صفحته في المدونة وعنوانه وغلافه وتاريخه ورسالته مستقلة عن الثانية
const ownId = (i = cur, by = uid) => `n${i}-${by.replace(/\W/g, '').slice(0, 8)}`;
const ownMag = () => arcId() ? `${cur}~mag` : `${cur}~mag~${uid}`;
const ownTitle = () => (get('sheets', mine())?.title || issue()?.topic || '').trim();
// تاريخ عدد كل وحدة يمشي مع اليوم، ويثبت على يوم نشرها هي
const dateBy = (by, i = cur) => { const a = get('archive', ownId(i, by)); return a?.pub && a.date || today(); };
const ownDate = () => dateBy(uid);
const allSheets = () => all('sheets').filter(s => s.issue === cur).sort((a, b) => (a.first || 0) - (b.first || 0));
// مسودة الثانية ما تنعرض أبدًا قبل «إنهاء النص»، وإذا انتهت قبلك تنتظر لين تنهين نصك أو تطلبين عرضها
const peeked = () => ls.get('peek:' + cur) === '1';
const shown = s => s.by === uid || !!s.done && (!!get('sheets', mine())?.done || peeked());
const sheets = () => allSheets().filter(shown);
// بداية العدد: بيت أو موضوع أو سؤال أو اقتباس
const STARTS = { bayt: ['بيت شعر'], topic: ['موضوع', 'وش الفكرة اللي بتكتبون عنها؟ (اختياري)'], ask: ['سؤال', 'اكتبي السؤال هنا'], quote: ['اقتباس', 'اكتبي الاقتباس هنا'] };
const startOf = i => STARTS[i?.kind] ? i.kind : 'bayt';
const opener = i => (startOf(i) === 'bayt' ? [i?.sadr, i?.ajz].filter(Boolean).join('\n') : (i?.idea || '').trim());
const startFields = () => startOf(issue()) === 'bayt' ? [['sadr', 'الصدر', 'صدرُ البيتِ يُكتبُ هنا'], ['ajz', 'العجز', 'وعجزُه يستقرُّ هنا'], ['poet', 'الشاعر', 'اسم الشاعر']] : [['idea', STARTS[startOf(issue())][0], STARTS[startOf(issue())][1], 2], ['poet', 'المصدر', 'المصدر أو القائل (اختياري)']];
// الكاتبتان اثنتان: اسمك من حسابك، والثانية هي الاسم الثاني. وإذا ما انعرف الحساب نرجع للاسم المكتوب
let myPen = '';
const autoPen = id => !myPen || !id ? '' : (id === uid) === (myPen === 'أثر') ? 'أثر' : 'ومضة';
const penOf = id => autoPen(id) || get('people', id)?.pen || names[id] || (id === uid ? '' : 'صديقتك'), pal = () => autoPen('pal') || 'صديقتك';

// سجل الكتابة لكل يوم: [ثواني الكتابة، الكلمات اللي انضافت]. السكتة الأطول من دقيقة ما تنحسب
let lastKey = 0, workMs = 0;
function workLog(id, text) {
  const s = get('sheets', id), log = { ...s?.log }, d = today(), t = log[d] || [0, 0], now = Date.now(), gap = now - lastKey; lastKey = now;
  if (gap > 0 && gap < 60000) workMs += gap;
  const sec = Math.floor(workMs / 1000); workMs -= sec * 1000;
  log[d] = [t[0] + sec, Math.max(0, t[1] + count(text) - count(s?.text))]; return log;
}
const flying = {}, timers = {};
function edit(c, id, patch, wait = 0) {
  const k = c + '/' + id;
  if (!get(c, id)) {
    if (c === 'sheets') patch = { issue: cur, by: uid, first: Date.now(), ...patch };
    if (c === 'cards') patch = { issue: cur, by: uid, type: id.split('~')[1], ...patch };
  }
  pend[k] = { ...pend[k], ...patch, at: Date.now() };
  ls.set('pend', JSON.stringify(pend));
  sync('يُحفظ…');
  clearTimeout(timers[k]); timers[k] = setTimeout(() => flush(k), wait);
}
async function flush(k) {
  if (flying[k] || !pend[k]) return;
  const i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1), data = pend[k];
  if (!db) { S[c].set(id, { ...S[c].get(id), ...data }); delete pend[k]; return sync(''); }
  flying[k] = true;
  let again = 0;
  try {
    const ref = db.doc(k);
    if (S[c].has(id)) await ref.update(data); else await ref.set(data);
    S[c].set(id, { ...S[c].get(id), ...data });
    if (pend[k] === data) delete pend[k]; else again = 300;
    ls.set('pend', JSON.stringify(pend));
    if (!Object.keys(pend).length) sync('محفوظ');
  } catch (e) {
    if (e?.code === 'invalid_argument' || e?.code === 'quota_exceeded' || e?.code === 'revoked' || e?.code === 'not_granted') {
      sync('ما انحفظ', true);
      banner(e.code === 'quota_exceeded' ? 'مساحة الحفظ امتلأت. انسخي نصك احتياطًا.' : 'هذا الحساب ما يقدر يحفظ هنا. انسخي نصك احتياطًا، وتأكدي أن إيميلك مضاف.');
    } else { sync('ما انحفظ، نحاول مرة ثانية…', true); again = 4000; }
  }
  flying[k] = false;
  if (again) { clearTimeout(timers[k]); timers[k] = setTimeout(() => flush(k), again); }
}
const flushAll = () => Object.keys(pend).forEach(k => { clearTimeout(timers[k]); flush(k); });
addEventListener('pagehide', flushAll);
document.addEventListener('visibilitychange', () => document.hidden && flushAll());

function sync(t, bad) { $('#sync').textContent = t; $('#sync').classList.toggle('bad', !!bad); }
function banner(t) { $('#note').textContent = t; $('#note').hidden = !t; }
let tt;
function toast(t, undo) {
  const [s, b] = $('#toast').children; s.textContent = t; b.hidden = !undo;
  b.onclick = () => { undo(); $('#toast').hidden = true; };
  $('#toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('#toast').hidden = true, undo ? 8000 : 3200);
}

// ---------- الرسم ----------
const f = (c, id, k, ph, o = {}) => {
  const v = esc(get(c, id)?.[k] ?? ''), a = `id="${esc(`${c}.${id}.${k}`)}" data-c="${c}" data-i="${esc(id)}" data-k="${k}" placeholder="${esc(ph)}" aria-label="${esc(o.label || ph)}" class="${o.cls || ''}" ${readOnly ? 'readonly' : ''}`;
  return o.rows ? `<textarea ${a} rows="${o.rows}">${v}</textarea>` : `<input ${a} type="${o.type || 'text'}" value="${v}" autocomplete="off">`;
};

// خانة تاريخ هجري: يوم وشهر وسنة، والقيمة المحفوظة ميلادي في الحقل المخفي
function dateBox(id, v, bind = '') {
  const y = hijriOf(today()).y, o = (n, t) => `<option value="${n}">${t}</option>`, s = (k, l, list) => `<select id="${esc(id)}-${k}" data-h="${k}" aria-label="${l}" ${readOnly ? 'disabled' : ''}>${list}</select>`;
  return `<span class="hj" role="group" aria-label="التاريخ الهجري"><input type="hidden" id="${esc(id)}" value="${esc(v || '')}" ${bind}>${s('d', 'اليوم', Array.from({ length: 30 }, (_, i) => o(i + 1, ar(i + 1))).join(''))}${s('m', 'الشهر', HMONTHS.map((n, i) => o(i + 1, n)).join(''))}${s('y', 'السنة', [y + 1, y, y - 1, y - 2].map(n => o(n, ar(n))).join(''))}</span>`;
}
function fillDates() {
  main.querySelectorAll('.hj').forEach(b => {
    const h = hijriOf(b.querySelector('input').value) || hijriOf(today());
    b.querySelectorAll('select').forEach(e => { const v = h[e.dataset.h]; if (![...e.options].some(x => +x.value === v)) e.add(new Option(ar(v), v)); e.value = v; });
  });
}

let sig = '';
function signature() {
  const t = tab();
  return JSON.stringify([loaded, readOnly, t, cur, pick, size, solo?.id, cur && ownDate(), issues().map(i => [i.id, i.topic, i.date]),
    startOf(issue()), t === 'write' && [ls.get('wide'), side, all('remarks').filter(r => r.issue === cur).map(r => [r.id, r.state, r.to, r.text]), allSheets().map(s => [s.id, s.done, shown(s), penOf(s.by)]), all('notes').filter(n => n.issue === cur).map(n => [n.id, n.done])],
    t === 'images' && [all('cards').filter(c => c.issue === cur).map(c => [c.id, c.saved, c.mushaf, c.photo?.length, c.type === 'post' && postOf(c).map(q => [q.k, q.i, q.num]), c.type === 'design' && c.at]), sheets().map(s => s.id)],
    t === 'publish' && [mailS, arcOn, allSheets().map(s => [s.id, s.done, s.pub, penOf(s.by), get('archive', ownId(cur, s.by))?.pub]), issue()?.pub],
    t === 'home' && [arcOn, FOUR.map(weekOf), issues().map(i => [i.id, i.pub, sheetState(i.id), get('archive', ownId(i.id))?.pub])],
    (t === 'stats' || t === 'people') && [statS, statFind, statNew, arcOn, repMode, repKey, repMode && [S.archive.size, S.suggest.size, all('people').map(p => p.pen)]],
    t === 'archive' && [arcOn, reading, arcType, arcFind, past().map(a => [a.id, a.at, a.pub])],
    readerAsks().length, t === 'asks' && readerAsks().map(x => x.id), (t === 'ideas' || t === 'asks') && all('ideas').map(i => [i.id, i.love, penOf(i.by)])]);
}
function draw(force) {
  const n = signature();
  if (force || n !== sig) { sig = n; rebuild(); } else refresh();
}
function rebuild() {
  const a = document.activeElement, keep = a?.id && main.contains(a) ? [a.id, a.selectionStart, a.selectionEnd, a.dataset.c ? null : a.value] : null;
  const loose = [...main.querySelectorAll('[data-loose]')].map(e => [e.id, e.value]);
  const ed = main.querySelector('.page[data-rich]'), sel = getSelection(), at = ed && ed.contains(sel.anchorNode) ? [sel.anchorNode, sel.anchorOffset, sel.focusNode, sel.focusOffset] : null, held = a === ed;
  const list = issues(), unfolded = [...main.querySelectorAll('details[id][open]')].map(e => e.id);
  if (solo && tab() !== 'images') { cur = solo.was; solo = null; }
  if (!solo && loaded && !get('issues', cur)?.at || !solo && get('issues', cur)?.gone) cur = list[0]?.id || null;
  const t = tab(), inIssue = ISSUE_TABS.includes(t), here = PLACES.find(p => p[2].includes(inIssue ? 'home' : t)), dot = k => k === 'asks' && readerAsks().length ? `<small class="dot">${ar(readerAsks().length)}</small>` : '';
  $('#tabs').innerHTML = PLACES.map(p => `<button data-go="${p[2][0]}" ${p === here ? 'aria-current="page"' : ''}>${ico(p[1])}<span>${p[0]}</span>${p[2].map(dot).join('')}</button>`).join('');
  $('#subs').innerHTML = solo ? `<b>${esc(solo.name)}</b><nav><button data-go="${solo.back}">${solo.back === 'home' ? 'رجوع للرئيسية' : 'رجوع للأرشيف'}</button></nav>` : `${inIssue ? `${cur && t !== 'write' ? `<b>${esc(issue()?.topic || 'عدد بلا عنوان')}</b>` : ''}` : ''}<nav aria-label="${inIssue ? 'خطوات العدد' : here[0]}">${(inIssue ? ISSUE_TABS : here[2]).map(k => `<button data-go="${k}" ${k === t ? 'aria-current="page"' : ''}>${TABS[k]}${dot(k)}</button>`).join('')}</nav>`;
  document.body.classList.toggle('looking', DESKS.includes(t));
  if (!loaded) return;
  document.body.classList.toggle('wide', tab() === 'write' && ls.get('wide') === '1');
  if (DESKS.includes(t)) { if (main.querySelector('.look')?.dataset.desk !== t) lookOpen(); return refresh(); } // المحرر يرسم نفسه، عشان المعاينة ما تنعاد مع كل تحديث
  main.innerHTML = tab() === 'home' ? homeView() : tab() === 'archive' ? archiveView() : tab() === 'ideas' ? ideasView() : tab() === 'asks' ? askedView() : tab() === 'stats' ? statsView() : tab() === 'people' ? peopleView() : !cur ? emptyView() : { write: writeView, images: imagesView, publish: publishView }[tab()]();
  unfolded.forEach(id => { const e = document.getElementById(id); if (e) e.open = true; });
  const nu = main.querySelector('.page[data-rich]');
  if (ed && nu && ed.dataset.rich === nu.dataset.rich) { ed.contentEditable = nu.contentEditable; nu.replaceWith(ed); if (held) { ed.focus({ preventScroll: true }); if (at) getSelection().setBaseAndExtent(...at); } } // المحرر نفسه يبقى عشان المؤشر ما ينقز
  loose.forEach(([id, v]) => { const e = document.getElementById(id); if (e) e.value = v; });
  if (keep) { const e = document.getElementById(keep[0]); if (e) { if (keep[3] != null) e.value = keep[3]; e.focus({ preventScroll: true }); try { e.setSelectionRange(keep[1], keep[2]); } catch {} } }
  refresh();
}
function refresh() {
  main.querySelectorAll('[data-k]').forEach(e => {
    const v = get(e.dataset.c, e.dataset.i)?.[e.dataset.k] || e.dataset.or || '';
    if (e.type === 'checkbox') e.checked = !!v;
    else if (e.type === 'range') { if (e !== document.activeElement) e.value = v || 1; }
    else if (e !== document.activeElement && e.value !== v) e.value = v;
  });
  fillDates();
  main.querySelectorAll('.page[data-rich]').forEach(e => {
    const h = htmlOf(get('sheets', e.dataset.rich));
    if (e !== document.activeElement && e.dataset.raw !== h) { e.dataset.raw = h; e.innerHTML = richClean(h); }
    blank(e);
  });
  main.querySelectorAll('div.page[data-sheet]').forEach(e => {
    const s = get('sheets', e.dataset.sheet), t = s?.text ? htmlOf(s) : '';
    if (e.dataset.raw !== t) { e.dataset.raw = t; e.innerHTML = t ? richClean(t) : 'ما كتبت شي بعد'; e.classList.toggle('empty', !t); }
  });
  main.querySelectorAll('[data-words]').forEach(e => { const n = count(get('sheets', e.dataset.words)?.text); e.textContent = n ? `${ar(n)} كلمة، قراءة حوالي ${ar(minsOf(n))} د` : ''; });
  presence(); paint(); openSuggest();
  if (tab() === 'images' && cur) preview();
  if (['archive', 'publish', 'stats', 'people', 'home', 'write', 'images', 'look', 'letter'].includes(tab())) openArchive();
  if (tab() === 'publish') mailStatus();
  if (tab() === 'stats' || tab() === 'people') statsLoad();
  if (tab() === 'archive') { loadShots(); loadCards(); }
}
const htmlOf = s => s?.html ?? (s?.text ? richFrom(s.text) : '');
const blank = e => e.classList.toggle('blank', !e.textContent && !e.querySelector('li,blockquote,h2,h3') && e.children.length < 2);

const emptyView = () => `<div class="empty0"><h1>من هنا يبدأ العدد</h1><p>اختاروا بيت شعر أو موضوع أو سؤال، ثم كل وحدة تكتب في ورقتها. ما يطلع النص للثانية إلا بعد إنهائه.</p><button data-act="new">ابدئي أول عدد</button></div>`;

// ---------- التعليقات واقتراحات التعديل ----------
// كل ملاحظة تحفظ الكلام المحدد ومكانه وكم حرف قبله، عشان تلقاه حتى لو تغيّر النص حوله
const remarksOf = id => all('remarks').filter(r => r.sheet === id).sort((a, b) => (a.from || 0) - (b.from || 0));
function locate(box, r) {
  const m = spellMap(box); let best = -1, score = -1e9;
  for (let i = m.t.indexOf(r.quote); i >= 0; i = m.t.indexOf(r.quote, i + 1)) {
    let same = 0; while (same < (r.pre || '').length && m.t[i - 1 - same] === r.pre[r.pre.length - 1 - same]) same++;
    const v = same * 1000 - Math.abs(i - r.from); if (v > score) { score = v; best = i; }
  }
  if (best < 0 || !r.quote) return null;
  const x = document.createRange(); x.setStart(...m.find(best)); x.setEnd(...m.find(best + r.quote.length, true)); return x;
}
const pageOf = id => main.querySelector(`.page[data-rich="${CSS.escape(id)}"],.page[data-sheet="${CSS.escape(id)}"]`);
function paint() { // تظليل المواضع بدون ما نلمس النص نفسه
  if (!window.Highlight || !CSS.highlights) return;
  const on = [];
  if (tab() === 'write') all('remarks').filter(r => r.issue === cur && r.state === 'open').forEach(r => { const p = pageOf(r.sheet), x = p && locate(p, r); if (x) on.push(x); });
  CSS.highlights.set('remark', new Highlight(...on));
}
function remarksView(id, own) {
  const l = remarksOf(id), open = l.filter(r => r.state === 'open'), past = l.filter(r => r.state !== 'open');
  if (!l.length) return '';
  const who = r => esc(penOf(r.by) || 'أنتِ');
  const row = r => { const live = r.state === 'open';
    return `<li class="${r.state}"><button class="cite" data-act="remGo" data-id="${esc(r.id)}">${esc(r.quote)}</button>
    ${r.kind === 'edit' ? `<p class="swap"><span class="tag">${r.to ? 'تقترح' : 'تقترح حذفه'}</span>${r.to ? ` <ins>${esc(r.to)}</ins>` : ''}</p>` : ''}${r.text ? `<p>${esc(r.text)}</p>` : ''}
    <div class="row"><small class="tag">${r.kind === 'edit' ? 'اقتراح' : 'تعليق'} من ${who(r)}${live ? '' : r.state === 'ok' ? '، انعتمد' : '، انرفض'}</small>${readOnly ? '' : live && own ? `<button class="main" data-act="remOk" data-id="${esc(r.id)}">اعتمديه</button><button data-act="remNo" data-id="${esc(r.id)}">ارفضيه</button>` : live && r.by === uid ? `<button class="quiet" data-act="remDel" data-id="${esc(r.id)}">اسحبيه</button>` : `<button class="quiet" data-act="remDel" data-id="${esc(r.id)}">حذف من القائمة</button>`}</div></li>`; };
  return `<section class="remarks" data-remarks="${esc(id)}"><h3>${own ? 'تعليقات على نصّك' : 'تعليقاتك على نصّها'}</h3>${open.length ? `<ul>${open.map(row).join('')}</ul>` : '<p class="tag">ما بقى شي ينتظر الرد.</p>'}${past.length ? `<details><summary>اللي انتهينا منها، ${ar(past.length)}</summary><ul>${past.map(row).join('')}</ul></details>` : ''}</section>`;
}
const waiting = id => { const n = remarksOf(id).filter(r => r.state === 'open').length; return n ? `<button class="quiet chip" data-act="remList" data-id="${esc(id)}">${n === 1 ? 'تعليق واحد' : n === 2 ? 'تعليقان' : `${ar(n)} ${n < 11 ? 'تعليقات' : 'تعليقًا'}`}</button>` : ''; };
const wideBtn = () => `<button class="widen" data-act="wide">${ico(ls.get('wide') === '1' ? 'M8 3v5H3M12 17v-5h5M8 8L3 3M12 12l5 5' : 'M12 3h5v5M8 17H3v-5M17 3l-6 6M3 17l6-6')}${ls.get('wide') === '1' ? 'تصغير' : 'توسيع'}</button>`;

let picked0 = null, draft = null;
function chosen() { // الكلام المحدد داخل نص الصديقة
  const s = getSelection(); if (readOnly || !s.rangeCount || s.isCollapsed) return null;
  const x = s.getRangeAt(0), up = n => (n.nodeType === 1 ? n : n.parentElement)?.closest('div.page[data-sheet]'), p = up(x.startContainer);
  if (!p || p !== up(x.endContainer) || p.classList.contains('empty')) return null;
  const m = spellMap(p); let a = -1, b = -1;
  for (const [o, n] of m.at) { if (!x.intersectsNode(n)) continue; const f0 = n === x.startContainer ? x.startOffset : 0, t0 = n === x.endContainer ? x.endOffset : n.length; if (t0 <= f0) continue; if (a < 0) a = o + f0; b = o + t0; }
  if (a < 0) return null;
  while (a < b && /\s/.test(m.t[a])) a++; while (b > a && /\s/.test(m.t[b - 1])) b--;
  if (a >= b) return null;
  if (b - a > 1500) return { long: true };
  return { sheet: p.dataset.sheet, from: a, quote: m.t.slice(a, b), pre: m.t.slice(Math.max(0, a - 24), a), box: x.getClientRects() };
}
function selBar() {
  const bar = $('#selbar'), c = chosen(); picked0 = c && !c.long ? c : null;
  if (!picked0 || !c.box.length) return bar.hidden = true;
  const r = c.box[c.box.length - 1]; bar.hidden = false;
  bar.style.top = Math.max(8, Math.min(innerHeight - bar.offsetHeight - 8, r.bottom + 10)) + 'px';
  bar.style.left = Math.max(8, Math.min(document.documentElement.clientWidth - bar.offsetWidth - 8, r.left + r.width / 2 - bar.offsetWidth / 2)) + 'px';
}
function compose0(kind, c) {
  if (!c) return toast('حدّدي كلامًا من نصّها أول');
  if (kind === 'edit' && c.quote.includes('\n')) return toast('للاقتراح حدّدي كلامًا من سطر واحد. التعليق يمشي على أكثر من سطر.');
  draft = { ...c, kind, box: undefined }; const d = $('#remark');
  d.querySelector('h2').textContent = kind === 'edit' ? 'اقتراح تعديل' : 'تعليق';
  d.querySelector('q').textContent = c.quote;
  d.querySelector('[data-to]').hidden = kind !== 'edit'; $('#remTo').value = kind === 'edit' ? c.quote : ''; $('#remText').value = '';
  $('#remText').placeholder = kind === 'edit' ? 'السبب (اختياري)' : 'اكتبي تعليقك';
  $('#selbar').hidden = true; d.show(); $(kind === 'edit' ? '#remTo' : '#remText').focus();
}
function sendRemark() {
  if (!draft) return;
  const to = $('#remTo').value.trim(), text = $('#remText').value.trim(), { box, ...d } = draft;
  if (d.kind === 'note' && !text) return toast('اكتبي التعليق أول');
  if (d.kind === 'edit' && to === d.quote) return toast('عدّلي الكلام أول، أو اختاري «تعليق»');
  edit('remarks', rid(), { ...d, ...(d.kind === 'edit' ? { to } : {}), text, issue: cur, by: uid, state: 'open', first: Date.now() });
  draft = null; $('#remark').close(); draw(true); toast(`وصل ل${pal()}`);
}
function acceptRemark(id) {
  const r = get('remarks', id), s = get('sheets', r.sheet);
  if (r.kind !== 'edit') { edit('remarks', id, { state: 'ok' }); return draw(true); }
  const old = htmlOf(s), box = document.createElement('div'); box.innerHTML = richClean(old);
  const x = locate(box, r); if (!x) return toast('هذا الكلام تغيّر في نصّك، فعدّليه بيدك أو ارفضي الاقتراح');
  const n = x.startContainer, o = x.startOffset; x.deleteContents(); n.insertData(o, r.to || '');
  const put = html => { edit('sheets', r.sheet, { html, text: richText(html) }); const p = pageOf(r.sheet); if (p) { p.dataset.raw = html; p.innerHTML = richClean(html); } };
  saveOld(r.sheet, old); put(richClean(box.innerHTML)); edit('remarks', id, { state: 'ok' }); draw(true);
  const now = htmlOf(get('sheets', r.sheet));
  toast('انعتمد وتعدّل نصّك', () => { if (htmlOf(get('sheets', r.sheet)) !== now) return setTimeout(() => toast('كتبتي بعد الاعتماد، فما رجّعنا النص')); put(old); edit('remarks', id, { state: 'open' }); draw(true); });
}

// ---------- نسخ سابقة من نصّي ----------
// تنحفظ نسخة أول ما تبدأ الكتابة، وكل عشر دقايق، وقبل أي حذف كبير. لصاحبة النص فقط
const kept = {}; let oldQ = Promise.resolve(), oldList = [];
function saveOld(id, html) {
  if (!db || readOnly || !richText(html).trim()) return;
  return oldQ = oldQ.then(async () => {
    let list = (await db.get('versions/' + id))?.list || []; if (list[0]?.html === html) return;
    list = [{ at: Date.now(), html }, ...list].slice(0, 20); while (list.length > 1 && new Blob([JSON.stringify(list)]).size > 800000) list.pop(); // حد الوثيقة ١ ميجا
    await db.doc('versions/' + id).set({ by: uid, issue: id.split('~')[0], list, at: Date.now() });
  }).catch(() => { if (kept[id]) kept[id].at = 0; });
}
function keepOld(id, next) { // قبل ما ينحفظ التعديل الجديد
  const s = get('sheets', id), html = htmlOf(s), text = s?.text || '', o = kept[id] ||= { at: 0, top: null };
  if (text.trim() && (!o.top || text.length >= o.top.text.length)) o.top = { html, text };
  if (!o.top) return;
  if (o.top.text.length > 60 && next.length < o.top.text.length * .7) { saveOld(id, o.top.html); o.top = null; o.at = Date.now(); }
  else if (text.trim() && Date.now() - o.at > 6e5) { o.at = Date.now(); saveOld(id, html); }
}
function putSheet(id, html) { edit('sheets', id, { html, text: richText(html) }); const p = pageOf(id); if (p) { p.dataset.raw = html; p.innerHTML = richClean(html); blank(p); } }
async function oldsOpen() {
  const d = $('#olds'), box = d.querySelector('div:last-child'); box.innerHTML = '<p>نفتحها…</p>'; d.showModal();
  await oldQ; try { oldList = (await db.get('versions/' + mine()))?.list || []; } catch { return box.innerHTML = '<p>ما قدرنا نفتحها. تأكدي من الإنترنت.</p>'; }
  const now = get('sheets', mine())?.html;
  box.innerHTML = oldList.length ? `<p class="tag">تشوفينها أنتِ فقط. وإذا رجّعتِ نسخة، ينحفظ نصّك الحالي هنا قبلها.</p>${oldList.map((o, i) => { const t = new Date(o.at), h = t.getHours(); return `<details name="old"><summary>${esc(nice([t.getFullYear(), t.getMonth() + 1, t.getDate()].map(n => String(n).padStart(2, '0')).join('-')))}، ${ar(h % 12 || 12)}:${[...String(t.getMinutes()).padStart(2, '0')].map(Number).map(ar).join('')} ${h < 12 ? 'صباحًا' : 'مساءً'} <small class="tag">${ar(count(richText(o.html)))} كلمة</small></summary><div class="old page">${richClean(o.html)}</div>${o.html === now ? '<p class="tag">مثل نصّك الحالي.</p>' : `<button type="button" class="main" data-act="oldBack" data-id="${i}">رجّعي هذه النسخة</button>`}</details>`; }).join('')}` : '<p>ما فيه نسخ بعد. تنحفظ بنفسها وأنتِ تكتبين.</p>';
}
function oldBack(i) {
  const id = mine(), s = get('sheets', id), was = htmlOf(s), o = oldList[i]; if (!o) return;
  if (s?.done) { $('#olds').close(); return toast('نصّك مكتمل. اضغطي «رجوع للتعديل» أول، ثم رجّعي النسخة.'); }
  saveOld(id, was); putSheet(id, richClean(o.html)); delete kept[id]; $('#olds').close(); draw(true); toast('رجعت النسخة', () => { putSheet(id, was); draw(true); });
}

function writeView() {
  const me = get('sheets', mine()), others = sheets().filter(s => s.by !== uid), away = allSheets().filter(s => !shown(s)), k = startOf(issue()), pals = [...others, ...away];
  const notes = all('notes').filter(n => n.issue === cur).sort((a, b) => a.first - b.first), on = side !== 'me' && pals.some(s => s.by === side) ? side : 'me', left = notes.filter(n => !n.done).length;
  const more = (id, t) => `<details class="pop" id="pop-${esc(id)}"><summary aria-label="خيارات النص">⋯</summary><div>${t}<button data-act="copySheet" data-id="${esc(id)}">انسخي بالتنسيق</button></div></details>`;
  return `<div class="wrap write"><header class="lead">${f('issues', cur, 'topic', 'موضوع العدد', { cls: 'topic' })}
    ${k === 'bayt' ? `<div class="bayt">${f('issues', cur, 'sadr', 'صدرُ البيتِ يُكتبُ هنا')}${f('issues', cur, 'ajz', 'وعجزُه يستقرُّ هنا')}</div>` : f('issues', cur, 'idea', STARTS[k][1], { rows: 2, cls: 'startText', label: STARTS[k][0] })}
    ${f('issues', cur, 'poet', k === 'bayt' ? 'اسم الشاعر' : 'المصدر أو القائل (اختياري)', { cls: 'poet' })}
    <details id="about-issue"><summary>${STARTS[k][0]}، ${esc(nice(ownDate()))}</summary><div class="about"><div class="starts" role="group" aria-label="بداية العدد">${Object.entries(STARTS).map(([s, [n]]) => `<button data-act="start" data-id="${s}" aria-pressed="${s === k}">${n}</button>`).join('')}</div>${myPen ? '' : `<label>اسمك في العدد${f('people', uid, 'pen', names[uid] || 'اكتبي اسمك هنا', { label: 'اسمك' })}</label>`}<button class="quiet" data-act="delIssue">حذف هذا العدد</button></div></details></header>
  <div class="who2" role="group" aria-label="الأوراق"><button data-act="side" data-id="me" aria-pressed="${on === 'me'}">نصّي</button>${pals.length ? pals.map(s => `<button data-act="side" data-id="${esc(s.by)}" aria-pressed="${on === s.by}">نص ${esc(penOf(s.by))}<small class="tag" data-who="${esc(s.by)}" data-done="${s.done ? 1 : ''}"></small></button>`).join('') : '<span class="tag">' + pal() + ' ما بدأت بعد</span>'}</div>
  <article class="sheet" ${on === 'me' ? '' : 'hidden'}>${readOnly || me?.done ? '' : richBar()}
    <label class="mytitle"><span class="tag">عنوان عددك</span>${f('sheets', mine(), 'title', issue().topic || 'العنوان اللي ينتشر فيه نصّك', { label: 'عنوان عددك' })}</label>
    <div class="page" data-rich="${esc(mine())}" contenteditable="${!readOnly && !me?.done}" role="textbox" aria-multiline="true" aria-label="ورقتك" data-ph="اكتبي هنا، سطرًا بعد سطر…" spellcheck="true"></div>
    <footer><button class="${me?.done ? '' : 'main'}" data-act="done">${me?.done ? 'رجوع للتعديل' : 'إنهاء النص'}</button>${mail ? '<button data-act="mailOpen">عاينيه كامل</button>' : ''}<span class="tag">${me?.done ? `مكتمل وظاهر ل${pal()}` : 'ما يشوفه إلا أنتِ لين تنهينه'}</span>${waiting(mine())}<span class="tag end" data-words="${esc(mine())}"></span>${wideBtn()}${more(mine(), '<button data-act="oldsOpen">نسخ سابقة</button>')}</footer>
    ${me?.done && me.text ? `<div class="sendout">${sendOut()}</div>` : ''}${remarksView(mine(), true)}</article>
  ${others.map(s => `<article class="sheet" ${on === s.by ? '' : 'hidden'}><div class="page empty" data-sheet="${esc(s.id)}" tabindex="0"></div>
    <footer>${readOnly ? '' : '<span class="tag">حدّدي أي كلام عشان تعلّقين عليه أو تقترحين تعديله.</span>'}${waiting(s.id)}<span class="tag end" data-words="${esc(s.id)}"></span>${wideBtn()}<button class="quiet" data-act="copySheet" data-id="${esc(s.id)}">انسخي بالتنسيق</button></footer>${remarksView(s.id, false)}</article>`).join('')}
  ${away.map(s => `<article class="sheet" ${on === s.by ? '' : 'hidden'}><div class="veil"><p>${s.done ? 'أنهت نصّها. يطلع لك أول ما تنهين نصّك، عشان ما تتأثر فكرتك.' : 'نصّها مخفي لين تنهيه، ونصّك مخفي عنها بعد.'}</p>${s.done ? '<button data-act="peek">اعرضيه الآن</button>' : ''}</div></article>`).join('')}
  <details class="margin" id="margin-notes"><summary>هامش العدد${left ? `، ${ar(left)}` : ''}</summary>
    <form class="row" data-form="note"><input id="noteText" data-loose placeholder="ملاحظة عامة على العدد" aria-label="ملاحظة" autocomplete="off"><button>أضيفي</button></form>
    <ul class="notes">${notes.map(n => `<li class="${n.done ? 'done' : ''}"><p>${n.quote ? `<q>${esc(n.quote)}</q>` : ''}<b>${esc(penOf(n.by) || 'أنتِ')}</b> ${esc(n.text)}</p><button class="quiet" data-act="noteDone" data-id="${esc(n.id)}">${n.done ? 'أعيديها' : 'تمّت'}</button><button class="quiet" data-act="noteDel" data-id="${esc(n.id)}">حذف</button></li>`).join('')}</ul></details></div>`;
}

function items() {
  if (solo) return solo.list;
  const out = [];
  const cards = all('cards').filter(c => c.issue === cur);
  for (const t of FOUR) {
    const base = `${cur}~${t}`;
    out.push({ id: base, kind: t, name: KINDS[t].name });
    cards.filter(c => c.type === t && c.id !== base).sort((a, b) => a.id.localeCompare(b.id)).forEach((c, i) => out.push({ id: c.id, kind: t, name: `${KINDS[t].name} ${ar(i + 2)}`, extra: true }));
  }
  out.push({ id: 'cover', kind: 'cover', name: 'غلاف العدد' }, { id: ownMag(), kind: 'mag', name: KINDS.mag.name }, { id: `${cur}~post`, kind: 'post', name: KINDS.post.name });
  cards.filter(c => c.type === 'post' && c.id !== `${cur}~post`).sort((a, b) => a.id.localeCompare(b.id)).forEach((c, i) => out.push({ id: c.id, kind: 'post', name: `${KINDS.post.name} ${ar(i + 2)}`, extra: true }));
  for (const s of sheets()) if (s.text) out.push({ id: s.id, kind: 'essay', name: `نص ${penOf(s.by) || 'أنتِ'}` });
  return out;
}
function dataOf(it) {
  if (it.kind === 'cover') return issue() || {};
  if (arcId() && 'mag essay'.includes(it.kind)) { const o = arcDoc() || {}, c = get('cards', it.id) || {}, h = richClean((o.html || '').replace(/⟦\d+⟧/g, '')); return it.kind === 'mag' ? { title: o.title, date: o.date, photo: safeImg(c.photo ?? (shotCache[arcShot(o)] || o.thumb)), pos: c.pos ?? o.pos } : { ...c, title: o.title, pen: o.pen, text: richText(h), paras: richParas(h), at: o.at }; }
  if (it.kind === 'mag') { const c = get('cards', it.id), old = get('cards', `${cur}~mag`); return { title: ownTitle(), date: ownDate(), photo: safeImg(c?.photo ?? old?.photo), pos: c?.pos ?? old?.pos }; }
  if (it.kind === 'essay') { const s = get('sheets', it.id); return { ...s, text: wordsOff(s?.text, s), paras: s?.html ? richParas(wordsOff(s.html, s, esc)) : null, topic: s?.title || issue()?.topic, pen: penOf(s?.by) }; }
  return get('cards', it.id) || {};
}
const filled = it => { const d = dataOf(it); return it.kind === 'post' ? postOf(d).some(q => q.t.trim() || q.b.trim() || q.i) : it.kind === 'cover' ? !!(opener(d) || d.topic) : it.kind === 'essay' ? !!d.text : it.kind === 'mag' ? !!d.title?.trim() : KINDS[it.kind].fields.some(([k]) => k !== 'pen' && k !== 'intro' && d[k]?.trim()); };
const picked = () => { const l = items(); return l.find(i => i.id === pick) || l[0]; };

// ---------- الهايلايت: صفحات تنكتب هنا، وتطلع صور ----------
let postPg = 0, postSize = SIZES[ls.get('postSize')] ? ls.get('postSize') : '9x16';
const postBy = it => it.kind === 'post' ? postSize : size, postAt = it => Math.min(postPg, postCount(it) - 1);
const postCount = it => { const D = designOf(it); return D ? D.n : postOf(dataOf(it)).length; };
/** بعد التعديل الحر ممكن ترتيب الصفحات يتغيّر، فنعرف الصفحة من خاناتها */
const postField = (it, p) => { const D = designOf(it); if (!D) return p; const e = D.els.find(e => e.p === p && /^[tsb]\d+/.test(e.f || '')); return e ? parseInt(e.f.slice(1)) : -1; };
function postForm(it) {
  const P = postOf(dataOf(it)), p = postAt(it), own = !!designOf(it), i = postField(it, p), q = P[i], n = postCount(it), id = it.id, B = (act, t, off) => `<button class="quiet" data-act="${act}" data-id="${esc(id)}" ${off ? 'disabled' : ''}>${t}</button>`;
  return `<div class="leafs" role="group" aria-label="صفحات الهايلايت">${Array.from({ length: n }, (_, j) => `<button data-act="postPage" data-id="${j}" aria-pressed="${j === p}" aria-label="صفحة ${ar(j + 1)}">${ar(j + 1)}</button>`).join('')}${own || n >= 20 || readOnly ? '' : B('postAdd', '+ صفحة')}</div>
  ${!q ? '<p class="tag">هذي صفحة أضفتيها من المحرّر، فتعدّلينها منه.</p>' : `${own ? '' : `<label>شكل الصفحة<select data-c="cards" data-i="${esc(id)}" data-k="k${i}" data-or="${q.k}" data-again>${Object.entries(PAGES).map(([k, t]) => `<option value="${k}" ${q.k === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`}
  <label>${q.k === 'icon' ? 'كلمة الغلاف' : 'العنوان'}${f('cards', id, 't' + i, { icon: 'من نحن', open: 'من نحن؟', text: 'عنوان الصفحة', list: 'ماذا نكتب؟' }[q.k])}</label>
  ${q.k === 'icon' ? '' : `<label>سطر تحت العنوان${f('cards', id, 's' + i, 'اختياري')}</label>`}
  ${q.k === 'text' ? `<label>الكلام${f('cards', id, 'b' + i, 'اكتبي هنا، وكل سطر فقرة', { rows: 6 })}</label>${own ? '' : `<label class="check"><input type="checkbox" data-c="cards" data-i="${esc(id)}" data-k="num${i}" data-again ${q.num ? 'checked' : ''}>رقّمي الأسطر</label><label>صورة<input type="file" id="postPic" accept="image/*"></label>${q.i ? `<div class="row">${B('postNoPic', 'شيلي الصورة')}</div>` : ''}`}` : ''}
  ${q.k === 'list' ? `<label>القائمة${f('cards', id, 'b' + i, 'كل سطر: الاسم: الوصف', { rows: 6 })}</label><p class="tag">النقطتين تفصل السطر عمودين، مثل «موقعنا: الأعداد».</p>` : ''}`}
  ${own ? '<p class="tag">صمّمتيه بحرية، فالصفحات والأسطر الجديدة والصور تنضاف من المحرّر.</p>' : n > 1 ? `<div class="row">${B('postUp', 'قدّميها', !p)}${B('postDown', 'أخّريها', p === n - 1)}${B('postDel', 'حذف الصفحة')}</div>` : ''}
  <label>لون النشر<select data-c="cards" data-i="${esc(id)}" data-k="look" data-or="night">${KINDS.post.themes.map(t => `<option value="${t}" ${dataOf(it).look === t ? 'selected' : ''}>${THEMES[t].name}</option>`).join('')}</select></label>
  <div class="row">${solo ? '' : '<button class="quiet" data-act="extra" data-id="post">+ هايلايت ثاني</button>'}${it.extra ? `<button class="quiet" data-act="delCard" data-id="${esc(id)}">حذف الهايلايت</button>` : ''}</div>`;
}
const POSTKEYS = ['k', 't', 's', 'b', 'i', 'a', 'num'];
/** يكتب الصفحات من جديد بترتيبها */
function postWrite(id, P) {
  const out = { n: P.length }, was = postOf(get('cards', id) || {}).length;
  for (let i = 0; i < Math.max(P.length, was); i++) for (const k of POSTKEYS) out[k + i] = P[i]?.[k] ?? (k === 'num' ? false : k === 'a' ? 1 : '');
  edit('cards', id, out); draw(true);
}
const postSet = (it, k, v) => { const m = /^b(\d+)_(\d+)([ab])$/.exec(k); if (!m) return edit('cards', it.id, { [k]: v }, 500); const L = postLines(dataOf(it)['b' + m[1]] || '').map(postRow), r = L[m[2]] ||= ['', '']; r[m[3] === 'a' ? 0 : 1] = v.replace(/\n/g, ' '); edit('cards', it.id, { ['b' + m[1]]: L.map(([a, b]) => b ? `${a}: ${b}` : a).join('\n') }, 500); };
const postSwap = (id, by) => { const P = postOf(get('cards', id) || {}), p = postAt(picked()); if (!P[p + by]) return; [P[p], P[p + by]] = [P[p + by], P[p]]; postPg = p + by; postWrite(id, P); };
async function postPhoto(file) {
  const it = picked(), i = postField(it, postAt(it)); toast('نجهّز الصورة…');
  try { const { id, img } = await putShot(file); edit('cards', it.id, { ['i' + i]: id, ['a' + i]: +(img.naturalWidth / img.naturalHeight).toFixed(4) }); draw(true); toast('انضافت الصورة'); } catch { toast('ما قدرنا نضيف الصورة. تأكدي من الإنترنت وجرّبي صورة JPG أو PNG.'); }
}

function imagesView() {
  const it = picked(), K = KINDS[it.kind], c = get('cards', it.id);
  const src = it.kind === 'cover' ? ['issues', cur] : it.kind === 'essay' && !arcId() ? ['sheets', it.id] : ['cards', it.id];
  const zoomable = it.kind === 'mag' || it.kind === 'post' || designOf(it) || it.kind === 'essay' && !arcId() && get('sheets', it.id)?.by !== uid ? '' : `<label>حجم الخط<input type="range" min=".7" max="1.35" step=".05" id="zoom" data-c="${src[0]}" data-i="${esc(src[1])}" data-k="zoom" aria-label="حجم الخط"></label>`;
  const body = it.kind === 'cover' ? `<label>الموضوع${f('issues', cur, 'topic', 'موضوع العدد')}</label>${startFields().map(([k, l, ph, r]) => `<label>${l}${f('issues', cur, k, ph, { rows: r, label: l })}</label>`).join('')}`
    : it.kind === 'mag' ? `${arcId() ? '' : `<label>عنوان عددك${f('sheets', mine(), 'title', issue()?.topic || 'عنوان عددك')}</label>`}
      <label>صورة الغلاف<input type="file" id="magPic" accept="image/*"></label>${c?.photo ? `<label>موضع الصورة<input type="range" min="0" max="100" step="1" id="magPos" data-c="cards" data-i="${esc(it.id)}" data-k="pos" aria-label="موضع الصورة"></label><div class="row"><button class="quiet" data-act="magClear" data-id="${esc(it.id)}">شيلي الصورة</button></div>` : '<p class="tag">بدون صورة يطلع الغلاف بالعودي وحرف الشين.</p>'}`
    : it.kind === 'essay' ? `<p>${arcId() ? 'النص يجي من الأرشيف' : 'النص يجي من ورقة الكتابة'}، وإذا طال يتوزّع على أكثر من صورة.</p>`
    : it.kind === 'post' ? postForm(it)
    : K.fields.map(([k, l, ph, r]) => `<label>${l}${f('cards', it.id, k, ph, { rows: r, label: l })}</label>`).join('')
      + ('athar mazeed'.includes(it.kind) ? `<label class="check"><input type="checkbox" id="mushaf" data-c="cards" data-i="${esc(it.id)}" data-k="mushaf">الآية بخط المصحف (أدق مع علامات الوقف)</label>` : '')
      + (solo ? '' : `<div class="row"><button class="quiet" data-act="extra" data-id="${it.kind}">+ ${K.name} ثانية هذا الأسبوع</button>${it.extra ? `<button class="quiet" data-act="delCard" data-id="${esc(it.id)}">حذف</button>` : ''}</div>`);
  const chips = l => l.map(i => `<button data-pick="${esc(i.id)}" aria-pressed="${i.id === it.id}">${esc(i.name)}</button>`).join(''), para = FOUR.includes(it.kind) || it.kind === 'post', l = items();
  return `<div class="wrap"><div class="kinds"><div role="group" aria-label="الفقرات">${chips(l.filter(i => FOUR.includes(i.kind)))}</div><div role="group" aria-label="صور العدد">${chips(l.filter(i => !FOUR.includes(i.kind)))}</div></div>
  <div class="studio"><div class="form">${body}${zoomable}${'cover essay mag'.includes(it.kind) ? '' : '<p class="tag">للكلمة الغامقة حطّيها بين نجمتين: *كلمة*</p>'}</div>
  <div>${readOnly ? '' : '<button class="main wideBtn" data-act="freeOpen">عدّلي التصميم بحرية</button>'}<div class="prev" id="prev"></div><div class="bar">${para ? saveBtn(it) + paraBtns(it).replaceAll('class="main"', savedOf(c) ? 'class="main"' : '') : ''}${K.themes.length > 1 ? `<button ${para ? '' : 'class="main"'} data-act="saveAll">نزّلي الصور</button>` : ''}${para || it.kind === 'cover' ? '<button data-act="copyCard">انسخي النص</button>' : ''}<select id="size" aria-label="مقاس الصورة">${Object.entries(SIZES).map(([k, s]) => `<option value="${k}" ${k === postBy(it) ? 'selected' : ''}>${s.name}</option>`).join('')}</select></div></div></div></div>`;
}
// ---------- التصميم الحر (design.js) ----------
// التصميم ينحفظ لحاله، وكلامه يبقى من خاناته. والقالب الدائم tpl يمشي على كل عدد ما له تصميم خاص
const designId = it => { const n = it.id.indexOf('~'); return n < 0 ? `${cur}~design~${it.id}` : `${it.id.slice(0, n)}~design~${it.id.slice(n + 1)}`; };
const designOf = it => { const d = designClean(get('cards', designId(it))?.design || it.kind !== 'post' && get('cards', `tpl~design~${it.kind}`)?.design || ''); if (d && it.kind === 'wamda') d.els.forEach(e => { if (e.f === 'pen') delete e.pre; }); return d; }; // ومضة باسم الكاتبة وحده
const designKeys = it => it.kind === 'post' ? Object.keys(postVals(postOf(dataOf(it)))) : it.kind === 'cover' ? ['topic', 'sadr', 'ajz', 'idea', 'poet'] : it.kind === 'mag' ? ['title'] : it.kind === 'essay' ? ['title', 'pen', 'text'] : KINDS[it.kind].fields.map(x => x[0]);
function designVals(it) { if (it.kind === 'post') return postVals(postOf(dataOf(it))); const d = dataOf(it), v = Object.fromEntries(designKeys(it).map(k => [k, d[k] || ''])); if (it.kind === 'mag') v.date = hijri(d.date); if (it.kind === 'essay') { v.title = d.title || d.topic || ''; v.paras = d.paras; v.stamp = d.at || d.text?.length; } return v; }
function designBase(it, key) { const d = dataOf(it), K = KINDS[it.kind]; return explode(K.spec(d), K.spec({ ...d, ...Object.fromEntries(designKeys(it).map(k => [k, '\u0001' + k])), paras: null }), designVals(it), key, +d.zoom || 1); }
const picEl = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
const designPic = async id => { shotCache[id] ||= safeImg((await db.get('shots/' + id))?.src); return picEl(shotCache[id]); };
const putShot = async file => { let max = 1600; const png = /png|webp|svg/.test(file.type); let src = await shrink(file, max, .86, png); while (src.length > 880000 && max > 500) src = await shrink(file, max -= 250, .82, png && max > 900); const k = `d-${rid()}`; await db.doc('shots/' + k).set({ src, pub: false }); shotCache[k] = src; return { id: k, img: await picEl(src) }; };
async function designPics(it, d) {
  const out = {}; await Promise.all([...new Set(d.els.filter(e => e.t === 'img' && e.src).map(e => e.src))].map(async id => { try { out[id] = await designPic(id); } catch {} }));
  const p = d.els.some(e => e.t === 'photo') && dataOf(it).photo; if (p) try { out.photo = await picEl(p); } catch {} return out;
}
/** صور العنصر بكل ألوانه: من تصميمه الحر إذا له تصميم، وإلا من القالب */
async function pagesOf(it, key, only, one) {
  const K = one ? { ...KINDS[it.kind], themes: [KINDS[it.kind].themes[0]] } : KINDS[it.kind], d = dataOf(it), D = designOf(it) || (it.kind === 'post' ? (await artReady, designBase(it, key)) : null); await artReady;
  if (D) { await Promise.all([...new Set(D.els.filter(e => e.face).map(e => e.face))].map(f => document.fonts.load(`40px ${FACES[f][1]}`, 'شذرات').catch(() => {}))); const ims = await designPics(it, D), V = designVals(it); return K.themes.map(t => ({ t, pages: designRender(D, t, key, V, ims, only) })); }
  const spec = await withPhoto(K.spec(d)); return K.themes.map(t => ({ t, pages: compose(spec, t, key, +d.zoom || 1) }));
}
async function designOpen(t) {
  const it = picked(), K = KINDS[it.kind], id = designId(it), names = Object.fromEntries((K.fields || []).map(([k, l]) => [k, l])); if (readOnly) return;
  sync('نفتح التصميم…'); await artReady; flushAll();
  const own = cur, still = () => cur === own, mineToo = it.kind !== 'essay' || get('sheets', it.id)?.by === uid;
  try { await Free.open({
    name: it.name, themes: K.themes, theme: K.themes.includes(t) ? t : K.themes[0], size: postBy(it), page: it.kind === 'post' ? postAt(it) : 0, design: designOf(it), original: key => designClean(designBase(it, key)), vals: () => designVals(it), say: toast,
    label: f => names[f] || it.kind === 'post' && ({ t: 'العنوان', s: 'سطر تحت العنوان', b: 'الكلام' }[f[0]]) || { topic: 'الموضوع', title: 'العنوان', sadr: 'صدر البيت', ajz: 'عجز البيت', idea: 'البداية', poet: 'الشاعر أو المصدر', pen: 'اسم الكاتبة', date: 'التاريخ', text: 'نص العدد', pageno: 'رقم الصفحة' }[f] || 'نص',
    can: f => !(arcId() && it.kind === 'mag') && designKeys(it).includes(f) && f !== 'text' && !(it.kind === 'essay' && (f === 'pen' || !mineToo)),
    set: (f, v) => { if (!still()) return; if (it.kind === 'post') postSet(it, f, v); else if (it.kind === 'cover') edit('issues', cur, { [f]: v }, 500); else if (it.kind === 'mag') edit('sheets', mine(), { title: v }, 500); else edit(it.kind === 'essay' ? 'sheets' : 'cards', it.id, { [f]: v }, 500); },
    pic: designPic, pics: d => designPics(it, d), setPhoto,
    putPic: putShot,
    save: design => { if (still()) edit('cards', id, { design, issue: cur, by: uid, type: 'design' }); }, template: it.kind === 'post' ? null : design => edit('cards', `tpl~design~${it.kind}`, { design, issue: 'tpl', by: uid, type: 'design' }),
    shot: async (l, th) => { const files = await Promise.all(l.map(async (c, j) => ({ name: shotName(it, th, j, l.length), blob: await blobOf(c), canvas: c }))); if (files.length === 1) await save(files[0].name, files[0].blob, files[0].canvas); else await save(`${fname(it.name)}.zip`, await zip(files)); },
    done: () => draw(true),
  }); } catch (e) { console.error(e); toast('ما قدرنا نفتح التصميم. حدّثي الصفحة وجرّبي.'); } finally { sync(''); }
}
let pt, shots = [];
function preview() {
  clearTimeout(pt);
  pt = setTimeout(async () => {
    await artReady;
    const box = $('#prev'); if (!box) return;
    const it = picked(), pg = it.kind === 'post' ? postAt(it) : null, made = await pagesOf(it, postBy(it), pg); if ($('#prev') !== box || picked().id !== it.id || pg != null && pg !== postAt(it)) return;
    shots = made;
    box.replaceChildren(...shots.map((s, i) => {
      const g = document.createElement('figure');
      s.pages.forEach((c, j) => {
        c.setAttribute('role', 'button'); c.tabIndex = 0; c.dataset.free = s.t; c.setAttribute('aria-label', `عدّلي تصميم ${it.name}، ${THEMES[s.t].name}`);
        const cap = document.createElement('figcaption');
        cap.innerHTML = `<span>${THEMES[s.t].name}${s.pages.length > 1 ? ' ' + ar(j + 1) : ''}</span><button data-act="saveOne" data-id="${i}.${j}">حفظ الصورة</button>`;
        g.append(c, cap);
      });
      return g;
    }));
  }, 140);
}
const fname = s => s.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-|-$/g, '');
const shotDay = it => arcId() ? issue()?.date : it && savedOf(get('cards', it.id)) || (it?.kind === 'essay' ? dateBy(get('sheets', it.id)?.by || uid) : ownDate());
const stamp = () => fname(`${issue()?.topic || 'عدد'}-${hijriFile(ownDate())}`);
const shotName = (it, t, j, n) => `${fname(it.name)}-${THEMES[t].name}${n > 1 ? '-' + (j + 1) : ''}-${hijriFile(shotDay(it))}.png`;

async function save(filename, blob, canvas) {
  if (downloads) {
    try { await downloads.save({ filename, data: blob }); return toast('انحفظت'); }
    catch (e) {
      if (e?.code === 'declined') return;
      if (e?.code === 'rate_limited') return toast('فيه نافذة حفظ مفتوحة، أكمليها أول.');
    }
  }
  if (!canvas) return toast('الحفظ الجماعي غير متاح هنا. احفظي الصور وحدة وحدة.');
  $('#shot img').src = canvas.toDataURL('image/png'); $('#shot').showModal();
}
async function imagesOf(list, look) { // look: لون واحد من الهايلايت وقت النشر
  await artReady;
  const files = [];
  for (const it of list) {
    const only = it.kind === 'post' && look; for (const { t, pages } of await pagesOf(it, postBy(it))) if (!only || t === only) for (let j = 0; j < pages.length; j++) files.push({ name: shotName(it, t, j, pages.length), blob: await blobOf(pages[j]), canvas: pages[j] });
  }
  return files;
}
async function pack(list, name) {
  const files = await imagesOf(list);
  await save(name + '.zip', await zip(files));
}

// ---------- النشر ----------
const plain = t => (t || '').replace(/\*/g, '');
const cardText = it => { const d = dataOf(it), K = KINDS[it.kind]; return it.kind === 'post' ? postOf(d).filter(q => q.k !== 'icon').map(q => [q.t, q.s, q.k === 'open' ? '' : q.num ? postNum(q.b) : q.b].filter(v => v.trim()).map(plain).join('\n')).filter(Boolean).join('\n\n') : it.kind === 'mag' ? d.title || '' : it.kind === 'cover' ? [d.topic, opener(d), d.poet].filter(Boolean).join('\n\n') : it.kind === 'essay' ? plain(d.text) : [K.name, ...K.fields.map(([k]) => d[k])].filter(Boolean).map(plain).join('\n\n'); };
function article() { // عدد الكاتبة نفسها، ببدايته وتنسيقه
  const s = get('sheets', mine()), o = ownTop(); // البيت يطلع إذا اختارته في المعاينة فقط
  return {
    html: `<div dir="rtl">${o ? `<p dir="rtl">${esc(o).replace(/\n/g, '<br>')}</p>` : ''}${richClean(wordsOff(htmlOf(s), s, esc), { out: true })}</div>`,
    text: [o, plain(wordsOff(s?.text, s))].filter(Boolean).join('\n\n'),
  };
}
// الفقرات للواتس والانستغرام فقط. المقال للمدونات: مدونتنا وكتابة وسبستاك
const SOCIAL = [['wa', 'الواتس', 'https://whatsapp.com/channel/0029VbEXAw31yT29IKUeNp1u'], ['insta', 'انستغرام', 'https://www.instagram.com/shathrat101']];
const paraKey = (it, p) => `${it.id.split('~').slice(1).join('_')}_${p}`;
const paraBtns = it => SOCIAL.map(([p, n]) => { const on = issue()?.pub?.[paraKey(it, p)]; return `<button class="${on ? 'went' : 'main'}" data-act="para" data-id="${p}|${esc(it.id)}" ${on ? `aria-label="${n}، نزلت ${esc(nice(on))}. اضغطي لإلغاء العلامة"` : ''}>${on ? `${TICK}${n}` : `انشريها في ${n}`}</button>`; }).join('');
/** متى انحفظت الفقرة في الأرشيف. اللي نزلت في الواتس أو انستغرام قبل زر الحفظ تنحسب محفوظة */
const savedOf = c => !c || c.gone ? '' : c.saved ?? (SOCIAL.map(([p]) => get('issues', c.issue)?.pub?.[paraKey(c, p)]).filter(Boolean).sort()[0] || '');
const saveBtn = it => { const on = savedOf(get('cards', it.id)); return `<button class="${on ? 'went' : 'main'}" data-act="cardSave" data-id="${esc(it.id)}" ${on ? `aria-label="محفوظة في الأرشيف من ${esc(nice(on))}. اضغطي لإلغاء الحفظ"` : ''}>${on ? `${TICK}في الأرشيف` : 'احفظيها في الأرشيف'}</button>`; };
function cardSave(id) {
  const c = get('cards', id), was = savedOf(c); if (readOnly) return;
  if (!was && !filled(picked())) return toast('اكتبي الفقرة أول');
  edit('cards', id, was ? { saved: '' } : { saved: today(), savedBy: uid }); draw(true);
  toast(was ? 'طلعت من الأرشيف، وكلامها وتصميمها باقين هنا' : 'انحفظت في الأرشيف', was ? () => { edit('cards', id, { saved: was }); draw(true); } : null);
}
const TICK = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10.500l4 4 8-9"/></svg>';
const mark = (k, v) => { const now = () => issue().pub || {}; edit('issues', cur, { pub: { ...now(), [k]: v } }); draw(true); };
const markMine = (k, v, id = mine()) => { edit('sheets', id, { pub: { ...get('sheets', id)?.pub, [k]: v } }); draw(true); };
// الضغطة تنسخ الكلام وتجهّز الصور. بالجوال تفتح المشاركة والصور فيها، وبالكمبيوتر تنحفظ الصور وتنفتح المنصة
async function para(v) {
  const [p, id] = v.split('|'), it = items().find(i => i.id === id), [, n, url] = SOCIAL.find(x => x[0] === p), k = paraKey(it, p), home = cur;
  if (issue().pub?.[k]) { mark(k, ''); return toast('شلنا علامة النشر'); }
  if (!filled(it)) { pick = id; location.hash = 'images'; return toast('اكتبي الفقرة أول'); }
  const text = cardText(it); let copied = copyNow(text, esc(text).replace(/\n/g, '<br>'));
  if (!copied) try { await navigator.clipboard.writeText(text); copied = true; } catch {}
  const said = copied ? 'الكلام منسوخ' : 'الكلام ما انتسخ، انسخيه من صفحة الفقرات';
  const phone = matchMedia('(pointer:coarse)').matches && !!navigator.canShare;
  if (!phone) window.open(url, '_blank', 'noopener');
  const files = await imagesOf([it], it.kind === 'post' ? dataOf(it).look || KINDS.post.themes[0] : ''), pics = files.map(f => new File([f.blob], f.name, { type: 'image/png' }));
  let done = !phone;
  if (phone && navigator.canShare({ files: pics })) { try { await navigator.share({ files: pics }); done = true; } catch (e) { if (e?.name === 'AbortError') return toast(`ما انشرت. ${said}.`); } }
  if (!phone || !done) { for (const f of files) await save(f.name, f.blob, f.canvas); }
  if (!get('cards', id)?.saved) edit('cards', id, { saved: today(), savedBy: uid });
  if (cur === home) { mark(k, today()); toast(`${said}${phone && done ? '' : '، والصور محفوظة'}. علّمناها نزلت في ${n}`, () => { if (cur === home) mark(k, ''); }); }
}
function publishView() {
  const pub = issue().pub || {}, me = get('sheets', mine()), sent = me?.pub || {}, live = get('archive', ownId())?.pub, ready = !!(me?.done && me.text);
  const line = (n, d, b) => `<li><div><b>${n}</b><small>${d}</small></div><div class="row">${b}</div></li>`;
  const paras = items().filter(x => FOUR.includes(x.kind)), pals = allSheets().filter(s => s.by !== uid);
  return `<div class="wrap slim"><section><h2 class="sec">عددك${ownTitle() ? `: ${esc(ownTitle())}` : ''}</h2><p class="tag">${ready || live ? `ينتشر نصّك لحاله، و${pal()} تنشر عددها متى ما خلصت.` : 'ينفتح النشر أول ما تنهين نصّك. ما يحتاج تنتظرين ' + pal() + '.'}</p><ul class="send">
    ${line('مدونتكم', live ? 'منشور. إذا عدّلتِ النص، حدّثيه' : 'ينشر نصّك مع غلافك واسمك', `<button class="${live ? '' : 'main'}" data-act="mailOpen" ${ready ? '' : 'disabled'}>${live ? 'عدّليه' : 'عاينيه وانشريه'}</button>${live ? `<a class="btn" href="/blog/${ownId()}" target="_blank">شوفيه</a>` : ''}`)}
    ${mailBox(line)}
    ${EDITORS.map(([k, n, u]) => line(n, sent[k] ? `نزل ${esc(nice(sent[k]))}` : 'ينسخ عددك بتنسيقه ويفتح المحرّر', ready ? sent[k] ? `<button data-act="unpub" data-id="${k}">${TICK}نزل</button>` : `<a class="btn go" data-out="${k}" href="${u}" target="_blank" rel="noopener">انسخي وافتحي</a>` : '<button disabled>انسخي وافتحي</button>')).join('')}</ul>
    <div class="row"><button class="quiet" data-act="copyTitle">انسخي العنوان</button></div>
    ${pals.map(s => `<p class="tag">عدد ${esc(penOf(s.by))}: ${get('archive', ownId(cur, s.by))?.pub ? 'منشور في المدونة' : s.done ? 'مكتمل وما انتشر بعد' : 'لسا ينكتب'}</p>`).join('')}</section>
  <section><h2 class="sec">الفقرات</h2><ul class="send">${paras.map(x => { const ok = filled(x), d = SOCIAL.filter(([p]) => pub[paraKey(x, p)]).map(y => y[1]); return line(esc(x.name), d.length ? `نزلت في ${d.join(' و')}` : ok ? 'مكتوبة' : 'ما انكتبت بعد', ok ? paraBtns(x).replaceAll('class="main"', '').replaceAll('انشريها في ', '') : `<button class="quiet" data-pick="${esc(x.id)}" data-go="images">اكتبيها</button>`); }).join('')}</ul>
    <div class="row"><button data-act="packAll">نزّلي كل صور العدد</button></div></section></div>`;
}
let mail = null, mailS = null, mailMsg = null, mailAt = 0;
async function mailStatus(force) {
  if (!mail || (!force && Date.now() - mailAt < 60000)) return;
  mailAt = Date.now();
  try { const r = await mail.call('status'); mailS = r.ok ? r : { err: 1 }; } catch { mailS = { err: 1 }; }
  if (tab() === 'publish') draw();
}
const planned = id => mailS?.plan?.find(p => p.id === id);
const clock = h => `${ar(h % 12 || 12)} ${h < 12 ? 'صباحًا' : 'مساءً'}`, weekday = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('ar', { weekday: 'long', timeZone: 'UTC' });
const whenSay = at => { const d = new Date(at + 108e5), iso = d.toISOString().slice(0, 10); return `${weekday(iso)} ${nice(iso)}، ${clock(d.getUTCHours())}`; }; // بتوقيت السعودية
const people = n => n === 1 ? 'مشترك واحد' : n === 2 ? 'مشتركين اثنين' : n < 11 ? `${ar(n)} مشتركين` : `${ar(n)} مشترك`;
function mailBox(line) {
  if (!mail) return '';
  const id = ownId(), out = get('archive', id)?.pub, m = mailS, j = m?.job;
  const say = !m ? 'نشوف عدد المشتركين…' : m.err ? 'ما قدرنا نوصل لجيميل شذرات الآن' : j ? (j.id === id ? `ينرسل الآن: وصل إلى ${ar(j.done)} من ${ar(m.n)}` : 'فيه عدد ثاني ينرسل الآن')
    : m.sent.includes(id) ? 'انرسل للمشتركين' : planned(id) ? `مجدول: ${whenSay(planned(id).at)}` : !out ? 'ترسلينها للمشتركين بعد نشر عددك. وتقدرين تجرّبينها الحين' : m.n ? `عندكم ${people(m.n)}` : 'ما عندكم مشتركين بعد';
  return line('النشرة البريدية', say, `<button data-act="mailOpen">${out ? 'عاينيها وأرسليها' : 'عاينيها'}</button>`);
}
const MAILERR = { who: 'الإرسال لكما فقط. سجّلي خروج وادخلي مرة ثانية.', busy: 'فيه عدد ينرسل الآن. انتظري لين يخلص.', set: 'هذا العدد مجدول من قبل. ألغي جدولته أول.', when: 'اختاري وقت جاي.', room: 'الرسائل المجدولة كثيرة. انتظري لين تنرسل وحدة منها.', twice: 'هذا العدد انرسل من قبل، وما ينرسل مرتين.', none: 'ما فيه مشتركين بعد.', full: 'خلص حد جيميل لليوم. جرّبي بكرة.', big: 'الرسالة أكبر من المسموح. قصّري النص أو غيّري صورة الغلاف.' };
function mailGo(sure) {
  const live = ownLive(), done = get('sheets', mine())?.done, tryBtn = mail ? '<button type="button" data-act="mailTest">جرّبيها على إيميلي</button>' : '';
  if (!live || !done && ownStale()) { $('#postGo').innerHTML = `${done ? '<button type="button" class="main" data-act="postPub">انشريه في المدونة</button>' : ''}${tryBtn}${done ? '' : '<span class="tag">يطلع زر النشر بعد «إنهاء النص».</span>'}`; return; }
  const set = planned(mailMsg.id), open = mailS?.ok && !set && mailS.job?.id !== mailMsg.id && !mailS.sent.includes(mailMsg.id), can = open && mailS.n && !mailS.job;
  if (sure === 'when') {
    const days = Array.from({ length: 30 }, (_, i) => new Date(Date.now() + 108e5 + i * 864e5).toISOString().slice(0, 10));
    $('#postGo').innerHTML = `<label>اليوم<select id="planDay">${days.map((d, i) => `<option value="${d}" ${i === 1 ? 'selected' : ''}>${i ? '' : 'اليوم، '}${weekday(d)} ${nice(d)}</option>`).join('')}</select></label><label>الساعة<select id="planHour">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === 9 ? 'selected' : ''}>${clock(h)}</option>`).join('')}</select></label><button type="button" class="main" data-act="mailPlan">ثبّتي الموعد</button><button type="button" class="quiet" data-act="mailBack">رجوع</button>`;
    return mailSay('بتوقيت السعودية، وممكن يتأخر ربع ساعة. تنرسل كما هي الآن، فلو عدّلتِ العدد بعدها ألغي الجدولة وأعيديها.');
  }
  $('#postGo').innerHTML = `${ownStale() && !sure ? '<button type="button" class="main" data-act="postPub">حدّثي المدونة</button>' : ''}${tryBtn}${!can ? '' : sure ? `<button type="button" class="main" data-act="mailSend">إيه، أرسليها إلى ${people(mailS.n)}</button><button type="button" class="quiet" data-act="mailBack">لا، مو الحين</button>` : `<button type="button" class="${ownStale() ? '' : 'main'}" data-act="mailAsk">أرسليها للمشتركين</button>`}${open && !sure ? '<button type="button" data-act="mailWhen">جدولي إرسالها</button>' : ''}${set ? '<button type="button" data-act="mailUnplan">ألغي الجدولة</button>' : ''}`;
}
const mailSay = t => { $('#post p').textContent = t; };
// صورة العدد الأصلية للرسالة، لأن المصغّرة تطلع مغبّشة بعرض الرسالة
async function withBig(a) {
  const n = (a.pics || []).find(k => !a.social?.includes(k));
  if (a.big == null && n != null) try { const k = `${a.id}~${n}`; shotCache[k] ||= safeImg((await db.get('shots/' + k))?.src); return { ...a, big: shotCache[k] }; } catch {}
  return a;
}
// ---------- المعاينة النهائية: الرسالة كاملة كما توصل، والكتابة فيها نفسها ----------
// التعديل ينحفظ في ورقتك، فالمدونة والرسالة والنسخ كلها من نص واحد. وكلام الزر والذيل يتغيّر لهذا العدد فقط (letter)
let post = null, postT;
const ownBytes = () => new TextEncoder().encode(mailMsg?.html || '').length;
const ownLive = () => !!get('archive', ownId())?.pub;
const ownStale = () => { const o = get('archive', ownId()); if (!o?.pub) return false; const n = ownPage(); return n.title !== o.title || myPen && n.pen !== o.pen || n.sub !== (o.sub || '') || n.html !== richClean(o.mail || o.html || ''); };
async function postMake(draft) {
  const c = dataOf({ kind: 'mag', id: ownMag() }), a = { ...ownPage(), id: ownId(), big: c.photo || '', pos: c.pos ?? 50 };
  return mailBuild(a, 'https://shathrat101.web.app', mailClean({ ...post.design, ...get('sheets', mine())?.letter }), draft);
}
async function mailOpen() {
  if (!get('sheets', mine())?.text?.trim()) return toast('اكتبي نصّك أول، ثم عاينيه');
  if (!ownTitle()) return toast('اكتبي عنوان عددك أول');
  sync('نجهّز المعاينة…'); openArchive();
  try { const d = await db.get('shots/mail'); post = { cur, design: mailClean(JSON.parse(d?.json || '{}')), night: false }; await postDraw(); } catch { return toast('ما قدرنا نجهّز المعاينة. حدّثي الصفحة وجرّبي.'); } finally { sync(''); }
  $('#postName').value = ownTitle();
  $('#post').showModal(); $('#post').scrollTop = 0; postIntro(); mailGo(); mailStatus(true).then(() => $('#post').open && !$('#planDay') && mailGo());
}
function postIntro() {
  const big = ownBytes(); topBtn();
  mailSay(big > 190000 ? 'الرسالة أطول من اللي يرسله جيميل. انشريها في المدونة، وقصّري نسخة البريد.' : big > 98000 ? 'عددك طويل جدًا، وجيميل يعرض أوله ثم كلمة «عرض الرسالة كاملة». باقي البرامج تعرضه كله.' : 'كذا توصل للمشترك. اضغطي على أي كلام وعدّليه، وينحفظ لحاله.');
}
// نفس شكل الرسالة على نص الورقة، عشان الكتابة ما تضيّع الألوان ولا الدوال
const postCss = (m, n) => `<style>[data-k]{cursor:pointer}[data-k]:not(.ed):hover,.typing{outline:2px dashed currentColor;outline-offset:3px}.typing,.ed{cursor:text}.ed{outline:0;min-height:3em;overflow-wrap:anywhere}.ed>*{margin:0 0 14px}.ed :is(h2,h3){font-weight:${m.hBold ? 'bold' : 'normal'};color:${n ? m.n3 : m.d3};margin:32px 0 10px;line-height:1.5;font-size:${m.hSize}px}.ed h3{font-size:${Math.round(m.hSize * .86)}px}.ed a{color:${n ? m.n3 : m.d3}}.ed blockquote{margin:18px 0}.ed blockquote>*{margin:0 0 14px}.ed blockquote:not([style*=none]){padding:0 16px 0 0;border-right:3px solid ${n ? m.n5 : m.d5}}.ed font[style*="--c"]{color:oklch(from var(--c) ${n ? 'max(l,.76)' : 'min(l,.55)'} c h)}.ed [style*=background-color]{color:#3d090d}.ed font[size="2"]{font-size:13px}.ed font[size="5"]{font-size:24px}.ed font[size="6"]{font-size:32px}</style>`;
async function postDraw() {
  const at = post, m = await postMake(true); mailMsg = await postMake(); if (post !== at) return;
  const v = $('#postView'), root = v.shadowRoot || v.attachShadow({ mode: 'open' }), set = mailClean({ ...post.design, ...get('sheets', mine())?.letter }); // بعيد عن تنسيق الموقع
  root.innerHTML = letterHtml(m, post.night) + postCss(set, post.night);
  const ed = root.querySelector('[data-k=bodyAll]');
  if (ed && set.bodyAll && !readOnly) {
    ed.innerHTML = richClean(htmlOf(get('sheets', mine()))); richTint(ed); ed.className = 'ed'; ed.contentEditable = 'true'; ed.spellcheck = true; ed.setAttribute('aria-label', 'نص العدد');
    const first = document.createElement('div'); while (ed.firstChild && !(ed.firstChild.nodeType === 1 && /^(DIV|P|H2|H3|UL|OL|BLOCKQUOTE)$/.test(ed.firstChild.tagName))) first.append(ed.firstChild); if (first.textContent.trim()) ed.prepend(first);
    ed.addEventListener('input', () => { const html = richClean(ed.innerHTML), text = richText(html), id = mine(); keepOld(id, text); edit('sheets', id, { html, text, log: workLog(id, text) }, 500); const p = pageOf(id); if (p) { p.dataset.raw = html; p.innerHTML = richClean(html); blank(p); } postLater(); });
    ed.addEventListener('paste', e => { e.preventDefault(); const h = e.clipboardData.getData('text/html'), c = h && richClean(h, { squash: true }); document.execCommand('styleWithCSS', false, false); if (c) document.execCommand('insertHTML', false, c); else document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  }
  $('#postNight').textContent = post.night ? 'شوفيها بالنهاري' : 'شوفيها بالليلي'; $('#postSubject').textContent = `يطلع في البريد: ${seeName(mailMsg.subject)}`;
  if (root.ready) return; root.ready = true;
  root.addEventListener('click', e => {
    e.preventDefault(); const t = e.target, el = t.closest('[data-k]'), k = el?.dataset.k; if (!el || readOnly || el.classList.contains('ed') || el.classList.contains('typing')) return;
    if (/^head/.test(k)) return $('#postName').focus();
    const id = mine(), fd = MAIL_PARTS.flatMap(p => p[2]).find(x => x[0] === k), isTop = k === 'subOn'; if (!isTop && !(fd && isWords(fd[2]))) return;
    const own = { ...get('sheets', id)?.letter };
    inlineEdit(el, k, isTop ? 'area' : fd[2], isTop ? ownTop() : own[k] ?? post.design[k], v => { if (isTop) edit('sheets', id, { top: v }, 500); else { if (v === post.design[k]) delete own[k]; else own[k] = v; edit('sheets', id, { letter: { ...own } }, 500); } }, () => setTimeout(() => { if (post) { postDraw().then(postIntro).catch(() => {}); } }));
  });
}
// الأزرار تتبع التعديل: إذا تغيّر المنشور يطلع «حدّثي المدونة»
const postLater = () => { clearTimeout(postT); postT = setTimeout(async () => { if (!post) return; try { mailMsg = await postMake(); } catch { return; } postIntro(); if (!$('#planDay')) mailGo(); }, 700); };
const postName = v => { edit('sheets', mine(), { title: v }, 500); clearTimeout(postT); postT = setTimeout(() => post && postDraw().then(() => mailGo()).catch(() => {}), 600); };
// البيت ينحط داخل النص كلام عادي، فيتنسّق مثل غيره
function topBtn() { const b = $('#postTop'), t = ownTop(), v = ownVerse(), n = startOf(issue()) === 'bayt' ? 'البيت' : 'المقدمة'; b.textContent = t ? `خلّي ${n} جزء من النص عشان تنسّقينه` : `حطّي ${n} في أول النص`; b.hidden = readOnly || !t && (!v || bare(get('sheets', mine())?.text).includes(bare(v.split('\n')[0]))); }
function postTop() {
  const id = mine(), t = ownTop() || ownVerse(); if (!t) return;
  putSheet(id, richClean(t.split('\n').map(l => `<div>${esc(l)}</div>`).join('') + '<div><br></div>' + htmlOf(get('sheets', id)))); edit('sheets', id, { top: '' });
  return postDraw().then(() => { postIntro(); mailGo(); }).catch(() => {});
}
// قبل أي إرسال: الرسالة من آخر نسخة، وإذا العدد منشور واتغيّر تتحدّث صفحته معها
async function postReady(send) {
  clearTimeout(postT); if (send && ownStale() && !await toBlog()) { mailSay('ما قدرنا نحدّث عددك في المدونة، وما انرسل شي. جرّبي مرة ثانية.'); return false; }
  mailMsg = await postMake(); if (new TextEncoder().encode(mailMsg.html).length > 190000) { mailSay(MAILERR.big); return false; } return true;
}
async function postPub() { $('#postGo').querySelectorAll('button').forEach(b => { b.disabled = true; }); const ok = await toBlog(); await mailStatus(true); mailGo(); mailSay(ok ? 'انتشر في المدونة. تقدرين ترسلينه للمشتركين الحين أو بعدين.' : 'ما انتشر. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
async function mailDo(a) {
  if (a !== 'test' && !ownLive()) return;
  $('#postGo').querySelectorAll('button').forEach(b => { b.disabled = true; }); mailSay('نرسل…');
  try { if (!await postReady(a === 'send')) return mailGo(); } catch { mailGo(); return mailSay('ما تجهّزت الرسالة. جرّبي مرة ثانية.'); }
  // وقت التجربة في العنوان، لأن جيميل يجمع الرسائل اللي لها نفس العنوان ويخفي آخرها إذا تكرر
  let r; try { r = await mail.call(a, a === 'test' ? { ...mailMsg, subject: `${mailMsg.subject} (${new Date().toLocaleTimeString('ar-EG')})`, name: myName() } : mailMsg); } catch { r = { err: 'net' }; }
  if (a === 'send') await mailStatus(true);
  mailGo();
  mailSay(r.ok ? a === 'test' ? 'وصلتك نسخة تجربة على إيميلك. لو ما لقيتيها، شوفي البريد غير المرغوب.' : 'بدأ الإرسال. يكمل بنفسه حتى لو سكّرتي الموقع.' : MAILERR[r.err] || (a === 'test' && r.err === 'net' ? 'انقطع الاتصال وما تأكدنا. شوفي بريدك بعد دقيقة قبل ما تعيدين.' : a === 'send' ? 'ما تأكدنا إن الإرسال بدأ. حدّثي الصفحة قبل ما تعيدين.' : 'ما انرسلت. تأكدي من الإنترنت وجرّبي مرة ثانية.'));
}
async function mailPlan() {
  const at = Date.parse(`${$('#planDay').value}T${$('#planHour').value.padStart(2, '0')}:00:00+03:00`);
  if (at < Date.now() + 120000) return mailSay('هذا الوقت فات. اختاري وقت جاي.');
  $('#postGo').querySelectorAll('button,select').forEach(b => { b.disabled = true; }); mailSay('نجدولها…');
  try { if (!await postReady(true)) return mailGo(); } catch { mailGo(); return mailSay('ما تجهّزت الرسالة. جرّبي مرة ثانية.'); }
  let r; try { r = await mail.call('send', { ...mailMsg, at }); } catch { r = { err: 'net' }; }
  await mailStatus(true); mailGo();
  mailSay(r.ok || planned(mailMsg.id)?.at === at ? `مجدولة: ${whenSay(at)}. تنرسل بنفسها حتى لو الموقع مسكّر.` : MAILERR[r.err] || 'ما تأكدنا إنها انجدولت. حدّثي الصفحة وشوفي قبل ما تعيدين.');
}
async function mailUnplan() {
  mailSay('نلغيها…'); let r; try { r = await mail.call('unplan', { id: mailMsg.id }); } catch { r = {}; }
  await mailStatus(true); mailGo(); mailSay(r.ok ? 'انلغت الجدولة، وما بينرسل شي.' : r.err === 'busy' ? 'بدأ إرسالها، وما عاد تنلغي.' : 'ما انلغت. تأكدي من الإنترنت وجرّبي مرة ثانية.');
}
// ---------- الإحصائيات: أرقام بدون أسماء، تجي من أداة جيميل شذرات ----------
let statS = null, statAt = 0, statFind = '', statNew = null;
async function statsLoad(force) {
  if (!mail || (!force && Date.now() - statAt < 60000)) return;
  const from = statAt = Date.now();
  try { const r = await mail.call('stats'); statS = r.ok ? r : { err: 1 }; if (r.ok) for (const [e, w] of oneWait) { if (w.done && w.done < from) oneWait.delete(e); else if (!r.people.some(p => p[0] === e)) r.people.push(w.row); } if (r.ok) for (const [e, w] of nameWait) { if (w.done && w.done < from) nameWait.delete(e); else namePut(e, w.name); } } catch { statS = { err: 1 }; }
  if (tab() === 'stats' || tab() === 'people') draw();
}
const lastDays = n => Array.from({ length: n }, (_, i) => new Date(Date.now() + 108e5 - (n - 1 - i) * 864e5).toISOString().slice(0, 10)); // بتوقيت الرياض
// ---------- التقارير: شهر أو سنة بالهجري ----------
let repMode = '', repKey = '', repRows = [];
const hKey = iso => { const h = hijriOf(iso); return h ? `${h.y}-${String(h.m).padStart(2, '0')}` : ''; }, dayOf = t => new Date(t + 108e5).toISOString().slice(0, 10); // بتوقيت الرياض
const keyName = k => k.length < 5 ? `سنة ${ar(+k).replace(/٬/g, '')}` : `${HMONTHS[+k.slice(5) - 1]} ${ar(+k.slice(0, 4)).replace(/٬/g, '')}`;
const keyBack = k => { const y = +k.slice(0, 4), m = +k.slice(5); return k.length < 5 ? String(y - 1) : m > 1 ? `${y}-${String(m - 1).padStart(2, '0')}` : `${y - 1}-12`; };
const posts = () => all('archive').filter(a => a.pub && (a.type === 'essay' || a.type === 'issue') && a.date);
const penIn = a => a.pen || a.type === 'issue' && a.id.startsWith('n') && autoPen(a.by) || get('people', a.by)?.pen || richPlain(richClean(a.html || '')).match(/بقلم[:\s]*([\u0621-\u064a\u064b-\u0652]+)/)?.[1] || '';
const span = s => s < 60 ? `${ar(Math.round(s))} ثانية` : s < 3600 ? `${ar(Math.round(s / 60))} د` : `${ar(Math.floor(s / 3600))} س${Math.round(s % 3600 / 60) ? ` و${ar(Math.round(s % 3600 / 60))} د` : ''}`;
function repKeys() { // من أول عدد منشور أو أول زيارة إلى هذا الشهر
  const now = hKey(dayOf(Date.now())), first = [...posts().map(a => hKey(a.date)), ...Object.keys(statS?.months || {}), ...Object.keys(statS?.days || {}).map(d => hKey(d + '-01'))].filter(Boolean).sort()[0] || now, out = [];
  for (let k = now; k >= first && out.length < 400; k = keyBack(k)) out.push(k);
  return repMode === 'y' ? [...new Set(out.map(k => k.slice(0, 4)))] : out;
}
function report(key) {
  const m = statS || {}, hit = k => !!k && k.startsWith(key), r = { key, v: 0, u: 0, mail: 0, bars: {}, wd: Array(7).fill(0), hr: Array(24).fill(0), src: {}, dev: {}, cc: {}, act: {}, n: {}, pages: {}, subs: null };
  const add = (o, x) => { for (const k in x) o[k] = (o[k] || 0) + x[k]; };
  for (const mo in m.days) for (const d in m.days[mo]) { const iso = `${mo}-${d}`, k = hKey(iso), t = m.days[mo][d]; if (!hit(k)) continue; r.v += t[0]; r.u += t[1]; r.mail += t[2]; r.wd[new Date(iso + 'T12:00:00Z').getUTCDay()] += t[0]; const b = key.length < 5 ? k : iso; r.bars[b] = (r.bars[b] || 0) + t[0]; }
  for (const k of Object.keys(m.months || {}).sort()) { if (k.slice(0, key.length) <= key && m.months[k].subs != null) r.subs = m.months[k].subs; if (!hit(k)) continue; const x = m.months[k]; for (const o of ['src', 'dev', 'cc', 'act']) add(r[o], x[o]); (x.hr || []).forEach((n, i) => { r.hr[i] += n; }); for (const o of ['in', 'neu', 'sec', 'timed', 'done', 'join', 'gone', 'add', 'del', 'open', 'sent', 'to']) r.n[o] = (r.n[o] || 0) + (x[o] || 0); }
  if (hit(m.now)) r.subs = m.people ? m.people.length : r.subs;
  for (const k in m.reads) if (hit(k)) for (const id in m.reads[k]) { const p = r.pages[id] ||= [0, 0, 0, 0, 0, 0]; m.reads[k][id].forEach((n, i) => { p[i] += n; }); }
  // الكتابة: المنشور من الأرشيف، والوقت والكلمات من سجل كل ورقة
  const pens = new Map(), who = pen => { if (!pens.has(pen)) pens.set(pen, { pub: 0, words: 0, sec: 0, typed: 0, days: new Set(), done: 0, ideas: 0, notes: 0 }); return pens.get(pen); };
  const at = t => t && hit(hKey(dayOf(t)));
  for (const a of posts()) if (hit(hKey(a.date))) { const w = who(penIn(a) || 'بدون اسم'); w.pub++; w.words += a.html ? wordsIn(richPlain(richClean(a.html))) : 0; }
  for (const s of S.sheets.values()) { const mineDays = Object.entries(s.log || {}).filter(([d]) => hit(hKey(d))); if (!mineDays.length && !at(s.doneAt)) continue; const w = who(penOf(s.by) || 'أنا'); mineDays.forEach(([d, t]) => { w.sec += t[0]; w.typed += t[1]; w.days.add(d); }); if (s.done && at(s.doneAt)) w.done++; }
  for (const i of S.ideas.values()) if (i.by && at(i.first)) who(penOf(i.by) || 'أنا').ideas++;
  for (const i of S.remarks.values()) if (i.by && at(i.first)) who(penOf(i.by) || 'أنا').notes++;
  r.pens = [...pens].sort((a, b) => a[0].localeCompare(b[0], 'ar')); r.pub = r.pens.reduce((n, p) => n + p[1].pub, 0);
  r.asks = [...S.suggest.values()].filter(x => at(sentAt(x))).length;
  return r;
}
const SRCN = { mail: 'النشرة', insta: 'إنستغرام', wa: 'واتساب', kitabh: 'كتابة', substack: 'سبستاك', x: 'إكس', search: 'محركات البحث', direct: 'الرابط مباشرة', other: 'مواقع ثانية' }, DEVN = { phone: 'جوال', tablet: 'آيباد أو تابلت', desktop: 'كمبيوتر' }, ACTN = { share: 'شاركوا عدد', join: 'ضغطوا «اشترك»', ask: 'أرسلوا اقتراح', find: 'بحثوا في المدونة', kitabh: 'فتحوا كتابة', substack: 'فتحوا سبستاك', instagram: 'فتحوا إنستغرام', whatsapp: 'فتحوا واتساب' };
const CCN = { EU: 'أوروبا', AM: 'الأمريكتان', ZZ: 'أماكن ثانية' }, land = c => { try { return CCN[c] || new Intl.DisplayNames('ar', { type: 'region' }).of(c); } catch { return c; } };
const WDN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], hourSay = h => `${ar(h % 12 || 12)} ${h < 4 ? 'بعد منتصف الليل' : h < 12 ? 'صباحًا' : h < 16 ? 'ظهرًا' : h < 19 ? 'عصرًا' : 'مساءً'}`;
const ranked = (o, names) => Object.entries(o).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([k, n]) => [typeof names === 'function' ? names(k) : names[k] || k, n]);
function repView() {
  const keys = repKeys(), key = repKey = keys.includes(repKey) ? repKey : keys[0], r = report(key), old = keys.includes(keyBack(key)) ? report(keyBack(key)) : null, year = repMode === 'y', back = year ? 'السنة اللي قبلها' : 'الشهر اللي قبله';
  const name = id => id === 'about' ? 'سيرة المِحبرة' : get('archive', id)?.title || 'عدد محذوف', avg = x => { const l = Object.entries(x.pages).filter(p => p[0] !== 'about'), n = l.reduce((t, p) => t + p[1][3], 0); return n ? l.reduce((t, p) => t + p[1][2], 0) / n : 0; }; // للأعداد فقط، بدون الرئيسية
  const box = (n, v, was) => `<div><dt>${n}</dt><dd>${v}</dd>${was ? `<dd class="was">${back}: ${was}</dd>` : ''}</div>`, num = (n, f) => box(n, ar(f(r)), old && f(old) ? ar(f(old)) : '');
  const sum = l => l.reduce((n, x) => n + x[1], 0), list = (t, l) => l.length ? `<div><h4>${t}</h4><ul class="rank">${l.slice(0, 10).map(([n, v]) => `<li><span>${esc(n)}</span><b>${ar(v)}</b><i style="width:${Math.max(1, v / l[0][1] * 100)}%"></i></li>`).join('')}</ul></div>` : '';
  const src = ranked(r.src, SRCN), dev = ranked(r.dev, DEVN), cc = ranked(r.cc, land), act = ranked(r.act, ACTN), pages = Object.entries(r.pages).sort((a, b) => b[1][0] - a[1][0]).slice(0, year ? 20 : 10), topH = r.hr.indexOf(Math.max(...r.hr)), topD = r.wd.indexOf(Math.max(...r.wd));
  // أعمدة الشهر بالأيام، والسنة بالأشهر
  let bars = []; if (year) bars = Array.from({ length: 12 }, (_, i) => `${key}-${String(i + 1).padStart(2, '0')}`).map(k => [keyName(k), r.bars[k] || 0]);
  else for (let d = 1, last = ''; d <= 30; d++) { const iso = hijriIso(+key.slice(0, 4), +key.slice(5), d); if (iso === last) break; last = iso; bars.push([nice(iso), r.bars[iso] || 0]); }
  const top = Math.max(1, ...bars.map(b => b[1])), table = (h, rows) => `<div class="wide"><table><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><th scope="row">${esc(x[0])}</th>${x.slice(1).map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const n = r.n, subs = [['انضمّوا من المدونة', n.join], ['أضفتوهم أنتما', n.add], ['ألغوا الاشتراك', n.gone], ['حذفتوهم أنتما', n.del], ['أعداد انرسلت', n.sent], ['رسائل وصلت', n.to], ['مرّات الفتح (تقريبية)', n.open]].filter(x => x[1]);
  repRows = [['التقرير', keyName(key)], [], ['المدونة'], ['الزيارات', r.v], ['الزوّار', r.u], ['زوّار جدد', n.neu || 0], ['دخلوا من البريد', r.mail], ['متوسط القراءة بالثواني', Math.round(avg(r))], ['كمّلوا العدد', n.done || 0], ['المشتركون', r.subs ?? ''], ['اقتراحات القرّاء', r.asks], ...subs,
    [], ['من وين جو'], ...src, [], ['الأجهزة'], ...dev, [], ['البلدان'], ...cc, [], ['وش سووا'], ...act, [], ['العدد', 'القراءات', 'من البريد', 'كمّلوه', 'متوسط الثواني', 'المشاركات'], ...Object.entries(r.pages).sort((a, b) => b[1][0] - a[1][0]).map(([id, v]) => [name(id), v[0], v[1], v[4], v[3] ? Math.round(v[2] / v[3]) : 0, v[5]]),
    [], [year ? 'الشهر' : 'اليوم', 'الزيارات'], ...bars, [], ['الساعة', 'الزيارات'], ...r.hr.map((v, h) => [hourSay(h), v]), [], ['الكاتبة', 'أعداد منشورة', 'كلمات منشورة', 'كلمات انكتبت', 'دقائق الكتابة', 'أيام كتبت فيها', 'نصوص انتهت', 'أفكار', 'تعليقات'], ...r.pens.map(([p, w]) => [p, w.pub, w.words, w.typed, Math.round(w.sec / 60), w.days.size, w.done, w.ideas, w.notes])];
  return `<h2 class="repT">تقرير ${esc(keyName(key))}</h2>
  <dl class="nums">${num('الزيارات', x => x.v)}${num('الزوّار', x => x.u)}${num('أعداد انتشرت', x => x.pub)}${r.subs == null ? '' : box('المشتركون', ar(r.subs), old?.subs ? ar(old.subs) : '')}${avg(r) ? box('متوسط القراءة', span(avg(r)), old && avg(old) ? span(avg(old)) : '') : ''}</dl>
  <section><h3>كتابتكم</h3>${r.pens.length ? table(['الكاتبة', 'أعداد منشورة', 'كلماتها', 'وقت الكتابة', 'أيام الكتابة', 'أفكار وتعليقات'], r.pens.map(([p, w]) => [p, ar(w.pub), ar(w.words), w.sec ? span(w.sec) : '', w.days.size ? ar(w.days.size) : '', w.ideas + w.notes ? ar(w.ideas + w.notes) : ''])) : '<p>ما فيه كتابة مسجّلة في هذي المدة.</p>'}</section>
  <section><h3>زيارات المدونة</h3><p class="tag" id="statTip" role="status">${r.v ? `مرّي على أي ${year ? 'شهر' : 'يوم'} وتطلع أرقامه هنا.` : 'ما فيه زيارات مسجّلة في هذي المدة.'}</p>${r.v ? `<div class="bars" role="group" aria-label="الزيارات">${bars.map(b => { const t = esc(`${b[0]}: ${ar(b[1])} زيارة`); return `<button type="button" data-tip="${t}" aria-label="${t}"><i style="height:${b[1] ? Math.max(3, b[1] / top * 100) : 0}%"></i></button>`; }).join('')}</div><p class="ends tag"><span>${esc(bars[0][0])}</span><span>الأعلى: ${ar(top)}</span><span>${esc(bars.at(-1)[0])}</span></p><p>أكثر يوم يزورونكم فيه ${WDN[topD]}${Math.max(...r.hr) ? `، وأكثر وقت الساعة ${hourSay(topH)}` : ''}.${n.neu ? ` ومن ${ar(n.in)} دخول، ${ar(n.neu)} أول مرة يزورونكم.` : ''}</p>` : ''}</section>
  ${pages.length ? `<section><h3>الأكثر قراءة</h3>${table(['العدد', 'القراءات', 'كمّلوه', 'متوسط القراءة', 'المشاركات'], pages.map(([id, v]) => [name(id), ar(v[0]), ar(v[4]), v[3] ? span(v[2] / v[3]) : '', ar(v[5])]))}</section>` : ''}
  ${sum(src) || sum(act) ? `<section><h3>القرّاء</h3><div class="two-col">${list('من وين جو', src)}${list('وش سووا', act)}${list('وين هم', cc)}${list('أجهزتهم', dev)}</div></section>` : ''}
  ${subs.length || r.asks ? `<section><h3>النشرة والاقتراحات</h3><table><tbody>${[...subs, ...(r.asks ? [['اقتراحات القرّاء', r.asks]] : [])].map(x => `<tr><th scope="row">${x[0]}</th><td>${ar(x[1])}</td></tr>`).join('')}</tbody></table></section>` : ''}
  <div class="row noprint"><button class="main" data-act="repPdf">نزّلي التقرير PDF</button><button data-act="repCsv">نزّليه Excel</button></div>`;
}
const repBar = () => `<div class="repbar noprint"><div class="who2" role="group" aria-label="المدة">${[['', 'آخر ٣٠ يوم'], ['m', 'تقرير شهر'], ['y', 'تقرير سنة']].map(([k, n]) => `<button data-act="repSet" data-id="${k}" aria-pressed="${repMode === k}">${n}</button>`).join('')}</div>${repMode ? `<select id="repKey" aria-label="${repMode === 'y' ? 'السنة' : 'الشهر'}">${repKeys().map((k, i) => `<option value="${k}" ${k === repKey || (!i && !repKeys().includes(repKey)) ? 'selected' : ''}>${esc(keyName(k))}</option>`).join('')}</select>` : ''}</div>`;
function repCsv() {
  const cell = c => { const t = String(c ?? ''); return `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
  return save(`تقرير ${keyName(repKey)}.csv`, new Blob(['\ufeff' + repRows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
}
function statsView() {
  const m = statS, wrap = t => `<div class="wrap stats">${repBar()}${t}</div>`;
  if (repMode && (!mail || m)) return wrap(`${m?.err ? '<p class="tag">ما وصلنا لأرقام القرّاء الآن، وهذي أرقام الكتابة. <button class="quiet noprint" data-act="statFresh">جرّبي مرة ثانية</button></p>' : ''}${repView()}`);
  if (!mail) return wrap('<p>الإحصائيات تشتغل من الموقع المنشور.</p>');
  if (!m) return wrap('<p>نجمع الأرقام…</p>');
  if (m.err) return wrap('<p>ما قدرنا نوصل للأرقام الآن.</p><p><button data-act="statFresh">جرّبي مرة ثانية</button></p>');
  const days = lastDays(30).map(d => [d, ...(m.days[d.slice(0, 7)]?.[d.slice(8)] || [0, 0, 0])]), sum = k => days.reduce((a, d) => a + d[k], 0), top = Math.max(1, ...days.map(d => d[1]));
  const name = id => id === 'about' ? 'سيرة المِحبرة' : get('archive', id)?.title || 'عدد محذوف', pages = Object.entries(m.pages).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10);
  const tip = d => `${nice(d[0])}: ${ar(d[1])} زيارة، ${ar(d[2])} زائر، ${ar(d[3])} من البريد`;
  return wrap(`<dl class="nums">${[['الزيارات', sum(1)], ['الزوّار', sum(2)], ['دخلوا من البريد', sum(3)]].map(([n, v]) => `<div><dt>${n}</dt><dd>${ar(v)}</dd></div>`).join('')}</dl>
  <p class="tag">لآخر ٣٠ يوم، وما تنحسب زياراتكم أنتما.</p>
  <section><h3>زيارات المدونة كل يوم</h3><p class="tag" id="statTip" role="status">${sum(1) ? 'مرّي على أي يوم وتطلع أرقامه هنا.' : 'ما فيه زيارات مسجّلة بعد. العدّ بدأ من اليوم.'}</p>
    <div class="bars" role="group" aria-label="زيارات آخر ٣٠ يوم">${days.map(d => `<button type="button" data-tip="${esc(tip(d))}" aria-label="${esc(tip(d))}"><i style="height:${d[1] ? Math.max(3, d[1] / top * 100) : 0}%"></i></button>`).join('')}</div>
    <p class="ends tag"><span>${esc(nice(days[0][0]))}</span><span>أعلى يوم: ${ar(sum(1) ? top : 0)}</span><span>اليوم</span></p>
    <details><summary>الأرقام في جدول</summary><table><thead><tr><th scope="col">اليوم</th><th scope="col">الزيارات</th><th scope="col">الزوّار</th><th scope="col">من البريد</th></tr></thead><tbody>${[...days].reverse().filter(d => d[1]).map(d => `<tr><th scope="row">${esc(nice(d[0]))}</th><td>${ar(d[1])}</td><td>${ar(d[2])}</td><td>${ar(d[3])}</td></tr>`).join('') || '<tr><td colspan="4">ما فيه أرقام بعد</td></tr>'}</tbody></table></details></section>
  <section><h3>الأكثر قراءة</h3>${pages.length ? `<table><thead><tr><th scope="col">العدد</th><th scope="col">القراءات</th><th scope="col">من البريد</th></tr></thead><tbody>${pages.map(([id, v]) => `<tr><th scope="row">${esc(name(id))}</th><td>${ar(v[0])}</td><td>${ar(v[1])}</td></tr>`).join('')}</tbody></table>` : '<p>أول ما يفتح القرّاء عدد، يطلع هنا.</p>'}</section>`);
}
function peopleView() {
  const m = statS, wrap = t => `<div class="wrap slim stats">${t}</div>`;
  if (!mail) return wrap('<p>المشتركون يظهرون في الموقع المنشور.</p>');
  if (!m) return wrap('<p>نجمع الأرقام…</p>');
  if (m.err) return wrap('<p>ما قدرنا نوصل للمشتركين الآن.</p><p><button data-act="statFresh">جرّبي مرة ثانية</button></p>');
  const name = id => get('archive', id)?.title || 'عدد محذوف', q = statFind.trim().toLowerCase(), who = m.people.filter(p => !q || p[0].includes(q) || bare(p[2]).includes(bare(q))).sort((a, b) => b[1] - a[1]);
  return wrap(`<dl class="nums">${[['المشتركون', m.people.length], ['ألغوا الاشتراك', m.gone]].map(([n, v]) => `<div><dt>${n}</dt><dd>${ar(v)}</dd></div>`).join('')}</dl>
  ${window.MAIL_OPEN ? '' : '<p class="tag">الاشتراك من المدونة مقفل لين تعتمدان فتحه.</p>'}
  <section><h3>القائمة</h3><p class="tag">${m.people.length ? people(m.people.length) : 'ما عندكم مشتركين بعد'}. القائمة لكما فقط.<span id="nameLess">${nameLess(m.people)}</span></p>
    ${m.people.length > 6 ? '<input id="statFind" type="search" data-loose placeholder="ابحثي عن إيميل أو اسم" aria-label="بحث في المشتركين" autocomplete="off">' : ''}
    ${who.length ? `<ul class="who">${who.slice(0, 200).map(p => `<li><input class="nm" id="nm-${esc(p[0])}" data-who="${esc(p[0])}" value="${esc(p[2] || '')}" placeholder="الاسم" aria-label="اسم ${esc(p[0])}" maxlength="40" autocomplete="off"><span dir="ltr">${esc(p[0])}</span><small>${esc(nice(new Date(p[1] + 108e5).toISOString().slice(0, 10)))}</small><button class="quiet" data-act="statDel" data-id="${esc(p[0])}">${statNew?.del === p[0] ? 'متأكدة؟ احذفيه' : 'حذف'}</button></li>`).join('')}</ul>` : ''}
    <details class="margin" id="addWho" ${statNew?.list ? 'open' : ''}><summary>إضافة مشتركين</summary>
      ${statNew?.list ? `<p role="status">لقينا ${ar(statNew.list.length)} إيميل${statNew.name ? ` في ${esc(statNew.name)}` : ''}، ${statNew.list.some(x => x[1]) ? `${ar(statNew.list.filter(x => x[1]).length)} معهم أسماء بالعربية` : 'بدون أسماء بالعربية'}.</p><label class="check"><input type="checkbox" id="statHello" data-loose ${statNew.hello ? 'checked' : ''}> أرسلي لهم الرسالة الترحيبية</label><p class="tag">${statNew.hello ? 'توصل للجدد فقط، أول ما تضيفينهم.' : 'ينضافون بدون ما يوصلهم شي.'}</p><div class="row"><button class="main" data-act="statAdd">${statNew.hello ? 'أضيفيهم وأرسلي الترحيبية' : 'أضيفيهم للمشتركين'}</button><button class="quiet" data-act="statNo">إلغاء</button></div>`
      : `<form class="newidea" data-form="one"><label>الاسم<input id="oneName" data-loose placeholder="نورة" maxlength="40" autocomplete="off"></label><label>الإيميل<input id="oneMail" data-loose type="text" inputmode="email" dir="ltr" placeholder="name@example.com" autocapitalize="none" spellcheck="false" autocomplete="off"></label><label class="check"><input type="checkbox" id="oneHi" ${oneHi ? 'checked' : ''}> أرسلي الرسالة الترحيبية</label><button class="main">إضافة</button></form>
      <div class="newidea"><label>أو من ملف Excel أو CSV<input id="statFile" type="file" accept=".xlsx,.csv,.txt,text/csv,text/plain"></label></div>`}</details></section>
  <section><h3>أعداد النشرة</h3>${m.sent.length ? `<table><thead><tr><th scope="col">العدد</th><th scope="col">وصل إلى</th><th scope="col">مرّات الفتح</th></tr></thead><tbody>${m.sent.slice(0, 12).map(s => `<tr><th scope="row">${esc(name(s.id))}</th><td>${s.to == null ? '' : ar(s.to)}</td><td>${ar(m.opens[s.id] || 0)}</td></tr>`).join('')}</tbody></table><p class="tag">مرّات الفتح تقريبية، لأن آيفون وجيميل يفتحون بعض الرسائل تلقائيًا.</p>` : '<p>أول ما ترسلون عدد، يطلع هنا كم وصل وكم انفتح.</p>'}</section>`);
}
// كلام ملف Excel: الملف zip، وخلاياه في ورق العمل وقائمة النصوص المشتركة. ينقرأ في جهازك وما يروح لأي موقع
async function xlsxText(file) {
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer), dec = new TextDecoder(); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw 0;
  let out = ''; const part = {};
  for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n--;) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!/^xl\/(sharedStrings|worksheets\/[^/]+)\.xml$/.test(name)) continue;
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Blob([b.subarray(from, from + size)]);
    const xml = how ? await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : await raw.text();
    part[name] = xml;
  }
  // كل صف سطر، وخلاياه بينها فاصل، عشان الاسم يبقى مع إيميله
  const bits = (x, t) => [...x.matchAll(new RegExp(`<(?:\\w+:)?${t}(?=[\\s>])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${t}>)`, 'g'))], text = x => (x || '').replace(/<[^>]*>/g, ''), strings = bits(part['xl/sharedStrings.xml'] || '', 'si').map(m => text(m[2]));
  for (const k in part) if (k !== 'xl/sharedStrings.xml') for (const r of bits(part[k], 'row')) out += bits(r[2] || '', 'c').map(c => { const t = text(bits(c[2] || '', 'v')[0]?.[2] ?? c[2]); return /t="s"/.test(c[1]) ? strings[+t] ?? '' : t; }).join('\t') + '\n';
  return out || Object.values(part).map(x => x.replace(/<[^>]*>/g, '\n')).join('\n');
}
// يطلع الإيميلات، ومع كل إيميل اسمه إذا كان في عمود اسمه «الاسم»، أو لحاله معه في السطر
function statRead(text, file) {
  const cells = l => l.split(/[\t,;،|]/).map(c => c.replace(/^[\s"']+|[\s"']+$/g, '')), lines = text.split(/\r?\n/), found = new Map();
  const top = cells(lines.find(l => l.trim()) || ''), col = top.some(c => c.includes('@')) ? -1 : top.findIndex(c => /^(الاسم|الإسم|الاسم الأول|اسم المشترك|name|first[ _]?name|full[ _]?name)$/i.test(c));
  for (const l of lines) {
    const mails = l.match(/[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi) || [], rest = mails.length === 1 ? cells(l.replace(mails[0], '\t').replace(/[<>()]/g, ' ')).filter(Boolean) : [];
    const name = mails.length !== 1 ? '' : arName(col >= 0 ? cells(l)[col] : rest.length === 1 ? rest[0] : '');
    for (const m of mails) { const e = m.toLowerCase(); if (!found.get(e)) found.set(e, name); }
  }
  const list = [...found];
  if (!list.length) return toast('ما لقينا إيميلات في هذا النص');
  statNew = { list, name: file || '' }; draw(true);
}
// إضافة وحدة بوحدة: تطلع في القائمة فورًا والحفظ يكمل بالخلفية. الترحيبية ما تنرسل إلا إذا علّمتها
let oneHi = false; const oneWait = new Map();
async function oneAdd() {
  const raw = $('#oneMail').value.trim(), typed = $('#oneName').value.trim(), name = arName(typed), email = raw.toLowerCase();
  if ((raw.match(/@/g) || []).length > 1) { $('#oneMail').value = ''; return statRead(raw); } // لصقت أكثر من إيميل
  if (typed && !name) { $('#oneName').focus(); return toast('الاسم بحروف عربية، مثل نورة'); }
  if (email.length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) { $('#oneMail').focus(); return toast('الإيميل ناقص أو فيه حرف غلط'); }
  if (statS.people.some(p => p[0] === email)) { $('#oneMail').focus(); return toast('هذا الإيميل موجود في القائمة من قبل'); }
  const hi = oneHi, w = { row: [email, Date.now(), name], done: 0 }; oneWait.set(email, w); statS.people.push(w.row);
  $('#oneName').value = $('#oneMail').value = ''; draw(true); $('#oneName').focus({ preventScroll: true }); sync('يُحفظ…');
  let r = {}, q = { list: [[email, name]] }; try { if (hi) q.hello = await helloNow(); r = await mail.call('add', q); } catch {}
  if (r.ok && r.n + r.old > 0) { w.done = Date.now(); toast(!r.n ? 'هذا الإيميل موجود من قبل' : hi ? r.hi ? 'انضاف، والترحيبية انرسلت' : 'انضاف، بس الترحيبية ما انرسلت' : 'انضاف للمشتركين'); }
  else { oneWait.delete(email); statS.people = statS.people?.filter(p => p[0] !== email); draw(true); toast(r.err === 'many' ? `خلص حد جيميل لليوم، وما انضاف ${email}. أضيفيه بدون ترحيبية.` : r.full ? 'القائمة وصلت حدها، وما انضاف.' : `ما انضاف ${email}. جرّبي مرة ثانية.`); }
  if (!nameBusy()) sync(w.done ? 'محفوظ' : 'ما انضاف', !w.done);
}
const helloNow = async () => { const d = await db.get('shots/mail'); return mailHello(mailClean(JSON.parse(d?.json || '{}'))); };
async function statSave() {
  const q = { list: statNew.list };
  if (statNew.hello) try { q.hello = await helloNow(); } catch { return toast('ما قدرنا نجهّز الترحيبية، وما انضاف أحد. جرّبي مرة ثانية.'); }
  let r; try { r = await mail.call('add', q); } catch { r = {}; }
  if (r.err === 'many') return toast(`باقي من حد جيميل لليوم ${ar(r.left)} رسالة، وما تكفيهم. ما انضاف أحد. أضيفيهم بدون ترحيبية، أو جرّبي بكرة.`);
  if (!r.ok) return toast('ما انضافوا. تأكدي من الإنترنت وجرّبي مرة ثانية.');
  statNew = null; toast(`انضاف ${ar(r.n)}${r.old ? `، و${ar(r.old)} موجودين من قبل` : ''}${r.names ? `، وكمّلنا ${ar(r.names)} اسم` : ''}${r.full ? `، و${ar(r.full)} زايدين عن الحد` : ''}${r.hi != null && r.n ? `. والترحيبية انرسلت إلى ${ar(r.hi)}` : ''}`); await statsLoad(true);
}
// الاسم يتحدّث فورًا، وحفظه عند أداة جيميل يكمل بالخلفية. nameWait: الأسماء اللي ما تأكد وصولها أو وصلت بعد آخر قراءة للقائمة
const nameWait = new Map(), nameLess = l => { const n = l.filter(p => !p[2]).length; return n ? ` ${ar(n)} بدون اسم، ويطلع لهم «${esc(noName)}» مكانه.` : ''; };
const namePut = (e, v) => { const p = statS?.people?.find(x => x[0] === e); if (p) p[2] = v; const t = $('#nameLess'); if (t && statS?.people) t.innerHTML = nameLess(statS.people); };
const nameBusy = () => [...nameWait.values(), ...oneWait.values()].some(w => !w.done);
async function whoName(i) {
  const e = i.dataset.who, p = statS?.people?.find(x => x[0] === e), name = arName(i.value); if (!p) return;
  if (i.value.trim() && !name) { i.value = p[2] || ''; return toast('الاسم بحروف عربية، مثل نورة'); }
  i.value = name; if (name === (p[2] || '')) return;
  const w = nameWait.get(e), on = w && !w.done; nameWait.set(e, { name, was: on ? w.was : p[2] || '', done: 0 }); namePut(e, name); sync('يُحفظ…');
  if (on) return; // الحفظ الشغّال ياخذ آخر اسم انكتب
  for (let q; (q = nameWait.get(e)) && !q.done;) {
    let r; try { r = await mail.call('name', { email: e, name: q.name }); } catch { r = {}; }
    const now = nameWait.get(e); if (r.ok) { now.was = q.name; if (now === q || now.name === q.name) now.done = Date.now(); continue; }
    if (now !== q) continue;
    nameWait.delete(e); namePut(e, q.was); const x = [...main.querySelectorAll('.nm')].find(n => n.dataset.who === e); if (x && x !== document.activeElement) x.value = q.was;
    toast(`ما انحفظ الاسم${q.name ? `: ${q.name}` : ''}. جرّبي مرة ثانية.`); if (!nameBusy()) sync('ما انحفظ الاسم', true); return;
  }
  if (!nameBusy()) sync(Object.keys(pend).length ? 'يُحفظ…' : 'محفوظ');
}
addEventListener('beforeunload', e => { if (nameBusy()) e.preventDefault(); });
async function statDel(e) {
  if (statNew?.del !== e) { statNew = { del: e }; return; }
  statNew = null; oneWait.delete(e); let r; try { r = await mail.call('del', { email: e }); } catch { r = {}; }
  toast(r.ok ? 'انحذف من المشتركين' : 'ما انحذف. جرّبي مرة ثانية.'); await statsLoad(true);
}
// ---------- من النص المكتمل إلى محرّر المنصة ----------
const EDITORS = [['kitabh', 'كتابة', 'https://kitabh.com/editor/create'], ['substack', 'سبستاك', 'https://shathrat101.substack.com/publish/post?type=newsletter']];
function sendOut() {
  return `<div class="row"><button class="main" data-go="publish">انشري عددك</button>${EDITORS.map(([k, n, u]) => `<a class="btn" data-out="${k}" href="${u}" target="_blank" rel="noopener">انشري على ${n}</a>`).join('')}<button class="quiet" data-act="copyTitle">انسخي العنوان</button></div>`;
}
// نسخ فوري بنفس الضغطة، لأن الصفحة الجديدة تاخذ التركيز والمتصفح يرفض النسخ بعدها
function copyNow(text, html) {
  let ok = false; const s = getSelection(), was = s.rangeCount ? s.getRangeAt(0) : null, x = document.createElement('span');
  const put = e => { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', text); ok = true; };
  x.textContent = '.'; x.style.cssText = 'position:fixed;opacity:0'; document.body.append(x); s.selectAllChildren(x);
  addEventListener('copy', put, true); try { document.execCommand('copy'); } catch {} removeEventListener('copy', put, true);
  x.remove(); s.removeAllRanges(); if (was) s.addRange(was);
  return ok;
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('a[data-out]'); if (!b) return;
  const a = article();
  const k = b.dataset.out, home = mine();
  if (copyNow(a.text, a.html)) { setTimeout(() => markMine(k, today(), home)); return toast('انتسخ العدد، الصقيه في المحرّر. وعلّمناه نزل', () => markMine(k, '', home)); }
  e.preventDefault(); toast('المتصفح منع النسخ. انسخي النص من ⋯ تحت ورقتك، ثم افتحي المنصة.');
});

async function copy(text, html) {
  try {
    if (html && window.ClipboardItem) {
      try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); return toast('انتسخ'); } catch {}
    }
    await navigator.clipboard.writeText(text); toast('انتسخ');
  } catch { toast('المتصفح منع النسخ. حدّدي النص وانسخيه يدويًا.'); }
}

// ---------- بنك الأفكار ----------
let sugOn = false;
function openSuggest() {
  if (sugOn || !db || !loaded) return;
  sugOn = true;
  db.collection('suggest').onSnapshot(s => { S.suggest = new Map(s.docs.map(d => [d.id, d.data()])); draw(); }, () => { sugOn = false; });
}
const sentAt = x => x.sent?.seconds ? x.sent.seconds * 1000 : 0;
const readerAsks = () => all('suggest').sort((a, b) => sentAt(b) - sentAt(a));
// أفكار الكاتبتين لحالها، واللي احتفظوا فيه من القراء لحاله
const ideasOf = readers => all('ideas').filter(i => !!i.from === readers).sort((a, b) => Object.values(b.love || {}).filter(Boolean).length - Object.values(a.love || {}).filter(Boolean).length || b.first - a.first);
const ideaCard = i => { const v = Object.entries(i.love || {}).filter(e => e[1]).map(e => e[0]); return `<article class="idea">${i.topic ? `<h3>${esc(i.topic)}</h3>` : ''}${i.idea ? `<p class="say">${esc(i.idea)}</p>` : ''}${i.sadr ? `<p>${esc(i.sadr)}</p>` : ''}${i.ajz ? `<p>${esc(i.ajz)}</p>` : ''}<small>${esc([i.poet, i.from ? `من القرّاء: ${i.from}` : `اقتراح ${penOf(i.by) || 'منك'}`].filter(Boolean).join('، '))}</small>
    <div class="row"><button data-act="love" data-id="${esc(i.id)}" aria-pressed="${v.includes(uid)}">أعجبني${v.length ? ' ' + ar(v.length) : ''}</button><button data-act="use" data-id="${esc(i.id)}">ابدئي به عددًا</button><button data-act="ideaDel" data-id="${esc(i.id)}">حذف</button></div></article>`; };
function askedView() {
  const l = readerAsks(), kept = ideasOf(true);
  return `<div class="wrap"><section class="asked"><h2 class="sec">الجديد من القرّاء${l.length ? ` <small>${ar(l.length)}</small>` : ''}</h2>${l.length ? `<div class="ideas">${l.map(x => `<article class="idea"><p class="say">${esc(x.text)}</p><small>${esc([x.name || 'بدون اسم', sentAt(x) && nice(new Date(sentAt(x) + 108e5).toISOString().slice(0, 10))].filter(Boolean).join('، '))}</small><div class="row"><button class="main" data-act="askKeep" data-id="${esc(x.id)}">احتفظي فيه</button><button data-act="askDrop" data-id="${esc(x.id)}">حذف</button></div></article>`).join('')}</div>` : '<p>ما وصل شي جديد. اللي يكتبه الناس في مدونتكم يطلع لكم هنا.</p>'}</section>${kept.length ? `<h2 class="sec">اقتراحات احتفظتوا فيها</h2><div class="ideas">${kept.map(ideaCard).join('')}</div>` : ''}</div>`;
}
function ideasView() {
  const l = ideasOf(false);
  return `<div class="wrap"><details id="add-idea" ${l.length ? '' : 'open'}><summary>أضيفي فكرة</summary><form class="newidea" data-form="idea"><input id="iTopic" data-loose placeholder="الموضوع" aria-label="الموضوع"><input id="iIdea" data-loose placeholder="فكرة أو سؤال أو اقتباس" aria-label="فكرة أو سؤال أو اقتباس"><input id="iSadr" data-loose placeholder="صدر البيت" aria-label="صدر البيت"><input id="iAjz" data-loose placeholder="عجز البيت" aria-label="عجز البيت"><input id="iPoet" data-loose placeholder="الشاعر أو المصدر" aria-label="الشاعر أو المصدر"><button class="main">أضيفيها</button></form></details>
  ${l.length ? '' : `<p>البنك فاضي. إذا مرّ عليك بيت أو موضوع يستاهل، حطّيه هنا وخلّي ${pal()} تصوّت عليه. ما يلزم تعبّين كل الخانات.</p>`}
  <div class="ideas">${l.map(ideaCard).join('')}</div></div>`;
}

// ---------- الرئيسية ----------
const sheetState = id => all('sheets').filter(s => s.issue === id).map(s => [s.by, !!s.done, !!s.text]);
const nextStep = id => { const st = sheetState(id), me = st.find(s => s[0] === uid), she = st.find(s => s[0] !== uid);
  const hers = !she?.[2] ? '' : get('archive', ownId(id, she[0]))?.pub ? `، وعدد ${pal()} منشور` : she[1] ? `، و${pal()} أنهت نصّها` : `، و${pal()} تكتب`;
  return get('archive', ownId(id))?.pub ? ['publish', `عددك منشور${hers}`, 'افتحي النشر'] : me?.[1] ? ['publish', `نصّك مكتمل${hers}`, 'انشري عددك'] : ['write', `${me?.[2] ? 'نصّك لسا مسودة' : 'ما بدأتِ نصّك'}${hers}`, me?.[2] ? 'كمّلي الكتابة' : 'ابدئي الكتابة']; };
// فقرات الأسبوع (من الأحد): وش انحفظ، ومن سوّاه، ووش باقي
const weekFrom = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return d; };
const isoDay = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
function weekOf(t) {
  const w = weekFrom(), iso = isoDay(w), l = all('cards').filter(c => c.type === t && !c.issue?.startsWith('arc-') && c.issue !== 'tpl').sort((a, b) => (b.at || 0) - (a.at || 0)).map(c => [c, savedOf(c)]);
  const done = l.find(([, s]) => s >= iso), c = (done || l.find(([c, s]) => !s && c.at >= +w && filled({ id: c.id, kind: t })) || [])[0];
  return c ? [done ? 'done' : 'draft', c.id, penOf(c.savedBy || c.by), (c.savedBy || c.by) === uid] : ['none'];
}
function weekGo(t) {
  const [s, id] = weekOf(t), c = id && get('cards', id); if (c && c.issue !== cur) return cardOpen(id, 'home');
  const free = i => !filled({ id: i, kind: t }); pick = s !== 'none' ? id : free(`${cur}~${t}`) ? `${cur}~${t}` : all('cards').find(c => c.issue === cur && c.type === t && free(c.id))?.id;
  if (!pick) ACT.extra(t); location.hash = 'images';
}
const weekView = () => `<section><h2 class="sec">فقرات هالأسبوع</h2><ul class="lines week">${FOUR.map(t => { const [s, , who, me] = weekOf(t); return `<li><button data-act="weekGo" data-id="${t}" data-s="${s}"><b>${KINDS[t].name}</b><small>${s === 'done' ? `${TICK}${me ? 'سوّيتيها' : `سوّتها ${esc(who)}`}` : s === 'draft' ? `${me ? 'بديتيها' : `بدتها ${esc(who)}`}، وما انحفظت` : 'باقية'}</small></button></li>`; }).join('')}</ul></section>`;
function homeView() {
  const list = issues(), i = issue(); if (!i) return emptyView();
  const [go, say, b] = nextStep(cur), o = opener(i), rest = list.filter(x => x.id !== cur);
  return `<div class="wrap slim home"><section class="now"><p class="tag">${esc(nice(ownDate()))}</p><h1>${esc(i.topic || 'عدد بلا عنوان')}</h1>${o ? `<p class="open">${esc(o)}</p>` : ''}<p class="tag">${say}</p><div class="row"><button class="main" data-go="${go}">${b}</button><button data-go="images">الفقرات</button></div></section>
  ${weekView()}
  <section><div class="row between"><h2 class="sec">${rest.length ? 'بقية الأعداد' : 'عدد ثاني'}</h2><button data-act="new">عدد جديد</button></div>${rest.length ? `<ul class="lines">${rest.map(x => `<li><button data-issue="${esc(x.id)}"><b>${esc(x.topic || 'عدد بلا عنوان')}</b><small>${esc(nice(get('archive', ownId(x.id))?.pub ? dateBy(uid, x.id) : x.date))}</small><small>${nextStep(x.id)[1]}</small></button></li>`).join('')}</ul>` : ''}</section></div>`;
}

// ---------- محرّر الشكل: واحد للمدونة وواحد للنشرة، وكل واحد ينحفظ وينتشر لحاله ----------
const desk = (o) => ({ v: null, was: '', at: 0, sure: false, page: '', phone: false, night: false, ...o });
const DESK = {
  look: desk({ parts: SITE_PARTS, clean: siteClean, doc: 'shots/site', names: { motto: 'العبارة', shelf: 'الأعداد السابقة', join: 'الاشتراك بالبريد', ask: 'الاقتراحات' }, tip: 'اضغطي على أي شي وعدّليه في مكانه. والألوان من أي مساحة فاضية. ما يتغيّر شي عند القرّاء لين تنشرين.', done: 'انتشر الشكل الجديد في المدونة', go: 'انشري في المدونة', saved: 'كل شي منشور' }),
  letter: desk({ parts: MAIL_PARTS, clean: mailClean, doc: 'shots/mail', phone: true, names: { cover: 'الغلاف', hi: 'التحية', sub: 'البيت أو المقدمة', body: 'النص', btn: 'الزر', extra: 'الفقرة الإضافية', sign: 'التوقيع' }, tip: 'اضغطي على أي شي في الرسالة وعدّليه في مكانه. والألوان من أي مساحة فاضية. الحفظ ما يرسل شي لأحد.', done: 'انحفظ شكل النشرة', go: 'احفظي النشرة', saved: 'كل شي محفوظ' }),
};
const D = () => DESK[tab()] || DESK.look;
const lookDirty = d => d.v && JSON.stringify(d.v) !== d.was;
const lookKeep = () => { const d = D(); ls.set(tab(), lookDirty(d) ? JSON.stringify({ at: d.at, site: d.v }) : ''); lookBar(); };
let letterT, letterN = 0;
function lookFrame(more = {}) {
  const d = D(); if (tab() === 'look') return main.querySelector('.look iframe')?.contentWindow?.postMessage({ site: d.v, theme: d.night ? 'dark' : 'light', ...more }, location.origin);
  clearTimeout(letterT); letterT = setTimeout(letterDraw, 90);
}
const blogged = () => all('archive').filter(a => a.pub && BLOGGED.has(a.type)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
const SAMPLE = { id: 'mithal', title: 'عنوان العدد', sub: 'هنا بيت العدد\nأو مقدمته', date: today(), html: '<p>هنا يطلع نص العدد، وهذا مثال لين ينتشر أول عدد في المدونة.</p><h2>عنوان داخل النص</h2><p>وكل ما غيّرتِ شي في الشكل، تشوفينه هنا.</p>' };
// في المعاينة والتجربة يطلع اسمك أنتِ مكان اسم القارئ
const myName = () => arName(penOf(uid)), seeName = (t, f = x => x) => t.replace(/\{\{name\|([^{}|]*)\}\}/g, (_, d) => f(myName()) || d);
let noName = 'صديقنا'; // بديل الاسم خارج البريد: في المدونة والنسخ والصور
const letterHtml = (m, night) => seeName(m.html, esc).replace('cid:head', 'data:image/jpeg;base64,' + m.head).replaceAll(/\{\{(no|go)\}\}/g, '#').replace(NIGHT, night ? '@media all' : '@media not all') + `<style>:host{background:${night ? '#1f1f1f' : '#fff'}}</style>`; // لون برنامج البريد نفسه، لأن الرسالة بدون خلفية
let letterBusy = null;
async function letterDraw() {
  if (letterBusy?.isConnected) return; letterBusy = null; // ما نعيد الرسم وهي تكتب
  const d = D(), box = main.querySelector('.paper'); if (tab() !== 'letter' || !box || !d.v) return;
  const n = ++letterN, note = d.page === 'hello', a = blogged().find(x => x.id === d.page) || blogged()[0] || SAMPLE;
  let m; try { m = note ? mailHello(d.v, true) : await mailBuild(await withBig(a), 'https://shathrat101.web.app', d.v, true); } catch { return; }
  if (n !== letterN || !box.isConnected || letterBusy?.isConnected) return;
  const root = box.shadowRoot || box.attachShadow({ mode: 'open' }); root.innerHTML = letterHtml(m, d.night) + '<style>[data-k]{cursor:pointer}[data-k]:hover,.typing{outline:2px dashed currentColor;outline-offset:3px}.typing{cursor:text}</style>';
  const say = $('#letterSay'); if (say) say.textContent = `يطلع في البريد: ${seeName(m.subject)}`; $('#letterTop').hidden = note;
  if (!root.ready) { root.ready = true; root.addEventListener('click', e => {
    e.preventDefault(); if (letterBusy?.contains(e.target)) return; letterBusy?.stop?.();
    const d = D(), t = e.target, el = t.closest('[data-k]'), k = el?.dataset.k || (t.closest('.pp') ? 'page' : 'bg'), fd = lookItem(k), r = el?.getBoundingClientRect() || { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }, g = main.querySelector('.glass').getBoundingClientRect();
    if (el && fd && isWords(fd[2]) && el.tagName !== 'IMG') {
      const mine = letterBusy = inlineEdit(el, k, fd[2], d.v[k], v => lookSet(k, v), () => setTimeout(() => { if (letterBusy !== mine) return; letterBusy = null; if ((k === 'no' || k === 'from') && !d.v[k].trim()) d.v[k] = fd[3]; lookKeep(); lookFrame(); }));
    }
    toolOpen(k, { left: r.left - g.left, right: r.right - g.left, top: r.top - g.top, bottom: r.bottom - g.top });
  }); }
}
async function lookOpen() {
  const t = tab(), d = DESK[t];
  main.innerHTML = `<div class="look" data-desk="${t}"><div class="wrap"><p>نفتح المحرّر…</p></div></div>`;
  if (!lookDirty(d)) {
    let j = {}, x; try { x = await db?.get(d.doc); } catch { if (tab() === t) main.querySelector('.look').innerHTML = '<div class="wrap"><p>ما قدرنا نفتح المحرّر. تأكدي من الإنترنت وحدّثي الصفحة.</p></div>'; return; }
    try { j = JSON.parse(x?.json || '{}'); } catch {}
    d.v = d.clean(j); d.was = JSON.stringify(d.v); d.at = x?.at || 0;
    try { const k = JSON.parse(ls.get(t) || 'null'); if (k) { d.v = d.clean(k.site); d.at = k.at; } } catch {}
  }
  if (tab() === t) lookDraw();
}
function lookField([k, n, t, , lim]) {
  const v = D().v[k], a = `id="lk-${k}" data-lk="${k}"`;
  if (t === 'bool') return `<label class="check"><input ${a} type="checkbox" ${v ? 'checked' : ''}>${n}</label>`;
  if (t === 'color') return `<label class="col"><input ${a} type="color" value="${v}"><span>${n}</span></label>`;
  if (t === 'range') return `<label>${n}<span class="rng"><input ${a} type="range" min="${lim[0]}" max="${lim[1]}" value="${v}"><output>${ar(v)}</output></span></label>`;
  if (t === 'issue') return `<label>${n}<select ${a}></select></label>`;
  if (t === 'area' || t === 'long') return `<label>${n}<textarea ${a} rows="${t === 'long' ? 9 : 3}">${esc(v)}</textarea></label>`;
  return `<label>${n}<input ${a} type="text" value="${esc(v)}" ${t === 'url' ? 'dir="ltr"' : ''} autocomplete="off"></label>`;
}
// وش يطلع لما تضغطين كل شي في المعاينة. # مكان القسم، و@ ألوان الوضع المعروض
const TIES = {
  look: { name: ['flip'], navAbout: ['aboutOn'], navAsk: ['askOn'], title: ['titleSize', 'pin'], front: ['pin', 'lead', 'titleSize', 'c1', 'c2', 'c3', 'cream'], motto: ['mottoOn', '#motto'], shelf: ['cols', 'subs', 'find', '#shelf'], covers: ['cols', 'subs', '#shelf'],
    ...Object.fromEntries(['Title', 'Text', 'Btn'].flatMap(x => [['join' + x, ['joinOn', '#join']], ['ask' + x, ['askOn', '#ask']]])), foot: ['quill', 'footLine'], footName: ['quill'],
    ...Object.fromEntries(['kitabh', 'substack', 'instagram', 'whatsapp'].map(x => [x, [x + 'Url']])), ...Object.fromEntries(['Title', 'Head', 'Text', 'Sign'].map(x => ['about' + x, ['aboutOn']])), body: ['bodySize'], meta: ['mins'], page: ['@'] },
  letter: { headName: ['headOn', 'headPhoto', 'headTitle', 'headDate', 'headPen', 'headMins', 'headH', 'h1', 'h2', 'hInk', '#cover'], headOn: ['hSize', 'hBold', 'headDate', 'headPen', 'headMins', '#cover'], hi: ['#hi'], subOn: ['#sub'], bodyAll: ['bodyN', 'size', 'lead', 'hSize', 'hBold', '#body'], btnText: ['btnOn', 'btnUrl', 'btnR', '#btn'],
    ...Object.fromEntries(['exTitle', 'exText', 'exLink'].map(x => [x, ['exUrl', '#extra']])), sign: ['#sign'], ...Object.fromEntries(['kitabh', 'substack', 'more'].map(x => [x, [x + 'Url']])), instagramOn: ['instagramUrl'], whatsappOn: ['whatsappUrl'],
    helloTitle: ['helloOn', 'helloSubject', 'noName', 'hSize', 'hBold'], helloText: ['helloOn', 'noName', 'size', 'lead'], helloBtn: ['helloUrl', 'btnR'], page: ['width', 'round', 'bgOn', '@'], bg: ['bgOn', '@'], from: [], subject: [], pre: [] },
};
const PAGEPARTS = { look: p => p === 'about' ? ['head', 'about', 'join', 'ask', 'foot'] : p ? ['head', 'issue', 'join', 'ask', 'foot'] : ['head', 'front', 'motto', 'shelf', 'join', 'ask', 'foot'], letter: p => p === 'hello' ? ['hello', 'links', 'foot'] : ['cover', 'text', 'btn', 'extra', 'links', 'foot'] };
const lookItem = k => D().parts.flatMap(p => p[2]).find(x => x[0] === k), partOf = k => D().parts.find(p => p[2].some(x => x[0] === k));
const tieOf = k => TIES[tab()][k] || [], tones = () => { const d = D(); return tab() === 'letter' ? Array.from({ length: 8 }, (_, i) => (d.night ? 'n' : 'd') + i) : ['Bg', 'Ink', 'Red', 'Soft'].map(x => (d.night ? 'night' : 'day') + x); };
const PARTNOTE = { join: () => window.MAIL_OPEN ? '' : 'مخفي عن القرّاء لين تعتمدان فتح الاشتراك. تشوفانه هنا بالمعاينة فقط.', hello: () => 'توصل مرة وحدة للي يشترك بنفسه من المدونة. واللي تضيفينهم أنتِ، تختارين وقتها ترسلينها لهم أو لا.' };
const TOOLNAME = { title: 'عنوان العدد', front: 'الواجهة', covers: 'الأعداد السابقة', foot: 'الفوتر', body: 'نص العدد', meta: 'سطر التاريخ', page: 'الألوان', bg: 'الخلفية' };
let tool = null, lookScale = 1; // المفتوح الآن: المفتاح ومكانه
function toolShut() { tool = null; const b = $('#tool'); if (b) b.hidden = true; }
const toolRow = k => k[0] === '#' ? (o => { const i = o.indexOf(k.slice(1)); return `<div class="row"><span class="tag">مكانه</span><button type="button" data-act="lookUp" data-id="${k.slice(1)}" aria-label="ارفعيه" ${i ? '' : 'disabled'}>${ico('M10 16V4M5 9l5-5 5 5')}</button><button type="button" data-act="lookDown" data-id="${k.slice(1)}" aria-label="نزّليه" ${i < o.length - 1 ? '' : 'disabled'}>${ico('M10 4v12M5 11l5 5 5-5')}</button></div>`; })(D().v.order) : lookField(lookItem(k));
// قائمة الدوال: جنب مكان الكتابة، وتنضاف مكان المؤشر
const wordMenu = one => `<div class="fmt words">${RM('words', 'كلمات تتبدّل بنفسها', 'الدوال ▾', WORDS.slice(0, one ? 1 : 9).map(([w, n]) => `<button type="button" data-act="putWord" data-id="${w}">${n}</button>`).join(''))}</div>`;
function putWord(w) { const a = document.activeElement; if (!a?.dataset?.lk && !letterBusy?.isConnected) return;
  let pre, post; // مسافة بينها وبين الكلام
  if (a.dataset?.lk) { pre = a.value[a.selectionStart - 1]; post = a.value[a.selectionEnd]; } else { const s = letterBusy.getRootNode().getSelection?.() || getSelection(), n = s.focusNode; if (n?.nodeType === 3) { pre = n.data[s.focusOffset - 1]; post = n.data[s.focusOffset]; } else pre = letterBusy.innerText.slice(-1); }
  document.execCommand('insertText', false, `${pre && /\S/.test(pre) ? ' ' : ''}{${w}}${post && /[\p{L}\p{N}]/u.test(post) ? ' ' : ''}`);
}
function toolOpen(k, spot) {
  const b = $('#tool'), fd = lookItem(k), typed = fd && isWords(fd[2]) && !['find', 'headName'].includes(k); if (!b) return;
  const keys = [...new Set([...(fd && !typed ? [k] : []), ...tieOf(k).flatMap(x => x === '@' ? tones() : x)])], part = partOf(keys.find(x => lookItem(x)) || k);
  const chips = typed && tab() === 'letter' && !/^(from|no)$/.test(k) ? wordMenu(part[0] === 'hello') : '';
  if (!keys.length && !chips && !(part && part[3] && ['from', 'subject', 'pre'].includes(k))) return toolShut();
  const inks = keys.filter(x => lookItem(x)?.[2] === 'color'), rest = keys.filter(x => !inks.includes(x)), note = k === 'page' || k === 'bg' ? '' : PARTNOTE[part?.[0]]?.() || (/^(subject|from|pre|btnText|headName)$/.test(k) || part?.[0] === 'extra' ? part[3] : '');
  tool = { k, spot, keys: keys.filter(x => x[0] !== '#').concat(typed ? k : []) };
  b.innerHTML = `<div class="row between"><b>${TOOLNAME[k] || part?.[1] || ''}</b><button type="button" class="quiet" data-act="toolShut" aria-label="إغلاق">✕</button></div><div class="form">${note ? `<p class="tag">${note}</p>` : ''}${chips}${rest.map(toolRow).join('')}${inks.length ? `<div class="inks">${inks.map(toolRow).join('')}</div><p class="tag" id="lookInk" role="status"></p>` : ''}${tool.keys.length ? '<button type="button" class="quiet" data-act="toolBase">رجّعيه للأصل</button>' : ''}</div>`;
  toolPlace(); lookIssues(); lookInk();
}
// اللي ما له مكان في المعاينة الآن: مخفي، أو فاضي، أو إعداد ما ينشاف
function toolRest() {
  const d = D(), t = tab(), root = t === 'look' ? main.querySelector('.look iframe')?.contentDocument : main.querySelector('.paper')?.shadowRoot, b = $('#tool'); if (!root) return;
  const seen = new Set(t === 'look' ? ['title', 'front', 'page', 'body', 'meta', 'foot'].filter(k => !d.page ? !/body|meta/.test(k) : d.page === 'about' ? /page|foot/.test(k) : k !== 'front') : ['page']);
  root.querySelectorAll('[data-k]').forEach(e => { if (e.getClientRects().length) seen.add(e.dataset.k); });
  const near = new Set([...seen].flatMap(k => [k, ...tieOf(k)])), list = d.parts.filter(p => PAGEPARTS[t](d.page).includes(p[0])).map(p => [p, p[2].filter(x => x[2] !== 'color' && !near.has(x[0]) && !(d.page === 'hello' && x[0] === 'why'))]).filter(x => x[1].length);
  tool = { k: '', rest: true, keys: [] };
  b.innerHTML = `<div class="row between"><b>اللي ما يبان في المعاينة</b><button type="button" class="quiet" data-act="toolShut" aria-label="إغلاق">✕</button></div><div class="form">${list.map(([p, l]) => `<h3>${p[1]}</h3>${p[3] ? `<p class="tag">${p[3]}</p>` : ''}${l.map(lookField).join('')}`).join('') || '<p class="tag">كل شي في هذه الصفحة باين، اضغطي عليه وعدّليه.</p>'}<h3>النسخة السابقة</h3><p class="tag">إذا ما عجبكم آخر تعديل، ترجعون للشكل اللي قبله.</p><button type="button" data-act="lookBack">افتحي النسخة السابقة</button></div>`;
  toolPlace(); lookIssues();
}
function toolPlace() { // جنب المكان المضغوط بدون ما تغطيه. وبالجوال من تحت
  const b = $('#tool'), g = main.querySelector('.glass'), s = tool?.spot; b.hidden = false; b.style.cssText = ''; b.scrollTop = 0; if (matchMedia('(max-width:900px)').matches) return;
  const W = g.clientWidth, H = g.clientHeight, w = b.offsetWidth; if (!s) { b.style.cssText = 'left:12px;top:12px'; return; }
  const h = Math.min(b.offsetHeight, H - 24), down = s.bottom + 12 + h <= H, up = s.top - 12 - h >= 0;
  const x = down || up ? (s.left + s.right) / 2 - w / 2 : s.left - w - 16 >= 0 ? s.left - w - 16 : s.right + 16, y = down ? s.bottom + 12 : up ? s.top - 12 - h : H - h - 12;
  b.style.left = Math.max(12, Math.min(W - w - 12, x)) + 'px'; b.style.top = Math.max(12, Math.min(H - h - 12, y)) + 'px';
}
function toolBase() { const d = D(), base = d.clean(), { k, spot, keys } = tool; keys.forEach(x => { d.v[x] = base[x]; }); d.sure = false; lookKeep(); lookFrame(); toolOpen(k, spot); }
const lookSet = (k, v) => { const d = D(); d.v[k] = v; d.sure = false; lookKeep(); };
function lookDraw() {
  const d = D(), letter = tab() === 'letter'; tool = null; letterBusy = null;
  if (innerWidth < 760) d.phone = true;
  main.innerHTML = `<div class="look" data-desk="${tab()}"><div class="stage"><div class="lookbar"><select id="lookPage" aria-label="المعروض في المعاينة"></select><div class="row"><button data-act="lookPhone" aria-pressed="${d.phone}">جوال</button><button data-act="lookNight" aria-pressed="${d.night}">غامق</button><button data-act="toolRest">اللي ما يبان هنا</button>${letter ? '<button data-act="lookMe">جرّبيها على إيميلي</button>' : ''}</div>
    <div class="row end"><span role="status" id="lookSay" class="tag"></span><button class="quiet" data-act="lookUndo">تجاهلي</button><button class="main" data-act="lookSave">${d.go}</button></div></div>
    <p class="tag">${d.tip}</p>
    ${letter ? `<div id="letterTop">${[['from', 'المرسل'], ['subject', 'العنوان، بعد اسم العدد'], ['pre', 'سطر المعاينة'], ['noName', 'بديل الاسم']].map(([k, n]) => `<div class="fld"><label for="lk-${k}">${n}</label>${k === 'subject' || k === 'pre' ? wordMenu() : ''}<input id="lk-${k}" data-lk="${k}" type="text" value="${esc(d.v[k])}" autocomplete="off"></div>`).join('')}<small id="letterSay"></small></div>` : ''}
    <div class="glass">${letter ? '<div class="paper"></div>' : '<iframe title="معاينة المدونة" src="/blog?preview"></iframe>'}<div id="tool" role="dialog" aria-label="تعديل" hidden></div></div></div></div>`;
  lookIssues(); lookBar(); lookFit(); new ResizeObserver(lookFit).observe(main.querySelector('.glass')); if (letter) letterDraw();
}
function lookIssues() {
  const d = D(); if (!d.v || !main.querySelector('.stage')) return;
  const l = blogged(), o = a => `<option value="${esc(a.id)}">${esc(a.title)}</option>`, pin = $('#lk-pin'), page = $('#lookPage');
  if (pin) { pin.innerHTML = '<option value="">آخر عدد دائمًا</option>' + l.map(o).join(''); pin.value = d.v.pin; }
  page.innerHTML = (tab() === 'letter' ? '<option value="">رسالة آخر عدد</option><option value="hello">الرسالة الترحيبية</option>' : '<option value="">الصفحة الرئيسية</option><option value="about">سيرة المِحبرة</option>') + l.map(a => `<option value="${esc(a.id)}">عدد: ${esc(a.title)}</option>`).join(''); page.value = d.page;
}
function lookBar() {
  const s = $('#lookSay'); if (!s) return; const d = D(), x = lookDirty(d);
  s.textContent = x ? 'فيه تعديلات جديدة' : d.saved; main.querySelector('[data-act=lookSave]').disabled = !x || readOnly; main.querySelector('[data-act=lookUndo]').hidden = !x;
}
function lookFit() { // شاشة كمبيوتر كاملة تتصغّر لين تدخل في المكان
  const g = main.querySelector('.glass'), f = g?.firstElementChild, d = D(); if (!f || !g.clientWidth) return;
  const w = d.phone ? 390 : tab() === 'letter' ? 820 : 1280, k = lookScale = Math.min(1, g.clientWidth / w); f.style.cssText = `width:${w}px;height:${g.clientHeight / k}px;scale:${k};left:${(g.clientWidth - w * k) / 2}px`;
}
// كلام ما ينقرأ على خلفيته: ننبّه قبل النشر
function lookInk() {
  const p = $('#lookInk'); if (!p) return;
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const far = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); }, L = D().v;
  const pairs = tab() === 'letter' ? [['d', 'الفاتح'], ['n', 'الغامق']].flatMap(([c, n]) => [[2, 1, 'الكلام'], [3, 1, 'العناوين'], [4, 1, 'الكلام الخفيف'], [7, 6, 'كلام الزر']].map(([x, y, t]) => [`${t} في ${n}`, L[c + x], L[c + y]])) : [['كلام الواجهة', L.cream, L.c1], ['كلام الواجهة', L.cream, L.c3], ['الكلام في الفاتح', L.dayInk, L.dayBg], ['العناوين في الفاتح', L.dayRed, L.dayBg], ['الكلام في الغامق', L.nightInk, L.nightBg], ['العناوين في الغامق', L.nightRed, L.nightBg]];
  const bad = pairs.filter(x => far(x[1], x[2]) < 4.5).map(x => x[0]);
  p.textContent = bad.length ? `انتبهي: ${[...new Set(bad)].join('، ')} قريب من لون خلفيته، وممكن ما ينقرأ.` : 'كل الكلام واضح على خلفيته.';
}
function lookEdit(e) {
  const d = D(), k = e.dataset.lk, v = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value;
  if (k.endsWith('Url') && v && !/^https:\/\/[^\s"'<>]+$/.test(v)) { e.setCustomValidity('الرابط يبدأ بـ https://'); return e.reportValidity(); }
  e.setCustomValidity(''); d.v[k] = v; if (e.type === 'range') e.nextElementSibling.textContent = ar(v);
  d.sure = false; lookKeep(); lookInk(); lookFrame();
}
function lookMove(k, by) { const d = D(), o = d.v.order, i = o.indexOf(k); [o[i], o[i + by]] = [o[i + by], o[i]]; d.sure = false; lookKeep(); lookFrame(); if (tool?.k) toolOpen(tool.k, tool.spot); }
async function lookSave() {
  const d = D(), t = tab(), json = JSON.stringify(d.v);
  let old; try { old = await db.get(d.doc); } catch { return toast('ما انحفظ. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
  if ((old?.at || 0) > d.at && !d.sure) { d.sure = true; return toast(`${pal()} حفظت تعديلات بعد ما فتحتِ الصفحة. إذا ضغطتِ مرة ثانية يغلب تعديلك تعديلها.`); }
  sync('يُحفظ…');
  try {
    if (old?.json) await db.doc(d.doc + '-prev').set({ pub: false, json: old.json, at: Date.now() });
    const at = Date.now(), notes = t === 'letter' ? { notes: JSON.stringify({ on: d.v.helloOn, hello: mailHello(d.v) }) } : {};
    await db.doc(d.doc).set({ pub: true, json, ...notes, at, by: uid });
    d.at = at; d.was = json; d.sure = false; if (tab() === t) lookKeep(); else if (!lookDirty(d)) ls.set(t, ''); sync(''); toast(d.done);
  } catch { sync(''); toast('ما انحفظ. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
}
async function lookBack() {
  const d = D(); let x; try { x = await db.get(d.doc + '-prev'); } catch { return toast('ما قدرنا نفتحها. تأكدي من الإنترنت.'); }
  if (!x?.json) return toast('ما فيه نسخة سابقة بعد');
  d.v = d.clean(JSON.parse(x.json)); lookDraw(); lookKeep(); toast('هذي النسخة السابقة. احفظيها إذا تبينها ترجع.');
}
const tried = r => toast(r.ok ? `وصلت إلى ${r.to}` : r.err === 'full' ? 'انتهى حد جيميل اليوم. جرّبي بكرة.' : 'انقطع الاتصال وما تأكدنا. شوفي بريدك قبل ما تعيدين.');
async function lookNote() {
  if (!mail) return toast('الإرسال يشتغل من الموقع المنشور');
  toast('نرسلها لك…'); let r; try { r = await mail.call('note', { m: mailHello(D().v), name: myName() }); } catch { r = {}; } tried(r);
}
async function lookMe() { // اللي في المعاينة، لإيميل الكاتبة فقط
  const d = D(); if (d.page === 'hello') return lookNote();
  const a = blogged().find(x => x.id === d.page) || blogged()[0]; if (!a) return toast('انشروا عدد في المدونة أول');
  if (!mail) return toast('الإرسال يشتغل من الموقع المنشور');
  toast('نرسلها لك…'); let r; try { r = await mail.call('test', { ...await mailBuild(await withBig(a), 'https://shathrat101.web.app', d.v), name: myName() }); } catch { r = {}; } tried(r);
}
addEventListener('message', e => {
  const fr = main.querySelector('.look iframe'); if (!fr || e.source !== fr.contentWindow || e.origin !== location.origin) return;
  if (e.data?.ready) return lookFrame({ go: D().page });
  if (e.data?.set && isWords(lookItem(e.data.set)?.[2]) && typeof e.data.v === 'string') lookSet(e.data.set, e.data.v);
  if (e.data?.typed) lookFrame();
  if (e.data?.edit) { const k = lookScale, l = fr.offsetLeft, s = e.data.spot || {}; toolOpen(e.data.edit, { left: l + s.left * k, right: l + s.right * k, top: s.top * k, bottom: s.bottom * k }); }
});

// ---------- الأرشيف ----------
const ATYPES = { essay: 'مقال', issue: 'عدد', athar: 'أثر', jathwa: 'جِذوة', wamda: 'ومضة', mazeed: 'مَزيد الجُمعة', post: 'هايلايت' };
const BLOGGED = new Set(['essay', 'issue']); // اللي ينعرض في المدونة العامة
let arcOn = '', reading = '', arcType = '', arcFind = '';
function openArchive() {
  if (arcOn || !db) return;
  arcOn = 'wait';
  db.get('shots/mail').then(d => { noName = mailClean(JSON.parse(d?.json || '{}')).noName; }).catch(() => {});
  db.collection('archive').onSnapshot(s => {
    S.archive = new Map(s.docs.map(d => [d.id, d.data()]));
    if (!s.metadata.fromCache || s.docs.length) arcOn = 'on';
    if (['archive', 'publish', 'stats', 'people', 'home', 'write', 'images'].includes(tab())) draw(); if (DESKS.includes(tab())) { lookIssues(); if (tab() === 'letter') lookFrame(); }
  }, () => { arcOn = 'bad'; if (tab() === 'archive') draw(); });
}
// القديم المحفوظ + أعداد الموقع اللي انعلّم إنها نزلت
const mainText = c => c.type === 'post' ? postOf(c).map(q => q.t || q.b).find(v => v.trim()) || '' : (c.type === 'athar' || c.type === 'mazeed') && c.quote?.trim() || c.body || '';
const savedCards = () => all('cards').filter(c => (FOUR.includes(c.type) || c.type === 'post') && !c.issue?.startsWith('arc-') && savedOf(c) && filled({ id: c.id, kind: c.type })).map(c => ({ id: 'card:' + c.id, card: c.id, type: c.type, title: KINDS[c.type].name, sub: mainText(c).replace(/\*/g, ''), html: cardText({ id: c.id, kind: c.type }), date: savedOf(c), at: c.at, pen: penOf(c.savedBy || c.by) }));
// الفقرة القديمة إذا انعادت بالقالب وانحفظت، تطلع بشكلها الجديد مكان القديم
const arcCard = a => { const c = FOUR.includes(a.type) && get('cards', `arc-${a.id}~${a.type}`); return c && c.saved && !c.gone ? { ...a, card: c.id, sub: mainText(c).replace(/\*/g, '') || a.sub, at: Math.max(a.at || 0, c.at || 0) } : a; };
const arcShot = a => { const n = (a.pics || []).find(k => !a.social?.includes(k)); return n == null ? '' : `${a.id}~${n}`; };
const plainLines = h => richPlain(richClean((h || '').replace(/⟦\d+⟧/g, ''))).split('\n').map(l => l.trim()).filter(Boolean);
/** خانات القالب من الفقرة القديمة */
function arcSeed(a) {
  const l = plainLines(a.html), s = (a.sub || '').trim(), same = x => bare(x).replace(/\s+/g, ' ').trim() === bare(s).replace(/\s+/g, ' ').trim();
  if (a.type === 'wamda') return { body: l.join('\n') || s, pen: a.pen || '' };
  if (a.type === 'jathwa') { const n = s.lastIndexOf('،'); return { body: l.join('\n'), book: n > 0 ? s.slice(0, n).trim() : s, author: n > 0 ? s.slice(n + 1).trim() : '' }; }
  const i = s ? l.findIndex(same) : -1, pre = i > 0 ? l.slice(0, i) : [], rest = i < 0 ? l : l.slice(i + 1), out = { quote: s };
  if (a.type === 'mazeed') { if (rest.length > 1 && /^اللهم/.test(bare(rest.at(-1)))) out.dua = rest.pop(); out.body = [...pre, ...rest].join('\n'); return out; }
  if (rest.length > 1 && rest.at(-1).length < 80 && /^(المصدر|تفسير|رواه|صحيح)/.test(bare(rest.at(-1)))) out.source = rest.pop();
  return { ...out, intro: pre.join('\n'), body: rest.join('\n') };
}
function soloOpen(iss, list, name, back) { flushAll(); const was = solo?.was ?? cur; cur = iss; solo = { was, list, name, back, id: list[0].id }; pick = list[0].id; postPg = 0; location.hash = 'images'; }
const cardOpen = (id, back = 'archive') => { const c = get('cards', id); soloOpen(c.issue, [{ id, kind: c.type, name: KINDS[c.type].name }], KINDS[c.type].name, back); };
async function arcEdit(id) {
  const a = get('archive', id), iss = 'arc-' + id; if (readOnly) return;
  if (FOUR.includes(a.type)) {
    const k = `${iss}~${a.type}`, seed = arcSeed(a); if (!get('cards', k)) edit('cards', k, { issue: iss, type: a.type, ...seed });
    soloOpen(iss, [{ id: k, kind: a.type, name: KINDS[a.type].name }], KINDS[a.type].name, 'archive');
    return seed.body ? 0 : toast('كلامها مو محفوظ مع الصورة القديمة. اكتبيه مرة وحدة ويبقى');
  }
  const s = arcShot(a); if (s && !shotCache[s]) { sync('نفتح الصورة…'); try { shotCache[s] = safeImg((await db.get('shots/' + s))?.src); } catch {} sync(''); }
  soloOpen(iss, [{ id: `${iss}~mag`, kind: 'mag', name: KINDS.mag.name }, { id: `${iss}~text`, kind: 'essay', name: 'صور النص' }], a.title || ATYPES[a.type], 'archive');
}
// تعديل نص المقال القديم في مكانه. الصور اللي داخله تبقى مكانها
let arcEd = null;
const arcTake = () => { const b = $('#arcBody').cloneNode(true); b.querySelectorAll('img[data-shot]').forEach(i => i.replaceWith(`⟦${i.dataset.shot.split('~').pop()}⟧`)); Object.assign(arcEd, { title: $('#arcTitle').value, sub: $('#arcSub').value, html: richClean(b.innerHTML) }); };
function arcWrite(id) {
  const a = get('archive', id); if (a.type === 'issue') { open(id.slice(1, id.lastIndexOf('-'))); location.hash = 'write'; return; }
  if (arcEd?.id !== id) arcEd = { id, at: a.at, title: a.title || '', sub: a.sub || '', html: richClean(a.html || '') }; arcEd.on = true; draw(true); $('#arcBody').focus({ preventScroll: true });
}
function arcKeep() {
  arcTake(); const { id, at, title, sub, html } = arcEd, a = get('archive', id); if (!title.trim()) return toast('اكتبي العنوان');
  if ((a.at || 0) !== (at || 0) && !arcEd.sure) { arcEd.sure = true; return toast(`${pal()} عدّلت عليه بعد ما فتحتيه. إذا ضغطتِ مرة ثانية يغلب تعديلك تعديلها.`); }
  const was = { title: a.title || '', sub: a.sub || '', html: a.html || '' }; edit('archive', id, { title: title.trim(), sub: sub.trim(), html }); arcEd = null; draw(true);
  toast(a.pub ? 'انحفظ، وتحدّث في المدونة' : 'انحفظ', () => { edit('archive', id, was); draw(true); });
}
const inText = h => h.replace(/⟦(\d+)⟧/g, (_, n) => `<img data-shot="${esc(reading)}~${n}" alt="صورة من العدد">`);
const arcForm = a => `<div class="wrap read editing"><div class="row"><button class="main" data-act="arcKeep">${a.pub ? 'احفظي وحدّثي المدونة' : 'احفظي التعديل'}</button><button data-act="arcQuit">إلغاء</button></div><label>العنوان<input id="arcTitle" value="${esc(arcEd.title)}" autocomplete="off"></label><label>سطر تحت العنوان<textarea id="arcSub" rows="2">${esc(arcEd.sub)}</textarea></label><div class="body" id="arcBody" contenteditable="true" role="textbox" aria-multiline="true" aria-label="النص">${inText(arcEd.html)}</div></div>`;
// المصغّرات تنرسم من القالب نفسه، وحدة وحدة ولما توصلينها فقط
const cardPics = {}; let cardLine = Promise.resolve(), cardSee = null;
const cardKey = id => { const c = get('cards', id), k = { id, kind: c?.type }; return [id, c?.at, get('cards', designId(k))?.at, get('cards', `tpl~design~${c?.type}`)?.at].join('|'); };
const cardImg = id => { const p = cardPics[id], ok = p?.[0] === cardKey(id); return `<img data-card="${esc(id)}" ${ok ? `src="${p[1]}"` : ''} alt="">`; };
function loadCards() {
  cardSee?.disconnect(); cardSee = new IntersectionObserver(l => l.filter(x => x.isIntersecting).forEach(({ target: e }) => { cardSee.unobserve(e); cardLine = cardLine.then(async () => {
    const id = e.dataset.card, key = cardKey(id); if (!e.isConnected) return;
    if (cardPics[id]?.[0] !== key) { const s = (await pagesOf({ id, kind: get('cards', id).type }, '4x5', 0, true))[0].pages[0], k = document.createElement('canvas'); k.width = 360; k.height = 450; k.getContext('2d').drawImage(s, 0, 0, 360, 450); cardPics[id] = [key, k.toDataURL('image/jpeg', .85)]; }
    e.src = cardPics[id][1];
  }).catch(() => {}); }), { rootMargin: '300px' });
  main.querySelectorAll('img[data-card]:not([src])').forEach(e => cardSee.observe(e));
}
const past = () => [...all('archive').map(arcCard), ...savedCards(), ...issues().filter(i => (Object.entries(i.pub || {}).some(([k, v]) => v && k.startsWith('issue_')) || all('sheets').some(s => s.issue === i.id && Object.values(s.pub || {}).some(Boolean))) && !all('archive').some(a => a.id === 'n' + i.id || a.id.startsWith(`n${i.id}-`))).map(i => ({ id: 'issue:' + i.id, type: 'issue', title: i.topic || 'عدد بلا عنوان', sub: opener(i), date: i.date, at: i.at }))]
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.type === 'essay' ? -1 : 1));
const fullDay = d => hijri(d);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
const safeImg = u => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
function archiveView() {
  const a = reading && get('archive', reading);
  if (a && !a.gone && arcEd?.on && arcEd.id === a.id) return arcForm(a);
  if (a && !a.gone) return `<div class="wrap read"><div class="row"><button data-act="arcBack">رجوع للأرشيف</button></div>
    <p class="tag">${esc(ATYPES[a.type] || '')}، ${esc(fullDay(a.date))}${a.pen ? `، ${esc(a.pen)}` : ''}</p><h1>${esc(a.title)}</h1>${a.sub ? `<p class="sub">${esc(a.sub)}</p>` : ''}
    <div class="row">${readOnly ? '' : `<button class="main" data-act="arcEdit" data-id="${esc(a.id)}">${FOUR.includes(a.type) ? 'عدّليها بالقالب' : 'الغلاف والصور بأي مقاس'}</button>${a.type === 'essay' || a.type === 'issue' && a.by === uid && get('issues', a.id.slice(1, a.id.lastIndexOf('-'))) ? `<button data-act="arcWrite" data-id="${esc(a.id)}">عدّلي النص</button>` : ''}`}<button data-act="arcCopy" data-id="${esc(a.id)}">انسخي النص بالتنسيق</button>${safeUrl(a.url) ? `<a class="btn" href="${safeUrl(a.url)}" target="_blank" rel="noopener">افتحيه في كتابة</a>` : ''}</div>
    ${!BLOGGED.has(a.type) ? '' : `<div class="row pubbed"><span>${a.pub ? 'منشور في المدونة العامة، والكل يقدر يقرأه.' : 'مو منشور في المدونة. ما يشوفه إلا أنتما.'}</span><button ${a.pub ? '' : 'class="main"'} data-act="arcPub" data-id="${esc(a.id)}">${a.pub ? 'أخفيه من المدونة' : 'انشريه في المدونة'}</button>${a.pub ? `<a class="btn" href="/blog/${esc(a.id)}" target="_blank">شوفيه في المدونة</a>` : ''}</div>`}
    <div class="body">${richLinks(richClean(a.html || '')).replace(/⟦(\d+)⟧/g, (_, n) => `<img data-shot="${esc(a.id)}~${n}" alt="صورة من العدد">`)}</div>
    ${a.pics?.length ? `<h2 class="sec">صور العدد</h2><div class="pics">${a.pics.map(n => `<figure><img data-shot="${esc(a.id)}~${+n}" alt="صورة العدد"><button data-act="arcSave" data-id="${esc(a.id)}~${+n}">حفظ الصورة</button></figure>`).join('')}</div>` : ''}
    <div class="row margin"><button class="quiet" data-act="arcDel" data-id="${esc(a.id)}">حذف من الأرشيف</button></div></div>`;
  const every = past(), q = bare(arcFind.trim()), l = every.filter(x => (!arcType || x.type === arcType) && (!q || bare([x.title, x.sub, x.pen, x.html].join(' ')).includes(q)));
  const types = Object.keys(ATYPES).filter(t => every.some(x => x.type === t));
  return `<div class="wrap">
    
    <div class="row"><input id="arcFind" type="search" data-loose placeholder="ابحثي في العناوين والنصوص" aria-label="بحث في الأرشيف" autocomplete="off"></div>
    <div class="kinds arcKinds"><button data-act="arcType" data-id="" aria-pressed="${!arcType}">الكل <small>${ar(every.length)}</small></button>${types.map(t => `<button data-act="arcType" data-id="${t}" aria-pressed="${arcType === t}">${ATYPES[t]} <small>${ar(every.filter(x => x.type === t).length)}</small></button>`).join('')}</div>
    ${arcOn === 'wait' ? '<p class="tag">نفتح الأرشيف…</p>' : arcOn === 'bad' ? '<p class="tag">ما قدرنا نفتح الأرشيف. حدّثي الصفحة.</p>' : l.length ? '' : `<p>${every.length ? 'ما لقينا شي بهذا البحث.' : 'الأرشيف فاضي. أضيفي أول عدد من تحت.'}</p>`}
    <div class="shelf">${l.map(x => `<button class="past" data-act="arcOpen" data-id="${esc(x.id)}">${BLOGGED.has(x.type) ? '<span class="cover">' : ''}${x.card ? cardImg(x.card) : safeImg(x.thumb) ? `<img src="${safeImg(x.thumb)}" alt="" loading="lazy">` : `<span class="nopic">${BLOGGED.has(x.type) ? 'ش' : esc(x.title)}</span>`}${BLOGGED.has(x.type) ? `<span class="mast" aria-hidden="true"><span class="nm">شَذرات المِحبرة</span><span class="ln"><span class="tt${(x.title || '').length > 18 ? ' long' : ''}">${esc(x.title || '')}</span><span class="mo">${esc(fullDay(x.date))}</span></span></span></span>` : ''}<span class="tag">${ATYPES[x.type] || ''}، ${esc(nice(x.date))}${x.id.startsWith('issue:') || x.pub || !BLOGGED.has(x.type) ? '' : '، مو منشور'}</span><b>${esc(x.title)}</b>${x.sub ? `<span class="tag two">${esc(x.sub)}</span>` : ''}</button>`).join('')}</div>
    <details class="margin"><summary>إضافة عدد قديم</summary><form class="newidea" data-form="past"><input id="pTitle" data-loose placeholder="العنوان" aria-label="العنوان"><select id="pType" aria-label="النوع">${Object.entries(ATYPES).filter(([t]) => t !== 'issue' && t !== 'post').map(([t, n]) => `<option value="${t}">${n}</option>`).join('')}</select>${dateBox('pDate', today())}<input id="pUrl" data-loose placeholder="رابط المقال (اختياري)" aria-label="رابط المقال" dir="ltr"><textarea id="pText" data-loose rows="4" placeholder="النص (اختياري)" aria-label="النص"></textarea><label>الصور<input id="pPics" type="file" accept="image/*" multiple></label><button class="main">أضيفيه للأرشيف</button></form></details>
    <details class="margin"><summary>نسخة احتياطية</summary><div class="newidea"><p>ملف واحد فيه نصوصكم وأعدادكم وأفكاركم وصورها، تحفظينه عندك. ما يدخل فيه نص ${pal()} قبل ما تنهيه، ولا إيميلات المشتركين.</p><button data-act="backup">نزّلي النسخة</button>${ls.get('backup') ? `<p class="tag">آخر نسخة من هذا الجهاز: ${esc(nice(ls.get('backup')))}</p>` : ''}</div></details></div>`;
}
const shotCache = {};
function loadShots() {
  main.querySelectorAll('img[data-shot]:not([src])').forEach(async e => {
    const id = e.dataset.shot; if (e.dataset.busy) return; e.dataset.busy = 1;
    try { shotCache[id] ||= safeImg((await db.get('shots/' + id))?.src); } catch {}
    if (shotCache[id]) e.src = shotCache[id]; else e.alt = 'ما تحمّلت الصورة';
  });
}
async function shrink(file, max, q, clear) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d'); if (!clear) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(b, 0, 0, c.width, c.height);
  return clear ? c.toDataURL('image/webp', q) : c.toDataURL('image/jpeg', q); // الشفافة تبقى شفافة
}
// الصور تتغير صلاحيتها مع العدد: تنفتح قبله، وتنقفل بعده
const shotIds = a => [...new Set([...(a.pics || []).filter(n => !a.social?.includes(n)), ...[...(a.html || '').matchAll(/⟦(\d+)⟧/g)].map(m => +m[1]), ...(a.og ? ['og'] : [])])].map(n => `shots/${a.id}~${n}`);
async function setPub(id, on) {
  const a = get('archive', id), pics = () => Promise.all(shotIds(a).map(p => db.doc(p).update({ pub: on })));
  sync('يُحفظ…');
  try { if (on) await pics(); await db.doc('archive/' + id).update({ pub: on, at: Date.now() }); if (!on) await pics(); }
  catch { toast('ما تغيّر النشر. تأكدي من الإنترنت وجرّبي مرة ثانية.'); return false; }
  finally { sync(''); }
  S.archive.set(id, { ...a, pub: on }); draw(true); toast(on ? 'انتشر في المدونة' : 'انخفى من المدونة');
  if (!on && mail) { let r; try { r = await mail.call('unplan', { id }); } catch { r = {}; } if (!r.ok) toast('انخفى من المدونة، بس ما تأكدنا من جدولة رسالته. شوفيها من صفحة النشر.'); mailAt = 0; } // المخفي ما ينرسل
  return true;
}
// صورة غلاف المجلة تنحفظ مع العدد، بحجم يكفي للنشر وما يتعدّى حد القاعدة
async function setPhoto(file) {
  const id = ownMag(); sync('نجهّز الصورة…');
  try {
    let max = 2000, src = await shrink(file, max, .86); // تطلع حادّة في شاشات الجوال
    while (src.length > 880000 && max > 700) src = await shrink(file, max -= 200, .82);
    edit('cards', id, { photo: src, pos: 50 }); draw(true);
  } catch { sync(''); toast('ما قدرنا نفتح الصورة. جرّبي صورة JPG أو PNG.'); }
}
async function magThumb() {
  const c = dataOf({ kind: 'mag', id: ownMag() }), src = c.photo; if (!src) return '';
  const { img } = await withPhoto({ photo: src }), k = document.createElement('canvas'); k.width = 480; k.height = 600;
  fillPhoto(k.getContext('2d'), img, 480, 600, c.pos ?? 50); return k.toDataURL('image/jpeg', .78);
}
// خارج البريد ما نعرف القارئ، فالدوال تتبدّل قبل ما ينتشر النص أو ينتسخ
const wordsOff = (t, s, safe) => fillWords(t, { title: (s?.title || issue()?.topic || '').trim(), pen: penOf(s?.by), date: s?.by ? dateBy(s.by, s.issue || cur) : ownDate(), html: htmlOf(s) }, noName, safe);
const ownVerse = () => { const i = issue(), o = opener(i); return [o, o && i.poet].filter(Boolean).join('\n'); };
// العدد المنشور من قبل يبقى بيته مكانه لين تغيّرينه بنفسك
const ownTop = () => { const t = get('sheets', mine())?.top, a = get('archive', ownId()); return (t ?? (a?.pub ? a.sub : '') ?? '').trim(); };
const ownPage = () => { return { type: 'issue', title: ownTitle(), sub: ownTop(), date: ownDate(), url: '', html: richClean(htmlOf(get('sheets', mine()))), thumb: '', pics: [], pen: penOf(uid), by: uid, pub: true, gone: false, at: Date.now() }; };
// عدد الكاتبة يصير صفحة في المدونة باسمها. صور السوشل ميديا ما تنشر فيها
async function toBlog() {
  const s = get('sheets', mine());
  if (!ownTitle()) return toast('اكتبي عنوان عددك أول');
  if (!s?.done || !s.text) return toast('أنهي نصّك أول');
  sync('ننشر عددك…');
  if (arcOn !== 'on') try { const a = await db.get('archive/' + ownId()); if (a) S.archive.set(ownId(), a); } catch { sync(''); return toast('ما قدرنا ننشر عددك. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
  const id = ownId(), out = ownPage(), raw = out.html, { photo, pos } = dataOf({ kind: 'mag', id: ownMag() }), was = get('archive', id)?.pics?.length;
  out.html = wordsOff(raw, s, esc); if (out.html !== raw) out.mail = raw; // الرسالة تاخذ النص بدواله
  try {
    out.thumb = await magThumb(); out.pos = pos ?? 50;
    // صورة الرابط لما ينرسل في الواتس وغيره
    try { const og = await mailHead({ ...out, id, big: photo || '' }, { ...mailClean(), headH: 63, headMins: false }); await db.doc(`shots/${id}~og`).set({ src: og, pub: true }); out.og = true; } catch {}
    // الصورة الأصلية تنحفظ مع العدد، عشان تطلع واضحة في أعلى صفحته وفي رسالته
    if (photo) { await db.doc(`shots/${id}~0`).set({ src: photo, pub: true }); out.pics = [0]; } else if (was) await db.doc(`shots/${id}~0`).update({ pub: false });
    await db.doc('archive/' + id).set(out);
    S.archive.set(id, out);
  } catch { sync(''); return toast('ما قدرنا ننشر عددك. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
  sync(''); draw(true); toast('انتشر عددك في المدونة'); return true;
}
// نسخة احتياطية: صفحة تنقرأ في أي جهاز، وكل البيانات، والصور
async function backup() {
  if (arcOn !== 'on') return toast('الأرشيف لسا ما انفتح. انتظري لحظة وجرّبي.');
  sync('نجمع النسخة…');
  // نفس قاعدة الموقع: مسودة الثانية ما تطلع لك قبل وقتها، لا هنا ولا في الملف
  const mayRead = s => s.by === uid || !!s.done && (!!get('sheets', `${s.issue}~${uid}`)?.done || ls.get('peek:' + s.issue) === '1');
  const data = Object.fromEntries(COLLS.map(c => [c, all(c)])); data.sheets = data.sheets.filter(mayRead); const seen = new Set(data.sheets.map(s => s.id)); data.remarks = data.remarks.filter(r => seen.has(r.sheet)); data.archive = all('archive');
  const jobs = data.archive.flatMap(a => [...new Set([...(a.pics || []), ...[...(a.html || '').matchAll(/⟦(\d+)⟧/g)].map(m => +m[1])])].map(n => [a, n])), files = []; let lost = 0;
  const shotName = (a, n) => `صور/${fname(a.title || 'عدد').slice(0, 50)}-${a.id.slice(-5)}-${+n + 1}.jpg`;
  await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = jobs.shift());) { const [a, n] = j, k = `${a.id}~${n}`; try { const s = shotCache[k] ||= safeImg((await db.get('shots/' + k))?.src); if (!s) throw 0; files.push({ name: shotName(a, n), blob: await (await fetch(s)).blob() }); } catch { lost++; } } }));
  const have = new Set(files.map(x => x.name)), img = (a, n) => have.has(shotName(a, n)) ? `<img src="${esc(shotName(a, n))}" alt="">` : '';
  const one = (t, meta, sub, html) => `<article><h2>${esc(t || 'عدد بلا عنوان')}</h2><p class="m">${esc(meta.filter(Boolean).join('، '))}</p>${sub ? `<p class="s">${esc(sub)}</p>` : ''}${html}</article>`;
  const body = `<h1>نصوصنا</h1>${issues().map(i => one(i.topic, [nice(i.date), i.poet], opener(i), data.sheets.filter(s => s.issue === i.id && s.text).map(s => `<h3>${esc([s.title, penOf(s.by) || 'نصّي'].filter(Boolean).join('، '))}</h3>${richClean(htmlOf(s))}`).join('') + data.cards.filter(c => c.issue === i.id && KINDS[c.type] && FOUR.includes(c.type)).map(c => { const t = KINDS[c.type].fields.map(([k]) => c[k]).filter(Boolean).join('\n'); return t ? `<h3>${KINDS[c.type].name}</h3><p class="s">${esc(t)}</p>` : ''; }).join(''))).join('')}
<h1>الأرشيف والمنشور</h1>${past().filter(a => !/^(issue|card):/.test(a.id)).map(a => one(a.title, [ATYPES[a.type], fullDay(a.date), a.pen], a.sub, richClean(a.html || '').replace(/⟦(\d+)⟧/g, (_, n) => img(a, n)) + (a.pics || []).map(n => img(a, n)).join(''))).join('')}
<h1>الأفكار</h1>${data.ideas.map(i => `<p class="s">${esc([i.topic, i.idea, i.sadr, i.ajz, i.poet].filter(Boolean).join('\n'))}</p>`).join('<hr>')}`;
  const page = `<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>شذرات المحبرة، نسخة ${esc(hijri(today()))}</title><style>body{max-width:760px;margin:auto;padding:24px;font:19px/1.9 Amiri,'Geeza Pro','Traditional Arabic',serif;color:#2b0d10;background:#faf7f0}h1,h2,h3{color:#7a1a22}article{border-top:1px solid #ddd0c4;padding:12px 0 24px}.m{color:#7d6a66}.s{white-space:pre-line}img{max-width:100%;border-radius:8px;margin:8px 0}</style>${body}</html>`;
  files.unshift({ name: 'النصوص.html', blob: new Blob([page], { type: 'text/html' }) }, { name: 'البيانات.json', blob: new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }) });
  await save(`شذرات-نسخة-${hijriFile(today())}.zip`, await zip(files)); sync('');
  if (lost) toast(`نزلت النسخة، وناقصها ${ar(lost)} من الصور. جرّبي مرة ثانية إذا تبينها كاملة.`);
  ls.set('backup', today());
}
async function addPast() {
  const title = $('#pTitle').value.trim(); if (!title) return toast('اكتبي العنوان');
  const id = rid(), files = [...$('#pPics').files], text = $('#pText').value.trim(), pics = []; let thumb = '';
  const d = { type: $('#pType').value, title, date: $('#pDate').value || today(), url: $('#pUrl').value.trim(), html: text ? richFrom(text) : '', first: Date.now() };
  sync('يُحفظ…');
  try {
    for (const [n, f] of files.entries()) { let max = 1800, src = await shrink(f, max, .84); while (src.length > 880000 && max > 700) src = await shrink(f, max -= 200, .8); await db.doc(`shots/${id}~${n}`).set({ src }); if (!n) thumb = await shrink(f, 420, .72); pics.push(n); }
  } catch { return toast('ما قدرنا نحفظ الصورة. جرّبي صورة JPG أو PNG.'); }
  edit('archive', id, { ...d, pics, thumb }); ['pTitle', 'pUrl', 'pText', 'pPics'].forEach(i => { $('#' + i).value = ''; }); draw(true); toast('انضاف للأرشيف');
}

// ---------- من موجودة الآن ----------
let typing;
function presence() {
  const o = peers.filter(p => !p.isMe && p.kind === 'viewer');
  const p = o[0]?.presence, where = Object.hasOwn(TABS, p?.tab || '') && (PLACES.find(x => x[2].includes(p.tab))?.[0] || TABS[p.tab]);
  $('#people').textContent = o.length ? `${penOf(o[0].by)} هنا الآن${where ? '، في ' + where : ''}` : '';
  main.querySelectorAll('[data-who]').forEach(e => {
    const w = o.some(p => p.by === e.dataset.who && p.presence.typing === cur);
    e.textContent = w ? 'تكتب الآن…' : e.dataset.done ? 'نصّها جاهز' : 'مسودة'; e.classList.toggle('on', w || !!e.dataset.done);
  });
}
const tell = p => room?.presence(p).catch(() => {});

// ---------- الأحداث ----------
function newIssue(d = {}) {
  const id = rid();
  edit('issues', id, { topic: '', date: today(), ...d });
  open(id); location.hash = 'write'; draw(true);
  main.querySelector('.topic')?.focus();
}
function open(id) { solo = null; cur = id; draft = null; $('#remark').close(); $('#selbar').hidden = true; pick = ''; postPg = 0; side = 'me'; ls.set('issue', id); }
const drop = (c, id, msg) => { edit(c, id, { gone: true }); draw(true); toast(msg, () => { edit(c, id, { gone: false }); if (c === 'issues') open(id); draw(true); }); };

let delSure = '';
const ACT = {
  freeOpen: () => designOpen(),
  oldsOpen, oldBack: i => oldBack(+i), oldsShut: () => $('#olds').close(), backup,
  new: () => newIssue(),
  done() {
    const s = get('sheets', mine());
    if (s?.done) { edit('sheets', mine(), { done: false }); return toast(`رجع مسودة، وما عاد يظهر ل${pal()}`); }
    if (!s?.text?.trim()) return toast('اكتبي نصّك أول');
    edit('sheets', mine(), { done: true, doneAt: Date.now() }); toast(`انتهى نصّك، وصار يظهر ل${pal()}`, () => { edit('sheets', mine(), { done: false }); draw(); });
  },
  peek() { ls.set('peek:' + cur, '1'); },
  start: k => edit('issues', cur, { kind: k }),
  copySheet(id) { const s = get('sheets', id); if (!s?.text) return toast('الورقة فاضية'); return copy(richPlain(htmlOf(s)), richClean(htmlOf(s), { out: true })); },
  wide() { ls.set('wide', ls.get('wide') === '1' ? '0' : '1'); draw(true); },
  remNote: () => compose0('note', picked0),
  remEdit: () => compose0('edit', picked0),
  remClose() { draft = null; $('#remark').close(); },
  remOk: id => acceptRemark(id),
  remNo(id) { edit('remarks', id, { state: 'no' }); draw(true); toast('انرفض، ونصّك مثل ما هو', () => { edit('remarks', id, { state: 'open' }); draw(true); }); },
  remDel: id => drop('remarks', id, 'انحذف التعليق'),
  remList: id => main.querySelector(`[data-remarks="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
  remGo(id) {
    const r = get('remarks', id), p = pageOf(r.sheet), x = p && locate(p, r); if (!x) return toast('هذا الكلام تغيّر في النص');
    scrollBy({ top: x.getBoundingClientRect().top - innerHeight / 3, behavior: 'smooth' });
    if (window.Highlight) { CSS.highlights.set('remark-now', new Highlight(x)); setTimeout(() => CSS.highlights.delete('remark-now'), 2500); }
  },
  noteDone: id => edit('notes', id, { done: !get('notes', id).done }),
  noteDel: id => drop('notes', id, 'انحذفت الملاحظة'),
  delIssue() {
    if (allSheets().some(s => s.by !== uid && s.text) && delSure !== cur) { delSure = cur; return toast(`داخل هذا العدد نص ل${pal()}، وبينحذف معه. إذا متأكدة اضغطي الحذف مرة ثانية.`); }
    delSure = ''; drop('issues', cur, 'انحذف العدد');
  },
  postPage: j => { postPg = +j; draw(true); },
  postAdd: id => { const P = postOf(get('cards', id) || {}), p = postAt(picked()) + 1; P.splice(p, 0, { k: 'text' }); postPg = p; postWrite(id, P); },
  postDel: id => { const P = postOf(get('cards', id) || {}), old = P.map(q => ({ ...q })), p = postAt(picked()); P.splice(p, 1); postPg = Math.max(0, p - 1); postWrite(id, P); toast('انحذفت الصفحة', () => { postPg = p; postWrite(id, old); }); },
  postUp: id => postSwap(id, -1), postDown: id => postSwap(id, 1),
  postNoPic: id => { edit('cards', id, { ['i' + postField(picked(), postAt(picked()))]: '' }); draw(true); },
  delCard: id => drop('cards', id, 'انحذفت الشذرة'),
  magClear: id => { edit('cards', id, { photo: '' }); draw(true); },
  ideaDel: id => drop('ideas', id, 'انحذفت الفكرة'),
  extra(t) { const id = `${cur}~${t}~${rid()}`; edit('cards', id, {}); pick = id; postPg = 0; },
  cardSave, weekGo, arcEdit, arcWrite, arcKeep, arcQuit() { arcEd = null; draw(true); },
  arcOpen(id) { if (id.startsWith('card:')) return cardOpen(id.slice(5)); if (id.startsWith('issue:')) { open(id.slice(6)); location.hash = 'write'; } else { reading = id; draw(true); scrollTo(0, 0); } },
  arcBack() { reading = ''; draw(true); scrollTo(0, 0); },
  arcType(t) { arcType = t; },
  arcPub: id => setPub(id, !get('archive', id).pub),
  mailOpen: () => mailOpen(), postPub, postTop, postNight() { post.night = !post.night; return postDraw(); }, mailShut: () => { $('#post').close(); draw(true); }, mailAsk: () => mailGo(true), mailWhen: () => mailGo('when'), mailPlan, mailUnplan, mailBack: () => mailGo(), mailTest: () => mailDo('test'), mailSend: () => mailDo('send'),
  async arcDel(id) { if (get('archive', id).pub && !await setPub(id, false)) return; reading = ''; drop('archive', id, 'انحذف من الأرشيف'); },
  arcCopy(id) { const h = (get('archive', id).html || '').replace(/⟦\d+⟧/g, ''); return copy(richPlain(h), richClean(h, { out: true })); },
  async arcSave(id) { const s = shotCache[id]; if (!s) return; await save(`${fname(get('archive', id.split('~')[0])?.title || 'شذرات')}-${+id.split('~')[1] + 1}.jpg`, await (await fetch(s)).blob()); },
  askKeep(id) { const x = get('suggest', id); edit('ideas', rid(), { topic: '', idea: x.text, sadr: '', ajz: '', poet: '', from: x.name || 'بدون اسم', by: uid, first: Date.now(), love: {} }); edit('suggest', id, { gone: true }); draw(true); toast('احتفظنا بالاقتراح'); },
  repSet(k) { repMode = k || ''; repKey = ''; }, repPdf: () => { const t = document.title; document.title = `تقرير ${keyName(repKey)}`; print(); document.title = t; }, repCsv,
  statFresh: () => statsLoad(true), statAdd: statSave, statNo: () => { statNew = null; }, statDel,
  lookUp: id => lookMove(id, -1), lookDown: id => lookMove(id, 1), lookSave, lookBack, lookMe,
  lookUndo() { D().v = null; ls.set(tab(), ''); lookOpen(); },
  toolShut, toolRest, toolBase, putWord,
  lookPhone() { const d = D(); d.phone = !d.phone; main.querySelector('[data-act=lookPhone]').setAttribute('aria-pressed', d.phone); toolShut(); lookFit(); },
  lookNight() { const d = D(); d.night = !d.night; main.querySelector('[data-act=lookNight]').setAttribute('aria-pressed', d.night); lookFrame(); if (tool?.k === 'page' || tool?.k === 'bg') toolOpen(tool.k, tool.spot); },
  askDrop: id => drop('suggest', id, 'انحذف الاقتراح'),
  love: id => edit('ideas', id, { love: { ...get('ideas', id).love, [uid]: !get('ideas', id).love?.[uid] } }),
  use(id) { const i = get('ideas', id); newIssue({ kind: i.sadr || i.ajz ? 'bayt' : 'topic', idea: i.idea || '', topic: i.topic || '', sadr: i.sadr || '', ajz: i.ajz || '', poet: i.poet || '' }); },
  para, side(id) { side = id; },
  unpub(k) { markMine(k, ''); toast('شلنا علامة النشر'); },
  copyTitle: () => copy(ownTitle()),
  copyCard: () => copy(cardText(picked())),
  async saveOne(k) { const [i, j] = k.split('.').map(Number), s = shots[i], c = s.pages[j]; const it = picked(), post = it.kind === 'post'; await save(shotName(it, s.t, post ? postAt(it) + j : j, post ? 99 : s.pages.length), await blobOf(c), c); },
  saveAll: () => filled(picked()) ? pack([picked()], `${fname(picked().name)}-${hijriFile(shotDay(picked()))}`) : toast('اكتبي النص أول'),
  packAll() { const l = items().filter(filled); return l.length ? pack(l, stamp()) : toast('ما فيه نصوص جاهزة بعد'); },
};
document.addEventListener('click', e => document.querySelectorAll('details.pop[open]').forEach(d => { if (!d.contains(e.target) || e.target.closest('button')) d.open = false; }));
$('#shot button').onclick = () => $('#shot').close();
document.addEventListener('mousedown', e => { if (e.target.closest('#selbar')) e.preventDefault(); });
let selT;
document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(selBar, 160); });
addEventListener('scroll', () => { if (!$('#selbar').hidden) selBar(); }, { passive: true });
$('#remark form').addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); sendRemark(); }); // لا تضيّع التحديد
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.rt) { const m = richRun(b.dataset.rt); if (m) toast(m); return; }
  const { go, act, id, pick: p, issue: i } = b.dataset;
  if (p) { if (p !== pick) postPg = 0; pick = p; }
  if (go) location.hash = go;
  else if (i) { flushAll(); open(i); if (!ISSUE_TABS.includes(tab())) location.hash = 'write'; tell({ issue: i }); draw(true); }
  else if (p) draw(true);
  else if (act) { b.disabled = ['packAll', 'saveAll', 'backup'].includes(act); try { await ACT[act](id); } finally { b.disabled = false; } draw(); lookBar(); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && tool) toolShut(); });
document.addEventListener('mousedown', e => { const f = e.target.closest?.('.words') && e.target.closest('.fld')?.querySelector('input'); if (f && f !== document.activeElement) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }); // الدالة تروح للخانة اللي قائمتها انفتحت
for (const ev of ['click', 'keydown']) document.addEventListener(ev, e => { const c = e.target.closest?.('canvas[data-free]'); if (c && (ev === 'click' || e.key === 'Enter')) designOpen(c.dataset.free); });
document.addEventListener('focusin', e => { if (['lk-from', 'lk-subject', 'lk-pre', 'lk-noName'].includes(e.target.id)) toolShut(); });
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'past') return addPast();
  if (e.target.dataset.form === 'one') return oneAdd();
  if (e.target.dataset.form === 'note') {
    const t = $('#noteText').value.trim(); if (!t) return;
    $('#noteText').value = ''; edit('notes', rid(), { issue: cur, by: uid, text: t, first: Date.now() });
  } else {
    const d = { topic: $('#iTopic').value.trim(), idea: $('#iIdea').value.trim(), sadr: $('#iSadr').value.trim(), ajz: $('#iAjz').value.trim(), poet: $('#iPoet').value.trim() };
    if (!d.topic && !d.idea && !d.sadr && !d.ajz) return toast('اكتبي موضوعًا أو فكرة أو بيتًا');
    e.target.reset(); edit('ideas', rid(), { ...d, by: uid, first: Date.now(), love: { [uid]: true } });
  }
  draw(true);
});
document.addEventListener('input', e => {
  if (e.target.closest?.('.editing')) return arcTake();
  if (e.target.dataset?.lk) return lookEdit(e.target);
  if (e.target.id === 'postName') return postName(e.target.value);
  if (e.target.id === 'statFind') { statFind = e.target.value; return draw(); }
  if (e.target.id === 'arcFind') { arcFind = e.target.value; return draw(); }
  const w = e.target.closest?.('[data-rich]');
  if (w) {
    const html = richClean(w.innerHTML), text = richText(html); w.dataset.raw = html; blank(w); keepOld(w.dataset.rich, text);
    edit('sheets', w.dataset.rich, { html, text, log: workLog(w.dataset.rich, text) }, 500);
    tell({ typing: cur }); clearTimeout(typing); typing = setTimeout(() => tell({ typing: null }), 2500);
    return draw();
  }
  const { c, i, k } = e.target.dataset; if (!k) return;
  edit(c, i, { [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value }, 500);
  draw();
});
document.addEventListener('paste', e => { if (!e.target.closest?.('#arcBody')) return; e.preventDefault(); const h = e.clipboardData.getData('text/html'), c = h && richClean(h, { squash: true }); document.execCommand(c ? 'insertHTML' : 'insertText', false, c || e.clipboardData.getData('text/plain')); });
for (const ev of ['pointerover', 'focusin', 'click']) document.addEventListener(ev, e => { const b = e.target.closest?.('[data-tip]'); if (b) $('#statTip').textContent = b.dataset.tip; });
document.addEventListener('change', e => {
  if (e.target.id === 'repKey') { repKey = e.target.value; return draw(true); }
  if (e.target.id === 'lookPage') { D().page = e.target.value; toolShut(); return lookFrame({ go: D().page }); }
  if (e.target.dataset?.who) return whoName(e.target);
  if (e.target.id === 'oneHi') { oneHi = e.target.checked; return; }
  if (e.target.id === 'statHello') { statNew.hello = e.target.checked; draw(true); return $('#statHello')?.focus(); }
  if (e.target.id === 'statFile') { const f = e.target.files[0]; if (f) f.size > 5e6 ? toast('الملف كبير. اختاري ملف الإيميلات فقط.') : /\.xls$/i.test(f.name) ? toast('هذا ملف Excel قديم. احفظيه بصيغة xlsx أو CSV.') : (/\.xlsx$/i.test(f.name) ? xlsxText(f) : f.text()).then(t => statRead(t, f.name)).catch(() => toast('ما قدرنا نقرأ الملف. جرّبي تحفظينه CSV.')); return; }
  const hj = e.target.closest?.('.hj');
  if (hj) { const q = k => +hj.querySelector(`[data-h=${k}]`).value, i = hj.querySelector('input'); i.value = hijriIso(q('y'), q('m'), q('d')) || i.value; i.dispatchEvent(new Event('input', { bubbles: true })); return fillDates(); }
  if (e.target.id === 'magPic') return e.target.files[0] && setPhoto(e.target.files[0]); if (e.target.id === 'postPic') return e.target.files[0] && postPhoto(e.target.files[0]); if (e.target.dataset?.again != null) return draw(true); if (e.target.id === 'size') { if (picked().kind === 'post') { postSize = e.target.value; ls.set('postSize', postSize); } else { size = e.target.value; ls.set('size', size); } draw(true); } });
addEventListener('hashchange', () => { reading = ''; tell({ tab: tab() }); draw(true); scrollTo(0, 0); });

// ---------- التشغيل ----------
async function boot(hot = {}) {
  draw(true);
  const slow = setTimeout(() => loaded || banner('الاتصال بطيء، لسا نحاول نفتح الدفتر…'), 10000);
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  use('downloads')?.then(d => downloads = d);
  use('mail')?.then(m => { mail = m; if (tab() === 'publish') { mailStatus(); draw(true); } if (tab() === 'stats' || tab() === 'people') { statsLoad(); draw(true); } });
  ls.set('writer', '1'); // زيارات الكاتبتين للمدونة ما تنحسب
  [db, user] = await Promise.all([use('db'), use('user')]);
  uid = (await user?.id()) || 'me'; myPen = await user?.pen?.() || '';
  $('#remark .main').textContent = `أرسليه ل${pal()}`;
  if (await user?.can('data.write') === false) { readOnly = true; }
  let old = {}; try { old = hot.pend || JSON.parse(ls.get('pend') || '{}'); } catch {}
  if (!db) {
    clearTimeout(slow); loaded = true; draw(true);
    return banner('الدفتر غير متاح الآن، فاللي تكتبينه ما ينحفظ. أعيدي فتح الصفحة.');
  }
  const ready = new Set();
  for (const c of COLLS) db.collection(c).onSnapshot(s => {
    S[c] = new Map(s.docs.map(d => [d.id, d.data()]));
    if (!s.metadata.fromCache) ready.add(c);
    if (!loaded && ready.size === COLLS.length) {
      clearTimeout(slow); loaded = true;
      banner(readOnly ? 'صلاحيتك هنا قراءة فقط.' : '');
      // كتابة ما لحقت تنحفظ قبل إغلاق الصفحة
      for (const k in old) { const [cc, id] = k.split('/'); if (S[cc] && old[k].at > (S[cc].get(id)?.at || 0)) edit(cc, id, old[k]); }
    }
    who(); draw();
  }, () => { loaded = true; clearTimeout(slow); sync('انقطع الاتصال', true); banner('انقطع الاتصال بالدفتر. انسخي آخر ما كتبتِ ثم أعيدي فتح الصفحة.'); draw(true); });
  room = await use('room');
  if (room) { tell({ tab: tab(), issue: cur }); room.onPeers(({ peers: p }) => { peers = p; who(); presence(); }, () => { peers = []; presence(); }); }
}
const asked = new Set();
async function who() {
  const ids = [uid, ...COLLS.flatMap(c => all(c).map(d => d.by)), ...peers.map(p => p.by)].filter(i => i && i !== 'me' && !asked.has(i));
  if (!ids.length || !user) return;
  ids.forEach(i => asked.add(i));
  const ps = await user.profiles([...new Set(ids)]);
  for (const i in ps) names[i] = ps[i]?.name || '';
  draw(true);
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ pend }));
hot?.ready ? hot.ready(boot) : boot(hot?.data ?? {});
}
