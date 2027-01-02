// محرر التصميم الحر: كل شي في الصورة عنصر يتحرّك ويكبر ويلف ويتلوّن.
// النصوص مربوطة بخاناتها (f)، فالتصميم نفسه يمشي على كل الأعداد. والألوان المربوطة بالقالب تتبدّل بين النسختين لحالها.
const FACES = { hail: ['خط شذرات', FACE], amiri: ['أميري', 'Amiri, serif'], mushaf: ['خط المصحف', MUSHAF], ruqaa: ['رقعة', '"Aref Ruqaa", Hail, serif'], kufi: ['كوفي', '"Reem Kufi", Hail, sans-serif'], tajawal: ['تجوال', 'Tajawal, Hail, sans-serif'] };
const TOKENS = [['ink', 'لون الكلام'], ['sub', 'لون الكلام الهادي'], ['sw', 'لون الموج'], ['ln', 'لون الإطار'], ['bg', 'لون الخلفية']];
const SWATCH = ['#ffffff', '#fffbd6', '#efe6cf', '#e5dbc0', '#f0cfcb', '#b8636a', '#8b0a1a', '#5b0e14', '#260608', '#000000', '#2f8983', '#c49a3a'];
const SHAPES = { rect: 'مربع', oval: 'دائرة', dia: 'معيّن', tri: 'مثلث', star: 'نجمة', line: 'خط', arrow: 'سهم' };
const ARTS = { quill: 'الريشة', wave: 'الموجة', frame: 'الإطار', dia3: 'المعيّنات', sheen: 'حرف الشين', shade: 'ظل متدرّج' };
const dCol = (c, t) => c === 'glow' ? t.bg : t[c] && c !== 'name' ? t[c] : c;
const turnXY = (x, y, r) => { const a = r * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
const dProbe = document.createElement('canvas').getContext('2d');
let dId = 0; const newId = () => `e${Date.now().toString(36)}${(dId++).toString(36)}`;

/** اللي يجي من الحفظ يتنظّف: أرقام وألوان ونصوص معروفة فقط */
function designClean(s) {
  let d; try { d = typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; }
  if (!d || !Array.isArray(d.els) || !SIZES[d.size]) return null;
  const num = (v, a, b, z) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : z, col = v => typeof v === 'string' && (/^#[0-9a-f]{6}$/i.test(v) || TOKENS.some(x => x[0] === v)) ? v : undefined;
  const els = d.els.slice(0, 200).filter(e => e && ['text', 'img', 'photo', 'shape', ...Object.keys(ARTS)].includes(e.t)).map(e => {
    const o = { id: String(e.id || newId()).slice(0, 40), t: e.t, p: num(e.p, 0, 19, 0), x: num(e.x, -4000, 6000, 540), y: num(e.y, -4000, 6000, 540), w: num(e.w, 4, 8000, 300), h: num(e.h, 2, 8000, 100), r: num(e.r, -360, 360, 0), o: num(e.o, 0, 1, 1) };
    for (const k of ['c', 'sc']) if (col(e[k])) o[k] = e[k];
    for (const k of ['b', 'i', 'u', 'just', 'bar', 'flow', 'sh', 'lock', 'flip', 'up']) if (e[k]) o[k] = true;
    for (const k of ['f', 'pre', 'src', 'k', 'face', 'al']) if (typeof e[k] === 'string') o[k] = e[k].slice(0, 120);
    if (typeof e.text === 'string') o.text = e.text.slice(0, 20000);
    if (o.t === 'text') { o.size = num(e.size, 6, 2000, 48); o.lh = num(e.lh, .7, 4, 1.34); if (!FACES[o.face]) o.face = 'hail'; if (!['right', 'left'].includes(o.al)) o.al = 'center'; }
    if (o.t === 'shape' && !SHAPES[o.k]) o.k = 'rect';
    for (const [k, a, b] of [['rad', 0, 1000], ['sw', 0, 200], ['fx', 0, 100], ['fy', 0, 100], ['z', 1, 6], ['s', .05, 10]]) if (Number.isFinite(e[k])) o[k] = num(e[k], a, b);
    return o;
  });
  return { v: 1, size: d.size, bg: d.bg === 'glow' ? 'glow' : col(d.bg) || 'bg', n: num(d.n, 1, 20, 1), els };
}

const textOf = (e, V) => { if (!e.f) return e.text || ''; const v = (V[e.f] ?? '').toString(); return v.trim() ? (e.pre || '') + v : ''; };
const rowsKept = new Map();
function rowsOf(e, V, label) {
  const text = textOf(e, V) || label || '', key = [text, e.size, e.w, e.lh, e.face, e.al, e.just, e.b, e.i, e.u, e.f === 'text' ? V.stamp : ''].join('|');
  let r = rowsKept.get(key); if (r) return r;
  r = layout(dProbe, { blocks: [{ text, paras: e.f === 'text' && V.paras || null, size: e.size, lh: e.lh, face: FACES[e.face][1], width: e.w, pad: 1, align: e.al, justify: e.just, all: { b: e.b, i: e.i, u: e.u } }] }, 1, e.w);
  if (rowsKept.size > 400) rowsKept.clear(); rowsKept.set(key, r); return r;
}
const textTall = (e, V, label) => e.flow ? e.h : Math.max(tall(rowsOf(e, V, label)), e.size * e.lh);

function shapePath(x, k, w, h, rad = 0) {
  x.beginPath();
  if (k === 'oval') x.ellipse(0, 0, w / 2, h / 2, 0, 0, 7);
  else if (k === 'dia') { x.moveTo(0, -h / 2); x.lineTo(w / 2, 0); x.lineTo(0, h / 2); x.lineTo(-w / 2, 0); }
  else if (k === 'tri') { x.moveTo(0, -h / 2); x.lineTo(w / 2, h / 2); x.lineTo(-w / 2, h / 2); }
  else if (k === 'star') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? .4 : 1; x.lineTo(Math.cos(a) * w / 2 * q, Math.sin(a) * h / 2 * q); }
  else if (k === 'arrow') { const d = Math.min(h / 2, w / 2), s = h * .14; x.moveTo(w / 2, -s); x.lineTo(-w / 2 + d, -s); x.lineTo(-w / 2 + d, -h / 2); x.lineTo(-w / 2, 0); x.lineTo(-w / 2 + d, h / 2); x.lineTo(-w / 2 + d, s); x.lineTo(w / 2, s); }
  else x.roundRect(-w / 2, -h / 2, w, h, Math.min(rad, w / 2, h / 2));
  x.closePath();
}
/** يرسم عنصر واحد. o: {V القيم، ims الصور، label، rows صفحة النص الطويل} */
function drawEl(x, e, t, o) {
  const { w, h } = e, col = dCol(e.c || 'ink', t);
  x.save(); x.translate(e.x, e.y); x.rotate((e.r || 0) * Math.PI / 180); if (e.flip) x.scale(-1, 1);
  x.globalAlpha = e.o ?? 1; if (e.sh) { x.shadowColor = '#00000080'; x.shadowBlur = 18; x.shadowOffsetY = 6; }
  if (e.t === 'text') {
    const text = textOf(e, o.V), L = !text && o.label ? o.label(e) : ''; if (!text && !L) return x.restore();
    if (L) x.globalAlpha *= .4;
    let y = -h / 2; const rows = o.rows || rowsOf(e, o.V, L), y0 = y; x.translate(-w / 2, 0);
    for (const r of rows) { if (r.gap) { y += r.gap; continue; } r.b.ink = col; drawRow(x, r, y, w, { ...t, bg: o.bg || t.bg }); y += r.h; }
    if (e.bar) { x.fillStyle = col; x.fillRect(w + 29, y0 - 6, 4, y - y0 + 12); }
  } else if (e.t === 'img' || e.t === 'photo') {
    const im = o.ims[e.t === 'photo' ? 'photo' : e.src]; shapePath(x, e.k === 'oval' ? 'oval' : 'rect', w, h, e.rad);
    if (im) {
      if (e.sh) { x.fillStyle = '#000'; x.fill(); x.shadowColor = 'transparent'; } x.clip();
      const iw = im.naturalWidth, ih = im.naturalHeight, k = Math.max(w / iw, h / ih) * (e.z || 1); x.imageSmoothingQuality = 'high';
      x.drawImage(im, -w / 2 + (w - iw * k) * (e.fx ?? 50) / 100, -h / 2 + (h - ih * k) * (e.fy ?? 50) / 100, iw * k, ih * k);
    } else if (e.t === 'photo') {
      x.clip(); const g = x.createLinearGradient(-w * .13, -h / 2, w * .13, h / 2); g.addColorStop(0, '#4a1319'); g.addColorStop(.48, '#360a0f'); g.addColorStop(1, t.bg); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h);
      x.fillStyle = t.sw; x.direction = 'rtl'; x.textAlign = 'center'; x.font = `${.56 * Math.min(w, h * .8)}px ${FACE}`; const m = x.measureText('ش'); x.fillText('ش', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    } else { x.fillStyle = t.sw; x.fill(); }
    if (e.sw) { x.strokeStyle = dCol(e.sc || 'ink', t); x.lineWidth = e.sw; shapePath(x, e.k === 'oval' ? 'oval' : 'rect', w, h, e.rad); x.stroke(); }
  } else if (e.t === 'shape') {
    shapePath(x, e.k, w, h, e.rad); if (e.c) { x.fillStyle = col; x.fill(); }
    if (e.sw) { x.strokeStyle = dCol(e.sc || 'ink', t); x.lineWidth = e.sw; x.stroke(); }
  } else if (e.t === 'quill') { x.imageSmoothingQuality = 'high'; x.drawImage(quillIn(col), -w / 2, -h / 2, w, h); }
  else if (e.t === 'sheen') {
    x.fillStyle = col; x.direction = 'rtl'; x.textAlign = 'center'; x.font = '1000px Hail'; const m = x.measureText('ش'), fw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, fh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    x.scale(w / fw, h / fh); x.fillText('ش', (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  } else if (e.t === 'dia3') {
    const u = w / 156, v = h / 104; x.fillStyle = col;
    for (const [a, b] of [[0, -25], [-51, 25], [51, 25]]) { x.beginPath(); x.moveTo(a * u, (b - 27) * v); x.lineTo((a + 27) * u, b * v); x.lineTo(a * u, (b + 27) * v); x.lineTo((a - 27) * u, b * v); x.fill(); }
  } else if (e.t === 'wave') {
    const X = q => -w / 2 + w * q, Y = q => -h / 2 + h * q / 365; x.fillStyle = col; x.beginPath(); x.moveTo(X(0), Y(65)); x.quadraticCurveTo(X(.52), Y(165), X(1), Y(0)); x.lineTo(X(1), Y(158)); x.quadraticCurveTo(X(.57), Y(365), X(0), Y(260)); x.fill();
  } else if (e.t === 'frame') {
    const k = e.s || 1, W = w / 2, H = h / 2; x.strokeStyle = col;
    for (const [m, lw] of [[55, 3], [86, 2]]) { x.lineWidth = lw; x.beginPath(); x.moveTo(W - m, H - 431 * k); x.lineTo(W - m, m - H); x.lineTo(m - W, m - H); x.lineTo(m - W, H - m); x.lineTo(W - 274 * k, H - m); x.stroke(); }
  } else if (e.t === 'shade') {
    const g = x.createLinearGradient(0, e.up ? h / 2 : -h / 2, 0, e.up ? -h / 2 : h / 2), c = dCol(e.c || '#260608', t); (e.up ? [[0, 'e6'], [.53, '80'], [1, '00']] : [[0, 'e6'], [.32, 'bf'], [.61, '66'], [1, '00']]).forEach(([p, a]) => g.addColorStop(p, c + a)); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h);
  }
  x.restore();
}

/** النص المربوط إذا طال أو قصر عن وقت التصميم: اللي تحته ينزل أو يطلع معه، وإذا ضاق المكان يصغر الخط شوي */
function reflow(d, V) {
  const H = SIZES[d.size].h, els = d.els.map(e => ({ ...e }));
  for (let p = 0; p < d.n; p++) {
    const l = els.filter(e => e.t === 'text' && e.p === p && e.f && e.f !== 'pageno' && !e.flow && !e.r && textOf(e, V)).sort((a, b) => a.y - a.h / 2 - b.y + b.h / 2); if (!l.length) continue;
    const from = l.map(e => ({ ...e, top: e.y - e.h / 2 })), limit = Math.max(H * .79, ...from.map(e => e.top + e.h)) + 2;
    // إذا طال الكلام ياخذ من الفراغ اللي فوقه بعد، لين أقرب عنصر
    const was = Math.max(...from.map(e => e.top + e.h)), low0 = from.map(e => e.top > H * .2), first = Math.min(...from.filter((_, i) => low0[i]).map(e => e.top)), roof = Math.max(H * .08, ...els.filter(e => e.p === p && e.w < SIZES[d.size].w * .95 && e.t !== 'sheen' && !(l.includes(e) && low0[l.indexOf(e)]) && e.y + e.h / 2 <= first + 2).map(e => e.y + e.h / 2));
    for (let s = 1; ; s -= .04) {
      let low = 0; const moved = [];
      l.forEach((e, i) => {
        const o = from[i]; e.size = o.size * s; const h = textTall(e, V), side = moved.filter(m => Math.abs(m.x - o.x) < (m.w + o.w) / 2 && m.was <= o.top + 4), push = side.length ? side[side.length - 1] : null, top = o.top + (push ? push.by : 0);
        moved.push({ x: o.x, w: o.w, was: o.top + o.h, by: top + h - o.top - o.h }); e.h = h; e.y = top + h / 2; low = Math.max(low, top + h);
      });
      const rise = Number.isFinite(first) ? Math.max(0, Math.min((low - was) * .6, first - roof - 44)) : 0;
      if (low - rise <= limit || s < .6) { if (low - was > 1) l.forEach((e, i) => { if (low0[i]) e.y -= rise; }); break; }
    }
  }
  return { ...d, els };
}
/** نفس التصميم بمقاس ثاني */
function designSize(d, key) {
  if (d.size === key) return d;
  const a = SIZES[d.size], b = SIZES[key], rx = b.w / a.w, ry = b.h / a.h, r = Math.min(rx, ry);
  return { ...d, size: key, els: d.els.map(e => {
    const o = { ...e, x: e.x * rx, y: e.y * ry }, wide = e.w >= a.w * .95, high = e.h >= a.h * .95;
    o.w = e.w * (wide || e.t === 'text' ? rx : r); o.h = e.h * (high || e.t === 'shade' || e.flow ? ry : r); if (e.size) o.size = e.size * r; if (e.sw) o.sw = e.sw * r; if (e.rad) o.rad = e.rad * r; if (e.t === 'frame') o.s = (e.s || 1) * r; return o;
  }) };
}
/** صفحات التصميم: النص الطويل يتوزّع على صفحات، والباقي يتكرر فيها */
function designPages(d, V) {
  const out = [];
  for (let p = 0; p < d.n; p++) {
    const fl = d.els.filter(e => e.p === p && e.flow).map(e => [e.id, paginate(rowsOf(e, V), e.h)]), n = Math.max(1, ...fl.map(f => f[1].length));
    for (let i = 0; i < n; i++) out.push({ p, i, rows: Object.fromEntries(fl.map(([id, q]) => [id, q[i] || []])) });
  }
  return out;
}
function designDraw(d, t, V, ims, pg, no, all, o = {}) {
  const { w, h } = SIZES[d.size], c = o.canvas || document.createElement('canvas'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d'), bg = dCol(d.bg, t); x.fillStyle = bg;
  if (d.bg === 'glow') { const g = x.createLinearGradient(w * .3, 0, w * .7, h); [t.top || t.sw, t.mid || t.bg, t.bg].forEach((c, i) => g.addColorStop([0, .48, 1][i], c)); x.fillStyle = g; }
  x.fillRect(0, 0, w, h);
  const v = { ...V, pageno: all > 1 ? `${ar(no + 1)} من ${ar(all)}` : '' };
  for (const e of d.els) if (e.p === pg.p && e.id !== o.skip) drawEl(x, e, t, { V: v, ims, label: o.label, rows: pg.rows[e.id], bg });
  return c;
}
function designRender(d, theme, size, V, ims, only) { const q = reflow(designSize(d, size), V), ps = designPages(q, V); return ps.flatMap((pg, i) => only == null || pg.p === only ? [designDraw(q, THEMES[theme], V, ims, pg, i, ps.length)] : []); }

/** قالب الهايلايت: كل صفحة تتركّب عناصر، فيتعدّل بالمحرّر مثل غيره */
function storyDesign(P, V, size) {
  const { w: W, h: H } = SIZES[size], high = H > 1700, k = Math.min(1, H / 1440), els = [], room = Math.min(W * .833, 1300), cx = W / 2, LH = 1.34;
  const meas = (s, px) => { dProbe.font = `${px}px ${FACE}`; return dProbe.measureText(s).width; };
  P.forEach((q, p) => {
    const add = e => els.push({ id: newId(), p, r: 0, o: 1, ...e });
    const one = (f, px, base, max, more) => { const v = V[f] || '', m = meas(v, px); if (m > max) px *= max / m; add({ t: 'text', f, size: px, lh: LH, face: 'hail', al: 'center', c: 'ink', x: cx, y: base - px * LH * .2, w: max + 12, h: px * LH, ...more }); return px; };
    if (q.k === 'icon') { const px = Math.min(300 * k, 300 * k * W * .65 / (meas(V['t' + p] || '', 300 * k) || 1)), m = (dProbe.font = `${px}px ${FACE}`, dProbe.measureText(V['t' + p] || 'ش')); one('t' + p, px, H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, W * .65 + 4); return; }
    dProbe.font = `${700 * k}px Hail`; dProbe.textAlign = 'center'; const m = dProbe.measureText('ش'); dProbe.textAlign = 'start'; const a = m.actualBoundingBoxAscent, b = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
    add({ t: 'sheen', c: 'sw', o: .6, x: cx + (r - l) / 2, y: H * (q.k === 'open' ? high ? .771 : .93 : .865) + (b - a) / 2, w: l + r, h: a + b });
    if (q.k === 'open') {
      const mid = H / 2 + (high ? 0 : 110 * k), px = 177 * k; add({ t: 'text', text: 'شَذرات المِحبرة', size: px, lh: LH, face: 'hail', al: 'center', c: 'ink', x: cx, y: mid - 340 * k - px * LH * .2, w: Math.max(W * .96, meas('شَذرات المِحبرة', px) + 8), h: px * LH });
      one('t' + p, 112 * k, mid - 80 * k, room); one('s' + p, 60 * k, mid + 40 * k, room, { c: 'sub' }); return;
    }
    const T = high ? 335 : 200 * k, end = high ? 1640 : H - 110 * k; let y = T + (q.s ? 205 : 110) * k;
    one('t' + p, 132 * k, T, room); one('s' + p, 54 * k, T + 133 * k, room, { c: 'sub' });
    if (q.k === 'list') {
      const R = postLines(q.b).map(postRow), n = Math.max(1, R.length), y0 = y + 100 * k, st = Math.min(180 * k, (end - y0) / Math.max(1, n - .4)), L = cx - room / 2;
      const px = Math.min(54 * k, st * .5, ...R.map(([a, b]) => 54 * k * (room - 40 * k) / (meas(a, 54 * k) + meas(b, 54 * k) || 1)));
      R.forEach(([a, b], j) => { const base = y0 + j * st, wb = b ? meas(b, px) + 12 : 0, wa = room - wb - (b ? 20 * k : 0), row = { size: px, lh: LH, face: 'hail', y: base - px * LH * .2, h: px * LH };
        add({ t: 'text', f: `b${p}_${j}a`, al: 'right', c: 'ink', x: L + room - wa / 2, w: wa, ...row }); if (b) add({ t: 'text', f: `b${p}_${j}b`, al: 'left', c: 'sub', x: L + wb / 2, w: wb, ...row });
        add({ t: 'shape', k: 'line', c: 'ln', o: .3, x: cx, y: base + st * .36, w: room, h: 2 }); });
      return;
    }
    const f = 'b' + p, text = V[f] || '', al = q.num ? 'right' : 'center', avail = end - y, pic = !!q.i, least = pic ? Math.min(avail * .42, 520 * k) : 0, tallOf = (px, w) => tall(layout(dProbe, { blocks: [{ text, size: px, lh: 1.4, width: w, pad: 1, align: al }] }, 1, w));
    let px = (pic ? 54 : 68) * k; const gap = pic ? 56 * k : 0, min = 30 * k; while (text && tallOf(px, room) + gap + least > avail && px > min) px -= 1;
    let w = room, h = text ? tallOf(px, w) : px * 1.4; const over = h + gap + least > avail + 2;
    if (!over && al === 'center') { // نختار العرض اللي ما تنزل فيه كلمة لحالها في آخر السطر
      let best = -1; for (let z = room; z > room * .5; z -= 16) { const R = layout(dProbe, { blocks: [{ text, size: px, lh: 1.4, width: z, pad: 1 }] }, 1, z), t = tall(R); if (t + gap + least > avail || t > h + px * 1.5) break; const L = R.filter((r, n) => r.last && R[n - 1]?.lw), v = Math.min(1, ...L.map(r => r.lw / z)) - (t > h + 1 ? .25 : 0); if (v > best + .04) { best = v; w = z; } }
      h = tallOf(px, w);
    }
    if (over) { px = 46 * k; h = avail - gap - least; } // بيتوزّع على صفحات، فما له داعي يصغر
    if (pic) { let ph = avail - gap - (text ? h : 0), pw = ph * q.a; if (pw > room) { pw = room; ph = pw / q.a; } add({ t: 'img', src: q.i, rad: 28 * k, x: cx, y: y + ph / 2, w: pw, h: ph }); y += ph + gap; }
    else y += Math.max(0, avail - h) * .3;
    add({ t: 'text', f, size: px, lh: 1.4, face: 'hail', al, c: 'ink', x: cx, y: y + h / 2, w, h, ...(over ? { flow: true } : {}) });
  });
  return { v: 1, size, bg: 'glow', n: P.length, els };
}

/** القالب الحالي يتفكّك لعناصر، بنفس شكله بالضبط. real فيه الكلام، وmark فيه اسم الخانة بداله */
function explode(real, mark, V, size, zoom = 1) {
  if (real.story) return storyDesign(real.story, V, size);
  const { w: W, h: H } = SIZES[size], els = [], add = e => (els.push({ id: newId(), p: 0, r: 0, o: 1, ...e }), els[els.length - 1]);
  const bind = s => { const m = /^(.*?)\u0001(\w+)$/s.exec(s || ''); return m ? { f: m[2], ...(m[1] ? { pre: m[1] } : {}) } : { text: s || '' }; };
  const meas = (s, px) => { dProbe.font = `${px}px ${FACE}`; return dProbe.measureText(s).width; };
  const line = (s, px, cx, base, w, more) => add({ t: 'text', ...bind(s), size: px, lh: 1.34, face: 'hail', al: 'center', x: cx, y: base - px * 1.34 * .2, w, h: px * 1.34, c: 'ink', ...more }); // خط الأساس عند ٠٫٧ من السطر
  if (real.magazine) {
    const u = Math.min(W, H * .8) / 100, off = H > 1700 ? 130 : 0, side = 7 * u, room = W - 2 * side, base = H - 8.6 * u - off, title = (real.title || '').trim(), mw = meas(V.date, 5 * u) + 8, top = 55 * u + off, low = 47.5 * u + off;
    add({ t: 'photo', x: W / 2, y: H / 2, w: W, h: H, fx: real.pos ?? 50, fy: real.pos ?? 50 }); add({ t: 'shade', x: W / 2, y: top / 2, w: W, h: top }); add({ t: 'shade', up: true, x: W / 2, y: H - low / 2, w: W, h: low });
    line('شَذرات المِحبرة', 16.4 * u, W / 2, 20 * u + off, W);
    if (meas(title, 9.5 * u) + mw + 4 * u <= room) { const tw = room - mw - 2 * u; line(mark.title, 9.5 * u, W - side - tw / 2, base, tw, { al: 'right' }); line('\u0001date', 5 * u, side + mw / 2, base, mw, { al: 'left' }); }
    else { const px = Math.min(9.5 * u, 9.5 * u * room / (meas(title, 9.5 * u) + 4)); line(mark.title, px, W / 2, base - 7.8 * u, room, { al: 'right' }); line('\u0001date', 5 * u, W - side - mw / 2, base + 1.4 * u, mw, { al: 'right' }); }
    return { v: 1, size, bg: 'bg', n: 1, els };
  }
  const k = H < 1200 ? .72 : 1, off = H > 1700 ? 130 : 0;
  if (real.watermark) { dProbe.font = '1000px Hail'; const m = dProbe.measureText('ش'), z = Math.min(W, 1250) * .7 / m.width, a = m.actualBoundingBoxAscent * z, b = m.actualBoundingBoxDescent * z, l = m.actualBoundingBoxLeft * z, r = m.actualBoundingBoxRight * z; add({ t: 'sheen', c: 'sw', x: W / 2 + (r - l) / 2, y: H * .62 + (b - a) / 2, w: l + r, h: a + b }); }
  else add({ t: 'wave', c: 'sw', x: W / 2, y: H - 177.5 * k, w: W, h: 365 * k });
  add({ t: 'frame', c: 'ln', x: W / 2, y: H / 2, w: W, h: H, s: k });
  const qw = 233 * k, qh = qw * quill.naturalHeight / quill.naturalWidth; add({ t: 'quill', c: 'ink', x: W - 17 - qw / 2, y: H - 17 - qh / 2, w: qw, h: qh });
  const bw = meas('شَذرات المِحبرة', 36) + 6; line('شَذرات المِحبرة', 36, 116 + bw / 2, H - 106, bw, { al: 'left' });
  let ts = (real.titleSize || 120) * (k < 1 ? .8 : 1); const tw = meas(real.title || '', ts); if (tw > W - 260) ts *= (W - 260) / tw;
  const titleY = (k < 1 ? 172 : 212) + off, subY = titleY + 105 * k, diaY = titleY + 100 * k; let top = titleY + (real.title ? 40 : -60) * k;
  if (real.title || mark.title) line(mark.title, ts, W / 2, titleY, W - 236);
  if (real.sub) { top = subY + 50 * k; line(mark.sub, 40 * (k < 1 ? .85 : 1), W / 2, subY, W - 260, { c: 'sub' }); }
  if (real.diamonds) { top = diaY + 105 * k; add({ t: 'dia3', c: 'ink', x: W / 2, y: diaY + 25 * k, w: 156 * k, h: 104 * k }); }
  const avail = H - 300 * k - top; let s = zoom * (k < 1 ? .85 : 1), rows = layout(dProbe, real, s, W); const min = s * .76;
  while (tall(rows) > avail && s > min) { s -= .03; rows = layout(dProbe, real, s, W); }
  const over = tall(rows) > avail, B = real.blocks.map((b, i) => ({ b, m: mark.blocks[i], h: tall(layout(dProbe, { blocks: [b] }, s, W)) })), long = over ? B.reduce((a, q) => q.h > a.h ? q : a) : null;
  if (long) long.h = avail - B.reduce((a, q) => a + (q !== long && q.h ? q.h + (q.b.gap ?? 40) * s : 0), 0);
  let y = top + Math.max(0, avail - tall(rows)) * (over ? 0 : .36), any = false; // الخانة الفاضية تاخذ سطرها، عشان ما يتراكب الكلام لما ينكتب
  for (const q of B) {
    const { b, m } = q, size = b.size * s, lh = b.lh || 1.34, w = b.right ? W - b.pad : Math.min(W - (b.pad || 240), 1300), gap = any ? (b.gap ?? 40) * s : 0, h = q.h || size * lh, at = y + gap;
    add({ t: 'text', ...bind(m.text), size, lh, face: b.face === MUSHAF ? 'mushaf' : 'hail', al: b.align || 'center', just: !!b.justify, bar: !!b.bar, c: b.sub ? 'sub' : 'ink', x: b.right ? W - b.right - w / 2 : W / 2, y: at + h / 2, w, h, ...(q === long ? { flow: true } : {}) });
    y = at + h; any = true;
  }
  if (over) line('\u0001pageno', 32, W / 2, H - 106, 300, { c: 'sub' });
  return { v: 1, size, bg: 'bg', n: 1, els };
}

// ---------- المحرر ----------
const Free = (() => {
  const root = document.getElementById('free'), q = s => root.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let H, D, V, ims, theme, sel = [], view = 0, pages = [], zoom = 1, hist = [], at = 0, saveT, typing = null, g = null, pts = new Map(), raf = 0, clip = [], dirty = false;
  const size = () => SIZES[D.size], board = () => q('.board'), canvas = () => q('.board canvas'), scale = () => board().clientWidth / size().w, pick = () => D.els.filter(e => sel.includes(e.id)), one = () => sel.length === 1 ? D.els.find(e => e.id === sel[0]) : null, page = () => pages[view] || pages[0];
  const label = e => e.f ? H.label(e.f) : 'اكتبي هنا', name = e => e.t === 'text' ? (textOf(e, V).replace(/\*/g, '').replace(/\s+/g, ' ').slice(0, 24) || label(e)) : e.t === 'img' ? 'صورة' : e.t === 'photo' ? 'صورة الغلاف' : e.t === 'shape' ? SHAPES[e.k] : ARTS[e.t];
  const fit = e => { if (e.t !== 'text' || e.flow) return; const h = textTall(e, V, label(e)), [dx, dy] = turnXY(0, (h - e.h) / 2, e.r); e.x += dx; e.y += dy; e.h = h; }; // النص يكبر لتحت

  function paint() {
    raf = 0; if (!D) return; pages = designPages(D, V); view = Math.min(view, pages.length - 1);
    designDraw(D, THEMES[theme], V, ims, page(), view, pages.length, { canvas: canvas(), skip: typing?.e.id, label }); boxes();
  }
  const soon = () => { raf ||= requestAnimationFrame(paint); };
  function boxes() {
    const { w, h } = size(), E = pick().filter(e => e.p === page().p), solo = E.length === 1 && !E[0].lock ? E[0] : null, low = e => e.y - e.h / 2 < 110 ? 'low' : '';
    q('.over').innerHTML = E.map(e => `<div class="box${e.lock ? ' lock' : ''}" style="left:${(e.x - e.w / 2) / w * 100}%;top:${(e.y - e.h / 2) / h * 100}%;width:${e.w / w * 100}%;height:${e.h / h * 100}%;rotate:${e.r}deg">${solo && !typing ? ['nw', 'ne', 'sw', 'se', 'e', 'w', ...(e.t === 'text' && !e.flow ? [] : ['n', 's'])].map(k => `<i data-k="${k}"></i>`).join('') + `<i data-k="rot" class="${low(e)}"></i>` : ''}${solo ? `<i data-k="mv" class="${low(e)}" title="اسحبيه">${svg('M10 2v16M2 10h16M7.500 4.500L10 2l2.500 2.500M7.500 15.500L10 18l2.500-2.500M4.500 7.500L2 10l2.500 2.500M15.500 7.500L18 10l-2.500 2.500')}</i>` : ''}</div>`).join('')
      + (g?.guides || []).map(([a, v]) => `<b class="${a}" style="${a === 'v' ? 'left' : 'top'}:${v / (a === 'v' ? w : h) * 100}%"></b>`).join('') + (g?.area ? `<div class="area" style="left:${g.area[0] / w * 100}%;top:${g.area[1] / h * 100}%;width:${g.area[2] / w * 100}%;height:${g.area[3] / h * 100}%"></div>` : '');
  }
  const snap = () => JSON.stringify({ D, F: Object.fromEntries(D.els.filter(e => e.f && H.can(e.f)).map(e => [e.f, V[e.f] || ''])) });
  function commit() { const s = snap(); if (hist[at] !== s) { hist = hist.slice(Math.max(0, at - 60), at + 1); hist.push(s); at = hist.length - 1; dirty = true; clearTimeout(saveT); saveT = setTimeout(store, 700); } soon(); bars(); }
  function store() { clearTimeout(saveT); if (dirty) { dirty = false; H.save(JSON.stringify(D)); } }
  function travel(n) {
    if (!hist[at + n]) return; stopType(); at += n; const s = JSON.parse(hist[at]); D = s.D; for (const k in s.F) if ((V[k] || '') !== s.F[k]) H.set(k, s.F[k]); V = H.vals();
    sel = sel.filter(i => D.els.some(e => e.id === i)); dirty = true; clearTimeout(saveT); saveT = setTimeout(store, 700); fitBoard(); paint(); bars();
  }
  function fitBoard() { const s = q('.stage'), { w, h } = size(), k = Math.min((s.clientWidth - 28) / w, (s.clientHeight - 28) / h) * zoom; board().style.width = w * k + 'px'; board().style.height = h * k + 'px'; s.style.overflow = zoom > 1 ? 'auto' : 'hidden'; }

  // ---- الأشرطة ----
  const dots = (k, v, none) => `<div class="dots">${TOKENS.map(([c, n]) => `<button data-d="col" data-k="${k}" data-v="${c}" title="${n}، يتبدّل مع لون القالب" aria-label="${n}" aria-pressed="${v === c}" style="background:${THEMES[theme][c]}"></button>`).join('')}${SWATCH.map(c => `<button data-d="col" data-k="${k}" data-v="${c}" aria-label="لون ${c}" aria-pressed="${v === c}" style="background:${c}"></button>`).join('')}</div><label class="in">لون ثاني<input type="color" data-k="${k}" value="${/^#/.test(v || '') ? v : dCol(v || '#8b0a1a', THEMES[theme])}"></label>${none ? `<button data-d="col" data-k="${k}" data-v="">${none}</button>` : ''}`;
  const svg = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const pop = (id, face, body, cls = '') => `<details class="pop ${cls}" data-pop="${id}"><summary>${face}</summary><div>${body}</div></details>`;
  const B = (d, t, o = {}) => `<button data-d="${d}"${o.v != null ? ` data-v="${o.v}"` : ''}${o.on != null ? ` aria-pressed="${!!o.on}"` : ''}${o.off ? ' disabled' : ''}${o.n ? ` title="${o.n}" aria-label="${o.n}"` : ''}>${t}</button>`;
  const range = (k, t, v, a, b, s) => `<label class="in">${t}<input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`;
  const chip = c => `<span class="chip" style="background:${c ? dCol(c, THEMES[theme]) : 'transparent'}"></span>`;
  function bars() {
    const open = root.querySelector('details[open]')?.dataset.pop, E = pick(), e = E[0], all = E.length && E.every(x => x.t === 'text'), im = one() && /img|photo/.test(e.t), sh = one() && e.t === 'shape';
    q('[data-d=undo]').disabled = !at; q('[data-d=redo]').disabled = at >= hist.length - 1;
    canMove();
    q('.props').innerHTML = !e ? `${pop('bg', `${chip(D.bg)}لون الخلفية ▾`, `${B('col', 'تدرّج', { v: 'glow', on: D.bg === 'glow' }).replace('<button', '<button data-k="bg"')}${dots('bg', D.bg)}`)}<span class="tag">اضغطي أي عنصر وحرّكيه.</span>` : `
      ${all ? `<select data-k="face" aria-label="الخط">${Object.entries(FACES).map(([k, [n]]) => `<option value="${k}" ${e.face === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="num">${B('less', '−', { n: 'أصغر' })}<input data-k="size" inputmode="numeric" aria-label="حجم الخط" value="${Math.round(e.size)}">${B('more', '+', { n: 'أكبر' })}</span>${B('tog', '<b>غ</b>', { v: 'b', on: e.b, n: 'غامق' })}${B('tog', '<i>م</i>', { v: 'i', on: e.i, n: 'مائل' })}${B('tog', '<u>ت</u>', { v: 'u', on: e.u, n: 'تحته خط' })}
        ${pop('par', 'الفقرة ▾', `<div class="two">${B('al', 'يمين', { v: 'right', on: e.al === 'right' })}${B('al', 'وسط', { v: 'center', on: e.al === 'center' })}${B('al', 'يسار', { v: 'left', on: e.al === 'left' })}${B('tog', 'ضبط الطرفين', { v: 'just', on: e.just })}</div>${range('lh', 'بين الأسطر', e.lh, .8, 2.6, .02)}`)}` : ''}
      ${E.every(x => !/img|photo/.test(x.t)) ? pop('col', `${chip(e.c)}اللون ▾`, dots('c', e.c, sh ? 'بدون تعبئة' : '')) : ''}
      ${im || sh ? pop('edge', 'الحدود ▾', `${range('sw', 'سماكة الحد', e.sw || 0, 0, 40, 1)}${dots('sc', e.sc || 'ink')}${im || e.k === 'rect' ? range('rad', 'استدارة الأطراف', e.rad || 0, 0, 300, 2) : ''}${im ? B('oval', 'قصّيها دائرة', { on: e.k === 'oval' }) : ''}`) : ''}
      ${im ? pop('crop', 'القص ▾', `${range('z', 'تقريب', e.z || 1, 1, 4, .02)}${range('fx', 'يمين ويسار', e.fx ?? 50, 0, 100, 1)}${range('fy', 'فوق وتحت', e.fy ?? 50, 0, 100, 1)}${B('swap', 'بدّلي الصورة')}`) : ''}
      ${pop('ord', 'الترتيب ▾', `<div class="two">${B('z', 'قدّام الكل', { v: 'top' })}${B('z', 'ورا الكل', { v: 'end' })}${B('z', 'خطوة قدّام', { v: 'up' })}${B('z', 'خطوة ورا', { v: 'down' })}</div>${B('dup', 'نسخة ثانية')}<small>المحاذاة في الصفحة</small><div class="two">${[['r', 'يمين'], ['l', 'يسار'], ['t', 'فوق'], ['m', 'تحت'], ['cx', 'وسط بالعرض'], ['cy', 'وسط بالطول']].map(([v, n]) => B('pos', n, { v })).join('')}</div>`)}
      ${pop('more', 'المزيد ▾', `${range('o', 'الشفافية', e.o, 0, 1, .02)}${range('r', 'الدوران', e.r, -180, 180, 1)}${B('tog', 'ظل', { v: 'sh', on: e.sh })}${B('tog', 'قلب', { v: 'flip', on: e.flip })}${B('tog', e.lock ? 'فكّي القفل' : 'قفل مكانه', { v: 'lock', on: e.lock })}`)}
      ${B('del', svg('M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11'), { n: 'حذف' })}`;
    q('.layers').innerHTML = D.els.filter(x => x.p === page()?.p).reverse().map(x => `<button data-d="layer" data-v="${esc(x.id)}" aria-pressed="${sel.includes(x.id)}">${esc(name(x))}${x.lock ? ' <small>مقفول</small>' : ''}</button>`).join('');
    q('.leaf').innerHTML = (pages.length > 1 ? pages.map((p, i) => `<button data-d="page" data-v="${i}" aria-pressed="${i === view}" aria-label="صفحة ${ar(i + 1)}">${ar(i + 1)}</button>`).join('') : '') + B('addPage', '+ صفحة') + (D.n > 1 ? B('delPage', 'حذف الصفحة') : '');
    q('[data-d=theme]').textContent = H.themes.length > 1 ? `اللون: ${THEMES[theme].name}` : ''; q('[data-d=theme]').hidden = H.themes.length < 2; q('[data-k=sizeKey]').value = D.size;
    if (open) { const o = root.querySelector(`details[data-pop="${open}"]`); if (o) { o.open = true; place(o); } }
  }
  const place = o => { const d = o.lastElementChild; d.style.translate = ''; const r = d.getBoundingClientRect(), x = r.left < 8 ? 8 - r.left : r.right > innerWidth - 8 ? innerWidth - 8 - r.right : 0; if (x) d.style.translate = x + 'px 0'; };
  const shut = k => root.querySelectorAll('details[open]').forEach(o => { if (o !== k) o.open = false; });
  const choose = ids => { sel = ids; soon(); bars(); };
  const canMove = () => root.querySelectorAll('[data-d=nudge]').forEach(b => { b.disabled = !pick().some(e => !e.lock); });

  // ---- الكتابة في مكانها ----
  function type(e) {
    if (e.lock) return; if (e.f && !H.can(e.f)) return H.say(e.f === 'text' ? 'هذا نص العدد، يتعدّل من صفحة الكتابة' : 'هذا يتعبّى لحاله');
    stopType(); const t = document.createElement('div'), k = scale(); t.innerHTML = richFrom(textOf(e, V)); t.contentEditable = 'true'; t.spellcheck = false; t.className = 'type'; t.dir = 'rtl'; t.setAttribute('role', 'textbox'); t.setAttribute('aria-label', label(e)); t.dataset.ph = label(e);
    const lay = () => { t.style.cssText = `left:${(e.x - e.w / 2) * k}px;top:${(e.y - e.h / 2) * k}px;width:${e.w * k}px;min-height:${e.h * k}px;rotate:${e.r}deg;font:${e.i ? 'italic ' : ''}${e.size * k}px/${e.lh} ${FACES[e.face][1].replace(/"/g, "'")};text-align:${e.al};color:${dCol(e.c || 'ink', THEMES[theme])};${e.b ? '-webkit-text-stroke:.05em currentColor' : ''}`; t.classList.toggle('bare', !t.textContent.trim()); };
    typing = { e, t, lay, was: wordsOf(t) }; lay(); board().append(t); soon(); t.focus({ preventScroll: true }); getSelection().selectAllChildren(t); getSelection().collapseToEnd();
    t.oninput = () => { put(e, wordsOf(t)); fit(e); lay(); soon(); }; t.onblur = () => stopType(); t.onkeydown = k => { k.stopPropagation(); if (k.key === 'Escape') t.blur(); }; t.onpointerdown = k => k.stopPropagation();
    t.onpaste = k => { k.preventDefault(); k.stopPropagation(); document.execCommand('insertText', false, k.clipboardData.getData('text/plain')); };
  }
  const wordsOf = t => richText(t.innerHTML).replace(/\u00a0/g, ' ');
  function put(e, v) {
    if (e.f) { let w = v; if (e.pre) { if (!v.trim()) w = ''; else if (v.startsWith(e.pre)) w = v.slice(e.pre.length); else { delete e.f; delete e.pre; e.text = v; return; } } H.set(e.f, w); V = H.vals(); } else e.text = v;
  }
  function stopType() {
    if (!typing) return; const { e, t, was } = typing; typing = null; t.onblur = null; const v = wordsOf(t).replace(/\(ص\)|صلى الله عليه وسلم/g, 'ﷺ'); t.remove();
    if (v !== was) { put(e, v); fit(e); } if (!e.f && !v.trim()) { D.els = D.els.filter(x => x !== e); sel = []; } commit();
  }

  // ---- اللمس والماوس ----
  const spot = ev => { const r = canvas().getBoundingClientRect(), k = size().w / r.width; return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; };
  const tiny = document.createElement('canvas'); tiny.width = tiny.height = 24;
  function hit(x, y) {
    const pad = 10 / scale();
    for (const e of [...D.els].reverse()) {
      if (e.p !== page().p) continue; const [lx, ly] = turnXY(x - e.x, y - e.y, -e.r), m = e.t === 'text' || e.t === 'shape' ? pad : 0; if (Math.abs(lx) > e.w / 2 + m || Math.abs(ly) > e.h / 2 + m) continue;
      if (e.t === 'text' || e.t === 'img' || e.t === 'photo' || e.t === 'shape' && Math.min(e.w, e.h) < pad * 3) return e;
      const c = tiny.getContext('2d', { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 24, 24); const s = 12 / Math.max(pad, 1); c.setTransform(s, 0, 0, s, 12 - x * s, 12 - y * s); drawEl(c, { ...e, o: 1, sh: false }, THEMES[theme], { V, ims });
      if (c.getImageData(0, 0, 24, 24).data.some((a, i) => i % 4 === 3 && a > 40)) { if (e.t === 'shade') { const u = D.els.find(z => z.t === 'photo' && z.p === e.p); return u || e; } return e; }
    }
    return null;
  }
  const edges = (e, ax) => { const a = Math.abs(Math.cos(e.r * Math.PI / 180)), b = Math.abs(Math.sin(e.r * Math.PI / 180)), s = (ax ? e.h * a + e.w * b : e.w * a + e.h * b) / 2, c = ax ? e.y : e.x; return [c - s, c, c + s]; };
  function stick(els) { // المغناطيس خفيف: وسط الصفحة ووسط العناصر الثانية، وما يمسك العنصر في مكانه الأول
    g.guides = []; const near = 4 / scale(), rest = D.els.filter(e => e.p === page().p && !els.includes(e) && e.w < size().w * .95 && e.t !== 'shade');
    const middle = (l, ax) => { const o = l.map(e => edges(e, ax)); return (Math.min(...o.map(v => v[0])) + Math.max(...o.map(v => v[2]))) / 2; };
    for (const ax of [0, 1]) {
      const now = middle(els, ax), from = middle(g.was, ax); let best = null;
      for (const t of [(ax ? size().h : size().w) / 2, ...rest.map(e => edges(e, ax)[1])]) { const d = t - now; if (Math.abs(d) < near && (Math.abs(t - from) > near * 2 || Math.abs(now - from) < .5) && (!best || Math.abs(d) < Math.abs(best[0]) - .01)) best = [d, t]; }
      if (best) { els.forEach(e => { e[ax ? 'y' : 'x'] += best[0]; }); g.guides.push([ax ? 'h' : 'v', best[1]]); }
    }
  }
  const copy = e => ({ ...e }), back = (e, o) => Object.assign(e, o);
  function grow(e, o, k) { e.w = Math.max(8, o.w * k); e.h = Math.max(4, o.h * k); if (o.size) e.size = Math.max(6, o.size * k); if (o.sw) e.sw = o.sw * k; if (o.rad) e.rad = o.rad * k; if (e.t === 'frame') e.s = (o.s || 1) * k; if (e.t === 'text' && !e.flow) e.h = textTall(e, V, label(e)); }
  function down(ev) {
    if (!D || ev.button > 0) return; shut(); if (typing) { if (typing.t.contains(ev.target)) return; stopType(); }
    const st = q('.stage'); pts.set(ev.pointerId, [ev.clientX, ev.clientY]); try { st.setPointerCapture(ev.pointerId); } catch {}
    const [x, y] = spot(ev), k = ev.target.closest?.('[data-k]')?.dataset.k, e = one();
    if (pts.size === 2 && e && !e.lock) { if (g?.was) pick().forEach((z, i) => back(z, g.was[i])); const [a, b] = [...pts.values()]; g = { kind: 'pinch', e, o: copy(e), d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(a[1] - b[1], a[0] - b[0]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], moved: true }; return; }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; g = { kind: 'zoom', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom, moved: true }; return; }
    if (pts.size > 1) return;
    if (k && e) {
      if (k === 'mv') { g = { kind: 'move', x, y, els: [e], was: [copy(e)] }; return; }
      if (k === 'rot') { g = { kind: 'rot', e, o: copy(e) }; return; }
      const sx = /e/.test(k) ? 1 : /w/.test(k) ? -1 : 0, sy = /s/.test(k) ? 1 : /n/.test(k) ? -1 : 0, [ax, ay] = turnXY(-sx * e.w / 2, -sy * e.h / 2, e.r); g = { kind: 'size', e, o: copy(e), sx, sy, a: [e.x + ax, e.y + ay], h: [e.x - ax - x, e.y - ay - y] }; return;
    }
    const top = hit(x, y), mine = pick().find(z => { if (z.p !== page().p || z.lock || z.w >= size().w * .95) return; const [lx, ly] = turnXY(x - z.x, y - z.y, -z.r); return Math.abs(lx) <= z.w / 2 && Math.abs(ly) <= z.h / 2; }), over = ev.shiftKey ? top : mine || top, had = over && sel.includes(over.id);
    if (!over) { if (!ev.shiftKey) choose([]); g = { kind: 'area', x, y, area: null, touch: ev.pointerType === 'touch', at: [ev.clientX + q('.stage').scrollLeft, ev.clientY + q('.stage').scrollTop] }; return; }
    if (ev.shiftKey) { choose(had ? sel.filter(i => i !== over.id) : [...sel, over.id]); return; }
    if (!had) choose([over.id]); const [nx, ny] = spot(ev); g = { kind: 'move', x: nx, y: ny, els: pick().filter(z => !z.lock), tap: had && over, top }; g.was = g.els.map(copy);
  }
  function move(ev) {
    if (!pts.has(ev.pointerId)) return; pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (!g) return; const [x, y] = spot(ev), { e, o } = g;
    if (!g.moved) { const d = (g.px ??= [ev.clientX, ev.clientY]); if (Math.hypot(ev.clientX - d[0], ev.clientY - d[1]) < (ev.pointerType === 'touch' ? 6 : 3)) return; g.moved = true; }
    if (g.kind === 'move') { if (!g.els.length) return; g.els.forEach((z, i) => { z.x = g.was[i].x + x - g.x; z.y = g.was[i].y + y - g.y; }); if (ev.shiftKey) { const h = Math.abs(x - g.x) > Math.abs(y - g.y); g.els.forEach((z, i) => { z[h ? 'y' : 'x'] = g.was[i][h ? 'y' : 'x']; }); } if (ev.altKey) g.guides = []; else stick(g.els); }
    else if (g.kind === 'rot') { let a = Math.atan2(y - o.y, x - o.x) * 180 / Math.PI + (q('[data-k=rot]')?.classList.contains('low') || g.low ? -90 : 90); g.low ||= q('[data-k=rot]')?.classList.contains('low'); a = ((a + 540) % 360) - 180; const s = ev.shiftKey ? 15 : 45, r = Math.round(a / s) * s; e.r = Math.abs(a - r) < (ev.shiftKey ? 8 : 4) ? r : Math.round(a); }
    else if (g.kind === 'size') {
      const [lx, ly] = turnXY(x + g.h[0] - g.a[0], y + g.h[1] - g.a[1], -o.r); back(e, o);
      if (g.sx && g.sy) grow(e, o, Math.max(.03, (lx * g.sx * o.w + ly * g.sy * o.h) / (o.w ** 2 + o.h ** 2))); else if (g.sx) { e.w = Math.max(e.t === 'text' ? e.size : 6, lx * g.sx); if (e.t === 'text' && !e.flow) e.h = textTall(e, V, label(e)); } else e.h = Math.max(4, ly * g.sy);
      const top = g.sx && !g.sy && e.t === 'text' ? (e.h - o.h) / 2 : g.sy * e.h / 2, [cx, cy] = turnXY(g.sx * e.w / 2, top, o.r); e.x = g.a[0] + cx; e.y = g.a[1] + cy;
    } else if (g.kind === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d, r = (Math.atan2(a[1] - b[1], a[0] - b[0]) - g.a) * 180 / Math.PI, s = 1 / scale(); back(e, o); grow(e, o, k); const t = ((o.r + r + 540) % 360) - 180, n = Math.round(t / 45) * 45; e.r = Math.abs(t - n) < 5 ? n : Math.round(t); e.x = o.x + ((a[0] + b[0]) / 2 - g.c[0]) * s; e.y = o.y + ((a[1] + b[1]) / 2 - g.c[1]) * s; }
    else if (g.kind === 'zoom') { const [a, b] = [...pts.values()]; if (b) { zoom = Math.min(4, Math.max(1, g.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / g.d)); fitBoard(); } }
    else if (g.kind === 'area' && g.touch) { q('.stage').scrollLeft = g.at[0] - ev.clientX; q('.stage').scrollTop = g.at[1] - ev.clientY; }
    else if (g.kind === 'area') g.area = [Math.min(x, g.x), Math.min(y, g.y), Math.abs(x - g.x), Math.abs(y - g.y)];
    soon();
  }
  function up(ev) {
    if (!pts.delete(ev.pointerId)) return; const was = g; if (pts.size) { if (g?.kind === 'pinch') { g = null; commit(); } else if (g?.kind === 'zoom') g = null; return; } g = null; if (!was) return;
    if (was.area) { const [a, b, w, h] = was.area; choose(D.els.filter(e => e.p === page().p && !e.lock && e.w < size().w * .95 && edges(e, 0)[0] >= a && edges(e, 0)[2] <= a + w && edges(e, 1)[0] >= b && edges(e, 1)[2] <= b + h).map(e => e.id)); return; }
    if (was.moved && !/area|zoom/.test(was.kind)) return commit();
    if (was.tap && was.top && was.top !== was.tap && ev.type === 'pointerup') return choose([was.top.id]);
    if (was.tap && ev.type === 'pointerup' && was.tap.t === 'text') return type(was.tap); soon();
  }

  // ---- الأوامر ----
  const mid = () => ({ x: size().w / 2, y: size().h / 2 }), add = e => { const n = { id: newId(), p: page().p, r: 0, o: 1, ...mid(), ...e }; D.els.push(n); if (n.t === 'text') n.h = textTall(n, V, label(n)); sel = [n.id]; commit(); return n; };
  async function addPic(file, into) {
    H.say('نجهّز الصورة…');
    try { const { id, img } = await H.putPic(file); ims[id] = img; if (into) { into.src = id; into.fx = into.fy = 50; into.z = 1; commit(); } else { const k = Math.min(size().w * .6 / img.naturalWidth, size().h * .5 / img.naturalHeight); add({ t: 'img', src: id, w: img.naturalWidth * k, h: img.naturalHeight * k }); } H.say('انضافت الصورة'); } catch { H.say('ما قدرنا نضيف الصورة. تأكدي من الإنترنت وجرّبي صورة JPG أو PNG.'); }
  }
  const paste = list => { const n = list.map(e => ({ ...e, id: newId(), p: page().p, x: e.x + 30, y: e.y + 30, lock: false })); D.els.push(...n); sel = n.map(e => e.id); n.forEach(e => { if (e.t === 'img' && !ims[e.src]) H.pic(e.src).then(i => { ims[e.src] = i; soon(); }); }); commit(); };
  const CMD = {
    done: () => close(), undo: () => travel(-1), redo: () => travel(1),
    theme: () => { theme = H.themes[(H.themes.indexOf(theme) + 1) % H.themes.length]; paint(); bars(); },
    text: v => { const big = v === 'h'; type(add({ t: 'text', text: '', size: big ? 96 : 46, lh: 1.34, face: 'hail', al: 'center', w: size().w * .6, h: 60, c: 'ink' })); }, pic: () => { q('#freePic').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addPic(f); }; q('#freePic').click(); },
    swap: () => { const e = one(); q('#freePic').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; if (e.t === 'photo') { await H.setPhoto(f); ims = await H.pics(D); soon(); } else addPic(f, e); }; q('#freePic').click(); },
    shape: v => add({ t: 'shape', k: v, c: 'ink', w: v === 'line' ? 500 : v === 'arrow' ? 320 : 240, h: v === 'line' ? 5 : v === 'arrow' ? 110 : 240 }),
    art: v => { const { w, h } = size(), z = { quill: [233, 233 * quill.naturalHeight / quill.naturalWidth], wave: [w, 365], frame: [w, h], dia3: [156, 104], sheen: [520, 400], shade: [w, h * .4] }[v]; add({ t: v, w: z[0], h: z[1], c: { wave: 'sw', frame: 'ln', sheen: 'sw', shade: '#260608' }[v] || 'ink', ...(v === 'wave' ? { y: h - 180 } : v === 'shade' ? { y: h - z[1] / 2, up: true } : {}) }); },
    col: (v, k) => { if (k === 'bg') D.bg = v; else pick().forEach(e => { if (v) e[k] = v; else delete e[k]; if (k === 'sc' && !e.sw) e.sw = 6; if (k === 'c' && !v && !e.sw) e.sw = 6; }); commit(); },
    tog: v => { if (typing && v === 'b' && !getSelection().isCollapsed) { document.execCommand('styleWithCSS', false, false); document.execCommand('bold'); return; } if (typing && v !== 'b') stopType(); const on = !pick()[0][v]; pick().forEach(e => { if (on) e[v] = true; else delete e[v]; fit(e); }); typing?.lay(); commit(); }, al: v => { pick().forEach(e => { e.al = v; }); commit(); }, oval: () => { const e = one(); if (e.k === 'oval') delete e.k; else { e.k = 'oval'; const s = Math.min(e.w, e.h); e.w = e.h = s; } commit(); },
    less: () => CMD.sized(.92), more: () => CMD.sized(1.08), sized: k => { pick().forEach(e => { e.size = Math.max(6, Math.round(e.size * k)); fit(e); }); commit(); },
    z: v => { const P = pick(), rest = D.els.filter(e => !P.includes(e)); if (v === 'top') D.els = [...rest, ...P]; else if (v === 'end') D.els = [...P, ...rest]; else { const i = D.els.indexOf(P[0]), here = D.els.map((e, n) => [e, n]).filter(([e]) => e.p === P[0].p && !P.includes(e)), to = v === 'up' ? here.find(z => z[1] > i) : here.filter(z => z[1] < i).pop(); if (!to) return; const n = rest.indexOf(to[0]) + (v === 'up' ? 1 : 0); D.els = [...rest.slice(0, n), ...P, ...rest.slice(n)]; } commit(); },
    pos: v => { const { w, h } = size(); pick().filter(e => !e.lock).forEach(e => { const X = edges(e, 0), Y = edges(e, 1); if (v === 'cx') e.x = w / 2; if (v === 'cy') e.y = h / 2; if (v === 'r') e.x += w - 100 - X[2]; if (v === 'l') e.x += 100 - X[0]; if (v === 't') e.y += 100 - Y[0]; if (v === 'm') e.y += h - 100 - Y[2]; }); commit(); },
    nudge: v => { pick().filter(e => !e.lock).forEach(e => { e.y += +v; }); commit(); },
    dup: () => paste(pick()), del: () => { const n = pick().filter(e => e.lock).length; D.els = D.els.filter(e => !sel.includes(e.id) || e.lock); if (n) H.say('المقفول ما ينحذف. فكّي قفله من «المزيد».'); sel = []; commit(); },
    layer: v => { choose([v]); }, page: v => { view = +v; sel = []; paint(); bars(); },
    addPage: () => { const p = page().p + 1, keep = D.els.filter(e => e.p === p - 1 && ['wave', 'frame', 'quill', 'sheen'].includes(e.t) && !e.f); if (D.n >= 20) return; D.els.forEach(e => { if (e.p >= p) e.p++; }); D.els.push(...keep.map(e => ({ ...e, id: newId(), p }))); D.n++; sel = []; pages = designPages(D, V); view = pages.findIndex(z => z.p === p); commit(); },
    delPage: () => { const p = page().p; D.els = D.els.filter(e => e.p !== p); D.els.forEach(e => { if (e.p > p) e.p--; }); D.n--; sel = []; view = Math.max(0, view - 1); pages = designPages(D, V); commit(); },
    zin: () => { zoom = Math.min(4, zoom * 1.25); fitBoard(); paint(); }, zout: () => { zoom = Math.max(1, zoom / 1.25); fitBoard(); paint(); },
    shot: async () => { stopType(); store(); await H.shot(designRender(D, theme, D.size, V, ims), theme); }, tpl: () => { stopType(); store(); H.template(JSON.stringify(D)); H.say('انحفظ. يطلع هذا الشكل في كل عدد جديد بكلامه.'); }, reset: () => { D = H.original(D.size); sel = []; view = 0; fitBoard(); commit(); H.say('رجع القالب الأصلي. وتقدرين تتراجعين.'); },
  };
  const LIVE = { lh: fit, size: fit };
  function input(ev) {
    const k = ev.target.dataset?.k; if (!k || !D || ev.target.matches('textarea')) return; const v = ev.target.value;
    if (k === 'sizeKey') { D = designSize(D, v); D.els.forEach(fit); sel = []; fitBoard(); return commit(); }
    if (k === 'size' && ev.type === 'input') return; if (k === 'bg') D.bg = v;
    else pick().forEach(e => { if (k === 'face') e.face = v; else if (ev.target.type === 'color') { e[k] = v; if (k === 'sc' && !e.sw) e.sw = 6; } else { const n = parseFloat(v.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); if (!Number.isFinite(n)) return; e[k] = k === 'size' ? Math.min(2000, Math.max(6, n)) : n; } if (k === 'face' || LIVE[k]) fit(e); });
    if (k === 'face') document.fonts.load(`40px ${FACES[v][1]}`, 'شذرات').then(() => { rowsKept.clear(); pick().forEach(fit); soon(); });
    if (ev.type === 'change') commit(); else soon();
  }
  function keys(ev) {
    if (!D || root.hidden || ev.target.matches?.('input,textarea,select,[contenteditable]')) return; const c = ev.ctrlKey || ev.metaKey, n = ev.shiftKey ? 10 : 1, go = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[ev.key], P = pick(); let did = true;
    if (c && ev.code === 'KeyZ') travel(ev.shiftKey ? 1 : -1); else if (c && ev.code === 'KeyY') travel(1); else if (c && ev.code === 'KeyA') choose(D.els.filter(e => e.p === page().p && !e.lock).map(e => e.id));
    else if (c && ev.code === 'KeyD' && P.length) paste(P); else if (c && (ev.code === 'KeyC' || ev.code === 'KeyX') && P.length) { clip = P.map(copy); navigator.clipboard?.writeText('').catch(() => {}); if (ev.code === 'KeyX') CMD.del(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && P.length) CMD.del(); else if (go && P.length) { P.filter(e => !e.lock).forEach(e => { e.x += go[0]; e.y += go[1]; }); commit(); }
    else if (ev.key === 'Enter' && one()?.t === 'text') type(one()); else if (ev.key === 'Escape') { if (root.querySelector('details[open]')) shut(); else if (sel.length) choose([]); else did = false; } else did = false;
    if (did) { ev.preventDefault(); ev.stopPropagation(); }
  }
  async function open(h) {
    H = h; theme = h.theme; V = h.vals(); sel = []; view = h.page || 0; zoom = 1; g = null; pts.clear();
    D = reflow(designClean(h.design) || h.original(h.size), V); ims = await h.pics(D); await Promise.all([...new Set(D.els.filter(e => e.face).map(e => e.face))].map(f => document.fonts.load(`40px ${FACES[f][1]}`, 'شذرات').catch(() => {}))); rowsKept.clear();
    root.querySelectorAll('[data-d=tpl]').forEach(b => { b.hidden = !h.template; });
    q('.title').textContent = h.name; root.hidden = false; document.body.classList.add('freeOn'); q('[data-k=sizeKey]').innerHTML = Object.entries(SIZES).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
    pages = designPages(D, V); hist = [snap()]; at = 0; dirty = false; fitBoard(); paint(); bars(); q('[data-d=done]').focus({ preventScroll: true });
  }
  function close() { stopType(); store(); root.hidden = true; document.body.classList.remove('freeOn'); D = null; H.done(); }
  if (root) {
    q('.add').innerHTML = `${pop('t', 'نص ▾', B('text', 'عنوان', { v: 'h' }) + B('text', 'نص عادي', { v: 'p' }), 'upw')}${B('pic', 'صورة')}${pop('s', 'شكل ▾', `<div class="two">${Object.entries(SHAPES).map(([v, n]) => B('shape', n, { v })).join('')}</div>`, 'upw')}${pop('a', 'زخرفة ▾', `<div class="two">${Object.entries(ARTS).map(([v, n]) => B('art', n, { v })).join('')}</div>`, 'upw')}${pop('l', 'الطبقات ▾', '<div class="layers"></div>', 'upw')}`;
    root.addEventListener('mousedown', ev => { if (typing && ev.target.closest('[data-d=tog][data-v=b]')) ev.preventDefault(); }); // التحديد يبقى والبولد يجي عليه
    const st = q('.stage'); st.addEventListener('pointerdown', down); st.addEventListener('pointermove', move); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    root.addEventListener('click', ev => { const b = ev.target.closest('[data-d]'), s = ev.target.closest('summary'); if (s) return shut(s.parentNode); if (!b) return ev.target.closest('details') || shut(); ev.stopPropagation(); if (b.closest('.upw') || b.closest('header details')) shut(); CMD[b.dataset.d](b.dataset.v, b.dataset.k); });
    root.addEventListener('toggle', ev => { if (ev.target.open) place(ev.target); }, true); root.addEventListener('input', input); root.addEventListener('change', input); addEventListener('keydown', keys, true);
    st.addEventListener('dragover', e => e.preventDefault()); st.addEventListener('drop', e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /^image\//.test(f.type)); if (f) addPic(f); });
    st.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom = Math.min(4, Math.max(1, zoom * (e.deltaY < 0 ? 1.08 : .93))); fitBoard(); soon(); }, { passive: false });
    document.addEventListener('paste', e => { if (!D || root.hidden || e.target.closest?.('input,textarea,[contenteditable]')) return; e.preventDefault(); const f = [...e.clipboardData.files].find(f => /^image\//.test(f.type)), t = e.clipboardData.getData('text/plain').trim(); if (f) addPic(f); else if (t) add({ t: 'text', text: t.slice(0, 5000), size: 46, lh: 1.34, face: 'hail', al: 'center', w: size().w * .7, h: 60, c: 'ink' }); else if (clip.length) paste(clip); });
    addEventListener('resize', () => { if (D) { fitBoard(); soon(); } });
  }
  return { open, close, get on() { return !!D; } };
})();
