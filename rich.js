// محرر التنسيق: تنظيف HTML، النسخ واللصق، وتحويل النص المنسّق لفقرات تنرسم في الصور.
// أي HTML يجي من اللصق أو من القاعدة يمر على richClean قبل ما ينعرض.
const INKS = [['#c2413f', 'أحمر'], ['#b5651d', 'برتقالي'], ['#957212', 'ذهبي'], ['#4c8a3f', 'أخضر'], ['#2f8983', 'فيروزي'], ['#4b7fc0', 'أزرق'], ['#946cc0', 'بنفسجي'], ['#c4578a', 'وردي'], ['#877a75', 'رمادي']];
const MARKS = [['#ffe27a', 'أصفر'], ['#c9e8a2', 'أخضر'], ['#a8e3df', 'فيروزي'], ['#b9d6f7', 'أزرق'], ['#dcc6f2', 'بنفسجي'], ['#f7c1d2', 'وردي'], ['#ffcf9e', 'برتقالي'], ['#dccfb0', 'رملي']];
const FSIZE = { 2: 13, 5: 24, 6: 32 };
// التواريخ تنحفظ ميلادي (2026-12-17) وتنعرض هجري بتقويم أم القرى
const HMONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const hFmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
const hijriAt = t => { const o = {}; for (const p of hFmt.formatToParts(t)) o[p.type] = parseInt(p.value, 10); return { y: o.year || o.relatedYear, m: o.month, d: o.day }; };
const hijriOf = iso => /^\d{4}-\d\d-\d\d$/.test(iso || '') ? hijriAt(Date.parse(iso + 'T12:00:00Z')) : null;
const hijri = (iso, short) => { const h = hijriOf(iso), n = v => v.toLocaleString('ar-EG', { useGrouping: false }); return h ? `${n(h.d)} ${HMONTHS[h.m - 1]}${short ? '' : ' ' + n(h.y)}` : ''; };
const hijriFile = iso => { const h = hijriOf(iso); return h ? [h.y, h.m, h.d].map(n => String(n).padStart(2, '0')).join('-') : ''; };
/** من هجري لميلادي. إذا الشهر ٢٩ يوم واختاروا ٣٠ ياخذ آخر يوم فيه */
function hijriIso(y, m, d) {
  const near = Date.UTC(622, 6, 18, 12) + Math.round((y - 1) * 354.367 + (m - 1) * 29.53 + d) * 864e5; let last = '';
  for (let k = -6; k <= 6; k++) { const t = near + k * 864e5, h = hijriAt(t); if (h.y === y && h.m === m && h.d <= d) last = new Date(t).toISOString().slice(0, 10); }
  return last;
}
// للبحث: بدون تشكيل ولا فروق همزات
const bare = t => (t || '').replace(/<[^>]+>/g, ' ').replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
// الدوال: {الاسم} يتعبّى لكل قارئ في البريد، و{الكاتبة} من العدد. والعنوان والتاريخ ومدة القراءة يطلعون لحالهم في النشرة
const WORDS = [['الاسم', 'اسم القارئ'], ['الكاتبة', 'اسم الكاتبة']];
// الكلمات اللي فيها حروف أو أرقام فقط، فالرموز ومكان الصور ما تنعدّ. و ﷺ أربع كلمات لأنها تنقرأ كذا
const wordsIn = t => (t || '').replace(/⟦\d+⟧/g, ' ').split(/\s+/).reduce((n, w) => n + (w.includes('ﷺ') ? 4 : /[\p{L}\p{N}]/u.test(w) ? 1 : 0), 0);
// ١٨٠ كلمة في الدقيقة: متوسط القراءة الصامتة بالعربية ١٨١ (Brysbaert 2019). نفس الحساب في الكتابة والمدونة والنشرة
const minsOf = n => Math.max(1, Math.round(n / 180)), readCount = h => minsOf(wordsIn(richPlain(richClean(h || '')))), readMins = h => readCount(h).toLocaleString('ar-EG');
const readTime = h => { const n = readCount(h); return n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتان' : `${n.toLocaleString('ar-EG')} ${n < 11 ? 'دقائق' : 'دقيقة'}`; };
const fillWords = (t, a, name, safe = x => x) => (t || '').replace(/\{\s*(الاسم|العنوان|الكاتبة|التاريخ|القراءة)\s*\}/g, (_, k) => safe(k === 'الاسم' ? name : k === 'العنوان' ? a.title || '' : k === 'الكاتبة' ? a.pen || '' : k === 'التاريخ' ? hijri(a.date) : readTime(a.html)));
// الاسم الأول بالعربية، أو فاضي. «عبد الله» و«أم كلثوم» يبقون كلمتين
function arName(t) {
  const w = (t || '').replace(/\u0640/g, '').trim().split(/\s+/), n = /^(عبد|أبو|ابو|أم|ام|أمة|بنت)$/.test(w[0]) && w[1] ? w[0] + ' ' + w[1] : w[0];
  return n.length <= 24 && n.split(' ').every(x => /^[\u0621-\u063a\u0641-\u0652]{2,}$/.test(x)) ? n : '';
}
const richEsc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const hexCtx = document.createElement('canvas').getContext('2d');
function hex(c) {
  if (!c || /inherit|initial|auto|currentcolor|transparent|var\(/i.test(c)) return '';
  hexCtx.fillStyle = '#010203'; hexCtx.fillStyle = c;
  const v = hexCtx.fillStyle;
  return v[0] === '#' && v !== '#010203' ? v : '';
}
const lum = h => [1, 3, 5].reduce((a, i, n) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return a + [.2126, .7152, .0722][n] * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); }, 0);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
// الأسود والأبيض من Word وغيره يصيرون لون الورقة نفسه، عشان ينقرون في الوضع الفاتح والداكن
const inkOf = c => { const h = hex(c); return h && lum(h) > .025 && lum(h) < .75 && h !== '#f0cfcb' ? h : ''; };
const markOf = c => { const h = hex(c); return h && lum(h) > .12 && lum(h) < .93 ? h : ''; };
const sizeOf = (e, squash) => {
  if (e.tagName === 'FONT' && e.getAttribute('size')) return FSIZE[e.getAttribute('size')] ? +e.getAttribute('size') : 0;
  const m = /^([\d.]+)(px|pt)$/.exec(e.style.fontSize); if (!m) return 0;
  const px = m[1] * (m[2] === 'pt' ? 4 / 3 : 1);
  if (!squash) return px >= 31 ? 6 : px >= 24 ? 5 : px <= 17 ? 2 : 0; // مقاسات المحرر نفسه
  return px >= 28 ? 6 : px >= 20 ? 5 : px <= 13 ? 2 : 0;
};
const RDROP = new Set('SCRIPT STYLE HEAD TITLE META LINK TEMPLATE IFRAME OBJECT EMBED SVG MATH IMG VIDEO AUDIO CANVAS INPUT TEXTAREA SELECT BUTTON NOSCRIPT'.split(' '));
const RBLOCK = new Set('P DIV H1 H2 H3 H4 H5 H6 BLOCKQUOTE UL OL LI PRE TABLE TBODY THEAD TR SECTION ARTICLE HEADER FOOTER MAIN FIGURE DL DT DD'.split(' '));
const isIndent = e => e.tagName === 'BLOCKQUOTE' && /none/.test(e.style.borderStyle + e.style.border);

/** out: صيغة النسخ للخارج (Word وون نوت وسبستاك)، وبدونها صيغة الحفظ داخل الموقع. squash: لصق من برا. */
function richClean(html, { out = false, squash = false } = {}) {
  const body = new DOMParser().parseFromString(html || '', 'text/html').body;
  const kids = (n, x) => [...n.childNodes].map(c => walk(c, x)).join('');
  function walk(n, x) {
    if (n.nodeType === 3) {
      let t = n.data;
      if (squash) { t = t.replace(/[\t\r\n ]+/g, ' '); if (t === ' ' && [n.previousSibling, n.nextSibling].some(s => !s || RBLOCK.has(s.tagName)) && (!n.parentNode || n.parentNode === body || RBLOCK.has(n.parentNode.tagName))) return ''; }
      return richEsc(t);
    }
    if (n.nodeType !== 1) return '';
    const T = n.tagName.toUpperCase(), st = n.style;
    if (RDROP.has(T) || !st) return '';
    if (T === 'BR') return '<br>';
    if (T === 'HR') return out ? '<hr>' : '';
    const head = /^H[1-6]$/.test(T) || x.head;
    const fw = st.fontWeight, deco = st.textDecorationLine || st.textDecoration || '';
    const wrap = [];
    if (!RBLOCK.has(T) || fw || st.fontStyle || deco || st.color || st.backgroundColor) {
      if (!head && (fw ? /bold/.test(fw) || +fw >= 600 : /^(B|STRONG)$/.test(T))) wrap.push(['b']);
      if (st.fontStyle ? /italic|oblique/.test(st.fontStyle) : /^(I|EM)$/.test(T)) wrap.push(['i']);
      if (T !== 'A' && (/underline/.test(deco) || T === 'U' || T === 'INS')) wrap.push(['u']);
      if (/line-through/.test(deco) || /^(S|STRIKE|DEL)$/.test(T)) wrap.push(['s']);
      const c = T === 'A' ? '' : inkOf(st.color || (T === 'FONT' && n.getAttribute('color')) || ''), m = markOf(st.backgroundColor) || (T === 'MARK' ? '#ffe27a' : ''), z = head ? 0 : sizeOf(n, squash);
      if (m) wrap.push(['span', `style="background-color:${m}${out ? ';color:#3d090d' : ''}"`]);
      if (c) wrap.push(out ? ['span', `style="color:${c}"`] : ['font', `color="${c}" style="--c:${c}"`]);
      if (z) wrap.push(out ? ['span', `style="font-size:${FSIZE[z]}px"`] : ['font', `size="${z}"`]);
      if (T === 'SUB' || T === 'SUP' || /^(sub|super)$/.test(st.verticalAlign)) wrap.push([T === 'SUB' || st.verticalAlign === 'sub' ? 'sub' : 'sup']);
    }
    if (T === 'A' && /^(https?:|mailto:)/i.test(n.getAttribute('href') || '')) wrap.push(['a', `href="${richEsc(n.getAttribute('href'))}" target="_blank" rel="noopener noreferrer"`]);
    const al = (st.textAlign || n.getAttribute('align') || '').toLowerCase(), align = /^(center|left|justify)$/.test(al) ? al : al ? '' : x.align;
    const inner = kids(n, { ...x, head, align });
    const dress = s => s && wrap.reduceRight((a, [t, at]) => `<${t}${at ? ' ' + at : ''}>${a}</${t}>`, s);
    if (!RBLOCK.has(T)) return T === 'TD' || T === 'TH' ? dress(inner) + ' ' : dress(inner);
    const css = align ? ` style="text-align:${align}"` : '', dir = out ? ' dir="rtl"' : '';
    if (T === 'UL' || T === 'OL') return inner && `<${T.toLowerCase()}${dir}>${inner}</${T.toLowerCase()}>`;
    if (T === 'LI') return `<li${css}>${dress(inner)}</li>`;
    if (T === 'BLOCKQUOTE') return isIndent(n) ? `<blockquote${dir} style="margin:0 40px 0 0;border:none;padding:0">${inner}</blockquote>` : inner && `<blockquote${dir}>${inner}</blockquote>`;
    if ([...n.children].some(c => RBLOCK.has(c.tagName))) return inner;
    if (squash && !inner) return '';
    const tag = /^H[12]$/.test(T) ? 'h2' : /^H/.test(T) && head ? 'h3' : out && !x.li ? 'p' : 'div';
    return `<${tag}${out ? dir : ''}${css}>${dress(inner) || '<br>'}</${tag}>`;
  }
  let s = kids(body, { align: '', head: false });
  if (out) { // السطر الأول في المحرر يكون بدون غلاف
    const b = new DOMParser().parseFromString(s, 'text/html').body; let p = null;
    if ([...b.children].some(c => RBLOCK.has(c.tagName))) [...b.childNodes].forEach(c => {
      if (RBLOCK.has(c.tagName) || c.tagName === 'HR') return p = null;
      if (!p) { p = document.createElement('p'); p.dir = 'rtl'; c.before(p); } p.append(c);
    });
    s = b.innerHTML;
  }
  return s;
}

/** فقرات للرسم: [{ align, k, runs: [{ t, b, i, u, s, c, m, z }] }] */
// الروابط المكتوبة كعنوان طويل تنعرض كلمة تنضغط. النص المحفوظ ما يتغيّر
const RSITES = [[/dorar\.net/, 'الدرر السنية'], [/youtu\.?be/, 'يوتيوب'], [/spotify/, 'سبوتيفاي'], [/podcasts\.apple/, 'آبل بودكاست'], [/instagram/, 'انستغرام'], [/substack/, 'سبستاك'], [/kitabh/, 'كتابة'], [/whatsapp/, 'واتساب'], [/wikipedia/, 'ويكيبيديا'], [/islamweb/, 'إسلام ويب'], [/quran/, 'القرآن الكريم'], [/soundcloud/, 'ساوند كلاود'], [/goodreads/, 'قودريدز'], [/shathrat101\.web/, 'موقع شَذرات المِحبرة']];
function richLinks(html) {
  const b = new DOMParser().parseFromString(html, 'text/html').body, name = u => { let h = ''; try { h = new URL(u).hostname; } catch {} return RSITES.find(s => s[0].test(h))?.[1] || 'من هنا'; };
  const bareUrl = /^(https?:\/\/|www\.)\S+$|^[\w-]+(\.[\w-]+)+\/\S*$/i;
  b.querySelectorAll('a').forEach(a => { if (bareUrl.test(a.textContent.trim())) a.textContent = name(a.href); });
  const w = document.createTreeWalker(b, 4), t = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('a') && /https?:\/\/\S/.test(w.currentNode.data)) t.push(w.currentNode);
  t.forEach(n => n.replaceWith(...n.data.split(/(https?:\/\/[^\s<>"«»،؛)\]]+)/).map((s, i) => { if (!(i % 2)) return s; const a = document.createElement('a'); a.href = s; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = name(s); return a; })));
  return b.innerHTML;
}
function richParas(html) {
  const body = new DOMParser().parseFromString(richClean(html), 'text/html').body, out = [];
  let p = null;
  const end = () => { p = null; };
  const add = (t, x) => { if (!p) out.push(p = { align: x.align, k: x.k, quote: x.quote, runs: [] }); if (x.mark?.t) { p.runs.push({ t: x.mark.t }); x.mark.t = ''; } p.runs.push({ ...x.f, t }); };
  (function walk(n, x) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { c.data.split('\n').forEach((t, i) => { if (i) end(); if (t) add(t, x); }); continue; }
      const T = c.tagName, y = { ...x, f: { ...x.f } };
      if (T === 'BR') { end(); continue; }
      if (T === 'B') y.f.b = 1; if (T === 'I') y.f.i = 1; if (T === 'U' || T === 'A') y.f.u = 1; if (T === 'S') y.f.s = 1;
      if (T === 'SUB' || T === 'SUP') y.f.z = .65;
      if (T === 'FONT') { if (c.color) y.f.c = c.color; if (c.size) y.f.z = { 2: .75, 5: 1.25, 6: 1.6 }[c.size]; }
      if (T === 'SPAN' && c.style.backgroundColor) y.f.m = hex(c.style.backgroundColor);
      if (c.style?.textAlign) y.align = c.style.textAlign;
      if (T === 'H2') y.k = 1.4; if (T === 'H3') y.k = 1.18;
      if (T === 'BLOCKQUOTE' && !isIndent(c)) y.quote = true;
      if (T === 'OL') y.list = { n: 0 }; if (T === 'UL') y.list = {};
      if (T === 'LI') y.mark = { t: x.list?.n != null ? `${(++x.list.n).toLocaleString('ar-EG')}. ` : '• ' };
      const blk = RBLOCK.has(T); if (blk) end(); walk(c, y); if (blk) end();
    }
  })(body, { align: '', k: 1, f: {} });
  return out.filter(q => q.runs.some(r => r.t.trim()));
}
// نص عادي مع *الغامق*، للنسخ البسيط والعدّ والصور القديمة
const richText = html => richParas(html).map(p => p.runs.map(r => r.b && r.t.trim() ? r.t.replace(/^(\s*)(.*?)(\s*)$/s, '$1*$2*$3') : r.t).join('')).join('\n');
const richPlain = html => richParas(html).map(p => p.runs.map(r => r.t).join('')).join('\n');
const richFrom = t => (t || '').split('\n').map(l => `<div>${richEsc(l).replace(/\*([^*]+)\*/g, '<b>$1</b>') || '<br>'}</div>`).join('');

// ---------- الشريط ----------
const ico = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const RB = (cmd, name, face) => `<button type="button" data-rt="${cmd}" title="${name}" aria-label="${name}">${face}</button>`;
const RM = (id, name, face, body) => `<span class="menu"><button type="button" data-menu="${id}" title="${name}" aria-label="${name}" aria-expanded="false">${face}</button><span class="drop ${id}" hidden>${body}</span></span>`;
// مرتّب زي ون نوت: القوائم بعناوينها، والأزرار اللي تنضغط كثير ظاهرة
const RH = t => `<span class="h">${t}</span>`, RS = l => l.map(([c, n]) => RB(c, n, n)).join('');
const richBar = () => `<div class="fmt" role="toolbar" aria-label="تنسيق النص"><div class="rb">
  ${RM('face', 'الخط', 'الخط ▾', RH('الحجم') + RS([['fontSize:2', 'صغير'], ['fontSize:3', 'عادي'], ['fontSize:5', 'كبير'], ['fontSize:6', 'كبير جدًا']]) + RH('شكل الكلام') + RS([['strikeThrough', 'مشطوب'], ['superscript', 'نص مرتفع'], ['subscript', 'نص منخفض'], ['removeFormat', 'مسح التنسيق']]) + RH('خط الكتابة') + '<button type="button" data-face="hail">خط شذرات</button><button type="button" data-face="sakkal">صقال المجلة</button><label data-facefile hidden>الخط مو موجود في هذا الجهاز. اختاري ملفه مرة وحدة:<input type="file" accept=".ttf,.otf,.woff,.woff2" multiple></label><small data-facesay role="status">لعينك وقت الكتابة، والنشر بخط شذرات.</small>')}
  ${RM('style', 'نوع الفقرة', 'الأنماط ▾', RB('block:div', 'نص عادي', 'نص عادي') + RB('block:h2', 'عنوان', 'عنوان') + RB('block:h3', 'عنوان فرعي', 'عنوان فرعي') + RB('block:blockquote', 'اقتباس', 'اقتباس'))}
  ${RM('para', 'الفقرة', 'الفقرة ▾', RH('القوائم') + RS([['insertUnorderedList', 'قائمة نقطية'], ['insertOrderedList', 'قائمة مرقّمة']]) + RH('المحاذاة') + RS([['justifyRight', 'لليمين'], ['justifyCenter', 'توسيط'], ['justifyLeft', 'لليسار'], ['justifyFull', 'ضبط الطرفين']]) + RH('الإزاحة') + RS([['indent', 'زيادة'], ['outdent', 'تقليل']]))}
  ${RM('words', 'إدراج', 'إدراج ▾', RB('insertText:ﷺ', 'صلى الله عليه وسلم. وتطلع لحالها إذا كتبتيها كاملة أو كتبتي (ص)', '<span class="saw">ﷺ</span>') + RH('كلمات تتبدّل بنفسها') + WORDS.map(([w, n]) => RB(`insertText:{${w}}`, n, n)).join(''))}
  ${RM('mujam', 'مراجعة', 'مراجعة ▾', '<button type="button" data-spell>تدقيق إملائي</button>' + RH('المعجم') + '<label>الكلمة<input data-word placeholder="اكتبي كلمة" autocomplete="off"></label><button type="button" class="main" data-look="siwar">معاجم سِوار</button><button type="button" data-look="almaany">معجم المعاني</button>')}
  </div><div class="rb">
  ${RB('undo', 'تراجع', ico('M13 5l4 4l-4 4M17 9H8a4 4 0 0 0 0 8h2'))}${RB('redo', 'إعادة', ico('M7 5L3 9l4 4M3 9h9a4 4 0 0 1 0 8h-2'))}
  <button type="button" data-brush title="نسخ التنسيق: حطّي المؤشر على كلام منسّق واضغطيه، ثم حدّدي الكلام الثاني. ضغطتين تخليه شغّال" aria-label="نسخ التنسيق" aria-pressed="false">${ico('M4 3h10v4H4zM14 5h3v5H9v3M7.500 13h3v4.500h-3z')}</button>
  ${RB('bold', 'غامق', '<b>غ</b>')}${RB('italic', 'مائل', '<i>م</i>')}${RB('underline', 'تحته خط', '<u>ت</u>')}
  ${RM('ink', 'لون الخط', '<span class="a">أ</span> ▾', INKS.map(([c, n]) => `<button type="button" class="sw" data-rt="foreColor:${c}" title="${n}" aria-label="لون ${n}" style="background:${c}"></button>`).join('') + RB('foreColor:', 'لون تلقائي', 'بدون لون') + '<label>لون ثاني<input type="color" data-pickink value="#c2413f"></label>')}
  ${RM('mark', 'تظليل', '<span class="m">أ</span> ▾', MARKS.map(([c, n]) => `<button type="button" class="sw" data-rt="backColor:${c}" title="${n}" aria-label="تظليل ${n}" style="background:${c}"></button>`).join('') + RB('backColor:', 'بدون تظليل', 'بدون تظليل'))}
  ${RM('link', 'رابط (Ctrl+K)', ico('M8.500 11.500a3.500 3.500 0 0 0 5 0l3-3a3.500 3.500 0 0 0-5-5l-1 1M11.500 8.500a3.500 3.500 0 0 0-5 0l-3 3a3.500 3.500 0 0 0 5 5l1-1'), '<label>الكلمة<input data-lktext placeholder="النص اللي يظهر" autocomplete="off"></label><label>الرابط<input data-lkurl dir="ltr" inputmode="url" placeholder="https://" autocomplete="off"></label><button type="button" class="main" data-lk="set">حفظ الرابط</button><button type="button" data-lk="open">افتحي الرابط</button><button type="button" data-lk="cut">إزالة الرابط</button>')}
</div></div>`;

const richEd = () => document.querySelector('.page[data-rich]');
let richSel = null;
const X = (c, v) => document.execCommand(c, false, v);
function blockTo(ed, s, v) {
  const q = s.anchorNode?.parentElement?.closest('blockquote');
  if (q && ed.contains(q) && !isIndent(q)) { X('outdent'); if (v !== 'blockquote') X('formatBlock', v); } else X('formatBlock', v);
}
// ---------- نسخ التنسيق ----------
let brush = null, paintT, paintTouch = false;
const INLINE = [['bold', 'b,strong'], ['italic', 'i,em'], ['underline', 'u'], ['strikeThrough', 's,strike,del'], ['superscript', 'sup'], ['subscript', 'sub']];
const blockAt = (ed, e) => { const h = e.closest('h2,h3'), q = e.closest('blockquote'); return h && ed.contains(h) ? h.tagName.toLowerCase() : q && ed.contains(q) && !isIndent(q) ? 'blockquote' : 'div'; };
function paintSet(p) {
  brush = p; document.body.classList.toggle('painting', !!p);
  document.querySelectorAll('[data-brush]').forEach(b => b.setAttribute('aria-pressed', !!p));
}
function paintTake(keep) {
  if (brush) return keep ? void (brush.keep = true) : paintSet(null);
  const ed = richEd(), s = getSelection(); if (!ed) return;
  if (!ed.contains(s.anchorNode) && richSel && ed.contains(richSel.a) && ed.contains(richSel.f)) s.setBaseAndExtent(richSel.a, richSel.ao, richSel.f, richSel.fo);
  if (!s.rangeCount || !ed.contains(s.anchorNode)) return toast('حطّي المؤشر على الكلام المنسّق أول');
  const g = s.getRangeAt(0); let n = g.startContainer; // أول حرف محدد هو اللي ينتسخ تنسيقه
  if (!g.collapsed) { const w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT); for (let t; (t = w.nextNode());) if (t.data && g.intersectsNode(t) && !(t === g.startContainer && g.startOffset === t.length)) { n = t; break; } }
  const e = n.nodeType === 1 ? n : n.parentElement, at = q => { const x = e.closest(q); return x && x !== ed && ed.contains(x) ? x : null; }, ink = at('font[color],[style*="--c"]');
  paintSet({ on: INLINE.filter(([, q]) => at(q)).map(x => x[0]), ink: ink ? ink.style.getPropertyValue('--c').trim() || ink.getAttribute('color') : '', back: at('[style*="background-color"]')?.style.backgroundColor || '', size: at('font[size]')?.getAttribute('size') || '', block: blockAt(ed, e) });
  s.collapseToEnd(); toast('حدّدي الكلام اللي تبينه بنفس التنسيق');
}
function paintPut() {
  clearTimeout(paintT); const ed = richEd(), s = getSelection(); if (!brush || !ed || !s.rangeCount || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return;
  if (s.isCollapsed) { // ضغطة على كلمة تكفي
    const n = s.anchorNode; if (n.nodeType !== 3) return;
    const a = /[\p{L}\p{M}\p{N}]*$/u.exec(n.data.slice(0, s.anchorOffset))[0].length, b = /^[\p{L}\p{M}\p{N}]*/u.exec(n.data.slice(s.anchorOffset))[0].length; if (!(a + b)) return;
    s.setBaseAndExtent(n, s.anchorOffset - a, n, s.anchorOffset + b);
  }
  const p = brush; if (!p.keep) paintSet(null);
  X('styleWithCSS', false); X('removeFormat');
  const e = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; if (blockAt(ed, e) !== p.block) blockTo(ed, s, p.block);
  for (const c of p.on) if (!document.queryCommandState(c)) X(c);
  if (p.size) X('fontSize', p.size); if (p.ink) X('foreColor', p.ink);
  if (p.back) { X('styleWithCSS', true); X('backColor', p.back); X('styleWithCSS', false); }
  ed.dispatchEvent(new Event('input', { bubbles: true })); richState();
}
document.addEventListener('pointerdown', e => { paintTouch = e.pointerType === 'touch'; });
document.addEventListener('pointerup', e => { if (brush && !e.target.closest?.('.fmt')) setTimeout(paintPut, 30); });
// بالجوال التحديد يتغيّر بالمقابض، فننتظر لين يثبت
document.addEventListener('selectionchange', () => { if (!brush || !paintTouch) return; clearTimeout(paintT); paintT = setTimeout(() => { if (!getSelection().isCollapsed) paintPut(); }, 900); });
function richRun(cmd) {
  const ed = richEd(); if (!ed) return;
  const s = getSelection();
  if (!ed.contains(s.anchorNode)) { ed.focus({ preventScroll: true }); if (richSel && ed.contains(richSel.a) && ed.contains(richSel.f)) s.setBaseAndExtent(richSel.a, richSel.ao, richSel.f, richSel.fo); }
  const i = cmd.indexOf(':'), c = i < 0 ? cmd : cmd.slice(0, i), v = i < 0 ? null : cmd.slice(i + 1);
  X('styleWithCSS', false);
  if (c === 'block') {
    blockTo(ed, s, v);
  } else if (c === 'foreColor') {
    X('foreColor', v || '#010203');
    if (!v) ed.querySelectorAll('font[color="#010203"]').forEach(e => e.removeAttribute('color'));
  } else if (c === 'backColor') {
    X('styleWithCSS', true); X('backColor', v || 'transparent'); X('styleWithCSS', false);
  } else X(c, v);
  ed.dispatchEvent(new Event('input', { bubbles: true })); richState();
}
// الكلام الجديد ياخذ نفس درجة اللون المحفوظ، وإلا طلع أغمق منه لين تتحدث الصفحة
function richTint(ed) {
  ed.querySelectorAll('font[color],[style*="color"],[style*="--c"]').forEach(e => {
    const raw = e.style.color || e.getAttribute('color'), old = e.style.getPropertyValue('--c').trim(), c = raw ? /^(oklch|color)\(/.test(raw) && old ? old : inkOf(raw) : '';
    if (c) { if (old !== c) e.style.setProperty('--c', c); return; }
    if (!raw && !old) return;
    e.removeAttribute('color'); e.style.removeProperty('color'); e.style.removeProperty('--c'); if (!e.getAttribute('style')) e.removeAttribute('style');
  });
}
document.addEventListener('input', e => { const ed = e.target.closest?.('[data-rich]'); if (ed) richTint(ed); }, true);
function richState() {
  const ed = richEd(), s = getSelection(); if (!ed || !ed.contains(s.anchorNode)) return;
  const at = (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest('[data-rich] font[color]'), ink = document.querySelector('.fmt .a');
  if (ink) ink.style.borderBottomColor = at ? at.getAttribute('color') : 'currentColor';
  richSel = { a: s.anchorNode, ao: s.anchorOffset, f: s.focusNode, fo: s.focusOffset };
  for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter', 'justifyLeft', 'justifyFull', 'justifyRight']) {
    let on = false; try { on = document.queryCommandState(c); } catch {}
    document.querySelector(`.fmt [data-rt=${c}]`)?.setAttribute('aria-pressed', on);
  }
}
// الرابط والمعجم يبدون بالكلمة المحددة، أو الرابط اللي المؤشر داخله
const linkAt = () => { const n = getSelection().anchorNode, e = n?.nodeType === 1 ? n : n?.parentElement; return e?.closest('[data-rich] a'); };
let lkNow = null;
function fillMenu(id, d) {
  if (id === 'face') faceShow(d);
  const ed = richEd(), t = ed?.contains(getSelection().anchorNode) ? getSelection().toString().trim() : '';
  if (id === 'link') {
    lkNow = linkAt() || null;
    d.querySelector('[data-lktext]').value = lkNow ? lkNow.textContent : t.slice(0, 200);
    d.querySelector('[data-lkurl]').value = lkNow?.getAttribute('href') || '';
    d.querySelectorAll('[data-lk=open],[data-lk=cut]').forEach(b => { b.hidden = !lkNow; });
    setTimeout(() => d.querySelector('[data-lkurl]').focus());
  }
  if (id === 'mujam') { const i = d.querySelector('[data-word]'); i.value = t.split(/\s+/).slice(0, 2).join(' ').replace(/[^\p{L}\p{M} ]/gu, ''); if (!i.value) setTimeout(() => i.focus()); }
}
function fixUrl(u) {
  u = u.trim(); if (!u) return '';
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]+$/i.test(u)) return 'mailto:' + u;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) || /^[\w.-]+:\d+/.test(u)) u = 'https://' + u;
  try { const p = new URL(u); return /^(https?|mailto):$/.test(p.protocol) && (p.protocol === 'mailto:' || p.hostname.includes('.')) ? p.href : ''; } catch { return ''; }
}
function richLink(kind, box) {
  const ed = richEd(), s = getSelection(), a = lkNow && ed.contains(lkNow) ? lkNow : null;
  if (kind === 'open') { if (a) window.open(a.href, '_blank', 'noopener'); return; }
  const u = fixUrl(box.querySelector('[data-lkurl]').value), t = box.querySelector('[data-lktext]').value.trim();
  if (kind === 'set' && !u) return 'اكتبي رابطًا صحيحًا';
  ed.focus({ preventScroll: true });
  X('styleWithCSS', false);
  if (a) { s.selectAllChildren(a); if (kind === 'cut') X('unlink'); else if (t && t !== a.textContent) X('insertHTML', `<a href="${richEsc(u)}">${richEsc(t)}</a>`); else X('createLink', u); }
  else if (kind === 'set') {
    if (richSel && ed.contains(richSel.a) && ed.contains(richSel.f)) s.setBaseAndExtent(richSel.a, richSel.ao, richSel.f, richSel.fo);
    if (s.isCollapsed || t && t !== s.toString().trim()) X('insertHTML', `<a href="${richEsc(u)}">${richEsc(t || u.replace(/^https?:\/\//, ''))}</a>`); else X('createLink', u);
  }
  ed.dispatchEvent(new Event('input', { bubbles: true })); richMenus();
}
const LOOK = { siwar: w => `https://siwar.ksaa.gov.sa/result-page-public/${encodeURIComponent(w)}?searchType=lemma`, almaany: w => `https://www.almaany.com/ar/dict/ar-ar/${encodeURIComponent(w)}/` };
const richMenus = keep => document.querySelectorAll('.fmt .drop').forEach(d => { if (d !== keep) { d.hidden = true; d.previousElementSibling.setAttribute('aria-expanded', false); } });
document.addEventListener('selectionchange', richState);
document.addEventListener('mousedown', e => { if (e.target.closest('.fmt') && !e.target.closest('label')) e.preventDefault(); });
document.addEventListener('click', e => {
  const m = e.target.closest('[data-menu]');
  if (m) { const d = m.nextElementSibling; if (d.hidden) fillMenu(m.dataset.menu, d); richMenus(d); d.hidden = !d.hidden; m.setAttribute('aria-expanded', !d.hidden); if (!d.hidden) { d.style.translate = ''; const r = d.getBoundingClientRect(), z = m.closest('.fmt').getBoundingClientRect(); const dx = r.left < z.left ? z.left - r.left : r.right > z.right ? z.right - r.right : 0; if (dx) d.style.translate = dx + 'px 0'; } return; }
  const box = e.target.closest('.drop'), lk = box && e.target.closest('[data-lk]'), lo = e.target.closest('[data-look]');
  if (lk) { const err = richLink(lk.dataset.lk, box); if (err) { const i = box.querySelector('[data-lkurl]'); i.setCustomValidity(err); i.reportValidity(); i.oninput = () => i.setCustomValidity(''); } return; }
  if (lo) { const i = box.querySelector('[data-word]'), w = i.value.trim(); if (!w) return i.focus(); window.open(LOOK[lo.dataset.look](w), 'mujam', 'popup,width=520,height=760'); return richMenus(); }
  if (e.target.closest('[data-shut]')) return e.target.closest('dialog').close();
  if (e.target.closest('[data-brush]')) { richMenus(); return paintTake(e.detail > 1); }
  const fc = e.target.closest('[data-face]'); if (fc) return faceSet(fc.dataset.face, box);
  if (e.target.closest('[data-spell]')) { richMenus(); return spellRun(); }
  if (!e.target.closest('.drop label')) richMenus();
});
document.addEventListener('change', e => { if (e.target.matches?.('[data-pickink]')) { richRun('foreColor:' + e.target.value); richMenus(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { richMenus(); if (brush) paintSet(null); }
  if (e.key === 'Enter' && e.target.matches?.('[data-lkurl],[data-lktext],[data-word]')) { e.preventDefault(); e.target.closest('.drop').querySelector('.main').click(); }
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && e.target.closest?.('[data-rich]')) { e.preventDefault(); document.querySelector('[data-menu=link]').click(); }
  if (e.key === 'Tab' && e.target.closest?.('[data-rich]') && getSelection().anchorNode?.parentElement?.closest('li')) { e.preventDefault(); richRun(e.shiftKey ? 'outdent' : 'indent'); }
});

// النسخ: نفس التنسيق بدون ألوان الموقع وخلفيته
function richPicked(page) {
  const s = getSelection(); if (s.isCollapsed || !s.rangeCount) return null;
  const r = s.getRangeAt(0), box = document.createElement('div');
  box.append(r.cloneContents());
  let n = r.commonAncestorContainer; if (n.nodeType === 3) n = n.parentElement;
  for (; n && n !== page && page.contains(n); n = n.parentElement) { const w = n.cloneNode(false); w.append(...box.childNodes); box.append(w); }
  return box.innerHTML;
}
for (const ev of ['copy', 'cut']) document.addEventListener(ev, e => {
  const page = e.target.closest?.('.page') || getSelection().anchorNode?.parentElement?.closest('.page'); if (!page || page.tagName === 'TEXTAREA') return;
  const h = richPicked(page); if (!h) return;
  e.preventDefault();
  e.clipboardData.setData('text/html', richClean(h, { out: true })); e.clipboardData.setData('text/plain', richPlain(h));
  if (ev === 'cut' && page.dataset.rich != null) X('delete');
});
document.addEventListener('paste', e => {
  if (!e.target.closest?.('[data-rich]')) return;
  e.preventDefault();
  const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain');
  const c = h && richClean(h, { squash: true });
  X('styleWithCSS', false);
  if (c) {
    // اللصق داخل عنوان: العنوان الفاضي يرجع نص عادي، وما نخلي فقرات تنحشر داخله
    const ed = e.target.closest('[data-rich]'), h0 = getSelection().anchorNode, hd = (h0?.nodeType === 1 ? h0 : h0?.parentElement)?.closest('h2,h3');
    if (!getSelection().isCollapsed) X('delete');
    if (hd && ed.contains(hd) && !hd.textContent) X('formatBlock', 'div');
    X('insertHTML', c);
    const bad = [...ed.querySelectorAll('h2,h3')].filter(q => q.querySelector('div,h2,h3,ul,ol,blockquote'));
    if (bad.length) { bad.forEach(q => q.replaceWith(...q.childNodes)); ed.dispatchEvent(new Event('input', { bubbles: true })); }
  } else if (t) X('insertText', t);
});
document.addEventListener('drop', e => { if (e.target.closest?.('[data-rich]') && e.dataTransfer.types.includes('Files')) e.preventDefault(); });

// ---------- خط الكتابة ----------
// للعين وقت الكتابة فقط: ما ينحفظ مع النص ولا يطلع في النسخ والنشر. وملف صقال المجلة يبقى في الجهاز نفسه، لأن رخصته لمايكروسوفت
const faceDb = f => new Promise((ok, no) => { const r = indexedDB.open('shadharat-face', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('f', 'readwrite'), q = f(t.objectStore('f')); t.oncomplete = () => { ok(q.result); r.result.close(); }; t.onerror = t.onabort = no; }; });
const faceBold = b => { try { const v = new DataView(b); for (let i = 0; i < v.getUint16(4); i++) { const p = 12 + 16 * i; if (v.getUint32(p) === 0x4f532f32) return v.getUint16(v.getUint32(p + 8) + 4) > 550; } } catch {} return false; };
let faceOn = null; // هل صقال المجلة جاهز في هذا الجهاز
const faceAdd = async l => { for (const [src, weight] of l) document.fonts.add(await new FontFace('Sakkal Writing', src, { weight }).load()); };
const faceLoad = () => faceOn ||= (async () => {
  let l = []; try { l = await faceDb(s => s.get('sakkal')) || []; } catch {}
  if (l.length) { await faceAdd(l.map(b => [b, faceBold(b) ? '700' : '400'])); return true; }
  await faceAdd([['local("Sakkal Majalla"),local("SakkalMajalla")', '400']]); await faceAdd([['local("Sakkal Majalla Bold"),local("SakkalMajalla-Bold")', '700']]).catch(() => {}); return true;
})().catch(() => { faceOn = null; return false; });
const faceKeep = v => { try { localStorage.setItem('shadharat:face', v); } catch {} document.body.classList.toggle('sakkal', v === 'sakkal'); };
const faceShow = d => d.querySelectorAll('[data-face]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.face === 'sakkal') === document.body.classList.contains('sakkal')));
async function faceSet(v, d) {
  if (v === 'sakkal' && !await faceLoad()) { d.querySelector('[data-facefile]').hidden = false; return; }
  faceKeep(v); faceShow(d); richMenus();
}
document.addEventListener('change', async e => {
  const i = e.target.closest?.('[data-facefile] input'); if (!i?.files.length) return;
  const d = i.closest('.drop'), say = d.querySelector('[data-facesay]');
  try {
    const l = await Promise.all([...i.files].map(f => { if (f.size > 5e6) throw 0; return f.arrayBuffer(); }));
    await Promise.all(l.map(b => new FontFace('x', b.slice(0)).load())); await faceDb(s => s.put(l, 'sakkal')); faceOn = null; await faceSet('sakkal', d);
  } catch { say.textContent = 'ما قدرنا نفتح الملف. اختاري ملف خط بصيغة ttf.'; }
});
try { if (localStorage.getItem('shadharat:face') === 'sakkal') faceLoad().then(ok => ok && document.body.classList.add('sakkal')); } catch {}

// ---------- ﷺ ----------
// اللي تكتب «صلى الله عليه وسلم» ثم مسافة أو علامة، أو (ص)، تطلع لها ﷺ. والتراجع يرجّعها كلمات
const SAW = new RegExp(`(?:${['صلى', 'الله', 'عليه', 'وسلم'].map(w => w.replace(/./g, c => (c === 'ى' ? '[ىي]' : c) + '[\u064b-\u0652\u0670]*')).join('\\s+')}(?=[\\s.,،؛:!؟)\\]»"]$)|\\(ص\\)$)`);
document.addEventListener('input', e => {
  const b = e.target.closest?.('[data-rich],[data-c]'); if (!b || e.isComposing || !/^insert(Text|CompositionText)$/.test(e.inputType || '')) return;
  const s = getSelection(), box = b.dataset.rich == null, n = s.anchorNode; if (box ? !b.setRangeText || !/^(text|textarea)$/.test(b.type) : n?.nodeType !== 3) return;
  const end = box ? b.selectionEnd : s.anchorOffset, m = SAW.exec((box ? b.value : n.data).slice(0, end)); if (!m) return;
  const tail = (box ? b.value : n.data).slice(m.index + m[0].length, end); // المسافة أو العلامة تتبدّل معها، فالمؤشر يبقى بعدها
  if (box) b.setSelectionRange(m.index, end); else s.setBaseAndExtent(n, m.index, n, end);
  if (!X('insertText', 'ﷺ' + tail)) { if (box) b.setSelectionRange(end, end); else s.collapse(n, end); }
});

// ---------- التدقيق الإملائي (LanguageTool) ----------
// النص ينرسل لخدمة خارجية فقط لما تضغط الكاتبة «إملاء» وتوافق.
const spellSkip = () => { try { return new Set(JSON.parse(localStorage.getItem('shadharat:words') || '[]')); } catch { return new Set(); } };
// أخطاء شائعة نعرف تصحيحها، نقدّمها على اقتراحات الخدمة
const COMMON = { 'لاكن': ['لكن'], 'ولاكن': ['ولكن'], 'هاذا': ['هذا'], 'هاذه': ['هذه'], 'الي': ['إلى', 'اللي'], 'الى': ['إلى'], 'انت': ['أنت'], 'انا': ['أنا'], 'وانا': ['وأنا'], 'ان': ['أن', 'إن'], 'انشاءالله': ['إن شاء الله'], 'فية': ['فيه'], 'إنتي': ['أنتِ'], 'انتي': ['أنتِ'] };
const soft = w => w.replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
function spellMap(ed) { // نص الورقة مع مكان كل حرف فيها
  let t = ''; const at = [];
  (function walk(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { at.push([t.length, c]); t += c.data; continue; }
      const blk = RBLOCK.has(c.tagName) || c.tagName === 'BR';
      if (blk && t && !t.endsWith('\n')) t += '\n'; walk(c); if (blk && t && !t.endsWith('\n')) t += '\n';
    }
  })(ed);
  return { t, at, find(o, end) { for (let i = at.length - 1; i >= 0; i--) if (end ? at[i][0] < o : at[i][0] <= o) return [at[i][1], Math.min(o - at[i][0], at[i][1].length)]; return null; } };
}
function spellCuts(t) { // الخدمة المجانية تاخذ أجزاء محدودة، فنقسّم عند نهاية سطر أو مسافة
  const out = []; let i = 0;
  while (i < t.length) { let e = Math.min(t.length, i + 6000); if (e < t.length) { const b = Math.max(t.lastIndexOf('\n', e), t.lastIndexOf(' ', e)); if (b > i) e = b + 1; } out.push([i, t.slice(i, e)]); i = e; }
  return out;
}
async function spellRun() {
  const ed = richEd(), d = document.getElementById('spell'), list = d.querySelector('ul'), say = d.querySelector('p'), go = d.querySelector('[data-go-spell]');
  if (!ed) return;
  list.replaceChildren(); go.hidden = true; d.show();
  if (!ed.textContent.trim()) { say.textContent = 'الورقة فاضية.'; return; }
  if (localStorage.getItem('shadharat:spell') !== '1') {
    say.textContent = 'التدقيق يرسل نص ورقتك لخدمة LanguageTool المجانية خارج الموقع، وترجع الاقتراحات هنا. تبين نكمل؟';
    go.hidden = false; go.onclick = () => { localStorage.setItem('shadharat:spell', '1'); spellRun(); }; return;
  }
  say.textContent = 'ندقّق النص…';
  const { t } = spellMap(ed);
  let hits = [];
  const ask = async text => {
    const got = [];
    for (const [, part] of spellCuts(text)) {
      const r = await fetch('https://api.languagetool.org/v2/check', { method: 'POST', body: new URLSearchParams({ text: part, language: 'ar' }) });
      if (!r.ok) throw r.status;
      got.push(...(await r.json()).matches.map(m => ({ w: part.slice(m.offset, m.offset + m.length), msg: m.shortMessage || m.message, fix: m.replacements.map(x => x.value) })));
    }
    return got;
  };
  try {
    hits = await ask(t);
    // أحيانًا يقترح نقل المسافة بين كلمتين بس، فنفحص كل كلمة منها لحالها
    const flat = x => x.replace(/\s/g, ''), two = h => /\S\s+\S/.test(h.w) && h.fix.some(f => flat(f) === flat(h.w));
    const again = [...new Set(hits.filter(two).flatMap(h => h.w.split(/\s+/)))];
    hits = hits.filter(h => !two(h));
    if (again.length) hits.push(...(await ask(again.join('\n\n'))).filter(h => !/\s/.test(h.w)));
  } catch (e) { say.textContent = e === 429 ? 'الخدمة المجانية مشغولة، جرّبي بعد دقيقة.' : 'ما قدرنا نوصل لخدمة التدقيق. تأكدي من الإنترنت.'; return; }
  const skip = spellSkip(), seen = new Set();
  const rows = hits.filter(h => /[\u0600-\u06ff]/.test(h.w) && !/[a-z]/i.test(h.w) && !skip.has(h.w.trim()) && !seen.has(h.w) && seen.add(h.w));
  const tell = () => { say.textContent = list.children.length ? 'اقتراحات تقبلينها أو تتجاهلينها. المدقق آلي، وممكن يغلط في العامية والأسماء.' : 'ما لقينا أخطاء واضحة.'; };
  for (const h of rows) {
    const rank = f => (soft(f) === soft(h.w) ? 0 : 2) + (/ه$/.test(h.w) && /ة$/.test(f) ? -1 : 0) + (/ا$/.test(h.w) && /أ$/.test(f) ? 1 : 0);
    const li = document.createElement('li'), b = document.createElement('b'), box = document.createElement('span'); b.textContent = /^\s+[،.؛:؟!]$/.test(h.w) ? `مسافة زايدة قبل «${h.w.trim()}»` : h.w.trim(); b.title = h.msg; box.className = 'row';
    const btn = (txt, f, cls) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = txt; x.className = cls || ''; x.onclick = f; box.append(x); };
    [...new Set([...(COMMON[h.w] || []), ...h.fix])].map((f, i) => [COMMON[h.w]?.includes(f) ? -9 : rank(f), i, f]).sort((a, c) => a[0] - c[0] || a[1] - c[1]).slice(0, 3).forEach(([, , f]) => btn(/^\s/.test(h.w) && !/\p{L}/u.test(h.w) ? 'شيليها' : f, () => { spellFix(h.w, f); li.remove(); tell(); }));
    btn('تجاهل', () => { const s = spellSkip().add(h.w.trim()); localStorage.setItem('shadharat:words', JSON.stringify([...s])); li.remove(); tell(); }, 'quiet');
    li.append(b, box); b.onclick = () => spellPick(h.w); list.append(li);
  }
  tell();
}
function spellPick(w, from = 0) { // كلمة كاملة، مو جزء من كلمة أطول
  const ed = richEd(); if (!ed) return -1; const m = spellMap(ed), L = c => /[\p{L}\p{M}]/u.test(c || '');
  let i = m.t.indexOf(w, from); while (i >= 0 && (L(w[0]) && L(m.t[i - 1]) || L(w[w.length - 1]) && L(m.t[i + w.length]))) i = m.t.indexOf(w, i + 1);
  if (i < 0) return -1;
  const a = m.find(i), b = m.find(i + w.length, true); ed.focus({ preventScroll: true }); getSelection().setBaseAndExtent(...a, ...b); a[0].parentElement.scrollIntoView({ block: 'nearest' });
  return i;
}
function spellFix(w, f) { let i = spellPick(w); for (let n = 0; i >= 0 && n < 50; n++) { X('insertText', f); i = spellPick(w, i + f.length); } getSelection().collapseToEnd?.(); }
