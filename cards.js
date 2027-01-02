// رسم قوالب شذرات المحبرة على canvas. المقاسات مأخوذة من قالب انستغرام الأصلي (1080×1440).
const THEMES = {
  dark:  { name: 'برغندي', bg: '#5b0e14', sw: '#682225', ln: '#a77f73', ink: '#e5dbc0', sub: '#c9b98e' },
  light: { name: 'بيج',    bg: '#fffbd6', sw: '#f5e6c6', ln: '#bf766f', ink: '#8b0a1a', sub: '#5b0e14' },
  pink:  { name: 'وردي',   bg: '#f0cfcb', sw: '#e7bebb', ln: '#b8636a', ink: '#8b0a1a', sub: '#5b0e14' },
  oud:   { name: 'عودي',   bg: '#260608', sw: '#5a2127', ln: '#260608', ink: '#efe6cf', sub: '#efe6cf' },
  // ألوان الهايلايت، وخلفيتها متدرّجة من top إلى bg
  night: { name: 'عودي',   bg: '#260608', sw: '#4d1a20', ln: '#c9ab93', ink: '#efe6cf', sub: '#c9ab93', top: '#4a1319', mid: '#360a0f' },
  day:   { name: 'بيج',    bg: '#f6e9c6', sw: '#e9d3a8', ln: '#bf766f', ink: '#8b0a1a', sub: '#8a4a45', top: '#fffdf0', mid: '#fffbd6' },
};
const SIZES = {
  '3x4':  { name: 'منشور 3:4', w: 1080, h: 1440 },
  '4x5':  { name: 'منشور 4:5', w: 1080, h: 1350 },
  '9x16': { name: 'ستوري 9:16', w: 1080, h: 1920 },
  '1x1':  { name: 'مربع 1:1', w: 1080, h: 1080 },
  '16x9': { name: 'عريض 16:9', w: 1920, h: 1080 },
};
const FACE = 'Hail, Amiri, serif';
const MUSHAF = '"Amiri Quran", Amiri, serif';
const quill = new Image();
const artReady = (async () => {
  const f = new FontFace('Hail', `url(${window.HAIL})`);
  document.fonts.add(await f.load());
  quill.src = window.QUILL;
  await quill.decode();
  await Promise.all([
    document.fonts.load('40px Amiri', 'ﷺ—…ۖ"'),
    document.fonts.load('40px "Amiri Quran"', 'ۖٱلله'),
  ]).catch(() => {});
})();

const tint = {};
function quillIn(color) {
  if (tint[color]) return tint[color];
  const c = document.createElement('canvas');
  c.width = quill.naturalWidth; c.height = quill.naturalHeight;
  const x = c.getContext('2d');
  x.drawImage(quill, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return (tint[color] = c);
}

// *كلمة* تصير غامقة
function words(par) {
  let on = false;
  return par.split(/\s+/).filter(Boolean).map(w => {
    const n = (w.match(/\*/g) || []).length;
    const b = on || n > 0;
    if (n % 2) on = !on;
    return { t: w.replace(/\*/g, ''), b };
  }).filter(w => w.t);
}

// نفس الشي للنص المنسّق: الكلمة تاخذ تنسيق أطول جزء فيها، لأن تقطيعها يكسر وصل الحروف
function styled(runs) {
  const out = []; let cur = null;
  for (const r of runs) for (const t of r.t.split(/(\s+)/)) {
    if (!t) continue;
    if (/^\s+$/.test(t)) { cur = null; continue; }
    if (!cur) out.push(cur = { t: '', n: 0 });
    cur.t += t;
    if (t.length > cur.n) Object.assign(cur, { b: r.b, i: r.i, u: r.u, s: r.s, c: r.c, m: r.m, z: r.z, n: t.length });
  }
  return out;
}

function layout(x, spec, s, W) {
  const rows = [];
  for (const b of spec.blocks) {
    if (!b.paras?.length && !(b.text || '').trim()) continue;
    const size = b.size * s, face = b.face || FACE, lh = size * (b.lh || 1.34);
    const width = b.width || (b.right ? W - b.pad : Math.min(W - (b.pad || 240), 1300));
    x.font = `${size}px ${face}`;
    const sp = x.measureText(' ').width;
    if (rows.length) rows.push({ gap: (b.gap ?? 40) * s });
    (b.paras?.length ? b.paras : b.text.trim().split(/\n+/)).forEach((par, i) => {
      const P = par.runs ? par : null, k = P?.k || 1;
      if (i) rows.push({ gap: size * .4 });
      let line = [], lw = 0;
      const push = last => { if (line.length) rows.push({ b, size, face, h: lh * Math.max(...line.map(w => (w.z || 1) * k), k === 1 && line.every(w => w.z < 1) ? 1 : 0), line, lw, sp, last, width, align: P?.align, k }); };
      for (const w of P ? styled(P.runs) : words(par)) {
        if (b.all) for (const q in b.all) if (b.all[q]) w[q] = true;
        w.fs = size * k * (w.z || 1); x.font = `${w.i ? 'italic ' : ''}${w.fs}px ${face}`;
        w.w = x.measureText(w.t).width;
        if (line.length && lw + sp + w.w > width) { push(false); line = []; lw = 0; }
        lw += (line.length ? sp : 0) + w.w;
        line.push(w);
      }
      push(true);
    });
  }
  return rows;
}
const tall = rows => rows.reduce((a, r) => a + (r.gap || r.h), 0);

function paginate(rows, avail) {
  const pages = [[]]; let y = 0;
  for (const r of rows) {
    const h = r.gap || r.h;
    if (y + h > avail && y > 0) {
      if (r.gap) continue;
      pages.push([]); y = 0;
    }
    if (r.gap && !y) continue;
    pages[pages.length - 1].push(r); y += h;
  }
  return pages.filter(p => p.length);
}

function drawRow(x, r, y, W, t) {
  const { b, size, line, sp } = r;
  x.font = `${size}px ${r.face}`;
  x.fillStyle = x.strokeStyle = b.ink || (b.sub ? t.sub : t.ink);
  x.lineWidth = size * .035; x.lineJoin = 'round';
  x.direction = 'rtl'; x.textAlign = 'right';
  const al = r.align && r.align !== 'justify' ? r.align : b.align;
  const just = (b.justify || r.align === 'justify') && al === b.align && !r.last && line.length > 2 && r.lw > r.width * .72;
  const gap = just ? sp + (r.width - r.lw) / (line.length - 1) : sp;
  const full = just ? r.width : r.lw;
  const side = (W - r.width) / 2, right = b.right ?? side;
  let px = al === 'right' ? W - right : al === 'left' ? side + full : W / 2 + full / 2;
  const base = y + r.h * .7;
  if (!just && (r.k || 1) === 1 && !line.some(w => w.b || w.i || w.u || w.s || w.c || w.m || w.z)) return x.fillText(line.map(w => w.t).join(' '), px, base);
  const base0 = b.ink || (b.sub ? t.sub : t.ink);
  line.forEach((w, i) => {
    const next = line[i + 1], fs = w.fs || size, run = k => w.w + (next && next[k] === w[k] ? gap + 1 : 0);
    if (w.m) { x.fillStyle = w.m; const l = run('m'); x.fillRect(px - l - 5, base - fs * .82, l + 10, fs * 1.18); }
    // اللون اللي ما يبان على خلفية القالب يرجع للون القالب
    const under = w.m || t.bg, col = w.c && contrast(w.c, under) >= 2.6 ? w.c : w.m ? '#3d090d' : base0;
    x.fillStyle = x.strokeStyle = col; x.lineWidth = fs * .062; // خط شذرات ما له نسخة غامقة، فنرسمها بحدّ يبان
    x.font = `${w.i ? 'italic ' : ''}${fs}px ${r.face}`;
    x.fillText(w.t, px, base);
    if (w.b) x.strokeText(w.t, px, base);
    if (w.u) { const l = run('u'); x.fillRect(px - l, base + fs * .2, l, Math.max(2, fs * .05)); }
    if (w.s) { const l = run('s'); x.fillRect(px - l, base - fs * .22, l, Math.max(2, fs * .05)); }
    px -= w.w + gap;
  });
}

function ground(x, W, H, t, k, watermark) {
  x.fillStyle = t.bg; x.fillRect(0, 0, W, H);
  x.fillStyle = t.sw;
  if (watermark) {
    x.save(); x.direction = 'rtl'; x.textAlign = 'center';
    x.font = '1000px Hail';
    x.font = `${1000 * Math.min(W, 1250) * .7 / x.measureText('ش').width}px Hail`;
    x.fillText('ش', W * .5, H * .62); x.restore();
  } else {
    x.beginPath(); x.moveTo(0, H - 295 * k);
    x.quadraticCurveTo(W * .52, H - 195 * k, W, H - 360 * k);
    x.lineTo(W, H - 202 * k);
    x.quadraticCurveTo(W * .57, H + 5 * k, 0, H - 100 * k);
    x.fill();
  }
  x.strokeStyle = t.ln;
  for (const [m, lw] of [[55, 3], [86, 2]]) {
    x.lineWidth = lw; x.beginPath();
    x.moveTo(W - m, H - 431 * k); x.lineTo(W - m, m); x.lineTo(m, m); x.lineTo(m, H - m); x.lineTo(W - 274 * k, H - m);
    x.stroke();
  }
  const qw = 233 * k, qh = qw * quill.naturalHeight / quill.naturalWidth;
  x.imageSmoothingQuality = 'high';
  x.drawImage(quillIn(t.ink), W - 17 - qw, H - 17 - qh, qw, qh);
  x.fillStyle = t.ink; x.direction = 'rtl'; x.textAlign = 'left';
  x.font = `36px ${FACE}`;
  x.fillText('شَذرات المِحبرة', 116, H - 106);
}

const ar = n => Number(n).toLocaleString('ar-EG', { useGrouping: false });

// غلاف المجلة: نفس غلاف المدونة. الصورة تملأ الغلاف، الاسم بعرضه، وظل عودي ورا الكلام فقط
/** صورة بملء مساحة. pos من ٠ إلى ١٠٠: الجزء اللي يبان من الصورة إذا انقصّت */
function fillPhoto(x, img, W, H, pos = 50) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(W / iw, H / ih);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, (W - iw * k) * pos / 100, (H - ih * k) * pos / 100, iw * k, ih * k);
}
let lastPhoto = {};
async function withPhoto(spec) {
  if (!spec.photo) return spec;
  if (lastPhoto.src !== spec.photo) { const img = new Image(); img.src = spec.photo; await img.decode(); lastPhoto = { src: spec.photo, img }; }
  return { ...spec, img: lastPhoto.img };
}
function magazine(spec, t, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), u = Math.min(W, H * .8) / 100, off = H > 1700 ? 130 : 0, oud = a => `rgba(38,6,8,${a})`;
  const text = (s, size, px, y, align) => { x.font = `${size}px ${FACE}`; x.textAlign = align; x.fillText(s, px, y); };
  const wide = (s, size) => { x.font = `${size}px ${FACE}`; return x.measureText(s).width; };
  x.direction = 'rtl'; x.fillStyle = t.bg; x.fillRect(0, 0, W, H);
  if (spec.img) fillPhoto(x, spec.img, W, H, spec.pos);
  else {
    const g = x.createLinearGradient(W * .37, 0, W * .63, H);
    g.addColorStop(0, '#4a1319'); g.addColorStop(.48, '#360a0f'); g.addColorStop(1, t.bg);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = t.sw; x.font = `${56 * u}px ${FACE}`; x.textAlign = 'center';
    const m = x.measureText('ش'); x.fillText('ش', W / 2, H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }
  const shade = (y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, a]) => g.addColorStop(p, oud(a))); x.fillStyle = g; x.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
  shade(0, 55 * u + off, [[0, .9], [.32, .75], [.61, .4], [1, 0]]);
  shade(H, H - 47.5 * u - off, [[0, .9], [.53, .5], [1, 0]]);
  x.fillStyle = t.ink;
  text('شَذرات المِحبرة', 16.4 * u, W / 2, 20 * u + off, 'center');
  const side = 7 * u, room = W - 2 * side, base = H - 8.6 * u - off, title = (spec.title || '').trim(), mo = hijri(spec.date), mw = wide(mo, 5 * u);
  if (wide(title, 9.5 * u) + mw + 4 * u <= room) { text(title, 9.5 * u, W - side, base, 'right'); text(mo, 5 * u, side, base, 'left'); }
  else { // العنوان الطويل ياخذ سطره كامل، والتاريخ تحته
    text(mo, 5 * u, W - side, base + 1.4 * u, 'right');
    text(title, Math.min(9.5 * u, 9.5 * u * room / wide(title, 9.5 * u)), W - side, base - 7.8 * u, 'right');
  }
  return [c];
}

/** يرجّع مصفوفة canvas: صورة وحدة، أو أكثر إذا النص طويل. */
function compose(spec, theme, sizeKey, zoom = 1) {
  const t = THEMES[theme], { w: W, h: H } = SIZES[sizeKey];
  if (spec.magazine) return magazine(spec, t, W, H);
  const k = H < 1200 ? .72 : 1, off = H > 1700 ? 130 : 0;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const probe = mk().getContext('2d');

  let ts = (spec.titleSize || 120) * (k < 1 ? .8 : 1);
  probe.font = `${ts}px ${FACE}`;
  const tw = probe.measureText(spec.title || '').width;
  if (tw > W - 260) ts *= (W - 260) / tw;
  const titleY = (k < 1 ? 172 : 212) + off;
  let top = titleY + (spec.title ? 40 : -60) * k;
  const subY = titleY + 105 * k, diaY = titleY + 100 * k;
  if (spec.sub) top = subY + 50 * k;
  if (spec.diamonds) top = diaY + 105 * k;
  const bottom = H - 300 * k, avail = bottom - top;

  let s = zoom * (k < 1 ? .85 : 1), rows = layout(probe, spec, s, W);
  const min = s * .76;
  while (tall(rows) > avail && s > min) { s -= .03; rows = layout(probe, spec, s, W); }
  const pages = paginate(rows, avail);
  if (!pages.length) pages.push([]);

  return pages.map((p, i) => {
    const c = mk(), x = c.getContext('2d');
    ground(x, W, H, t, k, spec.watermark);
    x.direction = 'rtl'; x.textAlign = 'center'; x.fillStyle = t.ink;
    if (spec.title) { x.font = `${ts}px ${FACE}`; x.fillText(spec.title, W / 2, titleY); }
    if (spec.sub) { x.fillStyle = t.sub; x.font = `${40 * (k < 1 ? .85 : 1)}px ${FACE}`; x.fillText(spec.sub, W / 2, subY); }
    if (spec.diamonds) {
      x.fillStyle = t.ink;
      const r = 27 * k;
      for (const [dx, dy] of [[0, 0], [-51 * k, 50 * k], [51 * k, 50 * k]]) {
        const cx = W / 2 + dx, cy = diaY + dy;
        x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.fill();
      }
    }
    let y = top + Math.max(0, avail - tall(p)) * (pages.length > 1 ? 0 : .36), b0 = null, b1 = null;
    for (const r of p) {
      if (r.gap) { y += r.gap; continue; }
      if (r.b.bar) { b0 ??= y; b1 = y + r.h; }
      drawRow(x, r, y, W, t); y += r.h;
    }
    if (b0 != null) { x.fillStyle = t.ink; x.fillRect(W - 121, b0 - 6, 4, b1 - b0 + 12); }
    if (pages.length > 1) {
      x.fillStyle = t.sub; x.direction = 'rtl'; x.textAlign = 'center'; x.font = `32px ${FACE}`;
      x.fillText(`${ar(i + 1)} من ${ar(pages.length)}`, W / 2, H - 106);
    }
    return c;
  });
}

// الهايلايت: صفحات، وكل صفحة لها شكل. خانات الصفحة رقم i: النوع k، العنوان t، السطر الهادي s، الكلام b، الصورة i ونسبتها a، والترقيم num
const PAGES = { icon: 'غلاف الهايلايت', open: 'افتتاحية أو ختام', text: 'كلام', list: 'قائمة' };
const postOf = d => Array.from({ length: Math.min(20, Math.max(1, +d.n || 2)) }, (_, i) => ({ k: PAGES[d['k' + i]] ? d['k' + i] : i ? 'text' : 'open', t: d['t' + i] || '', s: d['s' + i] || '', b: d['b' + i] || '', i: d['i' + i] || '', a: +d['a' + i] || 1, num: !!d['num' + i] }));
const postLines = b => b.split('\n').map(v => v.trim()).filter(Boolean);
const postRow = v => { const m = /^(.*?)\s*[:：]\s*(.*)$/s.exec(v); return m ? [m[1], m[2]] : [v, '']; };
const postNum = b => postLines(b).map((v, i) => `${ar(i + 1)}. ${v.replace(/^[\d٠-٩]+\s*[.)-]\s*/, '')}`).join('\n');
/** كلام الصفحات بأسماء الخانات، وأسطر القائمة كل سطر بخانتين */
function postVals(P) {
  const V = {}; P.forEach((q, i) => { V['t' + i] = q.t; V['s' + i] = q.s; if (q.k === 'list') postLines(q.b).forEach((v, j) => { const [a, b] = postRow(v); V[`b${i}_${j}a`] = a; V[`b${i}_${j}b`] = b; }); else V['b' + i] = q.num ? postNum(q.b) : q.b; }); return V;
}

// القوالب: الفقرات الأربع + غلاف العدد + نص العدد
const KINDS = {
  athar: { name: 'أثر', hint: 'آية أو حديث وشرحه', themes: ['dark', 'light'],
    fields: [['intro', 'التمهيد', 'في قول الله:'], ['quote', 'الآية أو الحديث', 'اكتبي الآية أو الحديث هنا', 2], ['body', 'الشرح', 'اكتبي الشرح أو التفسير', 6], ['source', 'المصدر', 'تفسير السعدي، سورة البقرة']],
    spec: d => ({ title: 'أثر', diamonds: true, blocks: [
      { text: d.intro, size: 40 }, { text: d.quote, size: d.mushaf ? 64 : 74, face: d.mushaf ? MUSHAF : null, lh: d.mushaf ? 2 : 1.36, gap: 26 },
      { text: d.body, size: 45, gap: 34 }, { text: d.source, size: 30, sub: true, gap: 44 }] }) },
  jathwa: { name: 'جِذوة', hint: 'اقتباسات من الكتب', themes: ['dark', 'light'],
    fields: [['body', 'الاقتباس', 'اكتبي الاقتباس هنا', 7], ['book', 'عنوان الكتاب', 'ارتياض العلوم'], ['author', 'المؤلف', 'مشاري الشثري']],
    spec: d => ({ title: 'جِذوة', sub: 'اقتباسات من الكتب', blocks: [
      { text: d.body, size: 58, align: 'right', right: 150, pad: 270, justify: true, bar: true },
      { text: d.book, size: 40, align: 'right', right: 150, pad: 270, gap: 40 }, { text: d.author, size: 33, align: 'right', right: 150, pad: 270, sub: true, gap: 8 }] }) },
  wamda: { name: 'ومضة', hint: 'أفكار وامتنانات الأسبوع', themes: ['dark', 'light'],
    fields: [['body', 'الفكرة أو الامتنان', 'امتنانٌ أو فكرةٌ تُكتب هنا', 6], ['pen', 'اسم الكاتبة', 'اتركيه فاضي إذا ما تبينه']],
    spec: d => ({ title: 'ومضة', diamonds: true, blocks: [
      { text: d.body, size: 54, lh: 1.42 }, { text: d.pen, size: 34, sub: true, gap: 50 }] }) },
  mazeed: { name: 'مَزيد الجُمعة', hint: 'آية ووقفة ودعاء', themes: ['pink', 'dark', 'light'],
    fields: [['quote', 'الآية', 'اكتبي الآية هنا', 2], ['body', 'الوقفة', 'اكتبي التفسير أو الوقفة', 6], ['dua', 'الدعاء', 'اللهمَّ…', 2]],
    spec: d => ({ title: 'مَزيدْ يوم الجُمعة', diamonds: true, blocks: [
      { text: d.quote, size: d.mushaf ? 54 : 60, face: d.mushaf ? MUSHAF : null, lh: d.mushaf ? 2 : 1.36 },
      { text: d.body, size: 45, gap: 30, lh: 1.4 }, { text: d.dua, size: 37, gap: 46, sub: true }] }) },
  cover: { name: 'غلاف العدد', themes: ['dark', 'light'],
    spec: d => ({ title: d.topic, titleSize: 128, diamonds: true, watermark: true, blocks: [
      ...(d.kind && d.kind !== 'bayt' ? [{ text: d.idea, size: 58, lh: 1.45 }] : [{ text: d.sadr, size: 62, align: 'right', gap: 0 }, { text: d.ajz, size: 62, align: 'left', gap: 14 }]),
      { text: d.poet, size: 38, sub: true, gap: 60 }] }) },
  mag: { name: 'غلاف المجلة', themes: ['oud'], spec: d => ({ magazine: true, title: d.title, date: d.date, photo: d.photo, pos: d.pos ?? 50 }) },
  post: { name: 'هايلايت', themes: ['night', 'day'], spec: d => ({ story: postOf(d) }) },
  essay: { name: 'نص', themes: ['dark', 'light'],
    spec: d => ({ title: d.title || d.topic, titleSize: 92, sub: d.pen && `بقلم: ${d.pen}`, blocks: [
      { text: d.text, paras: d.paras, size: 48, align: 'right', pad: 250, justify: true, lh: 1.42 }] }) },
};

const blobOf = c => new Promise(r => c.toBlob(r, 'image/png'));

// ملف zip بسيط بدون ضغط (الصور مضغوطة أصلًا)
async function zip(files) {
  const T = zip.t || (zip.t = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; }));
  const parts = [], dir = []; let at = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), data = new Uint8Array(await f.blob.arrayBuffer());
    let c = -1; for (const b of data) c = T[(c ^ b) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const h = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x800], [4, 0], [6, 0], [8, 0x21]].forEach(([o, v]) => h.setUint16(o, v, true));
    h.setUint32(10, c, true); h.setUint32(14, data.length, true); h.setUint32(18, data.length, true); h.setUint16(22, name.length, true);
    const tail = new DataView(new ArrayBuffer(16)); // تعليق، قرص، خصائص، موضع
    tail.setUint32(12 - 0, at, true);
    parts.push(new Uint8Array([80, 75, 3, 4]), h.buffer, name, data);
    dir.push(new Uint8Array([80, 75, 1, 2, 20, 0]), h.buffer, tail.buffer.slice(2), name);
    at += 30 + name.length + data.length;
  }
  const size = dir.reduce((a, p) => a + p.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
