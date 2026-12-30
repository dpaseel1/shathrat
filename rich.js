// محرر التنسيق: تنظيف HTML، النسخ واللصق، وتحويل النص المنسّق لفقرات تنرسم في الصور.
// أي HTML يجي من اللصق أو من القاعدة يمر على richClean قبل ما ينعرض.
const INKS = [['#c2413f', 'أحمر'], ['#b5651d', 'برتقالي'], ['#957212', 'ذهبي'], ['#4c8a3f', 'أخضر'], ['#2f8983', 'فيروزي'], ['#4b7fc0', 'أزرق'], ['#946cc0', 'بنفسجي'], ['#c4578a', 'وردي'], ['#877a75', 'رمادي']];
const MARKS = [['#ffe27a', 'أصفر'], ['#c9e8a2', 'أخضر'], ['#a8e3df', 'فيروزي'], ['#b9d6f7', 'أزرق'], ['#dcc6f2', 'بنفسجي'], ['#f7c1d2', 'وردي'], ['#ffcf9e', 'برتقالي'], ['#dccfb0', 'رملي']];
const FSIZE = { 2: 13, 5: 24, 6: 32 };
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
const richBar = () => `<div class="fmt" role="toolbar" aria-label="تنسيق النص">
  ${RM('style', 'نوع الفقرة', 'النمط ▾', RB('block:div', 'نص عادي', 'نص عادي') + RB('block:h2', 'عنوان', 'عنوان') + RB('block:h3', 'عنوان فرعي', 'عنوان فرعي') + RB('block:blockquote', 'اقتباس', 'اقتباس'))}
  ${RM('size', 'حجم الخط', 'الحجم ▾', RB('fontSize:2', 'صغير', 'صغير') + RB('fontSize:3', 'عادي', 'عادي') + RB('fontSize:5', 'كبير', 'كبير') + RB('fontSize:6', 'كبير جدًا', 'كبير جدًا'))}
  ${RB('bold', 'غامق', '<b>غ</b>')}${RB('italic', 'مائل', '<i>م</i>')}${RB('underline', 'تحته خط', '<u>ت</u>')}${RB('strikeThrough', 'مشطوب', '<s>ش</s>')}
  ${RM('ink', 'لون الخط', '<span class="a">أ</span> ▾', INKS.map(([c, n]) => `<button type="button" class="sw" data-rt="foreColor:${c}" title="${n}" aria-label="لون ${n}" style="background:${c}"></button>`).join('') + RB('foreColor:', 'لون تلقائي', 'بدون لون') + '<label>لون ثاني<input type="color" data-pickink value="#c2413f"></label>')}
  ${RM('mark', 'تظليل', '<span class="m">أ</span> ▾', MARKS.map(([c, n]) => `<button type="button" class="sw" data-rt="backColor:${c}" title="${n}" aria-label="تظليل ${n}" style="background:${c}"></button>`).join('') + RB('backColor:', 'بدون تظليل', 'بدون تظليل'))}
  ${RB('insertUnorderedList', 'قائمة نقطية', ico('M3 5h10M3 10h10M3 15h10M17 5h.01M17 10h.01M17 15h.01'))}${RB('insertOrderedList', 'قائمة مرقّمة', ico('M3 5h9M3 10h9M3 15h9M17 3v4M16 9h2l-2 3h2M16 14h2v3h-2'))}
  ${RB('indent', 'زيادة الإزاحة', ico('M3 4h14M3 9h8M3 14h8M17 8l-3 3.500l3 3.500'))}${RB('outdent', 'تقليل الإزاحة', ico('M3 4h14M3 9h8M3 14h8M14 8l3 3.500l-3 3.500'))}
  ${RB('justifyRight', 'محاذاة لليمين', ico('M3 4h14M8 8h9M3 12h14M8 16h9'))}${RB('justifyCenter', 'توسيط', ico('M3 4h14M6 8h8M3 12h14M6 16h8'))}${RB('justifyLeft', 'محاذاة لليسار', ico('M3 4h14M3 8h9M3 12h14M3 16h9'))}${RB('justifyFull', 'ضبط الطرفين', ico('M3 4h14M3 8h14M3 12h14M3 16h14'))}
  ${RM('more', 'المزيد', '⋯', RB('superscript', 'مرتفع', 'نص مرتفع') + RB('subscript', 'منخفض', 'نص منخفض') + RB('link', 'رابط', 'رابط') + RB('removeFormat', 'مسح التنسيق', 'مسح التنسيق'))}
  ${RB('undo', 'تراجع', ico('M13 5l4 4l-4 4M17 9H8a4 4 0 0 0 0 8h2'))}${RB('redo', 'إعادة', ico('M7 5L3 9l4 4M3 9h9a4 4 0 0 1 0 8h-2'))}
</div>`;

const richEd = () => document.querySelector('.page[data-rich]');
let richSel = null;
const X = (c, v) => document.execCommand(c, false, v);
function richRun(cmd) {
  const ed = richEd(); if (!ed) return;
  const s = getSelection();
  if (!ed.contains(s.anchorNode)) { ed.focus({ preventScroll: true }); if (richSel && ed.contains(richSel.a) && ed.contains(richSel.f)) s.setBaseAndExtent(richSel.a, richSel.ao, richSel.f, richSel.fo); }
  const i = cmd.indexOf(':'), c = i < 0 ? cmd : cmd.slice(0, i), v = i < 0 ? null : cmd.slice(i + 1);
  X('styleWithCSS', false);
  if (c === 'block') {
    const q = s.anchorNode?.parentElement?.closest('blockquote');
    if (q && ed.contains(q) && !isIndent(q)) { X('outdent'); if (v !== 'blockquote') X('formatBlock', v); }
    else X('formatBlock', v);
  } else if (c === 'foreColor') {
    X('foreColor', v || '#010203');
    if (!v) ed.querySelectorAll('font[color="#010203"]').forEach(e => e.removeAttribute('color'));
  } else if (c === 'backColor') {
    X('styleWithCSS', true); X('backColor', v || 'transparent'); X('styleWithCSS', false);
  } else if (c === 'link') {
    if (s.isCollapsed) return 'حدّدي الكلمة أول';
    const u = prompt('الصقي الرابط'); if (!u) return;
    X('createLink', /^(https?:|mailto:)/i.test(u.trim()) ? u.trim() : 'https://' + u.trim());
  } else X(c, v);
  ed.dispatchEvent(new Event('input', { bubbles: true })); richState();
}
function richState() {
  const ed = richEd(), s = getSelection(); if (!ed || !ed.contains(s.anchorNode)) return;
  richSel = { a: s.anchorNode, ao: s.anchorOffset, f: s.focusNode, fo: s.focusOffset };
  for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter', 'justifyLeft', 'justifyFull', 'justifyRight']) {
    let on = false; try { on = document.queryCommandState(c); } catch {}
    document.querySelector(`.fmt [data-rt=${c}]`)?.setAttribute('aria-pressed', on);
  }
}
const richMenus = keep => document.querySelectorAll('.fmt .drop').forEach(d => { if (d !== keep) { d.hidden = true; d.previousElementSibling.setAttribute('aria-expanded', false); } });
document.addEventListener('selectionchange', richState);
document.addEventListener('mousedown', e => { if (e.target.closest('.fmt') && !e.target.closest('label')) e.preventDefault(); });
document.addEventListener('click', e => {
  const m = e.target.closest('[data-menu]');
  if (m) { const d = m.nextElementSibling; richMenus(d); d.hidden = !d.hidden; m.setAttribute('aria-expanded', !d.hidden); if (!d.hidden) { d.style.translate = ''; const r = d.getBoundingClientRect(), w = document.documentElement.clientWidth; const dx = r.left < 8 ? 8 - r.left : r.right > w - 8 ? w - 8 - r.right : 0; if (dx) d.style.translate = dx + 'px 0'; } return; }
  if (!e.target.closest('.drop label')) richMenus();
});
document.addEventListener('change', e => { if (e.target.matches?.('[data-pickink]')) { richRun('foreColor:' + e.target.value); richMenus(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') richMenus();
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
