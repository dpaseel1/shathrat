// نشرة شذرات من جيميل شذرات. مشروع مستقل في script.google.com بحساب شذرات.
// الصلاحيات: إرسال فقط. ما تقدر تقرأ رسائل الجيميل ولا ملفاته.
// المشتركون محفوظون داخل المشروع نفسه (Script Properties)، والموقع ما يوصله إلا عددهم.
const PROJECT = 'shathrat-e6f6e', SITE = 'https://shathrat101.web.app', NAME = 'شَذرات المِحبرة';
const DAILY = 30;    // أكثر عدد لرسائل التأكيد باليوم، عشان ما أحد يستنزف حد جيميل
const KEEP = 10;     // نتركها من حد اليوم لرسائل التأكيد
const ON = 'on', WAIT = 'wait', MOST = 800; // سقف المشتركين، أبعد بكثير من حد جيميل
const HOUR = 3600000;

const props = () => PropertiesService.getScriptProperties();
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const safe = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const newKey = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');

function doGet() { return ContentService.createTextOutput(NAME); }
function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.a === 'join') return reply(join(q));
    if (q.a === 'ok') return reply(confirm(q));
    if (q.a === 'no') return reply(leave(q));
    const me = writer(q.token);
    if (!me) return reply({ err: 'who' });
    if (q.a === 'status') return reply(status());
    if (q.a === 'test') return reply(test(q, me));
    if (q.a === 'send') return reply(send(q));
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
  if (q.site) return { ok: true }; // خانة مخفية، ما يعبّيها إلا برنامج
  const email = String(q.email || '').trim().toLowerCase();
  if (email.length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) return { err: 'email' };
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
    MailApp.sendEmail({ to: email, name: NAME, subject: 'أكّدوا اشتراككم في شَذرات المِحبرة',
      body: 'أهلًا بكم يا أصدقاء..\n\nبقيت خطوةٌ لتصلكم شَذراتنا، افتحوا الرابط وأكّدوا اشتراككم:\n' + url + '\n\nوإن لم تطلبوا الاشتراك، فتجاهلوا هذه الرسالة ولن يصلكم شيء.',
      htmlBody: shell('<p style="font-size:22px;margin:0 0 12px">أهلًا بكم يا أصدقاء..</p><p style="margin:0 0 24px">بقيت خطوةٌ لتصلكم شَذراتنا، أكّدوا اشتراككم من هنا:</p><p style="margin:0 0 28px"><a href="' + url + '" style="display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:12px 30px;border-radius:8px">تأكيد الاشتراك</a></p>', 'وإن لم تطلبوا الاشتراك، فتجاهلوا هذه الرسالة ولن يصلكم شيء.') });
    return { ok: true };
  });
}
const byKey = k => { const v = /^[0-9a-f]{64}$/.test(k || '') && props().getProperty('s:' + k); return v ? row('s:' + k, v) : null; };
const confirm = q => locked(() => { const r = byKey(q.key); if (!r) return { err: 'old' }; if (r.state !== ON) { r.state = ON; r.since = Date.now(); put(r); } return { ok: true }; });
const leave = q => locked(() => { const r = byKey(q.key); if (r) drop(r); return { ok: true }; }); // ينحذف إيميله بالكامل

function shell(inner, foot) {
  return '<div dir="rtl" style="background:#f5e6c6;padding:20px 10px;text-align:right"><div style="max-width:620px;margin:auto;background:#fffef3;color:#3d090d;border-radius:10px;padding:28px 26px;font:18px/1.9 \'Amiri\',\'Traditional Arabic\',\'Times New Roman\',serif">' + inner + '<p style="border-top:1px solid #dcc39f;padding-top:16px;margin:0;font-size:14px;color:#7c4a45">' + foot + '</p></div></div>';
}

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
    if (all.length > 330000) return { err: 'big' }; // مساحة الحفظ كلها ٥٠٠ ألف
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
    const start = Date.now(), m = letter(j.bits);
    for (;;) {
      if (Date.now() - start > 240000) return later(60000);
      if (MailApp.getRemainingDailyQuota() <= KEEP) return later(3 * HOUR);
      const more = locked(() => {
        const r = rows().find(x => x.state === ON && x.last !== j.id); if (!r) return false;
        r.last = j.id; put(r); // قبل الإرسال، عشان ما توصله مرتين لو انقطع
        try { post(r.email, m, SITE + '/blog#no=' + r.key); } catch (x) { console.error(x); j.bad = (j.bad || 0) + 1; props().setProperty('job', JSON.stringify(j)); }
        return true;
      });
      if (!more) break;
    }
    locked(() => {
      props().setProperty('sent', JSON.stringify([{ id: j.id, bad: j.bad || 0 }].concat(sentIds()).slice(0, 150)));
      props().deleteProperty('job'); wipe();
    });
    ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'run').forEach(t => ScriptApp.deleteTrigger(t));
  } finally { one.releaseLock(); }
}
// شغّليها مرة وحدة من المحرر عشان يطلع طلب الإذن
function setup() { console.log('جاهز. باقي من حد اليوم: ' + MailApp.getRemainingDailyQuota() + '، والمشغّلات: ' + ScriptApp.getProjectTriggers().length); UrlFetchApp.fetch(SITE, { muteHttpExceptions: true }); }
// تعرض المشتركين في سجل المحرر، لصاحبة الحساب فقط
function showPeople() { console.log(rows().filter(r => r.state === ON).map(r => r.email).join('\n') || 'ما فيه مشتركين بعد'); }
