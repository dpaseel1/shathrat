// نشرة شذرات من جيميل شذرات. مشروع مستقل في script.google.com بحساب شذرات.
// الصلاحيات: إرسال فقط. ما تقدر تقرأ رسائل الجيميل ولا ملفاته.
// المشتركون محفوظون داخل المشروع نفسه (Script Properties)، والموقع ما يوصله إلا عددهم.
const PROJECT = 'shathrat-e6f6e', SITE = 'https://shathrat101.web.app', NAME = 'شَذرات المِحبرة';
const DAILY = 60;    // أكثر عدد اشتراكات جديدة باليوم، عشان ما أحد يعبّي القائمة
const KEEP = 10;     // نتركها من حد اليوم للترحيب والتجارب
const ON = 'on', WAIT = 'wait', MOST = 800; // سقف المشتركين، أبعد بكثير من حد جيميل
const OPEN = true;   // الاشتراك مفتوح، بإذن الكاتبتين. والترحيب لمن يشترك بنفسه، ويتوقف من «تعديل النشرة»
const HOUR = 3600000, EXEC = 'https://script.google.com/macros/s/AKfycbzKhQpYOFqZGGUTw5SfwnD54cW-12xiqzj3nK9QHz0uDcrkrl04ro2OmE_V5lDsGuW9/exec';

const props = () => PropertiesService.getScriptProperties();
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const safe = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const newKey = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');

function doGet(e) {
  const o = e && e.parameter && e.parameter.o; // فتح رسالة: عدد إجمالي للعدد فقط، بدون أي شي يدل على القارئ
  if (o) try { opened(String(o)); } catch (x) { console.error(x); }
  return ContentService.createTextOutput(NAME);
}
function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.a === 'join') return reply(join(q));
    if (q.a === 'ok') return reply(confirm(q));
    if (q.a === 'no') return reply(leave(q));
    if (q.a === 'hit') return reply(hit(q));
    if (q.a === 'end') return reply(ended(q));
    if (q.a === 'act') return reply(acted(q));
    const me = writer(q.token);
    if (!me) return reply({ err: 'who' });
    if (q.a === 'status') return reply(status());
    if (q.a === 'test') return reply(test(q, me));
    if (q.a === 'send') return reply(send(q));
    if (q.a === 'unplan') return reply(unplan(q));
    if (q.a === 'note') { // تجربة الترحيب: للكاتبة نفسها فقط
      if (!fine(q.m)) return reply({ err: 'what' });
      if (MailApp.getRemainingDailyQuota() < 1) return reply({ err: 'full' });
      note(me, Object.assign({}, q.m, { subject: 'تجربة: ' + q.m.subject }), SITE + '/blog', SITE + '/blog', q.name); return reply({ ok: true, to: me });
    }
    if (q.a === 'stats') return reply(stats());
    if (q.a === 'add') return reply(add(q));
    if (q.a === 'name') return reply(rename(q));
    if (q.a === 'del') return reply(del(q));
    return reply({ err: 'what' });
  } catch (x) { console.error(x); return reply({ err: 'fail' }); }
}

// الكاتبتان فقط: قاعدة الموقع نفسها هي اللي تقرر إذا صاحبة الطلب وحدة منهما
function writer(token) {
  if (!token || typeof token !== 'string' || token.length > 5000) return '';
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/people?pageSize=1', { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return '';
  return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString()).email || '';
}

// ---------- الحفظ ----------
// كل مشترك خانة: s:المفتاح = [الإيميل، الحالة، منذ، آخر عدد، الاسم]
const row = (k, v) => { const [email, state, since, last, name] = JSON.parse(v); return { key: k.slice(2), email: email, state: state, since: since, last: last, name: name || '' }; };
const rows = () => { const all = props().getProperties(); return Object.keys(all).filter(k => k.slice(0, 2) === 's:').map(k => row(k, all[k])); };
const put = r => props().setProperty('s:' + r.key, JSON.stringify([r.email, r.state, r.since, r.last, r.name || '']));
const drop = r => props().deleteProperty('s:' + r.key);
function locked(f) {
  const l = LockService.getScriptLock(); l.waitLock(20000);
  try { return f(); } finally { l.releaseLock(); }
}

// الاسم حروف عربية فقط، كلمة أو كلمتين. كذا ما يقدر أحد يدس رابط أو إعلان في رسالة ترحيب
const nameOf = t => { const n = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return n.length <= 24 && /^[\u0621-\u063a\u0641-\u0652]{2,}( [\u0621-\u063a\u0641-\u0652]{2,})?$/.test(n) ? n : ''; };
// {{name|البديل}} تتعبّى باسم القارئ، وإذا ما عندنا اسمه بالبديل
const named = (t, name) => t.replace(/\{\{name(?:\|([^{}|]{0,300}))?\}\}/g, (_, d) => nameOf(name) || d || 'صديقنا');

// ---------- الاشتراك ----------
function join(q) {
  if (!OPEN) return { err: 'full' };
  if (q.site) return { ok: true }; // خانة مخفية، ما يعبّيها إلا برنامج
  const email = String(q.email || '').trim().toLowerCase();
  if (email.length > 120 || !MAIL_OK.test(email)) return { err: 'email' };
  const name = nameOf(q.name); if (q.name && !name) return { err: 'name' };
  const out = locked(() => {
    const now = Date.now(), all = rows();
    const old = all.find(r => r.email === email);
    // نفس الرد دائمًا، عشان ما أحد يعرف مين مشترك
    if (old && old.state === ON) return null;
    const day = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd'), c = JSON.parse(props().getProperty('joins') || '{}'), n = c.day === day ? c.n : 0;
    if (n >= DAILY || (!old && all.length >= MOST)) return { err: 'full' };
    props().setProperty('joins', JSON.stringify({ day: day, n: n + 1 }));
    const r = { key: old ? old.key : newKey(), email: email, state: ON, since: now, last: '', name: name || (old ? old.name : '') };
    put(r); month(m => { up(m, 'join'); m.subs = on(); }); return { fresh: r };
  });
  if (out && out.err) return out;
  if (out) welcome(out.fresh);
  return { ok: true };
}
// الترحيب مرة وحدة، وإذا كان مشغّل من «تعديل النشرة» فقط. وإذا تعذّر إرساله يبقى الاشتراك صحيح
function welcome(r) {
  try { const d = OPEN && design(); if (d && d.on === true && hearty(d.hello) && MailApp.getRemainingDailyQuota() > KEEP) greet(r, d.hello); } catch (x) { console.error(x); }
}
const hearty = m => fine(m) && m.html.indexOf('{{no}}') > 0;
const greet = (r, m) => note(r.email, m, SITE + '/blog?from=mail', SITE + '/blog#no=' + r.key, r.name);
const byKey = k => { const v = /^[0-9a-f]{64}$/.test(k || '') && props().getProperty('s:' + k); return v ? row('s:' + k, v) : null; };
function confirm(q) { // لروابط التأكيد القديمة فقط. الاشتراك الآن مباشر
  let fresh = null;
  const out = locked(() => { const r = byKey(q.key); if (!r) return { err: 'old' }; if (r.state !== ON) { r.state = ON; r.since = Date.now(); put(r); fresh = r; } return { ok: true }; });
  if (fresh) welcome(fresh);
  return out;
}

// الترحيب الأصلي، لين تحفظ الكاتبتان نسختهما من «تعديل النشرة»
const HELLO = {"from":"شَذرات المِحبرة","subject":"أهلًا بك في شَذرات المِحبرة","html":"<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><meta name=\"color-scheme\" content=\"light dark\"><meta name=\"supported-color-schemes\" content=\"light dark\">\n<style>@font-face{font-family:Hail;src:url(https://shathrat101.web.app/hail.woff) format('woff')}</style>\n<style>:root{color-scheme:light dark}@media (prefers-color-scheme:dark){.pp{background:#360a0f!important;color:#efe6cf!important}.hd{color:#e8cfa6!important}.mt,.mt a{color:#c9ab93!important}.ln{border-color:#6d3434!important}.go{background:#efe6cf!important;color:#3d090d!important}.mk,.mk *{color:#3d090d!important}}</style></head>\n<body class=\"bg\" style=\"margin:0\"><div class=\"bg\" dir=\"rtl\" style=\"padding:20px 8px;text-align:right\"><div class=\"pp\" style=\"max-width:640px;margin:auto;background:#fffef3;color:#3d090d;border-radius:10px;overflow:hidden;padding-bottom:24px;font-family:Hail,Amiri,'Traditional Arabic','Geeza Pro','Times New Roman',serif;font-size:20px;line-height:2;text-align:right\">\n<div style=\"padding:26px 24px 10px\"><p class=\"hd\" style=\"font-size:30px;font-weight:bold;color:#8b0a1a;margin:0 0 14px;line-height:1.5\">أهلًا بك بيننا..</p><p style=\"margin:0 0 16px\">سعدنا بانضمامك، ومن اليوم لك في هذه المساحة الدافئة مكان..</p><p style=\"margin:0 0 16px\">ستصلك شَذراتنا في بريدك فور نشرها، وإن شغلتك الأيام عنها، فهي تنتظرك حتى تعود.</p><p style=\"margin:0 0 16px\">وإلى أن نلتقي في العدد القادم، هذا آخر ما خطّته محبرتنا:</p><p dir=\"rtl\" style=\"margin:12px 0;text-align:center\"><a class=\"go\" href=\"https://shathrat101.web.app/blog?from=mail\" style=\"display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:8px 26px;border-radius:8px\">اقرأ العدد الأخير</a></p><p class=\"hd\" style=\"margin:16px 0 0;color:#8b0a1a\">مع كل الامتنان،<br>ومضة، وأثر..</p></div>\n<div style=\"padding:8px 24px 0\"><p class=\"mt ln\" dir=\"rtl\" style=\"border-top:1px solid #dcc39f;padding-top:14px;margin:0;font-size:15px;line-height:1.8;color:#7c4a45;text-align:center\"><span style=\"display:block;padding-bottom:4px\"><a href=\"https://www.instagram.com/shathrat101\" title=\"انستغرام\" style=\"display:inline-block;padding:6px 9px;text-decoration:none;color:#7c4a45\"><img src=\"https://shathrat101.web.app/instagram.png\" width=\"26\" height=\"26\" alt=\"انستغرام\" style=\"display:block;border:0\"></a><a href=\"https://whatsapp.com/channel/0029VbEXAw31yT29IKUeNp1u\" title=\"واتساب\" style=\"display:inline-block;padding:6px 9px;text-decoration:none;color:#7c4a45\"><img src=\"https://shathrat101.web.app/whatsapp.png\" width=\"26\" height=\"26\" alt=\"واتساب\" style=\"display:block;border:0\"></a></span><a href=\"https://shathrat101.web.app/blog?from=mail\" style=\"color:#7c4a45\">موقع شَذرات المِحبرة</a> · <a href=\"{{no}}\" style=\"color:#7c4a45\">إلغاء الاشتراك</a></p></div></div></div></body></html>","text":"أهلًا بك بيننا..\n\nسعدنا بانضمامك، ومن اليوم لك في هذه المساحة الدافئة مكان..\n\nستصلك شَذراتنا في بريدك فور نشرها، وإن شغلتك الأيام عنها، فهي تنتظرك حتى تعود.\n\nوإلى أن نلتقي في العدد القادم، هذا آخر ما خطّته محبرتنا:\n\nhttps://shathrat101.web.app/blog?from=mail\n\nمع كل الامتنان،\nومضة، وأثر..\n\nإلغاء الاشتراك: {{no}}"};
// ---------- الترحيب: جاهز من صفحة «النشرة» في الموقع، وما يكتبها إلا الكاتبتان ----------
function design() {
  try {
    const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/shots/mail', { muteHttpExceptions: true });
    const c = r.getResponseCode();
    if (c === 200) return JSON.parse(JSON.parse(r.getContentText()).fields.notes.stringValue);
    if (c === 403 || c === 404) return { on: true, hello: HELLO }; // ما انحفظ شكل للنشرة بعد
  } catch (x) { console.error(x); }
  return null;
}
const fine = m => !!m && typeof m.subject === 'string' && !!m.subject.trim() && m.subject.length < 250 && typeof m.html === 'string' && m.html.length > 50 && m.html.length < 100000 && typeof m.text === 'string' && m.text.length < 50000;
const sender = m => (typeof m.from === 'string' && m.from.replace(/[\r\n<>"]/g, '').trim().slice(0, 80)) || NAME;
function note(to, m, go, no, name) {
  const fill = t => named(t, name).split('{{go}}').join(go).split('{{no}}').join(no);
  MailApp.sendEmail({ to: to, name: sender(m), subject: named(m.subject, name), body: fill(m.text), htmlBody: fill(m.html) });
}
const leave = q => locked(() => { const r = byKey(q.key); if (r) { drop(r); if (r.state === ON) { props().setProperty('gone', String(+(props().getProperty('gone') || 0) + 1)); month(m => { up(m, 'gone'); m.subs = on(); }); } } return { ok: true }; }); // ينحذف إيميله بالكامل

// ---------- الإحصائيات: أرقام فقط ----------
const ID = /^[\w-]{1,60}$/, get = (k, d) => JSON.parse(props().getProperty(k) || d), set = (k, v) => props().setProperty(k, JSON.stringify(v));
// أرقام الشهر الهجري: r:1448-07 للمدونة والمشتركين، و g:1448-07 للأعداد. كلها مجاميع، بدون أي شي يدل على قارئ
// أطوال أشهر أم القرى من ١٤٤٨ إلى ١٤٧٧، كل سنة رقم: البت ١ يعني شهر ٣٠ يوم
const MOONS = [2778,1748,1701,2855,2637,1197,1389,2906,1876,3913,3730,3366,2646,854,1717,2986,2962,2853,1675,2715,1370,2778,1460,3497,2898,2714,1334,630,1397,2802], MOON0 = Date.UTC(2026, 5, 16);
const today = () => Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd');
function hijri(day) {
  let n = Math.round((Date.parse(day + 'T00:00:00Z') - MOON0) / 86400000);
  for (let y = 0; y < MOONS.length; y++) for (let m = 0; m < 12; m++) { const len = MOONS[y] >> m & 1 ? 30 : 29; if (n < len) return (1448 + y) + '-' + ('0' + (m + 1)).slice(-2); n -= len; }
  return '1478-01';
}
const up = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
const on = () => rows().filter(r => r.state === ON).length;
// العدّ ما يوقف الاشتراك ولا الإرسال لو تعطّل
function month(f) { try { const k = 'r:' + hijri(today()), m = get(k, '{}'); f(m); set(k, m); } catch (x) { console.error(x); } }
function issue(p, f) { try { const k = 'g:' + hijri(today()), g = get(k, '{}'), ids = Object.keys(g), had = ids.indexOf(p) >= 0; if (p.slice(0, 2) === '__') return; if (!had && ids.length >= 120) delete g[ids.sort((a, b) => g[a][0] - g[b][0])[0]]; const v = had ? g[p] : [0, 0, 0, 0, 0, 0]; f(v); g[p] = v; set(k, g); } catch (x) { console.error(x); } } // [قراءات، من البريد، ثواني، كم قراءة انقاست، كمّلوه، مشاركات]
const SRC = ['mail', 'insta', 'wa', 'kitabh', 'substack', 'x', 'search', 'direct', 'other'], DEV = ['phone', 'tablet', 'desktop'], ACTS = ['share', 'join', 'ask', 'find', 'kitabh', 'substack', 'instagram', 'whatsapp'];
// سقف يومي لباقي الأرقام، عشان ما أحد يستنزف الأداة
function room() { const d = today(), c = get('acts', '{}'), n = c.day === d ? c.n : 0; if (n >= 5000) return false; set('acts', { day: d, n: n + 1 }); return true; }
// مدة القراءة بعد ما يطلع القارئ من الصفحة: ثواني، وهل وصل لآخر العدد
function ended(q) {
  const p = q.p === '' ? '' : String(q.p || '-'), s = Math.round(+q.s); if ((p && !ID.test(p)) || !(s >= 1 && s <= 1800)) return { err: 'what' };
  return locked(() => {
    if (!room()) return { ok: true };
    month(m => { up(m, 'sec', s); if (q.n === true) up(m, 'timed'); if (q.f === true) up(m, 'done'); });
    if (p) issue(p, v => { v[2] += s; if (q.n === true) v[3]++; if (q.f === true) v[4]++; });
    return { ok: true };
  });
}
function acted(q) {
  if (ACTS.indexOf(q.k) < 0) return { err: 'what' };
  return locked(() => { if (room()) { month(m => { m.act = m.act || {}; up(m.act, q.k); }); if (q.k === 'share' && ID.test(q.p || '')) issue(q.p, v => { v[5]++; }); } return { ok: true }; });
}
function hit(q) {
  const p = q.p === '' ? '' : String(q.p || '-'); if (p && !ID.test(p)) return { err: 'what' };
  return locked(() => {
    const d = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd'), k = 'd:' + d.slice(0, 7), m = get(k, '{}'), t = m[d.slice(8)] || [0, 0, 0];
    if (t[0] >= 3000) return { ok: true }; // سقف يومي، عشان ما أحد يستنزف الأداة
    m[d.slice(8)] = [t[0] + 1, t[1] + (q.first ? 1 : 0), t[2] + (q.mail ? 1 : 0)]; set(k, m);
    if (p) { const v = props().getProperty('v:' + p); if (v || props().getKeys().filter(x => x.slice(0, 2) === 'v:').length < 300) { const n = JSON.parse(v || '[0,0]'); set('v:' + p, [n[0] + 1, n[1] + (q.mail ? 1 : 0)]); } issue(p, v => { v[0]++; if (q.mail) v[1]++; }); }
    month(m => {
      const h = +Utilities.formatDate(new Date(), 'Asia/Riyadh', 'H') || 0; m.hr = m.hr || Array(24).fill(0); m.hr[h]++;
      if (q.in !== true) return; // الباقي مرة لكل دخول، مو لكل صفحة
      m.src = m.src || {}; up(m.src, SRC.indexOf(q.src) < 0 ? 'other' : q.src);
      m.dev = m.dev || {}; up(m.dev, DEV.indexOf(q.dev) < 0 ? 'desktop' : q.dev);
      m.cc = m.cc || {}; const c = /^[A-Z]{2}$/.test(q.cc || '') ? q.cc : 'ZZ'; up(m.cc, m.cc[c] || Object.keys(m.cc).length < 40 ? c : 'ZZ');
      up(m, 'in'); if (q.neu === true) up(m, 'neu');
    });
    return { ok: true };
  });
}
function opened(id) {
  if (!ID.test(id)) return;
  locked(() => { const j = job(); if ((j && j.id === id) || sentIds().some(x => x.id === id)) { props().setProperty('o:' + id, String(+(props().getProperty('o:' + id) || 0) + 1)); month(m => up(m, 'open')); } });
}
function stats() {
  const all = props().getProperties(), part = (p, f) => Object.fromEntries(Object.keys(all).filter(k => k.slice(0, 2) === p).map(k => [k.slice(2), f(all[k])])), r = rows();
  return { ok: true, now: hijri(today()), months: part('r:', JSON.parse), reads: part('g:', JSON.parse), days: part('d:', JSON.parse), pages: part('v:', JSON.parse), opens: part('o:', Number), sent: sentIds(), gone: +(all.gone || 0), wait: r.filter(x => x.state === WAIT).length, people: r.filter(x => x.state === ON).map(x => [x.email, x.since, x.name]) };
}
// مشتركون تضيفهم الكاتبتان من كتابة وسبستاك. ما ينرسل لهم ترحيب إلا إذا اختارته الكاتبة، وللجدد فقط
const MAIL_OK = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
function add(q) {
  if (!Array.isArray(q.list) || q.list.length > 2000 || (q.hello && !hearty(q.hello))) return { err: 'what' };
  const fresh = [], left = q.hello ? MailApp.getRemainingDailyQuota() - KEEP : 0;
  const out = locked(() => {
    const have = {}, r = rows(), now = Date.now(), out = {}; let n = 0, old = 0, bad = 0, full = 0, names = 0; r.forEach(x => { have[x.email] = x; });
    q.list.forEach(e => {
      const two = Array.isArray(e), email = String(two ? e[0] : e).trim().toLowerCase(), name = two ? nameOf(e[1]) : '', h = have[email];
      if (email.length > 120 || !MAIL_OK.test(email)) return bad++;
      if (h && h.state === ON) { old++; if (name && !h.name) { h.name = name; out['s:' + h.key] = JSON.stringify([email, ON, h.since, h.last, name]); names++; } return; } // الموجود نكمّل اسمه إذا ناقص
      if (!h && r.length + n >= MOST) return full++;
      const k = h ? h.key : newKey(); out['s:' + k] = JSON.stringify([email, ON, now, '', name]); have[email] = { key: k, state: ON, since: now, last: '', name: name }; fresh.push({ key: k, email: email, name: name }); n++;
    });
    if (q.hello && n > left) return { err: 'many', left: Math.max(0, left) }; // ما نضيف أحد قبل ما نتأكد إن الترحيب يكفيهم كلهم
    if (n || names) props().setProperties(out);
    if (n) month(m => { up(m, 'add', n); m.subs = on(); });
    return { ok: true, n: n, names: names, old: old, bad: bad, full: full };
  });
  if (out.ok && q.hello) { out.hi = 0; fresh.forEach(r => { try { greet(r, q.hello); out.hi++; } catch (x) { console.error(x); } }); }
  return out;
}
// الاسم تعدّله الكاتبتان فقط، وفاضي يعني بدون اسم
function rename(q) {
  const name = nameOf(q.name); if (q.name && !name) return { err: 'name' };
  return locked(() => { const r = rows().find(x => x.email === String(q.email || '')); if (!r) return { err: 'old' }; r.name = name; put(r); return { ok: true, name: name }; });
}
const del = q => locked(() => { const r = rows().find(x => x.email === String(q.email || '')); if (r) { drop(r); if (r.state === ON) month(m => { up(m, 'del'); m.subs = on(); }); } return { ok: true }; });

// ---------- الإرسال ----------
const job = () => JSON.parse(props().getProperty('job') || 'null');
const plan = () => JSON.parse(props().getProperty('plan') || '[]'); // المجدول: [العدد، وقته، مكان رسالته]، الأقرب أول
const sentIds = () => JSON.parse(props().getProperty('sent') || '[]');
function status() {
  const on = rows().filter(r => r.state === ON), j = job();
  return { ok: true, n: on.length, left: MailApp.getRemainingDailyQuota(), sent: sentIds().map(x => x.id), job: j && { id: j.id, done: on.filter(r => r.last === j.id).length, bad: j.bad || 0 }, plan: plan().map(x => ({ id: x.id, at: x.at })) };
}
function check(q) {
  return typeof q.id === 'string' && /^[\w-]{1,60}$/.test(q.id) && typeof q.subject === 'string' && q.subject.trim() && q.subject.length < 250 && typeof q.html === 'string' && q.html.length < 400000 && q.html.indexOf('{{no}}') > 0 && typeof q.text === 'string' && q.text.length < 400000 && (q.head ? /^[A-Za-z0-9+/=]{100,900000}$/.test(q.head) : q.html.indexOf('cid:head') < 0);
}
function post(to, m, no, name) {
  const fill = t => named(t, name).split('{{no}}').join(no);
  const o = { to: to, name: sender(m), subject: named(m.subject, name), body: fill(m.text), htmlBody: fill(m.html) };
  if (m.head) o.inlineImages = { head: Utilities.newBlob(Utilities.base64Decode(m.head), 'image/jpeg', 'shathrat.jpg') };
  MailApp.sendEmail(o);
}
function test(q, me) {
  if (!check(q)) return { err: 'what' };
  if (MailApp.getRemainingDailyQuota() < 1) return { err: 'full' };
  post(me, { from: q.from, subject: 'تجربة: ' + q.subject, html: q.html, text: q.text, head: q.head }, SITE + '/blog', q.name); return { ok: true, to: me };
}
function send(q) {
  if (!check(q)) return { err: 'what' };
  const at = q.at == null ? 0 : q.at;
  if (at && !(typeof at === 'number' && at > Date.now() && at < Date.now() + 31 * 24 * HOUR)) return { err: 'when' };
  return locked(() => {
    if (!at && job()) return { err: 'busy' };
    if (plan().some(x => x.id === q.id)) return { err: 'set' };
    if (job() && job().id === q.id || sentIds().some(x => x.id === q.id)) return { err: 'twice' }; // العدد ما ينرسل مرتين
    if (!at && !rows().some(r => r.state === ON)) return { err: 'none' };
    const all = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify({ from: q.from, subject: q.subject, html: q.html, text: q.text, head: q.head }), 'text/plain', 'm')).getBytes()), bits = {};
    if (all.length > 230000) return { err: 'big' }; // مساحة الحفظ كلها ٥٠٠ ألف
    wipe(); let n = 0; const p = 'm' + Date.now() + ':', had = props().getProperties();
    if (Object.keys(had).reduce((a, k) => a + k.length + had[k].length * (k.slice(0, 2) === 's:' ? 1.5 : 1), 0) + all.length > 470000) return { err: 'room' };
    for (let i = 0; i < all.length; i += 8000) bits[p + n++] = all.slice(i, i + 8000);
    props().setProperties(bits);
    if (at) set('plan', plan().concat({ id: q.id, at: at, bits: n, p: p }).sort((a, b) => a.at - b.at)); else set('job', { id: q.id, bits: n, p: p, bad: 0 });
    if (!at) later(1000); else if (!job()) arm(); return status();
  });
}
function unplan(q) {
  return locked(() => {
    const j = job(); if (j && j.id === q.id) return { err: 'busy' }; // بدأ إرساله
    set('plan', plan().filter(x => x.id !== q.id)); wipe(); if (!j) arm(); return status();
  });
}
// يمسح الرسائل اللي خلصت، ويترك اللي ينرسل الآن والمجدول
const wipe = () => { const keep = [job()].concat(plan()).filter(Boolean).map(x => x.p || 'm:'); props().getKeys().filter(k => /^m\d*:/.test(k) && keep.indexOf(k.slice(0, k.indexOf(':') + 1)) < 0).forEach(k => props().deleteProperty(k)); };
function letter(j) {
  const all = props().getProperties(); let t = ''; for (let i = 0; i < j.bits; i++) t += all[(j.p || 'm:') + i];
  return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(t), 'application/x-gzip', 'm.gz')).getDataAsString('UTF-8'));
}
const calm = () => ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'run').forEach(t => ScriptApp.deleteTrigger(t));
function later(ms) {
  calm();
  ScriptApp.newTrigger('run').timeBased().after(ms).create();
}
// الموعد الجاي للمجدول
function arm() { const p = plan()[0]; if (p) later(Math.max(1000, p.at - Date.now())); else calm(); }
function next() {
  return locked(() => {
    if (job()) return true;
    const p = plan(); if (!p.length || p[0].at > Date.now() + 60000) return false;
    const x = p.shift(); set('job', { id: x.id, bits: x.bits, p: x.p, bad: 0 }); set('plan', p); return true;
  });
}
function run() {
  const one = LockService.getUserLock(); if (!one.tryLock(1000)) return;
  try {
    const start = Date.now();
    if (job() || plan().length) later(600000); // لو انقطع التشغيل فجأة، يرجع يكمل بنفسه
    while (next()) if (!deliver(start)) return;
    locked(arm);
  } finally { one.releaseLock(); }
}
// يرسل لكل مشترك لحاله. إذا خلص حد اليوم أو وقت التشغيل، يكمل الباقي بنفسه
function deliver(start) {
  const j = job(), m = letter(j), withPixel = Object.assign({}, m, { html: m.html.replace('</body>', '<img src="' + EXEC + '?o=' + j.id + '" width="1" height="1" alt="" style="display:block;border:0"></body>') });
  for (;;) {
    if (Date.now() - start > 240000) { later(60000); return false; }
    if (MailApp.getRemainingDailyQuota() <= KEEP) { later(3 * HOUR); return false; }
    const more = locked(() => {
      const r = rows().find(x => x.state === ON && x.last !== j.id); if (!r) return false;
      r.last = j.id; put(r); // قبل الإرسال، عشان ما توصله مرتين لو انقطع
      try { post(r.email, withPixel, SITE + '/blog#no=' + r.key, r.name); } catch (x) { console.error(x); j.bad = (j.bad || 0) + 1; set('job', j); }
      return true;
    });
    if (!more) break;
  }
  locked(() => {
    set('sent', [{ id: j.id, bad: j.bad || 0, to: rows().filter(r => r.last === j.id).length - (j.bad || 0), at: Date.now() }].concat(sentIds()).slice(0, 110));
    props().deleteProperty('job'); wipe(); month(m => { up(m, 'sent'); up(m, 'to', sentIds()[0].to); m.subs = on(); });
  });
  return true;
}
// شغّليها مرة وحدة من المحرر عشان يطلع طلب الإذن
function setup() { console.log('جاهز. باقي من حد اليوم: ' + MailApp.getRemainingDailyQuota() + '، والمشغّلات: ' + ScriptApp.getProjectTriggers().length); UrlFetchApp.fetch(SITE, { muteHttpExceptions: true }); }
// تعرض المشتركين في سجل المحرر، لصاحبة الحساب فقط
function showPeople() { console.log(rows().filter(r => r.state === ON).map(r => r.email).join('\n') || 'ما فيه مشتركين بعد'); }
