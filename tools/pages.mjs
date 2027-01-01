// صفحة لكل عدد منشور، فيها عنوانه ومقدمته وصورته، عشان تطلع لما ينرسل رابطه في الواتس وغيره.
// برامج المحادثة ما تشغّل أكواد الصفحة، فلازم تكون هذي المعلومات مكتوبة في الملف نفسه. يقرأ المنشور للعامة فقط.
import fs from 'fs'; import { createHash } from 'crypto';
const SITE = 'https://shathrat101.web.app', ROOT = 'https://firestore.googleapis.com/v1/projects/shathrat-e6f6e/databases/(default)/documents';
const again = async f => { for (let n = 5; ; n--) try { return await f(); } catch (e) { if (n < 2) throw e; await new Promise(r => setTimeout(r, 1200)); } };
const ask = (u, o) => again(async () => { const r = await fetch(u, { ...o, signal: AbortSignal.timeout(20000) }); if (r.status === 403 || r.status === 404) return null; if (!r.ok) throw Error(r.status); return r; });
const val = v => v && ('arrayValue' in v ? (v.arrayValue.values || []).map(val) : Object.values(v)[0]);
const jpg = u => { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(u || ''); return m && Buffer.from(m[1], 'base64'); };
const safe = s => String(s || '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const line = s => s.replace(/<br>|<\/(div|p|h\d|li|blockquote)>/g, '\n').replace(/<[^>]+>/g, '').replace(/⟦\d+⟧/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const short = t => t.length > 160 ? t.slice(0, 160).replace(/\s+\S*$/, '') + '..' : t;

const q = { select: { fields: ['title', 'sub', 'html', 'thumb', 'gone', 'pen'].map(fieldPath => ({ fieldPath })) }, from: [{ collectionId: 'archive' }], where: { compositeFilter: { op: 'AND', filters: [
  { fieldFilter: { field: { fieldPath: 'pub' }, op: 'EQUAL', value: { booleanValue: true } } },
  { fieldFilter: { field: { fieldPath: 'type' }, op: 'IN', value: { arrayValue: { values: ['essay', 'issue'].map(stringValue => ({ stringValue })) } } } }] } } };
const r = await ask(ROOT + ':runQuery', { method: 'POST', body: JSON.stringify({ structuredQuery: q }) });
if (!r) throw Error('no list');
const list = (await r.json()).filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), ...Object.fromEntries(Object.entries(x.document.fields || {}).map(([k, v]) => [k, val(v)])) })).filter(a => !a.gone && /^[\w-]{1,60}$/.test(a.id) && a.id !== 'about');
if (!list.length) throw Error('empty list'); // ما ننشر بدون صفحات بالغلط
const base = fs.readFileSync('blog.html', 'utf8'), head = /<title>[\s\S]*?<meta property="og:image:height"[^>]*>/; if (!head.test(base)) throw Error('head');
fs.rmSync('dist/blog', { recursive: true, force: true }); fs.mkdirSync('dist/blog'); fs.mkdirSync('dist/og', { recursive: true });
const files = new Set(['blog.jpg']), marks = {};
await Promise.all(list.map(async a => {
  const shot = await ask(`${ROOT}/shots/${a.id}~og`), file = `dist/og/${a.id}.jpg`; let pic = shot && jpg(val((await shot.json()).fields?.src));
  marks[a.id] = [pic ? createHash('sha256').update(pic).digest('hex') : ''];
  if (!pic && !fs.existsSync(file)) { const live = await ask(`${SITE}/og/${a.id}.jpg`); pic = live && /jpeg/.test(live.headers.get('content-type')) ? Buffer.from(await live.arrayBuffer()) : jpg(a.thumb); }
  if (pic) fs.writeFileSync(file, pic);
  files.add(a.id + '.jpg');
  const has = fs.existsSync(file), img = `${SITE}/og/${has ? a.id : 'blog'}.jpg`, t = safe(`${a.title}`), d = safe(short((a.sub || '').trim().replace(/\s*\n\s*/g, '، ') || line(a.html || '').split('\n').map(x => x.trim()).find(x => x.length > 40) || 'شَذرات المِحبرة'));
  const page = base.replace(head, () => `<title>${t} | شَذرات المِحبرة</title>
<meta name="description" content="${d}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="شَذرات المِحبرة">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${SITE}/blog/${a.id}">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`);
  fs.writeFileSync(`dist/blog/${a.id}.html`, page); marks[a.id].push(page);
}));
for (const f of fs.readdirSync('dist/og')) if (!files.has(f)) fs.rmSync('dist/og/' + f); // المخفي ما تبقى له صورة
// بصمة المنشور: التحديث التلقائي يقارنها باللي في الموقع، وما ينشر إلا إذا تغيّر شي
fs.writeFileSync('dist/pages.json', JSON.stringify({ n: list.length, mark: createHash('sha256').update(JSON.stringify(Object.keys(marks).sort().map(k => [k, ...marks[k]]))).digest('hex') }));
console.log(`${list.length} صفحة`);
if (process.env.GITHUB_OUTPUT) { const live = await ask(`${SITE}/pages.json`), same = live && await live.text() === fs.readFileSync('dist/pages.json', 'utf8'); fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${!same}\n`); console.log(same ? 'ما تغيّر شي' : 'فيه جديد'); }
