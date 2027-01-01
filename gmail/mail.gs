// نشرة شذرات من جيميل شذرات. مشروع مستقل في script.google.com بحساب شذرات.
// الصلاحيات: إرسال فقط. ما تقدر تقرأ رسائل الجيميل ولا ملفاته.
// المشتركون محفوظون داخل المشروع نفسه (Script Properties)، والموقع ما يوصله إلا عددهم.
const PROJECT = 'shathrat-e6f6e', SITE = 'https://shathrat101.web.app', NAME = 'شَذرات المِحبرة';
const DAILY = 60;    // أكثر عدد اشتراكات جديدة باليوم، عشان ما أحد يعبّي القائمة
const KEEP = 10;     // نتركها من حد اليوم للترحيب والتجارب
const ON = 'on', WAIT = 'wait', MOST = 800; // سقف المشتركين، أبعد بكثير من حد جيميل
const OPEN = true;   // الاشتراك مفتوح، بإذن الكاتبتين. الترحيب ما ينرسل إلا إذا شغّلوه من «تعديل النشرة»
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
    const me = writer(q.token);
    if (!me) return reply({ err: 'who' });
    if (q.a === 'status') return reply(status());
    if (q.a === 'test') return reply(test(q, me));
    if (q.a === 'send') return reply(send(q));
    if (q.a === 'note') { // تجربة الترحيب: للكاتبة نفسها فقط
      if (!fine(q.m)) return reply({ err: 'what' });
      if (MailApp.getRemainingDailyQuota() < 1) return reply({ err: 'full' });
      note(me, Object.assign({}, q.m, { subject: 'تجربة: ' + q.m.subject }), SITE + '/blog', SITE + '/blog'); return reply({ ok: true, to: me });
    }
    if (q.a === 'stats') return reply(stats());
    if (q.a === 'add') return reply(add(q));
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
// كل مشترك خانة: s:المفتاح = [الإيميل، الحالة، منذ، آخر عدد]
const row = (k, v) => { const [email, state, since, last] = JSON.parse(v); return { key: k.slice(2), email: email, state: state, since: since, last: last }; };
const rows = () => { const all = props().getProperties(); return Object.keys(all).filter(k => k.slice(0, 2) === 's:').map(k => row(k, all[k])); };
const put = r => props().setProperty('s:' + r.key, JSON.stringify([r.email, r.state, r.since, r.last]));
const drop = r => props().deleteProperty('s:' + r.key);
function locked(f) {
  const l = LockService.getScriptLock(); l.waitLock(20000);
  try { return f(); } finally { l.releaseLock(); }
}

// ---------- الاشتراك ----------
function join(q) {
  if (!OPEN) return { err: 'full' };
  if (q.site) return { ok: true }; // خانة مخفية، ما يعبّيها إلا برنامج
  const email = String(q.email || '').trim().toLowerCase();
  if (email.length > 120 || !MAIL_OK.test(email)) return { err: 'email' };
  const out = locked(() => {
    const now = Date.now(), all = rows();
    const old = all.find(r => r.email === email);
    // نفس الرد دائمًا، عشان ما أحد يعرف مين مشترك
    if (old && old.state === ON) return null;
    const day = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd'), c = JSON.parse(props().getProperty('joins') || '{}'), n = c.day === day ? c.n : 0;
    if (n >= DAILY || (!old && all.length >= MOST)) return { err: 'full' };
    props().setProperty('joins', JSON.stringify({ day: day, n: n + 1 }));
    const r = { key: old ? old.key : newKey(), email: email, state: ON, since: now, last: '' };
    put(r); return { fresh: r };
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
const greet = (r, m) => note(r.email, m, SITE + '/blog?from=mail', SITE + '/blog#no=' + r.key);
const byKey = k => { const v = /^[0-9a-f]{64}$/.test(k || '') && props().getProperty('s:' + k); return v ? row('s:' + k, v) : null; };
function confirm(q) { // لروابط التأكيد القديمة فقط. الاشتراك الآن مباشر
  let fresh = null;
  const out = locked(() => { const r = byKey(q.key); if (!r) return { err: 'old' }; if (r.state !== ON) { r.state = ON; r.since = Date.now(); put(r); fresh = r; } return { ok: true }; });
  if (fresh) welcome(fresh);
  return out;
}

// ---------- الترحيب: جاهز من صفحة «النشرة» في الموقع، وما يكتبها إلا الكاتبتان ----------
function design() {
  try {
    const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/shots/mail', { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) return JSON.parse(JSON.parse(r.getContentText()).fields.notes.stringValue);
  } catch (x) { console.error(x); }
  return null;
}
const fine = m => !!m && typeof m.subject === 'string' && !!m.subject.trim() && m.subject.length < 250 && typeof m.html === 'string' && m.html.length > 50 && m.html.length < 100000 && typeof m.text === 'string' && m.text.length < 50000;
const sender = m => (typeof m.from === 'string' && m.from.replace(/[\r\n<>"]/g, '').trim().slice(0, 80)) || NAME;
function note(to, m, go, no) {
  const fill = t => t.split('{{go}}').join(go).split('{{no}}').join(no);
  MailApp.sendEmail({ to: to, name: sender(m), subject: m.subject, body: fill(m.text), htmlBody: fill(m.html) });
}
const leave = q => locked(() => { const r = byKey(q.key); if (r) { drop(r); if (r.state === ON) props().setProperty('gone', String(+(props().getProperty('gone') || 0) + 1)); } return { ok: true }; }); // ينحذف إيميله بالكامل

// ---------- الإحصائيات: أرقام فقط ----------
const ID = /^[\w-]{1,60}$/, get = (k, d) => JSON.parse(props().getProperty(k) || d), set = (k, v) => props().setProperty(k, JSON.stringify(v));
function hit(q) {
  const p = q.p === '' ? '' : String(q.p || '-'); if (p && !ID.test(p)) return { err: 'what' };
  return locked(() => {
    const d = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd'), k = 'd:' + d.slice(0, 7), m = get(k, '{}'), t = m[d.slice(8)] || [0, 0, 0];
    if (t[0] >= 3000) return { ok: true }; // سقف يومي، عشان ما أحد يستنزف الأداة
    m[d.slice(8)] = [t[0] + 1, t[1] + (q.first ? 1 : 0), t[2] + (q.mail ? 1 : 0)]; set(k, m);
    if (p) { const v = props().getProperty('v:' + p); if (v || props().getKeys().filter(x => x.slice(0, 2) === 'v:').length < 300) { const n = JSON.parse(v || '[0,0]'); set('v:' + p, [n[0] + 1, n[1] + (q.mail ? 1 : 0)]); } }
    return { ok: true };
  });
}
function opened(id) {
  if (!ID.test(id)) return;
  locked(() => { const j = job(); if ((j && j.id === id) || sentIds().some(x => x.id === id)) props().setProperty('o:' + id, String(+(props().getProperty('o:' + id) || 0) + 1)); });
}
function stats() {
  const all = props().getProperties(), part = (p, f) => Object.fromEntries(Object.keys(all).filter(k => k.slice(0, 2) === p).map(k => [k.slice(2), f(all[k])])), r = rows();
  return { ok: true, days: part('d:', JSON.parse), pages: part('v:', JSON.parse), opens: part('o:', Number), sent: sentIds(), gone: +(all.gone || 0), wait: r.filter(x => x.state === WAIT).length, people: r.filter(x => x.state === ON).map(x => [x.email, x.since]) };
}
// مشتركون تضيفهم الكاتبتان من كتابة وسبستاك. ما ينرسل لهم ترحيب إلا إذا اختارته الكاتبة، وللجدد فقط
const MAIL_OK = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
function add(q) {
  if (!Array.isArray(q.list) || q.list.length > 2000 || (q.hello && !hearty(q.hello))) return { err: 'what' };
  const fresh = [], left = q.hello ? MailApp.getRemainingDailyQuota() - KEEP : 0;
  const out = locked(() => {
    const have = {}, r = rows(), now = Date.now(), out = {}; let n = 0, old = 0, bad = 0, full = 0; r.forEach(x => { have[x.email] = x; });
    q.list.forEach(e => {
      const email = String(e).trim().toLowerCase(), h = have[email];
      if (email.length > 120 || !MAIL_OK.test(email)) return bad++;
      if (h && h.state === ON) return old++;
      if (!h && r.length + n >= MOST) return full++;
      const k = h ? h.key : newKey(); out['s:' + k] = JSON.stringify([email, ON, now, '']); have[email] = { key: k, state: ON }; fresh.push({ key: k, email: email }); n++;
    });
    if (q.hello && n > left) return { err: 'many', left: Math.max(0, left) }; // ما نضيف أحد قبل ما نتأكد إن الترحيب يكفيهم كلهم
    if (n) props().setProperties(out);
    return { ok: true, n: n, old: old, bad: bad, full: full };
  });
  if (out.ok && q.hello) { out.hi = 0; fresh.forEach(r => { try { greet(r, q.hello); out.hi++; } catch (x) { console.error(x); } }); }
  return out;
}
const del = q => locked(() => { const r = rows().find(x => x.email === String(q.email || '')); if (r) drop(r); return { ok: true }; });

// ---------- الإرسال ----------
const job = () => JSON.parse(props().getProperty('job') || 'null');
const sentIds = () => JSON.parse(props().getProperty('sent') || '[]');
function status() {
  const on = rows().filter(r => r.state === ON), j = job();
  return { ok: true, n: on.length, left: MailApp.getRemainingDailyQuota(), sent: sentIds().map(x => x.id), job: j && { id: j.id, done: on.filter(r => r.last === j.id).length, bad: j.bad || 0 } };
}
function check(q) {
  return typeof q.id === 'string' && /^[\w-]{1,60}$/.test(q.id) && typeof q.subject === 'string' && q.subject.trim() && q.subject.length < 250 && typeof q.html === 'string' && q.html.length < 400000 && q.html.indexOf('{{no}}') > 0 && typeof q.text === 'string' && q.text.length < 400000 && (q.head ? /^[A-Za-z0-9+/=]{100,900000}$/.test(q.head) : q.html.indexOf('cid:head') < 0);
}
function post(to, m, no) {
  const o = { to: to, name: sender(m), subject: m.subject, body: m.text.split('{{no}}').join(no), htmlBody: m.html.split('{{no}}').join(no) };
  if (m.head) o.inlineImages = { head: Utilities.newBlob(Utilities.base64Decode(m.head), 'image/jpeg', 'shathrat.jpg') };
  MailApp.sendEmail(o);
}
function test(q, me) {
  if (!check(q)) return { err: 'what' };
  if (MailApp.getRemainingDailyQuota() < 1) return { err: 'full' };
  post(me, { from: q.from, subject: 'تجربة: ' + q.subject, html: q.html, text: q.text, head: q.head }, SITE + '/blog'); return { ok: true, to: me };
}
function send(q) {
  if (!check(q)) return { err: 'what' };
  return locked(() => {
    if (job()) return { err: 'busy' };
    if (sentIds().some(x => x.id === q.id)) return { err: 'twice' }; // العدد ما ينرسل مرتين
    if (!rows().some(r => r.state === ON)) return { err: 'none' };
    const all = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify({ from: q.from, subject: q.subject, html: q.html, text: q.text, head: q.head }), 'text/plain', 'm')).getBytes()), bits = {};
    if (all.length > 230000) return { err: 'big' }; // مساحة الحفظ كلها ٥٠٠ ألف
    wipe(); let n = 0;
    for (let i = 0; i < all.length; i += 8000) bits['m:' + n++] = all.slice(i, i + 8000);
    props().setProperties(bits);
    props().setProperty('job', JSON.stringify({ id: q.id, bits: n, bad: 0 }));
    later(1000); return status();
  });
}
const wipe = () => props().getKeys().filter(k => k.slice(0, 2) === 'm:').forEach(k => props().deleteProperty(k));
function letter(n) {
  const all = props().getProperties(); let t = ''; for (let i = 0; i < n; i++) t += all['m:' + i];
  return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(t), 'application/x-gzip', 'm.gz')).getDataAsString('UTF-8'));
}
function later(ms) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'run').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('run').timeBased().after(ms).create();
}
// يرسل لكل مشترك لحاله. إذا خلص حد اليوم أو وقت التشغيل، يكمل الباقي بنفسه
function run() {
  const one = LockService.getUserLock(); if (!one.tryLock(1000)) return;
  try {
    const j = job(); if (!j) return;
    const start = Date.now(), m = letter(j.bits), withPixel = Object.assign({}, m, { html: m.html.replace('</body>', '<img src="' + EXEC + '?o=' + j.id + '" width="1" height="1" alt="" style="display:block;border:0"></body>') });
    for (;;) {
      if (Date.now() - start > 240000) return later(60000);
      if (MailApp.getRemainingDailyQuota() <= KEEP) return later(3 * HOUR);
      const more = locked(() => {
        const r = rows().find(x => x.state === ON && x.last !== j.id); if (!r) return false;
        r.last = j.id; put(r); // قبل الإرسال، عشان ما توصله مرتين لو انقطع
        try { post(r.email, withPixel, SITE + '/blog#no=' + r.key); } catch (x) { console.error(x); j.bad = (j.bad || 0) + 1; props().setProperty('job', JSON.stringify(j)); }
        return true;
      });
      if (!more) break;
    }
    locked(() => {
      props().setProperty('sent', JSON.stringify([{ id: j.id, bad: j.bad || 0, to: rows().filter(r => r.last === j.id).length - (j.bad || 0), at: Date.now() }].concat(sentIds()).slice(0, 110)));
      props().deleteProperty('job'); wipe();
    });
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'run').forEach(t => ScriptApp.deleteTrigger(t));
  } finally { one.releaseLock(); }
}
// شغّليها مرة وحدة من المحرر عشان يطلع طلب الإذن
function setup() { console.log('جاهز. باقي من حد اليوم: ' + MailApp.getRemainingDailyQuota() + '، والمشغّلات: ' + ScriptApp.getProjectTriggers().length); UrlFetchApp.fetch(SITE, { muteHttpExceptions: true }); }
// تعرض المشتركين في سجل المحرر، لصاحبة الحساب فقط
function showPeople() { console.log(rows().filter(r => r.state === ON).map(r => r.email).join('\n') || 'ما فيه مشتركين بعد'); }
