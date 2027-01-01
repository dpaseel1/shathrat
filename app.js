{
const $ = s => document.querySelector(s), main = $('#main');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ls = { get(k) { try { return localStorage.getItem('shadharat:' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('shadharat:' + k, v); } catch {} } };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const nice = d => hijri(d, true);
const count = t => (t || '').split(/\s+/).filter(Boolean).length;

const COLLS = ['issues', 'sheets', 'cards', 'notes', 'ideas', 'people', 'remarks'];
const S = Object.fromEntries(COLLS.map(c => [c, new Map()]));   // ما وصل من القاعدة
S.archive = new Map(); // يتحمّل أول ما تنفتح صفحته، عشان الموقع يفتح بسرعة
S.suggest = new Map(); // اقتراحات القراء من المدونة
const pend = {};                                                // تعديلات ما انحفظت بعد
const TABS = [['home', 'الرئيسية', 'M3 9l7-6 7 6v8h-5v-5H8v5H3z'], ['write', 'الكتابة', 'M4 16l1-4 8.500-8.500 3 3L8 15zM11.500 5.500l3 3'], ['images', 'الشذرات والصور', 'M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4'], ['publish', 'النشر', 'M17 3L2.500 9l5 2.500L10 17zM7.500 11.500L17 3'], ['ideas', 'بنك الأفكار', 'M5 3h10v14l-5-4-5 4z'], ['asks', 'اقتراحات القرّاء', 'M3 4h14v10H9l-4 3v-3H3z'], ['archive', 'الأرشيف', 'M3 4h14v4H3zM4 8v9h12V8M8 11h4'], ['look', 'شكل المدونة', 'M3 4h14v12H3zM3 8h14M8 8v8'], ['stats', 'الإحصائيات', 'M4 17v-6M10 17V4M16 17V9']];
// القائمة مجموعات، مثل لوحات التحرير: العدد اللي بين أيدينا، ثم خزانة الأفكار، ثم المدونة
const GROUPS = [['', ['home']], ['العدد', ['write', 'images', 'publish']], ['الخزانة', ['ideas', 'asks', 'archive']], ['المدونة', ['look', 'stats']]];
const ISSUE_TABS = ['write', 'images', 'publish'];
const FOUR = ['athar', 'jathwa', 'wamda', 'mazeed'];
const PLAT = [['kitabh', 'كتابة'], ['substack', 'سبستاك'], ['insta', 'انستغرام']];
let db, user, downloads, room, uid = 'me', names = {}, peers = [], loaded = false, readOnly = false;
let cur = ls.get('issue'), pick = 'cover', size = SIZES[ls.get('size')] ? ls.get('size') : '3x4';
let seenTab = '';
const tab = () => TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home';

// ---------- البيانات ----------
const get = (c, id) => { const a = S[c].get(id), b = pend[c + '/' + id]; return a || b ? { ...a, ...b, id } : null; };
const all = c => { const ids = new Set(S[c].keys()); for (const k in pend) if (k.startsWith(c + '/')) ids.add(k.slice(c.length + 1)); return [...ids].map(i => get(c, i)).filter(d => d && !d.gone); };
const issues = () => all('issues').sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.at || 0) - (a.at || 0));
const issue = () => get('issues', cur);
const mine = () => `${cur}~${uid}`;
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
const penOf = id => get('people', id)?.pen || names[id] || (id === uid ? '' : 'صديقتك');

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
const issueDate = () => dateBox(`issues.${cur}.date`, issue()?.date, `data-c="issues" data-i="${esc(cur)}" data-k="date"`);
function fillDates() {
  main.querySelectorAll('.hj').forEach(b => {
    const h = hijriOf(b.querySelector('input').value) || hijriOf(today());
    b.querySelectorAll('select').forEach(e => { const v = h[e.dataset.h]; if (![...e.options].some(x => +x.value === v)) e.add(new Option(ar(v), v)); e.value = v; });
  });
}

let sig = '';
function signature() {
  const t = tab();
  return JSON.stringify([loaded, readOnly, t, cur, pick, size, issues().map(i => [i.id, i.topic, i.date]),
    startOf(issue()), t === 'write' && [ls.get('wide'), all('remarks').filter(r => r.issue === cur).map(r => [r.id, r.state, r.to, r.text]), allSheets().map(s => [s.id, s.done, shown(s), penOf(s.by)]), all('notes').filter(n => n.issue === cur).map(n => [n.id, n.done])],
    t === 'images' && [all('cards').filter(c => c.issue === cur).map(c => [c.id, c.ok, c.mushaf, c.photo?.length]), sheets().map(s => s.id)],
    t === 'publish' && [mailS, arcOn, get('archive', 'n' + cur)?.pub, allSheets().map(s => [s.id, shown(s)]), issue()?.pub, issue()?.swap, sheets().map(s => [s.id, penOf(s.by)])],
    t === 'home' && [statS && [statS.people?.length, statS.days], arcOn, ideasOf(false).length, issues().map(i => [i.id, i.pub, sheetState(i.id), get('archive', 'n' + i.id)?.pub])],
    t === 'stats' && [statS, statFind, statNew, arcOn],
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
  const list = issues();
  if (loaded && !get('issues', cur)?.at || get('issues', cur)?.gone) cur = list[0]?.id || null;
  $('#tabs').innerHTML = GROUPS.map(([g, ks]) => `<div>${g ? `<p>${g}</p>` : ''}${ks.map(k => { const [, n, d] = TABS.find(t => t[0] === k); return `<button ${tab() === k ? 'aria-current="page"' : ''} data-go="${k}">${ico(d)}<span>${n}</span>${k === 'asks' && readerAsks().length ? `<small class="dot">${ar(readerAsks().length)}</small>` : ''}</button>`; }).join('')}</div>`).join('');
  $('#where').textContent = TABS.find(t => t[0] === tab())[1];
  $('#issueBox').hidden = !ISSUE_TABS.includes(tab()) || !list.length;
  $('#issuePick').innerHTML = list.map(i => `<option value="${esc(i.id)}" ${i.id === cur ? 'selected' : ''}>${esc(i.topic || 'عدد بلا عنوان')}، ${esc(nice(i.date))}</option>`).join('');
  if (seenTab !== tab()) { seenTab = tab(); menu(false); }
  document.body.classList.toggle('looking', tab() === 'look');
  if (!loaded) return;
  document.body.classList.toggle('wide', tab() === 'write' && ls.get('wide') === '1');
  if (tab() === 'look') { if (!main.querySelector('.look')) lookOpen(); return refresh(); } // المحرر يرسم نفسه، عشان المعاينة ما تنعاد مع كل تحديث
  main.innerHTML = tab() === 'home' ? homeView() : tab() === 'archive' ? archiveView() : tab() === 'ideas' ? ideasView() : tab() === 'asks' ? askedView() : tab() === 'stats' ? statsView() : !cur ? emptyView() : { write: writeView, images: imagesView, publish: publishView }[tab()]();
  const nu = main.querySelector('.page[data-rich]');
  if (ed && nu && ed.dataset.rich === nu.dataset.rich) { ed.contentEditable = nu.contentEditable; nu.replaceWith(ed); if (held) { ed.focus({ preventScroll: true }); if (at) getSelection().setBaseAndExtent(...at); } } // المحرر نفسه يبقى عشان المؤشر ما ينقز
  loose.forEach(([id, v]) => { const e = document.getElementById(id); if (e) e.value = v; });
  if (keep) { const e = document.getElementById(keep[0]); if (e) { if (keep[3] != null) e.value = keep[3]; e.focus({ preventScroll: true }); try { e.setSelectionRange(keep[1], keep[2]); } catch {} } }
  refresh();
}
function refresh() {
  main.querySelectorAll('[data-k]').forEach(e => {
    const v = get(e.dataset.c, e.dataset.i)?.[e.dataset.k] ?? '';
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
  main.querySelectorAll('[data-words]').forEach(e => { const n = count(get('sheets', e.dataset.words)?.text); e.textContent = n ? `${ar(n)} كلمة، قراءة ${ar(Math.max(1, Math.round(n / 180)))} د` : ''; });
  presence(); paint(); openSuggest();
  if (tab() === 'images' && cur) preview();
  if (['archive', 'publish', 'stats', 'home', 'look'].includes(tab())) openArchive();
  if (tab() === 'publish') mailStatus();
  if (tab() === 'stats' || tab() === 'home') statsLoad();
  if (tab() === 'archive') loadShots();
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
  draft = null; $('#remark').close(); draw(true); toast('وصل لصديقتك');
}
function acceptRemark(id) {
  const r = get('remarks', id), s = get('sheets', r.sheet);
  if (r.kind !== 'edit') { edit('remarks', id, { state: 'ok' }); return draw(true); }
  const old = htmlOf(s), box = document.createElement('div'); box.innerHTML = richClean(old);
  const x = locate(box, r); if (!x) return toast('هذا الكلام تغيّر في نصّك، فعدّليه بيدك أو ارفضي الاقتراح');
  const n = x.startContainer, o = x.startOffset; x.deleteContents(); n.insertData(o, r.to || '');
  const put = html => { edit('sheets', r.sheet, { html, text: richText(html) }); const p = pageOf(r.sheet); if (p) { p.dataset.raw = html; p.innerHTML = richClean(html); } };
  put(richClean(box.innerHTML)); edit('remarks', id, { state: 'ok' }); draw(true);
  const now = htmlOf(get('sheets', r.sheet));
  toast('انعتمد وتعدّل نصّك', () => { if (htmlOf(get('sheets', r.sheet)) !== now) return setTimeout(() => toast('كتبتي بعد الاعتماد، فما رجّعنا النص')); put(old); edit('remarks', id, { state: 'open' }); draw(true); });
}

function writeView() {
  const list = sheets(), me = get('sheets', mine()), others = list.filter(s => s.by !== uid), away = allSheets().filter(s => !shown(s)), k = startOf(issue());
  const notes = all('notes').filter(n => n.issue === cur).sort((a, b) => a.first - b.first);
  return `<section class="verse"><svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14Q52 36 100 0V38Q57 62 0 44Z"/></svg><img src="${window.QUILL}" alt=""><div>
    ${f('issues', cur, 'topic', 'موضوع العدد', { cls: 'topic' })}
    <div class="starts" role="group" aria-label="بداية العدد">${Object.entries(STARTS).map(([s, [n]]) => `<button data-act="start" data-id="${s}" aria-pressed="${s === k}">${n}</button>`).join('')}</div>
    ${k === 'bayt' ? `<div class="bayt">${f('issues', cur, 'sadr', 'صدرُ البيتِ يُكتبُ هنا')}${f('issues', cur, 'ajz', 'وعجزُه يستقرُّ هنا')}</div>` : f('issues', cur, 'idea', STARTS[k][1], { rows: 2, cls: 'startText', label: STARTS[k][0] })}
    <div class="meta">${f('issues', cur, 'poet', k === 'bayt' ? 'اسم الشاعر' : 'المصدر أو القائل (اختياري)')}${issueDate()}</div></div></section>
  <div class="wrap"><div class="sheets">
    <article class="sheet"><header>${f('people', uid, 'pen', names[uid] || 'اكتبي اسمك هنا', { label: 'اسمك' })}${waiting(mine())}${wideBtn()}<button class="${me?.done ? '' : 'main'}" data-act="done">${me?.done ? 'رجوع للتعديل' : 'إنهاء النص'}</button></header>
      <p class="state">${me?.done ? 'نصّك مكتمل وظاهر لصديقتك. إذا رجعتي للتعديل يختفي عنها.' : 'مسودة ما تشوفها إلا أنتِ، لين تضغطين «إنهاء النص».'}</p>
      ${readOnly || me?.done ? '' : richBar()}
      <div class="page" data-rich="${esc(mine())}" contenteditable="${!readOnly && !me?.done}" role="textbox" aria-multiline="true" aria-label="ورقتك" data-ph="اكتبي هنا، سطرًا بعد سطر…" spellcheck="true"></div>
      ${me?.done && me.text ? `<div class="sendout"><h3>نصّك اكتمل، وين تنشرونه؟</h3>${sendOut()}</div>` : ''}
      ${remarksView(mine(), true)}
      <footer><button class="quiet" data-act="copySheet" data-id="${esc(mine())}">انسخي بالتنسيق</button><button class="quiet" data-act="img" data-id="${esc(mine())}">حوّليه لصور</button><span class="tag" data-words="${esc(mine())}"></span></footer></article>
    ${others.map(s => `<article class="sheet"><header><h2>${esc(penOf(s.by))}</h2>${waiting(s.id)}${wideBtn()}<span class="tag ${s.done ? 'on' : ''}" data-who="${esc(s.by)}" data-done="${s.done ? 1 : ''}"></span></header>
      <div class="page empty" data-sheet="${esc(s.id)}" tabindex="0"></div>
      ${readOnly ? '' : '<p class="state">حدّدي أي كلام من نصّها عشان تعلّقين عليه أو تقترحين تعديله.</p>'}
      ${remarksView(s.id, false)}
      <footer><button class="quiet" data-act="copySheet" data-id="${esc(s.id)}">انسخي بالتنسيق</button><button class="quiet" data-act="img" data-id="${esc(s.id)}">حوّليه لصور</button><span class="tag" data-words="${esc(s.id)}"></span></footer></article>`).join('')}
    ${away.map(s => `<article class="sheet"><header><h2>${esc(penOf(s.by))}</h2><span class="tag ${s.done ? 'on' : ''}" data-who="${esc(s.by)}" data-done="${s.done ? 1 : ''}"></span></header>
      <div class="veil"><p>${s.done ? 'أنهت نصّها. يطلع لك أول ما تنهين نصّك، عشان ما تتأثر فكرتك.' : 'نصّها مخفي لين تنهيه، ونصّك مخفي عنها بعد.'}</p>${s.done ? '<button data-act="peek">اعرضيه الآن</button>' : ''}</div></article>`).join('')}
    ${others.length + away.length ? '' : `<article class="sheet"><header><h2>ورقة صديقتك</h2></header><div class="veil"><p>ما بدأت بعد. لما تكتب يبقى نصّها مخفي لين تنهيه.</p></div></article>`}
  </div>
  <section class="margin"><h2 class="sec">هامش العدد</h2>
    <form class="row" data-form="note"><input id="noteText" data-loose placeholder="ملاحظة عامة على العدد" aria-label="ملاحظة" autocomplete="off"><button>أضيفي</button></form>
    <ul class="notes">${notes.map(n => `<li class="${n.done ? 'done' : ''}"><p>${n.quote ? `<q>${esc(n.quote)}</q>` : ''}<b>${esc(penOf(n.by) || 'أنتِ')}</b> ${esc(n.text)}</p><button class="quiet" data-act="noteDone" data-id="${esc(n.id)}">${n.done ? 'أعيديها' : 'تمّت'}</button><button class="quiet" data-act="noteDel" data-id="${esc(n.id)}">حذف</button></li>`).join('')}</ul></section>
  <div class="row margin"><button class="quiet" data-act="delIssue">حذف هذا العدد</button></div></div>`;
}

// كل ما يتحول صورة في هذا العدد
function items() {
  const out = [{ id: 'cover', kind: 'cover', name: 'غلاف العدد' }, { id: `${cur}~mag`, kind: 'mag', name: KINDS.mag.name }];
  for (const s of sheets()) if (s.text) out.push({ id: s.id, kind: 'essay', name: `نص ${penOf(s.by) || 'أنتِ'}` });
  const cards = all('cards').filter(c => c.issue === cur);
  for (const t of FOUR) {
    const base = `${cur}~${t}`;
    out.push({ id: base, kind: t, name: KINDS[t].name });
    cards.filter(c => c.type === t && c.id !== base).sort((a, b) => a.id.localeCompare(b.id)).forEach((c, i) => out.push({ id: c.id, kind: t, name: `${KINDS[t].name} ${ar(i + 2)}`, extra: true }));
  }
  return out;
}
function dataOf(it) {
  if (it.kind === 'cover') return issue() || {};
  if (it.kind === 'mag') { const c = get('cards', it.id); return { title: issue()?.topic, date: issue()?.date || today(), photo: safeImg(c?.photo), pos: c?.pos }; }
  if (it.kind === 'essay') { const s = get('sheets', it.id); return { ...s, paras: s?.html ? richParas(s.html) : null, topic: issue()?.topic, pen: penOf(s?.by) }; }
  return get('cards', it.id) || {};
}
const filled = it => { const d = dataOf(it); return it.kind === 'cover' ? !!(opener(d) || d.topic) : it.kind === 'essay' ? !!d.text : it.kind === 'mag' ? !!d.title?.trim() : KINDS[it.kind].fields.some(([k]) => k !== 'pen' && k !== 'intro' && d[k]?.trim()); };
const picked = () => { const l = items(); return l.find(i => i.id === pick) || l[0]; };

function imagesView() {
  const it = picked(), K = KINDS[it.kind], c = get('cards', it.id);
  const src = it.kind === 'cover' ? ['issues', cur] : it.kind === 'essay' ? ['sheets', it.id] : ['cards', it.id];
  const zoomable = it.kind === 'mag' || it.kind === 'essay' && get('sheets', it.id)?.by !== uid ? '' : `<label>حجم الخط<input type="range" min=".7" max="1.35" step=".05" id="zoom" data-c="${src[0]}" data-i="${esc(src[1])}" data-k="zoom" aria-label="حجم الخط"></label>`;
  const body = it.kind === 'cover' ? `<label>الموضوع${f('issues', cur, 'topic', 'موضوع العدد')}</label>${startFields().map(([k, l, ph, r]) => `<label>${l}${f('issues', cur, k, ph, { rows: r, label: l })}</label>`).join('')}`
    : it.kind === 'mag' ? `<label>العنوان${f('issues', cur, 'topic', 'موضوع العدد')}</label><div class="fld">تاريخ العدد${issueDate()}</div>
      <label>صورة الغلاف<input type="file" id="magPic" accept="image/*"></label>${c?.photo ? `<label>موضع الصورة<input type="range" min="0" max="100" step="1" id="magPos" data-c="cards" data-i="${esc(it.id)}" data-k="pos" aria-label="موضع الصورة"></label><div class="row"><button class="quiet" data-act="magClear" data-id="${esc(it.id)}">شيلي الصورة</button></div>` : '<p class="tag">بدون صورة يطلع الغلاف بالعودي وحرف الشين.</p>'}`
    : it.kind === 'essay' ? `<p>النص يجي من ورقة الكتابة، وإذا طال يتوزّع على أكثر من صورة. <button data-go="write">عدّلي النص</button></p>`
    : K.fields.map(([k, l, ph, r]) => `<label>${l}${f('cards', it.id, k, ph, { rows: r, label: l })}</label>`).join('')
      + ('athar mazeed'.includes(it.kind) ? `<label class="check"><input type="checkbox" id="mushaf" data-c="cards" data-i="${esc(it.id)}" data-k="mushaf">الآية بخط المصحف (أدق مع علامات الوقف)</label>` : '')
      + `<label class="check"><input type="checkbox" id="okay" data-c="cards" data-i="${esc(it.id)}" data-k="ok">راجعناها، جاهزة للنشر</label>
      <div class="row"><button class="quiet" data-act="extra" data-id="${it.kind}">+ ${K.name} ثانية هذا الأسبوع</button>${it.extra ? `<button class="quiet" data-act="delCard" data-id="${esc(it.id)}">حذف</button>` : ''}</div>`;
  return `<div class="wrap"><div class="kinds">${items().map(i => `<button data-pick="${esc(i.id)}" aria-pressed="${i.id === it.id}">${esc(i.name)}${get('cards', i.id)?.ok ? '<small>جاهزة</small>' : ''}</button>`).join('')}</div>
  <div class="studio"><div class="form">${body}${zoomable}${'cover essay mag'.includes(it.kind) ? '' : '<p class="tag">للكلمة الغامقة حطّيها بين نجمتين: *كلمة*</p>'}</div>
  <div><div class="bar"><select id="size" aria-label="مقاس الصورة">${Object.entries(SIZES).map(([k, s]) => `<option value="${k}" ${k === size ? 'selected' : ''}>${s.name}</option>`).join('')}</select>
    ${K.themes.length > 1 ? '<button class="main" data-act="saveAll">احفظي كل الألوان</button>' : ''}<button data-act="copyCard">انسخي النص</button></div>
    <div class="prev" id="prev"></div></div></div></div>`;
}
let pt, shots = [];
function preview() {
  clearTimeout(pt);
  pt = setTimeout(async () => {
    await artReady;
    const box = $('#prev'); if (!box) return;
    const it = picked(), K = KINDS[it.kind], d = dataOf(it);
    const spec = await withPhoto(K.spec(d)); if ($('#prev') !== box || picked().id !== it.id) return;
    shots = K.themes.map(t => ({ t, pages: compose(spec, t, size, +d.zoom || 1) }));
    box.replaceChildren(...shots.map((s, i) => {
      const g = document.createElement('figure');
      s.pages.forEach((c, j) => {
        c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${it.name}، ${THEMES[s.t].name}`);
        const cap = document.createElement('figcaption');
        cap.innerHTML = `<span>${THEMES[s.t].name}${s.pages.length > 1 ? ' ' + ar(j + 1) : ''}</span><button data-act="saveOne" data-id="${i}.${j}">حفظ الصورة</button>`;
        g.append(c, cap);
      });
      return g;
    }));
  }, 140);
}
const fname = s => s.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-|-$/g, '');
const stamp = () => fname(`${issue()?.topic || 'عدد'}-${hijriFile(issue()?.date || today())}`);
const shotName = (it, t, j, n) => `${fname(it.name)}-${THEMES[t].name}${n > 1 ? '-' + (j + 1) : ''}-${hijriFile(issue()?.date || today())}.png`;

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
async function pack(list, name) {
  await artReady;
  const files = [];
  for (const it of list) {
    const K = KINDS[it.kind], d = dataOf(it), spec = await withPhoto(K.spec(d));
    for (const t of K.themes) {
      const ps = compose(spec, t, size, +d.zoom || 1);
      for (let j = 0; j < ps.length; j++) files.push({ name: shotName(it, t, j, ps.length), blob: await blobOf(ps[j]) });
    }
  }
  await save(name + '.zip', await zip(files));
}

// ---------- النشر ----------
const plain = t => (t || '').replace(/\*/g, '');
const cardText = it => { const d = dataOf(it), K = KINDS[it.kind]; return it.kind === 'mag' ? d.title || '' : it.kind === 'cover' ? [d.topic, opener(d), d.poet].filter(Boolean).join('\n\n') : it.kind === 'essay' ? plain(d.text) : [K.name, ...K.fields.map(([k]) => k === 'pen' && d.pen ? `بقلم: ${d.pen}` : d[k])].filter(Boolean).map(plain).join('\n\n'); };
function article(only) {
  const i = issue(), o = opener(i); let l = sheets().filter(s => s.text && (!only || s.id === only));
  if (i.swap) l = l.reverse();
  return {
    html: `<div dir="rtl">${o ? `<blockquote dir="rtl"><p>${esc(o).replace(/\n/g, '<br>')}</p>${i.poet ? `<p>${esc(i.poet)}</p>` : ''}</blockquote>` : ''}${l.map(s => `${only ? '' : `<h2 dir="rtl">${esc(penOf(s.by) || '')}</h2>`}${richClean(htmlOf(s), { out: true })}`).join('<hr>')}</div>`,
    text: [[o, o && i.poet].filter(Boolean).join('\n'), ...l.map(s => (only ? '' : (penOf(s.by) || '') + '\n\n') + plain(s.text))].filter(Boolean).join('\n\n'),
  };
}
function publishView() {
  const i = issue(), pub = i.pub || {}, l = sheets().filter(s => s.text);
  const rows = [['issue', 'العدد'], ...FOUR.map(t => [t, KINDS[t].name])];
  return `<div class="wrap"><h2 class="sec">وش نزل ووين</h2>
  <table><thead><tr><th scope="col">الفقرة</th>${PLAT.map(p => `<th scope="col">${p[1]}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(([k, n]) => `<tr><th scope="row">${n}</th>${PLAT.map(([p, pn]) => { const on = pub[`${k}_${p}`]; return `<td><button data-act="pub" data-id="${k}_${p}" aria-pressed="${!!on}" aria-label="${n} على ${pn}">${on ? 'نزل ' + esc(nice(on)) : 'لسا'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>
  <div class="pubs"><section><h3>مدونتكم</h3><p>${get('archive', 'n' + cur)?.pub ? 'العدد منشور في المدونة. إذا عدّلتوا النص، حدّثيه من هنا.' : 'ينشر نصوصكم في المدونة العامة، والكل يقدر يقرأها. صور السوشل ميديا ما تنعرض فيها، إلا صورة غلاف المجلة.'}</p>
    <div class="row"><button class="main" data-act="toBlog">${get('archive', 'n' + cur)?.pub ? 'حدّثي العدد في المدونة' : 'انشري العدد في المدونة'}</button><a class="btn" href="/blog${get('archive', 'n' + cur)?.pub ? '/n' + esc(cur) : ''}" target="_blank">${get('archive', 'n' + cur)?.pub ? 'شوفيه' : 'افتحي المدونة'}</a></div></section>
  <section><h3>كتابة وسبستاك</h3><p>البداية والأسماء والتنسيق تنتقل مع النص، وبعض المنصات تشيل الألوان.</p>${sendOut()}
    <div class="row"><button data-act="copyArticle" ${l.length ? '' : 'disabled'}>انسخي المقال كامل</button>
    ${l.length > 1 ? l.map(s => `<button data-act="copyArticle" data-id="${esc(s.id)}">نص ${esc(penOf(s.by) || 'أنتِ')} فقط</button>`).join('') + `<button class="quiet" data-act="swap">بدّلي الترتيب: ${esc(penOf((i.swap ? l[l.length - 1] : l[0]).by) || 'أنتِ')} أولًا</button>` : ''}</div></section>
  <section><h3>انستغرام</h3><p>كل صور العدد الجاهزة بكل الألوان في ملف واحد، بمقاس ${SIZES[size].name}.</p>
    <div class="row"><button class="main" data-act="packAll">نزّلي كل الصور</button><button data-act="copyCaption">انسخي نص التعليق</button><button class="quiet" data-go="images">غيّري المقاس</button></div></section>${mailBox()}</div></div>`;
}
// ---------- نشرة البريد من جيميل شذرات ----------
let mail = null, mailS = null, mailMsg = null, mailAt = 0;
async function mailStatus(force) {
  if (!mail || (!force && Date.now() - mailAt < 60000)) return;
  mailAt = Date.now();
  try { const r = await mail.call('status'); mailS = r.ok ? r : { err: 1 }; } catch { mailS = { err: 1 }; }
  if (tab() === 'publish') draw();
}
const people = n => n === 1 ? 'مشترك واحد' : n === 2 ? 'مشتركين اثنين' : n < 11 ? `${ar(n)} مشتركين` : `${ar(n)} مشترك`;
function mailBox() {
  if (!mail) return '';
  const id = 'n' + cur, out = get('archive', id)?.pub, m = mailS, j = m?.job;
  const say = !m ? 'نشوف عدد المشتركين…' : m.err ? 'ما قدرنا نوصل لجيميل شذرات الآن.' : j ? (j.id === id ? `ينرسل الآن: وصل إلى ${ar(j.done)} من ${ar(m.n)}. يكمل بنفسه حتى لو سكّرتي الموقع.` : 'فيه عدد ثاني ينرسل الآن. انتظري لين يخلص.')
    : m.sent.includes(id) ? 'هذا العدد انرسل للمشتركين.' : m.n ? `عندكم ${people(m.n)}. العدد يوصل كل واحد لحاله من جيميل شذرات.` : window.MAIL_OPEN ? 'ما عندكم مشتركين بعد. خانة الاشتراك موجودة في المدونة.' : 'الإرسال من جيميل شذرات جاهز للتجربة. خانة الاشتراك لسا مخفية عن الناس.';
  return `<section><h3>نشرة البريد</h3><p>${say}</p>${out ? '' : '<p class="tag">انشري العدد في المدونة أول، عشان تتجهّز رسالته. وتقدرين تجرّبين على أي عدد منشور من الأرشيف.</p>'}
    <div class="row"><button class="main" data-act="mailOpen" ${out ? '' : 'disabled'}>شوفي الرسالة</button><button class="quiet" data-act="mailFresh">حدّثي عدد المشتركين</button></div></section>`;
}
const MAILERR = { who: 'الإرسال لكما فقط. سجّلي خروج وادخلي مرة ثانية.', busy: 'فيه عدد ينرسل الآن. انتظري لين يخلص.', twice: 'هذا العدد انرسل من قبل، وما ينرسل مرتين.', none: 'ما فيه مشتركين بعد.', full: 'خلص حد جيميل لليوم. جرّبي بكرة.', big: 'الرسالة أكبر من المسموح. قصّري النص أو غيّري صورة الغلاف.' };
function mailGo(sure) {
  const can = mailS?.ok && mailS.n && !mailS.job && !mailS.sent.includes(mailMsg.id);
  $('#postGo').innerHTML = `<button type="button" data-act="mailTest">جرّبيها على إيميلي</button>${!can ? '' : sure ? `<button type="button" class="main" data-act="mailSend">إيه، أرسليها إلى ${people(mailS.n)}</button><button type="button" class="quiet" data-act="mailBack">لا، مو الحين</button>` : '<button type="button" class="main" data-act="mailAsk">أرسليها للمشتركين</button>'}`;
}
const mailSay = t => { $('#post p').textContent = t; };
async function mailOpen(id) {
  const a = get('archive', id || 'n' + cur); if (!a?.pub) return;
  sync('نجهّز الرسالة…');
  try { mailMsg = await mailBuild(a, 'https://shathrat101.web.app'); } catch { return toast('ما قدرنا نجهّز الرسالة. حدّثي الصفحة وجرّبي.'); } finally { sync(''); }
  await mailStatus(true);
  const v = $('#postView'), root = v.shadowRoot || v.attachShadow({ mode: 'open' }); // بعيد عن تنسيق الموقع
  const look = night => {
    root.innerHTML = mailMsg.html.replace('cid:head', 'data:image/jpeg;base64,' + mailMsg.head).replace('{{no}}', '#publish').replace(NIGHT, night ? '@media all' : '@media not all');
    root.querySelectorAll('a').forEach(x => x.addEventListener('click', e => e.preventDefault()));
    $('#postNight').textContent = night ? 'شوفيها بالنهاري' : 'شوفيها بالليلي'; $('#postNight').onclick = () => look(!night);
  };
  look(false);
  mailSay('خطكم يطلع في بريد آيفون وماك. جيميل ما يقبل الخطوط الخاصة، فيعرض بداله خط قريب، والغلاف بخطكم عند الكل.'); mailGo(); $('#post').showModal();
}
async function mailDo(a) {
  $('#postGo').querySelectorAll('button').forEach(b => { b.disabled = true; }); mailSay('نرسل…');
  let r; try { r = await mail.call(a, mailMsg); } catch { r = { err: 'net' }; }
  if (a === 'send') await mailStatus(true);
  mailGo();
  mailSay(r.ok ? a === 'test' ? 'وصلتك نسخة تجربة على إيميلك. لو ما لقيتيها، شوفي البريد غير المرغوب.' : 'بدأ الإرسال. يكمل بنفسه حتى لو سكّرتي الموقع.' : MAILERR[r.err] || (a === 'test' && r.err === 'net' ? 'انقطع الاتصال وما تأكدنا. شوفي بريدك بعد دقيقة قبل ما تعيدين.' : a === 'send' ? 'ما تأكدنا إن الإرسال بدأ. اضغطي «حدّثي عدد المشتركين» قبل ما تعيدين.' : 'ما انرسلت. تأكدي من الإنترنت وجرّبي مرة ثانية.'));
}
// ---------- الإحصائيات: أرقام بدون أسماء، تجي من أداة جيميل شذرات ----------
let statS = null, statAt = 0, statFind = '', statNew = null;
async function statsLoad(force) {
  if (!mail || (!force && Date.now() - statAt < 60000)) return;
  statAt = Date.now();
  try { const r = await mail.call('stats'); statS = r.ok ? r : { err: 1 }; } catch { statS = { err: 1 }; }
  if (tab() === 'stats' || tab() === 'home') draw();
}
const lastDays = n => Array.from({ length: n }, (_, i) => new Date(Date.now() + 108e5 - (n - 1 - i) * 864e5).toISOString().slice(0, 10)); // بتوقيت الرياض
function statsView() {
  const m = statS, wrap = t => `<div class="wrap stats">${t}</div>`;
  if (!mail) return wrap('<p>الإحصائيات تشتغل من الموقع المنشور.</p>');
  if (!m) return wrap('<p>نجمع الأرقام…</p>');
  if (m.err) return wrap('<p>ما قدرنا نوصل للأرقام الآن.</p><p><button data-act="statFresh">جرّبي مرة ثانية</button></p>');
  const days = lastDays(30).map(d => [d, ...(m.days[d.slice(0, 7)]?.[d.slice(8)] || [0, 0, 0])]), sum = k => days.reduce((a, d) => a + d[k], 0), top = Math.max(1, ...days.map(d => d[1]));
  const name = id => id === 'about' ? 'سيرة المِحبرة' : get('archive', id)?.title || 'عدد محذوف', pages = Object.entries(m.pages).sort((a, b) => b[1][0] - a[1][0]).slice(0, 10);
  const tip = d => `${nice(d[0])}: ${ar(d[1])} زيارة، ${ar(d[2])} زائر، ${ar(d[3])} من البريد`, q = statFind.trim().toLowerCase(), who = m.people.filter(p => !q || p[0].includes(q)).sort((a, b) => b[1] - a[1]);
  return wrap(`<dl class="nums">${[['المشتركون', m.people.length], ['الزيارات', sum(1)], ['الزوّار', sum(2)], ['دخلوا من البريد', sum(3)], ['ألغوا الاشتراك', m.gone]].map(([n, v]) => `<div><dt>${n}</dt><dd>${ar(v)}</dd></div>`).join('')}</dl>
  <p class="tag">الزيارات والزوّار والبريد لآخر ٣٠ يوم، وما تنحسب زياراتكم أنتما. <button class="quiet" data-act="statFresh">حدّثي الأرقام</button></p>
  <section><h3>زيارات المدونة كل يوم</h3><p class="tag" id="statTip" role="status">${sum(1) ? 'مرّي على أي يوم وتطلع أرقامه هنا.' : 'ما فيه زيارات مسجّلة بعد. العدّ بدأ من اليوم.'}</p>
    <div class="bars" role="group" aria-label="زيارات آخر ٣٠ يوم">${days.map(d => `<button type="button" data-tip="${esc(tip(d))}" aria-label="${esc(tip(d))}"><i style="height:${d[1] ? Math.max(3, d[1] / top * 100) : 0}%"></i></button>`).join('')}</div>
    <p class="ends tag"><span>${esc(nice(days[0][0]))}</span><span>أعلى يوم: ${ar(sum(1) ? top : 0)}</span><span>اليوم</span></p>
    <details><summary>الأرقام في جدول</summary><table><thead><tr><th scope="col">اليوم</th><th scope="col">الزيارات</th><th scope="col">الزوّار</th><th scope="col">من البريد</th></tr></thead><tbody>${[...days].reverse().filter(d => d[1]).map(d => `<tr><th scope="row">${esc(nice(d[0]))}</th><td>${ar(d[1])}</td><td>${ar(d[2])}</td><td>${ar(d[3])}</td></tr>`).join('') || '<tr><td colspan="4">ما فيه أرقام بعد</td></tr>'}</tbody></table></details></section>
  <div class="two-col"><section><h3>الأكثر قراءة</h3>${pages.length ? `<table><thead><tr><th scope="col">العدد</th><th scope="col">القراءات</th><th scope="col">من البريد</th></tr></thead><tbody>${pages.map(([id, v]) => `<tr><th scope="row">${esc(name(id))}</th><td>${ar(v[0])}</td><td>${ar(v[1])}</td></tr>`).join('')}</tbody></table>` : '<p>أول ما يفتح القرّاء عدد، يطلع هنا.</p>'}</section>
  <section><h3>أعداد النشرة</h3>${m.sent.length ? `<table><thead><tr><th scope="col">العدد</th><th scope="col">وصل إلى</th><th scope="col">مرّات الفتح</th></tr></thead><tbody>${m.sent.slice(0, 12).map(s => `<tr><th scope="row">${esc(name(s.id))}</th><td>${s.to == null ? '' : ar(s.to)}</td><td>${ar(m.opens[s.id] || 0)}</td></tr>`).join('')}</tbody></table><p class="tag">مرّات الفتح تقريبية، لأن آيفون وجيميل يفتحون بعض الرسائل تلقائيًا.</p>` : '<p>أول ما ترسلون عدد، يطلع هنا كم وصل وكم انفتح.</p>'}</section></div>
  <section><h3>المشتركون</h3><p class="tag">${m.people.length ? people(m.people.length) : 'ما عندكم مشتركين بعد'}${m.wait ? `، و${ar(m.wait)} ينتظر التأكيد` : ''}. القائمة لكما فقط.</p>
    ${m.people.length > 6 ? '<input id="statFind" type="search" data-loose placeholder="ابحثي عن إيميل" aria-label="بحث في المشتركين" autocomplete="off">' : ''}
    ${who.length ? `<ul class="who">${who.slice(0, 200).map(p => `<li><span dir="ltr">${esc(p[0])}</span><small>${esc(nice(new Date(p[1] + 108e5).toISOString().slice(0, 10)))}</small><button class="quiet" data-act="statDel" data-id="${esc(p[0])}">${statNew?.del === p[0] ? 'متأكدة؟ احذفيه' : 'حذف'}</button></li>`).join('')}</ul>` : ''}
    <details class="margin" ${statNew?.list ? 'open' : ''}><summary>إضافة مشتركين من سبستاك أو كتابة</summary><p>اختاري الملف اللي نزّلتيه منهم، أو الصقي الإيميلات. ما ينرسل لهم شي عند الإضافة.</p>
      ${statNew?.list ? `<p role="status">لقينا ${ar(statNew.list.length)} إيميل${statNew.name ? ` في ${esc(statNew.name)}` : ''}.</p><div class="row"><button class="main" data-act="statAdd">أضيفيهم للمشتركين</button><button class="quiet" data-act="statNo">إلغاء</button></div>`
      : '<div class="newidea"><label>ملف CSV<input id="statFile" type="file" accept=".csv,.txt,text/csv,text/plain"></label><textarea id="statText" data-loose rows="4" dir="ltr" aria-label="إيميلات المشتركين"></textarea><button data-act="statRead">اقري الإيميلات</button></div>'}</details></section>`);
}
function statRead(text, file) {
  const list = [...new Set((text.match(/[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi) || []).map(e => e.toLowerCase()))];
  if (!list.length) return toast('ما لقينا إيميلات في هذا النص');
  statNew = { list, name: file || '' }; draw(true);
}
async function statSave() {
  let r; try { r = await mail.call('add', { list: statNew.list }); } catch { r = {}; }
  if (!r.ok) return toast('ما انضافوا. تأكدي من الإنترنت وجرّبي مرة ثانية.');
  statNew = null; toast(`انضاف ${ar(r.n)}${r.old ? `، و${ar(r.old)} موجودين من قبل` : ''}${r.full ? `، و${ar(r.full)} زايدين عن الحد` : ''}`); await statsLoad(true);
}
async function statDel(e) {
  if (statNew?.del !== e) { statNew = { del: e }; return; }
  statNew = null; let r; try { r = await mail.call('del', { email: e }); } catch { r = {}; }
  toast(r.ok ? 'انحذف من المشتركين' : 'ما انحذف. جرّبي مرة ثانية.'); await statsLoad(true);
}
// ---------- من النص المكتمل إلى محرّر المنصة ----------
const EDITORS = [['kitabh', 'انشري على كتابة', 'https://kitabh.com/editor/create'], ['substack', 'انشري على سبستاك', 'https://shathrat101.substack.com/publish/post?type=newsletter']];
function sendOut() {
  const l = sheets().filter(s => s.text); if (!l.length) return '';
  if (!l.every(s => s.done)) return '<p class="tag">أنهي النص أول من صفحة الكتابة، وتطلع لك أزرار النشر هنا.</p>';
  const hers = allSheets().some(s => s.by !== uid && !shown(s));
  return `<div class="row">${EDITORS.map(([k, n, u]) => `<a class="btn go" data-out="${k}" href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}<button data-act="copyTitle">انسخي العنوان</button></div>
    <p class="tag">الزر ينسخ العدد بتنسيقه ويفتح لك صفحة المحرّر، وما عليك إلا اللصق. العنوان له خانة لحاله هناك، انسخيه من هنا.${hers ? ' نص صديقتك مو ضمنه لأنه لسا مخفي عنك.' : ''}</p>`;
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
  if (copyNow(a.text, a.html)) return toast('انتسخ العدد بتنسيقه، الصقيه في المحرّر');
  e.preventDefault(); toast('المتصفح منع النسخ. انسخي المقال من صفحة النشر ثم افتحي المنصة.');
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
  return `<div class="wrap"><h2 class="sec">أفكار للأعداد الجاية</h2>
  <form class="newidea" data-form="idea"><input id="iTopic" data-loose placeholder="الموضوع" aria-label="الموضوع"><input id="iIdea" data-loose placeholder="فكرة أو سؤال أو اقتباس" aria-label="فكرة أو سؤال أو اقتباس"><input id="iSadr" data-loose placeholder="صدر البيت" aria-label="صدر البيت"><input id="iAjz" data-loose placeholder="عجز البيت" aria-label="عجز البيت"><input id="iPoet" data-loose placeholder="الشاعر أو المصدر" aria-label="الشاعر أو المصدر"><button class="main">أضيفي للبنك</button></form>
  ${l.length ? '' : '<p>البنك فاضي. إذا مرّ عليك بيت أو موضوع يستاهل، حطّيه هنا وخلّي صديقتك تصوّت عليه. ما يلزم تعبّين كل الخانات.</p>'}
  <div class="ideas">${l.map(ideaCard).join('')}</div></div>`;
}

// ---------- الرئيسية ----------
const sheetState = id => all('sheets').filter(s => s.issue === id).map(s => [s.by, !!s.done, !!s.text]);
function homeView() {
  const i = issue(), list = issues(), m = statS?.ok ? statS : null, pen = penOf(uid), asks = readerAsks().length, ideas = ideasOf(false).length;
  const st = sheetState(cur), me = st.find(s => s[0] === uid), she = st.find(s => s[0] !== uid), live = get('archive', 'n' + cur)?.pub;
  const imgs = all('cards').filter(c => c.issue === cur && c.ok).length;
  let first = true; const step = (k, done, t, d, b) => { const main = !done && first; if (main) first = false; return `<li class="${done ? 'done' : ''}"><div><b>${t}</b><small>${d}</small></div><button ${main ? 'class="main"' : ''} data-go="${k}">${b}</button></li>`; };
  const sum = k => m ? lastDays(30).reduce((a, d) => a + (m.days[d.slice(0, 7)]?.[d.slice(8)]?.[k] || 0), 0) : null;
  const tile = (go, n, v, t) => `<button class="tile" data-go="${go}"><span>${n}</span><strong>${v == null ? '…' : ar(v)}</strong><small>${t}</small></button>`;
  const both = me?.[1] && she?.[1];
  return `<div class="wrap home"><header class="hi"><div><h1>أهلًا${pen ? ` ${esc(pen)}` : ' بك'}</h1><p>${esc(hijri(today()))}</p></div><a class="btn" href="/blog" target="_blank">افتحي المدونة</a></header>
  ${i ? `<section class="now"><div class="what"><p>العدد اللي بين أيديكما</p><h2>${esc(i.topic || 'عدد بلا عنوان')}</h2>${opener(i) ? `<p class="open">${esc(opener(i))}</p>` : ''}<small>${esc(nice(i.date))}</small></div>
    <ol>${step('write', both, 'الكتابة', `${me?.[1] ? 'نصّك مكتمل' : me?.[2] ? 'نصّك مسودة' : 'ما بدأتِ نصّك'}، و${she?.[1] ? 'نصّ صديقتك مكتمل' : she ? 'صديقتك لسا تكتب' : 'صديقتك ما بدأت'}`, me?.[1] ? 'افتحيها' : 'كمّلي الكتابة')}${step('images', imgs > 0, 'الشذرات والصور', imgs ? `${ar(imgs)} معتمدة` : 'بطاقات السوشل ميديا وغلاف العدد', 'افتحيها')}${step('publish', live, 'النشر', live ? 'منشور في المدونة' : 'المدونة والمنصات ورسالة البريد', live ? 'افتحيه' : 'روحي للنشر')}</ol></section>` : `<section class="now"><div class="what"><h2>من هنا يبدأ العدد</h2><p>اختاروا بيت شعر أو موضوع أو سؤال، ثم كل وحدة تكتب في ورقتها.</p></div><button class="main" data-act="new">ابدئي أول عدد</button></section>`}
  <div class="tiles">${mail ? tile('stats', 'المشتركون', m?.people.length, 'في نشرة البريد') + tile('stats', 'الزيارات', sum(0), 'آخر ٣٠ يوم') : ''}${tile('asks', 'اقتراحات القرّاء', asks, asks ? 'تنتظر ردّك' : 'ما فيه جديد')}${tile('ideas', 'بنك الأفكار', ideas, 'فكرة محفوظة')}</div>
  ${list.length ? `<section><h2 class="sec">الأعداد في الدفتر</h2><ul class="lines">${list.map(x => { const s = sheetState(x.id), pub = get('archive', 'n' + x.id)?.pub; return `<li><button data-issue="${esc(x.id)}"><b>${esc(x.topic || 'عدد بلا عنوان')}</b><small>${esc(nice(x.date))}</small><span class="pill ${pub ? 'on' : ''}">${pub ? 'منشور' : s.length > 1 && s.every(y => y[1]) ? 'جاهز للنشر' : 'قيد الكتابة'}</span></button></li>`; }).join('')}</ul></section>` : ''}</div>`;
}

// ---------- شكل المدونة: كل شي من الهيدر للفوتر، ومعاينة حيّة جنبه ----------
const PARTNAMES = { motto: 'العبارة', shelf: 'الأعداد السابقة', join: 'الاشتراك بالبريد', ask: 'الاقتراحات' };
let look = null, lookWas = '', lookAt = 0, lookPage = '', lookPhone = false, lookNight = false, lookSure = false, lookOne = 'head';
const lookDirty = () => look && JSON.stringify(look) !== lookWas;
const lookKeep = () => { ls.set('look', lookDirty() ? JSON.stringify({ at: lookAt, site: look }) : ''); lookBar(); };
function lookFrame(more = {}) { main.querySelector('.look iframe')?.contentWindow?.postMessage({ site: look, theme: lookNight ? 'dark' : 'light', ...more }, location.origin); }
async function lookOpen() {
  main.innerHTML = '<div class="look"><div class="wrap"><p>نفتح شكل المدونة…</p></div></div>';
  if (!look || !lookDirty()) {
    let d; try { d = await db?.get('shots/site'); } catch { return main.querySelector('.look').innerHTML = '<div class="wrap"><p>ما قدرنا نفتح شكل المدونة. تأكدي من الإنترنت وحدّثي الصفحة.</p></div>'; }
    let j = {}; try { j = JSON.parse(d?.json || '{}'); } catch {}
    look = siteClean(j); lookWas = JSON.stringify(look); lookAt = d?.at || 0;
    try { const k = JSON.parse(ls.get('look') || 'null'); if (k) { look = siteClean(k.site); lookAt = k.at; } } catch {}
  }
  if (tab() === 'look') lookDraw();
}
function lookField([k, n, t, , lim]) {
  const v = look[k], a = `id="lk-${k}" data-lk="${k}"`;
  if (t === 'bool') return `<label class="check"><input ${a} type="checkbox" ${v ? 'checked' : ''}>${n}</label>`;
  if (t === 'color') return `<label class="col"><input ${a} type="color" value="${v}"><span>${n}</span></label>`;
  if (t === 'range') return `<label>${n}<span class="rng"><input ${a} type="range" min="${lim[0]}" max="${lim[1]}" value="${v}"><output>${ar(v)}</output></span></label>`;
  if (t === 'issue') return `<label>${n}<select ${a}></select></label>`;
  if (t === 'area' || t === 'long') return `<label>${n}<textarea ${a} rows="${t === 'long' ? 9 : 3}">${esc(v)}</textarea></label>`;
  return `<label>${n}<input ${a} type="text" value="${esc(v)}" ${t === 'url' ? 'dir="ltr"' : ''} autocomplete="off"></label>`;
}
const lookOrder = () => look.order.map((k, i) => `<li><span>${PARTNAMES[k]}</span><button type="button" data-act="lookUp" data-id="${k}" aria-label="ارفعي ${PARTNAMES[k]}" ${i ? '' : 'disabled'}>${ico('M10 16V4M5 9l5-5 5 5')}</button><button type="button" data-act="lookDown" data-id="${k}" aria-label="نزّلي ${PARTNAMES[k]}" ${i < look.order.length - 1 ? '' : 'disabled'}>${ico('M10 4v12M5 11l5 5 5-5')}</button></li>`).join('');
function lookDraw() {
  main.innerHTML = `<div class="look"><div class="desk"><div class="lookbar"><span role="status" id="lookSay"></span><div class="row"><button class="quiet" data-act="lookUndo">تجاهلي التعديلات</button><button class="main" data-act="lookSave">انشري التعديلات</button></div></div>
    <p class="tag">عدّلي هنا، أو اضغطي أي كلام في المعاينة ويفتح لك مكانه. ما يتغيّر شي عند القرّاء لين تنشرين.</p>
    ${SITE_PARTS.map(([k, n, fs]) => `<details name="look" data-part="${k}" ${lookOne === k ? 'open' : ''}><summary>${n}</summary><div class="form ${k === 'ink' ? 'inks' : ''}">${fs.map(lookField).join('')}${k === 'ink' ? '<p class="tag" id="lookInk" role="status"></p>' : ''}${k === 'join' && !window.MAIL_OPEN ? '<p class="tag">مخفي عن القرّاء لين تعتمدان فتح الاشتراك. تشوفانه هنا بالمعاينة فقط.</p>' : ''}${k === 'hello' ? `<p class="tag">توصل مرة وحدة، أول ما يأكّد المشترك اشتراكه.${window.MAIL_OPEN ? '' : ' الإرسال للمشتركين مقفل الآن، وزر التجربة يرسل لك وحدك.'}</p><button type="button" data-act="lookHello">أرسليها لي تجربة</button>` : ''}<button type="button" class="quiet" data-act="lookBase" data-id="${k}">رجّعي هذا القسم للأصل</button></div></details>`).join('')}
    <details name="look" data-part="order" ${lookOne === 'order' ? 'open' : ''}><summary>ترتيب الصفحة</summary><ol class="order">${lookOrder()}</ol></details>
    <details name="look" data-part="back"><summary>النسخة السابقة</summary><div class="form"><p class="tag">إذا ما عجبكم آخر نشر، ترجع المدونة للشكل اللي قبله.</p><button type="button" data-act="lookBack">افتحي النسخة السابقة</button></div></details></div>
  <div class="stage"><div class="lookbar"><select id="lookPage" aria-label="الصفحة المعروضة"></select><div class="row"><button data-act="lookPhone" aria-pressed="${lookPhone}">جوال</button><button data-act="lookNight" aria-pressed="${lookNight}">غامق</button></div></div><div class="glass"><iframe title="معاينة المدونة" src="/blog?preview"></iframe></div></div></div>`;
  lookIssues(); lookBar(); lookInk(); lookFit(); new ResizeObserver(lookFit).observe(main.querySelector('.glass'));
}
function lookIssues() {
  if (!look || !main.querySelector('.stage')) return;
  const l = all('archive').filter(a => a.pub && BLOGGED.has(a.type)).sort((a, b) => (b.date || '').localeCompare(a.date || '')), o = a => `<option value="${esc(a.id)}">${esc(a.title)}</option>`;
  const pin = $('#lk-pin'), page = $('#lookPage');
  pin.innerHTML = '<option value="">آخر عدد دائمًا</option>' + l.map(o).join(''); pin.value = look.pin;
  page.innerHTML = '<option value="">الصفحة الرئيسية</option><option value="about">سيرة المِحبرة</option>' + l.map(a => `<option value="${esc(a.id)}">عدد: ${esc(a.title)}</option>`).join(''); page.value = lookPage;
}
function lookBar() {
  const s = $('#lookSay'); if (!s) return; const d = lookDirty();
  s.textContent = d ? 'تعديلات ما انتشرت' : 'كل شي منشور'; main.querySelector('[data-act=lookSave]').disabled = !d || readOnly; main.querySelector('[data-act=lookUndo]').hidden = !d;
}
function lookFit() { // شاشة كمبيوتر كاملة تتصغّر لين تدخل في المكان
  const g = main.querySelector('.glass'), f = g?.firstElementChild; if (!f || !g.clientWidth) return;
  const w = lookPhone ? 390 : 1280, k = Math.min(1, g.clientWidth / w); f.style.cssText = `width:${w}px;height:${g.clientHeight / k}px;scale:${k};left:${(g.clientWidth - w * k) / 2}px`;
}
// كلام ما ينقرأ على خلفيته: ننبّه قبل النشر
function lookInk() {
  const p = $('#lookInk'); if (!p) return;
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const far = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); }, L = look;
  const bad = [['كلام الواجهة', L.cream, L.c1], ['كلام الواجهة', L.cream, L.c3], ['الكلام في الفاتح', L.dayInk, L.dayBg], ['العناوين في الفاتح', L.dayRed, L.dayBg], ['الكلام في الغامق', L.nightInk, L.nightBg], ['العناوين في الغامق', L.nightRed, L.nightBg]].filter(x => far(x[1], x[2]) < 4.5).map(x => x[0]);
  p.textContent = bad.length ? `انتبهي: ${[...new Set(bad)].join('، ')} قريب من لون خلفيته، وممكن ما ينقرأ.` : 'كل الكلام واضح على خلفيته.';
}
function lookEdit(e) {
  const k = e.dataset.lk, v = e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value;
  if (k.endsWith('Url') && v && !/^https:\/\/[^\s"'<>]+$/.test(v)) { e.setCustomValidity('الرابط يبدأ بـ https://'); return e.reportValidity(); }
  e.setCustomValidity(''); look[k] = v; if (e.type === 'range') e.nextElementSibling.textContent = ar(v);
  lookSure = false; lookKeep(); lookInk(); lookFrame();
}
function lookMove(k, by) { const o = look.order, i = o.indexOf(k); [o[i], o[i + by]] = [o[i + by], o[i]]; main.querySelector('.order').innerHTML = lookOrder(); lookKeep(); lookFrame(); }
async function lookSave() {
  let old; try { old = await db.get('shots/site'); } catch { return toast('ما انتشر. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
  if ((old?.at || 0) > lookAt && !lookSure) { lookSure = true; return toast('صديقتك نشرت تعديلات بعد ما فتحتِ الصفحة. إذا ضغطتِ النشر مرة ثانية يغلب تعديلك تعديلها.'); }
  sync('يُنشر…');
  try {
    if (old?.json) await db.doc('shots/site-prev').set({ pub: false, json: old.json, at: Date.now() });
    const at = Date.now(); await db.doc('shots/site').set({ pub: true, json: JSON.stringify(look), at, by: uid });
    lookAt = at; lookWas = JSON.stringify(look); lookSure = false; lookKeep(); sync(''); toast('انتشر الشكل الجديد في المدونة');
  } catch { sync(''); toast('ما انتشر. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
}
async function lookBack() {
  let d; try { d = await db.get('shots/site-prev'); } catch { return toast('ما قدرنا نفتحها. تأكدي من الإنترنت.'); }
  if (!d?.json) return toast('ما فيه نسخة سابقة بعد');
  look = siteClean(JSON.parse(d.json)); lookDraw(); lookKeep(); toast('هذي النسخة السابقة. انشريها إذا تبينها ترجع للقرّاء.');
}
async function lookHello() {
  if (!mail) return toast('الإرسال يشتغل من الموقع المنشور');
  toast('نرسلها…'); let r; try { r = await mail.call('hello', { w: Object.fromEntries(Object.entries(look).filter(x => x[0].startsWith('hello'))) }); } catch { r = {}; }
  toast(r.ok ? `وصلت إلى ${r.to}` : r.err === 'full' ? 'انتهى حد جيميل اليوم. جرّبي بكرة.' : 'انقطع الاتصال وما تأكدنا. شوفي بريدك قبل ما تعيدين.');
}
addEventListener('message', e => {
  const fr = main.querySelector('.look iframe'); if (!fr || e.source !== fr.contentWindow || e.origin !== location.origin) return;
  if (e.data?.ready) return lookFrame({ go: lookPage });
  const k = e.data?.edit, part = SITE_PARTS.find(p => p[2].some(x => x[0] === k)); if (!part) return;
  lookOne = part[0]; main.querySelectorAll('.desk details').forEach(d => { d.open = d.dataset.part === part[0]; });
  const i = $('#lk-' + k); i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus({ preventScroll: true });
});

// ---------- الأرشيف ----------
const ATYPES = { essay: 'مقال', issue: 'عدد', athar: 'أثر', jathwa: 'جِذوة', wamda: 'ومضة', mazeed: 'مَزيد الجُمعة' };
const BLOGGED = new Set(['essay', 'issue']); // اللي ينعرض في المدونة العامة
let arcOn = '', reading = '', arcType = '', arcFind = '';
function openArchive() {
  if (arcOn || !db) return;
  arcOn = 'wait';
  db.collection('archive').onSnapshot(s => {
    S.archive = new Map(s.docs.map(d => [d.id, d.data()]));
    if (!s.metadata.fromCache || s.docs.length) arcOn = 'on';
    if (['archive', 'publish', 'stats', 'home'].includes(tab())) draw(); if (tab() === 'look') lookIssues();
  }, () => { arcOn = 'bad'; if (tab() === 'archive') draw(); });
}
// القديم المحفوظ + أعداد الموقع اللي انعلّم إنها نزلت
const past = () => [...all('archive'), ...issues().filter(i => Object.values(i.pub || {}).some(Boolean) && !(get('archive', 'n' + i.id) && !get('archive', 'n' + i.id).gone)).map(i => ({ id: 'issue:' + i.id, type: 'issue', title: i.topic || 'عدد بلا عنوان', sub: opener(i), date: i.date, at: i.at }))]
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.type === 'essay' ? -1 : 1));
const bare = t => (t || '').replace(/<[^>]+>/g, ' ').replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const fullDay = d => hijri(d);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
const safeImg = u => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
function archiveView() {
  const a = reading && get('archive', reading);
  if (a && !a.gone) return `<div class="wrap read"><div class="row"><button data-act="arcBack">رجوع للأرشيف</button></div>
    <p class="tag">${esc(ATYPES[a.type] || '')}، ${esc(fullDay(a.date))}${a.pen ? `، ${esc(a.pen)}` : ''}</p><h1>${esc(a.title)}</h1>${a.sub ? `<p class="sub">${esc(a.sub)}</p>` : ''}
    <div class="row"><button data-act="arcCopy" data-id="${esc(a.id)}">انسخي النص بالتنسيق</button>${safeUrl(a.url) ? `<a class="btn" href="${safeUrl(a.url)}" target="_blank" rel="noopener">افتحيه في كتابة</a>` : ''}</div>
    ${!BLOGGED.has(a.type) ? '' : `<div class="row pubbed"><span>${a.pub ? 'منشور في المدونة العامة، والكل يقدر يقرأه.' : 'مو منشور في المدونة. ما يشوفه إلا أنتما.'}</span><button ${a.pub ? '' : 'class="main"'} data-act="arcPub" data-id="${esc(a.id)}">${a.pub ? 'أخفيه من المدونة' : 'انشريه في المدونة'}</button>${a.pub ? `<a class="btn" href="/blog/${esc(a.id)}" target="_blank">شوفيه في المدونة</a>${mail ? `<button data-act="mailOpen" data-id="${esc(a.id)}">رسالته البريدية</button>` : ''}` : ''}</div>`}
    <div class="body">${richLinks(richClean(a.html || '')).replace(/⟦(\d+)⟧/g, (_, n) => `<img data-shot="${esc(a.id)}~${n}" alt="صورة من العدد">`)}</div>
    ${a.pics?.length ? `<h2 class="sec">صور العدد</h2><div class="pics">${a.pics.map(n => `<figure><img data-shot="${esc(a.id)}~${+n}" alt="صورة العدد"><button data-act="arcSave" data-id="${esc(a.id)}~${+n}">حفظ الصورة</button></figure>`).join('')}</div>` : ''}
    <div class="row margin"><button class="quiet" data-act="arcDel" data-id="${esc(a.id)}">حذف من الأرشيف</button></div></div>`;
  const every = past(), q = bare(arcFind.trim()), l = every.filter(x => (!arcType || x.type === arcType) && (!q || bare([x.title, x.sub, x.pen, x.html].join(' ')).includes(q)));
  const types = Object.keys(ATYPES).filter(t => every.some(x => x.type === t));
  return `<div class="wrap"><h2 class="sec">أعداد شذرات السابقة</h2>
    <p class="row"><span class="tag">المقالات المنشورة تظهر للناس في مدونتكم، وبطاقات السوشل ميديا تبقى هنا لكم.</span><a class="btn" href="/blog" target="_blank">افتحي المدونة</a></p>
    <div class="row"><input id="arcFind" type="search" data-loose placeholder="ابحثي في العناوين والنصوص" aria-label="بحث في الأرشيف" autocomplete="off"></div>
    <div class="kinds arcKinds"><button data-act="arcType" data-id="" aria-pressed="${!arcType}">الكل <small>${ar(every.length)}</small></button>${types.map(t => `<button data-act="arcType" data-id="${t}" aria-pressed="${arcType === t}">${ATYPES[t]} <small>${ar(every.filter(x => x.type === t).length)}</small></button>`).join('')}</div>
    ${arcOn === 'wait' ? '<p class="tag">نفتح الأرشيف…</p>' : arcOn === 'bad' ? '<p class="tag">ما قدرنا نفتح الأرشيف. حدّثي الصفحة.</p>' : l.length ? '' : `<p>${every.length ? 'ما لقينا شي بهذا البحث.' : 'الأرشيف فاضي. أضيفي أول عدد من تحت.'}</p>`}
    <div class="shelf">${l.map(x => `<button class="past" data-act="arcOpen" data-id="${esc(x.id)}">${BLOGGED.has(x.type) ? '<span class="cover">' : ''}${safeImg(x.thumb) ? `<img src="${safeImg(x.thumb)}" alt="" loading="lazy">` : `<span class="nopic">${BLOGGED.has(x.type) ? 'ش' : esc(x.title)}</span>`}${BLOGGED.has(x.type) ? `<span class="mast" aria-hidden="true"><span class="nm">شَذرات المِحبرة</span><span class="ln"><span class="tt${(x.title || '').length > 18 ? ' long' : ''}">${esc(x.title || '')}</span><span class="mo">${esc(fullDay(x.date))}</span></span></span></span>` : ''}<span class="tag">${ATYPES[x.type] || ''}، ${esc(nice(x.date))}${x.id.startsWith('issue:') || x.pub || !BLOGGED.has(x.type) ? '' : '، مو منشور'}</span><b>${esc(x.title)}</b>${x.sub ? `<span class="tag two">${esc(x.sub)}</span>` : ''}</button>`).join('')}</div>
    <details class="margin"><summary>إضافة عدد قديم</summary><form class="newidea" data-form="past"><input id="pTitle" data-loose placeholder="العنوان" aria-label="العنوان"><select id="pType" aria-label="النوع">${Object.entries(ATYPES).filter(([t]) => t !== 'issue').map(([t, n]) => `<option value="${t}">${n}</option>`).join('')}</select>${dateBox('pDate', today())}<input id="pUrl" data-loose placeholder="رابط المقال (اختياري)" aria-label="رابط المقال" dir="ltr"><textarea id="pText" data-loose rows="4" placeholder="النص (اختياري)" aria-label="النص"></textarea><label>الصور<input id="pPics" type="file" accept="image/*" multiple></label><button class="main">أضيفيه للأرشيف</button></form></details></div>`;
}
const shotCache = {};
function loadShots() {
  main.querySelectorAll('img[data-shot]:not([src])').forEach(async e => {
    const id = e.dataset.shot; if (e.dataset.busy) return; e.dataset.busy = 1;
    try { shotCache[id] ||= safeImg((await db.get('shots/' + id))?.src); } catch {}
    if (shotCache[id]) e.src = shotCache[id]; else e.alt = 'ما تحمّلت الصورة';
  });
}
async function shrink(file, max, q) {
  const b = await createImageBitmap(file), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
// الصور تتغير صلاحيتها مع العدد: تنفتح قبله، وتنقفل بعده
const shotIds = a => [...new Set([...(a.pics || []).filter(n => !a.social?.includes(n)), ...[...(a.html || '').matchAll(/⟦(\d+)⟧/g)].map(m => +m[1])])].map(n => `shots/${a.id}~${n}`);
async function setPub(id, on) {
  const a = get('archive', id), pics = () => Promise.all(shotIds(a).map(p => db.doc(p).update({ pub: on })));
  sync('يُحفظ…');
  try { if (on) await pics(); await db.doc('archive/' + id).update({ pub: on, at: Date.now() }); if (!on) await pics(); }
  catch { toast('ما تغيّر النشر. تأكدي من الإنترنت وجرّبي مرة ثانية.'); return false; }
  finally { sync(''); }
  S.archive.set(id, { ...a, pub: on }); draw(true); toast(on ? 'انتشر في المدونة' : 'انخفى من المدونة'); return true;
}
// صورة غلاف المجلة تنحفظ مع العدد، بحجم يكفي للنشر وما يتعدّى حد القاعدة
async function setPhoto(file) {
  const id = `${cur}~mag`; sync('نجهّز الصورة…');
  try {
    let max = 1600, src = await shrink(file, max, .86);
    while (src.length > 700000 && max > 700) src = await shrink(file, max -= 200, .82);
    edit('cards', id, { photo: src, pos: 50 }); draw(true);
  } catch { sync(''); toast('ما قدرنا نفتح الصورة. جرّبي صورة JPG أو PNG.'); }
}
async function magThumb() {
  const c = get('cards', `${cur}~mag`), src = safeImg(c?.photo); if (!src) return '';
  const { img } = await withPhoto({ photo: src }), k = document.createElement('canvas'); k.width = 480; k.height = 600;
  fillPhoto(k.getContext('2d'), img, 480, 600, c.pos ?? 50); return k.toDataURL('image/jpeg', .78);
}
// عدد من الموقع نفسه: نصوص الثنتين تصير صفحة في المدونة. صور السوشل ميديا ما تنشر فيها
async function toBlog() {
  const i = issue(), l = allSheets().filter(s => s.text);
  if (!i.topic?.trim()) return toast('اكتبي موضوع العدد أول، لأنه عنوان الصفحة');
  if (!l.length || l.some(s => !s.done)) return toast('المدونة تنتظر «إنهاء النص» من كل وحدة كتبت');
  if (l.some(s => !shown(s))) return toast('افتحي نص صديقتك في صفحة الكتابة أول، عشان تعرفين وش بينتشر');
  sync('ننشر العدد…');
  const id = 'n' + i.id, o = opener(i);
  const out = { type: 'issue', title: i.topic.trim(), sub: [o, o && i.poet].filter(Boolean).join('\n'), date: i.date || today(), url: '', html: richClean((i.swap ? [...l].reverse() : l).map(s => `${penOf(s.by) ? `<h2>${esc(penOf(s.by))}</h2>` : ''}${htmlOf(s)}`).join('')), thumb: '', pics: [], pen: '', pub: true, gone: false, at: Date.now() };
  try {
    out.thumb = await magThumb();
    await db.doc('archive/' + id).set(out);
    S.archive.set(id, out);
  } catch { sync(''); return toast('ما قدرنا ننشر العدد. تأكدي من الإنترنت وجرّبي مرة ثانية.'); }
  sync(''); draw(true); toast('انتشر العدد في المدونة');
}
async function addPast() {
  const title = $('#pTitle').value.trim(); if (!title) return toast('اكتبي العنوان');
  const id = rid(), files = [...$('#pPics').files], text = $('#pText').value.trim(), pics = []; let thumb = '';
  const d = { type: $('#pType').value, title, date: $('#pDate').value || today(), url: $('#pUrl').value.trim(), html: text ? richFrom(text) : '', first: Date.now() };
  sync('يُحفظ…');
  try {
    for (const [n, f] of files.entries()) { await db.doc(`shots/${id}~${n}`).set({ src: await shrink(f, 1080, .8) }); if (!n) thumb = await shrink(f, 420, .72); pics.push(n); }
  } catch { return toast('ما قدرنا نحفظ الصورة. جرّبي صورة JPG أو PNG.'); }
  edit('archive', id, { ...d, pics, thumb }); ['pTitle', 'pUrl', 'pText', 'pPics'].forEach(i => { $('#' + i).value = ''; }); draw(true); toast('انضاف للأرشيف');
}

// ---------- من موجودة الآن ----------
let typing;
function presence() {
  const o = peers.filter(p => !p.isMe && p.kind === 'viewer');
  const p = o[0]?.presence, where = TABS.find(t => t[0] === p?.tab)?.[1];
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
function open(id) { cur = id; draft = null; $('#remark').close(); $('#selbar').hidden = true; pick = 'cover'; ls.set('issue', id); }
const drop = (c, id, msg) => { edit(c, id, { gone: true }); draw(true); toast(msg, () => { edit(c, id, { gone: false }); if (c === 'issues') open(id); draw(true); }); };

const ACT = {
  new: () => newIssue(),
  done() {
    const s = get('sheets', mine());
    if (s?.done) { edit('sheets', mine(), { done: false }); return toast('رجع مسودة، وما عاد يظهر لصديقتك'); }
    if (!s?.text?.trim()) return toast('اكتبي نصّك أول');
    edit('sheets', mine(), { done: true }); toast('انتهى نصّك، وصار يظهر لصديقتك', () => { edit('sheets', mine(), { done: false }); draw(); });
  },
  peek() { ls.set('peek:' + cur, '1'); },
  start: k => edit('issues', cur, { kind: k }),
  copySheet(id) { const s = get('sheets', id); if (!s?.text) return toast('الورقة فاضية'); return copy(richPlain(htmlOf(s)), richClean(htmlOf(s), { out: true })); },
  img(id) { pick = id; if (!get('sheets', id)?.text) return toast('الورقة فاضية'); location.hash = 'images'; },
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
  delIssue: () => drop('issues', cur, 'انحذف العدد'),
  delCard: id => drop('cards', id, 'انحذفت الشذرة'),
  magClear: id => { edit('cards', id, { photo: '' }); draw(true); },
  ideaDel: id => drop('ideas', id, 'انحذفت الفكرة'),
  extra(t) { const id = `${cur}~${t}~${rid()}`; edit('cards', id, {}); pick = id; },
  arcOpen(id) { if (id.startsWith('issue:')) { open(id.slice(6)); location.hash = 'write'; } else { reading = id; draw(true); scrollTo(0, 0); } },
  arcBack() { reading = ''; draw(true); scrollTo(0, 0); },
  arcType(t) { arcType = t; },
  arcPub: id => setPub(id, !get('archive', id).pub),
  toBlog: () => toBlog(),
  mailOpen, mailFresh: () => mailStatus(true), mailShut: () => $('#post').close(), mailAsk: () => mailGo(true), mailBack: () => mailGo(), mailTest: () => mailDo('test'), mailSend: () => mailDo('send'),
  async arcDel(id) { if (get('archive', id).pub && !await setPub(id, false)) return; reading = ''; drop('archive', id, 'انحذف من الأرشيف'); },
  arcCopy(id) { const h = (get('archive', id).html || '').replace(/⟦\d+⟧/g, ''); return copy(richPlain(h), richClean(h, { out: true })); },
  async arcSave(id) { const s = shotCache[id]; if (!s) return; await save(`${fname(get('archive', id.split('~')[0])?.title || 'شذرات')}-${+id.split('~')[1] + 1}.jpg`, await (await fetch(s)).blob()); },
  askKeep(id) { const x = get('suggest', id); edit('ideas', rid(), { topic: '', idea: x.text, sadr: '', ajz: '', poet: '', from: x.name || 'بدون اسم', by: uid, first: Date.now(), love: {} }); edit('suggest', id, { gone: true }); draw(true); toast('احتفظنا بالاقتراح'); },
  statFresh: () => statsLoad(true), statRead: () => statRead($('#statText').value), statAdd: statSave, statNo: () => { statNew = null; }, statDel,
  lookUp: id => lookMove(id, -1), lookDown: id => lookMove(id, 1), lookSave, lookBack, lookHello,
  lookUndo() { look = null; ls.set('look', ''); lookOpen(); },
  lookBase(id) { const d = siteClean(); SITE_PARTS.find(p => p[0] === id)[2].forEach(x => { look[x[0]] = d[x[0]]; }); lookOne = id; lookDraw(); lookKeep(); },
  lookPhone() { lookPhone = !lookPhone; main.querySelector('[data-act=lookPhone]').setAttribute('aria-pressed', lookPhone); lookFit(); },
  lookNight() { lookNight = !lookNight; main.querySelector('[data-act=lookNight]').setAttribute('aria-pressed', lookNight); lookFrame(); },
  askDrop: id => drop('suggest', id, 'انحذف الاقتراح'),
  love: id => edit('ideas', id, { love: { ...get('ideas', id).love, [uid]: !get('ideas', id).love?.[uid] } }),
  use(id) { const i = get('ideas', id); newIssue({ kind: i.sadr || i.ajz ? 'bayt' : 'topic', idea: i.idea || '', topic: i.topic || '', sadr: i.sadr || '', ajz: i.ajz || '', poet: i.poet || '' }); },
  pub(k) { const p = issue().pub || {}; edit('issues', cur, { pub: { ...p, [k]: p[k] ? '' : today() } }); },
  swap: () => edit('issues', cur, { swap: !issue().swap }),
  copyTitle: () => copy(issue().topic || ''),
  copyArticle(id) { const a = article(id); copy(a.text, a.html); },
  copyCaption: () => copy([cardText(items()[0]), 'العدد كامل في نشرة شَذرات المِحبرة'].join('\n\n')),
  copyCard: () => copy(cardText(picked())),
  async saveOne(k) { const [i, j] = k.split('.').map(Number), s = shots[i], c = s.pages[j]; await save(shotName(picked(), s.t, j, s.pages.length), await blobOf(c), c); },
  saveAll: () => filled(picked()) ? pack([picked()], `${fname(picked().name)}-${hijriFile(issue()?.date || today())}`) : toast('اكتبي النص أول'),
  packAll() { const l = items().filter(filled); return l.length ? pack(l, stamp()) : toast('ما فيه نصوص جاهزة بعد'); },
};
$('#new').onclick = () => newIssue();
function menu(on) { document.body.classList.toggle('menu', on); $('#burger').setAttribute('aria-expanded', on); if (on) requestAnimationFrame(() => $('#tabs button').focus()); }
$('#burger').onclick = () => menu(!document.body.classList.contains('menu'));
$('#shade').onclick = () => menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { menu(false); $('#burger').focus(); } });
$('#issuePick').onchange = e => { flushAll(); open(e.target.value); tell({ issue: cur }); draw(true); };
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
  if (go) location.hash = go;
  else if (i) { flushAll(); open(i); if (!ISSUE_TABS.includes(tab())) location.hash = 'write'; tell({ issue: i }); draw(true); }
  else if (p) { pick = p; draw(true); }
  else if (act) { b.disabled = act === 'packAll' || act === 'saveAll'; try { await ACT[act](id); } finally { b.disabled = false; } draw(); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.dataset.form === 'past') return addPast();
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
  if (e.target.dataset?.lk) return lookEdit(e.target);
  if (e.target.id === 'statFind') { statFind = e.target.value; return draw(); }
  if (e.target.id === 'arcFind') { arcFind = e.target.value; return draw(); }
  const w = e.target.closest?.('[data-rich]');
  if (w) {
    const html = richClean(w.innerHTML); w.dataset.raw = html; blank(w);
    edit('sheets', w.dataset.rich, { html, text: richText(html) }, 500);
    tell({ typing: cur }); clearTimeout(typing); typing = setTimeout(() => tell({ typing: null }), 2500);
    return draw();
  }
  const { c, i, k } = e.target.dataset; if (!k) return;
  edit(c, i, { [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value }, 500);
  draw();
});
for (const ev of ['pointerover', 'focusin', 'click']) document.addEventListener(ev, e => { const b = e.target.closest?.('[data-tip]'); if (b) $('#statTip').textContent = b.dataset.tip; });
document.addEventListener('change', e => {
  if (e.target.id === 'lookPage') { lookPage = e.target.value; return lookFrame({ go: lookPage }); }
  if (e.target.id === 'statFile') { const f = e.target.files[0]; if (f) f.size > 5e6 ? toast('الملف كبير. اختاري ملف الإيميلات فقط.') : f.text().then(t => statRead(t, f.name)); return; }
  const hj = e.target.closest?.('.hj');
  if (hj) { const q = k => +hj.querySelector(`[data-h=${k}]`).value, i = hj.querySelector('input'); i.value = hijriIso(q('y'), q('m'), q('d')) || i.value; i.dispatchEvent(new Event('input', { bubbles: true })); return fillDates(); }
  if (e.target.id === 'magPic') return e.target.files[0] && setPhoto(e.target.files[0]); if (e.target.id === 'size') { size = e.target.value; ls.set('size', size); draw(true); } });
addEventListener('hashchange', () => { reading = ''; tell({ tab: tab() }); draw(true); scrollTo(0, 0); });

// ---------- التشغيل ----------
async function boot(hot = {}) {
  draw(true);
  const slow = setTimeout(() => loaded || banner('الاتصال بطيء، لسا نحاول نفتح الدفتر…'), 10000);
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  use('downloads')?.then(d => downloads = d);
  use('mail')?.then(m => { mail = m; if (tab() === 'publish') { mailStatus(); draw(true); } if (tab() === 'stats' || tab() === 'home') { statsLoad(); draw(true); } });
  ls.set('writer', '1'); // زيارات الكاتبتين للمدونة ما تنحسب
  [db, user] = await Promise.all([use('db'), use('user')]);
  uid = (await user?.id()) || 'me';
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
