// نشرة شذرات من جيميل شذرات. مشروع مستقل في script.google.com بحساب شذرات.
// الصلاحيات: إرسال فقط. ما تقدر تقرأ رسائل الجيميل ولا ملفاته.
// المشتركون محفوظون داخل المشروع نفسه (Script Properties)، والموقع ما يوصله إلا عددهم.
const PROJECT = 'shathrat-e6f6e', SITE = 'https://shathrat101.web.app', NAME = 'شَذرات المِحبرة';
const DAILY = 30;    // أكثر عدد لرسائل التأكيد باليوم، عشان ما أحد يستنزف حد جيميل
const KEEP = 10;     // نتركها من حد اليوم لرسائل التأكيد
const ON = 'on', WAIT = 'wait', MOST = 800; // سقف المشتركين، أبعد بكثير من حد جيميل
const OPEN = false;  // القفل: ما تنرسل رسالة تأكيد ولا ترحيب لأي أحد لين تعتمد الكاتبتان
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
    if (q.a === 'hello') { if (MailApp.getRemainingDailyQuota() < 1) return reply({ err: 'full' }); hello(me, helloClean(q.w), SITE + '/blog'); return reply({ ok: true, to: me }); }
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
  return locked(() => {
    const now = Date.now(), all = rows();
    all.filter(r => r.state === WAIT && now - r.since > 7 * 24 * HOUR).forEach(drop); // ما أكّد خلال أسبوع ينحذف
    const old = all.find(r => r.email === email);
    // نفس الرد دائمًا، عشان ما أحد يعرف مين مشترك
    if (old && (old.state === ON || now - old.since < HOUR)) return { ok: true };
    const day = Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd'), c = JSON.parse(props().getProperty('joins') || '{}'), n = c.day === day ? c.n : 0;
    if (n >= DAILY || all.length >= MOST || MailApp.getRemainingDailyQuota() < 1) return { err: 'full' };
    props().setProperty('joins', JSON.stringify({ day: day, n: n + 1 }));
    const key = newKey();
    if (old) drop(old);
    put({ key: key, email: email, state: WAIT, since: now, last: '' });
    const url = SITE + '/blog#sub=' + key;
    MailApp.sendEmail({ to: email, name: NAME, subject: 'أكّد اشتراكك في شَذرات المِحبرة',
      body: 'أهلًا بك يا صديقنا..\n\nبقيت خطوةٌ لتصلك شَذراتنا، افتح الرابط وأكّد اشتراكك:\n' + url + '\n\nوإن لم تطلب الاشتراك، فتجاهل هذه الرسالة ولن يصلك شيء.',
      htmlBody: shell('<p style="font-size:24px;font-weight:bold;margin:0 0 12px">أهلًا بك يا صديقنا..</p><p style="margin:0 0 24px">بقيت خطوةٌ لتصلك شَذراتنا، أكّد اشتراكك من هنا:</p><p style="margin:0 0 28px"><a class="go" href="' + url + '" style="display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:12px 30px;border-radius:8px">تأكيد الاشتراك</a></p>', 'وإن لم تطلب الاشتراك، فتجاهل هذه الرسالة ولن يصلك شيء.') });
    return { ok: true };
  });
}
const byKey = k => { const v = /^[0-9a-f]{64}$/.test(k || '') && props().getProperty('s:' + k); return v ? row('s:' + k, v) : null; };
function confirm(q) {
  let fresh = null;
  const out = locked(() => { const r = byKey(q.key); if (!r) return { err: 'old' }; if (r.state !== ON) { r.state = ON; r.since = Date.now(); put(r); fresh = r; } return { ok: true }; });
  // الترحيب مرة وحدة، أول ما يأكّد. وإذا تعذّر إرساله يبقى اشتراكه صحيح
  if (fresh) try { const w = helloText(); if (OPEN && w.helloOn && MailApp.getRemainingDailyQuota() > 0) hello(fresh.email, w, SITE + '/blog#no=' + fresh.key); } catch (x) { console.error(x); }
  return out;
}

// ---------- الرسالة الترحيبية: كلامها من صفحة «شكل المدونة» ----------
const HELLO = { helloOn: false, helloSubject: 'أهلًا بك في شَذرات المِحبرة', helloTitle: 'أهلًا بك بيننا..', helloText: 'سعدنا بانضمامك، ومن اليوم لك في هذه المساحة الدافئة مكان..\n\nستصلك شَذراتنا في بريدك فور نشرها، وإن شغلتك الأيام عنها، فهي تنتظرك حتى تعود.\n\nوإلى أن نلتقي في العدد القادم، هذا آخر ما خطّته محبرتنا:', helloBtn: 'اقرأ العدد الأخير', helloSign: 'مع كل الامتنان،\nومضة، وأثر..' };
function helloClean(s) {
  const out = {}; Object.keys(HELLO).forEach(k => { const v = s && s[k]; out[k] = typeof v === typeof HELLO[k] ? (k === 'helloOn' ? v : v.slice(0, 20000)) : HELLO[k]; });
  out.helloSubject = out.helloSubject.replace(/\s+/g, ' ').trim().slice(0, 200) || HELLO.helloSubject; return out;
}
function helloText() {
  try {
    const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/shots/site', { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) return helloClean(JSON.parse(JSON.parse(r.getContentText()).fields.json.stringValue));
  } catch (x) { console.error(x); }
  return helloClean({});
}
function hello(to, w, no) {
  const para = t => safe(t.trim()).replace(/\n/g, '<br>'), url = SITE + '/blog?from=mail';
  const text = w.helloText.split(/\n\s*\n/).filter(t => t.trim()).map(t => '<p style="margin:0 0 18px">' + para(t) + '</p>').join('');
  MailApp.sendEmail({ to: to, name: NAME, subject: w.helloSubject,
    body: [w.helloTitle, w.helloText, w.helloBtn && w.helloBtn + ': ' + url, w.helloSign, 'إلغاء الاشتراك: ' + no].filter(Boolean).join('\n\n'),
    htmlBody: shell((w.helloTitle ? '<p class="hd" style="font-size:30px;font-weight:bold;color:#8b0a1a;margin:0 0 14px">' + para(w.helloTitle) + '</p>' : '') + text + (w.helloBtn ? '<p style="margin:8px 0 28px"><a class="go" href="' + url + '" style="display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:10px 30px;border-radius:8px">' + safe(w.helloBtn) + '</a></p>' : '') + (w.helloSign ? '<p class="hd" style="margin:0 0 28px;font-size:22px;color:#8b0a1a">' + para(w.helloSign) + '</p>' : ''),
      '<a class="mt" href="' + url + '" style="color:#7c4a45">موقع شَذرات المِحبرة</a> · <a class="mt" href="' + no + '" style="color:#7c4a45">إلغاء الاشتراك</a>') });
}
const leave = q => locked(() => { const r = byKey(q.key); if (r) { drop(r); if (r.state === ON) props().setProperty('gone', String(+(props().getProperty('gone') || 0) + 1)); } return { ok: true }; }); // ينحذف إيميله بالكامل

function shell(inner, foot) {
  return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="color-scheme" content="light dark"><style>@font-face{font-family:Hail;src:url(' + SITE + '/hail.woff) format("woff")}</style><style>:root{color-scheme:light dark}@media (prefers-color-scheme:dark){.bg{background:#260608!important}.pp{background:#360a0f!important;color:#efe6cf!important}.mt{color:#c9ab93!important;border-color:#6d3434!important}.hd{color:#e8cfa6!important}.go{background:#efe6cf!important;color:#3d090d!important}}</style></head><body class="bg" style="margin:0;background:#f5e6c6"><div class="bg" dir="rtl" style="background:#f5e6c6;padding:20px 10px;text-align:right"><div class="pp" style="max-width:620px;margin:auto;background:#fffef3;color:#3d090d;border-radius:10px;padding:28px 26px;font-family:Hail,Amiri,\'Traditional Arabic\',\'Geeza Pro\',\'Times New Roman\',serif;font-size:19px;line-height:1.9">' + inner + '<p class="mt" style="border-top:1px solid #dcc39f;padding-top:16px;margin:0;font-size:15px;color:#7c4a45">' + foot + '</p></div></div></body></html>';
}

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
// مشتركون تضيفهم الكاتبتان من كتابة وسبستاك. ما ينرسل لهم شي عند الإضافة
const MAIL_OK = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;
function add(q) {
  if (!Array.isArray(q.list) || q.list.length > 2000) return { err: 'what' };
  return locked(() => {
    const have = {}, r = rows(), now = Date.now(), out = {}; let n = 0, old = 0, bad = 0, full = 0; r.forEach(x => { have[x.email] = x; });
    q.list.forEach(e => {
      const email = String(e).trim().toLowerCase(), h = have[email];
      if (email.length > 120 || !MAIL_OK.test(email)) return bad++;
      if (h && h.state === ON) return old++;
      if (!h && r.length + n >= MOST) return full++;
      const k = h ? h.key : newKey(); out['s:' + k] = JSON.stringify([email, ON, now, '']); have[email] = { key: k, state: ON }; n++;
    });
    if (n) props().setProperties(out);
    return { ok: true, n: n, old: old, bad: bad, full: full };
  });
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
  return typeof q.id === 'string' && /^[\w-]{1,60}$/.test(q.id) && typeof q.subject === 'string' && q.subject.trim() && q.subject.length < 250 && typeof q.html === 'string' && q.html.length < 400000 && q.html.indexOf('{{no}}') > 0 && typeof q.text === 'string' && q.text.length < 400000 && /^[A-Za-z0-9+/=]{100,900000}$/.test(q.head || '');
}
function post(to, m, no) {
  MailApp.sendEmail({ to: to, name: NAME, subject: m.subject, body: m.text.split('{{no}}').join(no), htmlBody: m.html.split('{{no}}').join(no), inlineImages: { head: Utilities.newBlob(Utilities.base64Decode(m.head), 'image/jpeg', 'shathrat.jpg') } });
}
function test(q, me) {
  if (!check(q)) return { err: 'what' };
  if (MailApp.getRemainingDailyQuota() < 1) return { err: 'full' };
  post(me, { subject: 'تجربة: ' + q.subject, html: q.html, text: q.text, head: q.head }, SITE + '/blog'); return { ok: true, to: me };
}
function send(q) {
  if (!check(q)) return { err: 'what' };
  return locked(() => {
    if (job()) return { err: 'busy' };
    if (sentIds().some(x => x.id === q.id)) return { err: 'twice' }; // العدد ما ينرسل مرتين
    if (!rows().some(r => r.state === ON)) return { err: 'none' };
    const all = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify({ subject: q.subject, html: q.html, text: q.text, head: q.head }), 'text/plain', 'm')).getBytes()), bits = {};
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
