// رسالة العدد: رأس مرسوم بخط شذرات (البريد ما يدعم الخطوط الخاصة)، وتحته النص بالتنسيق نفسه.
let headWas = '', headOut = '';
// يطلع لحاله من العدد: تاريخه، وكاتبته، ومدة قراءته
const mailBy = (a, m) => [m.headDate && hijri(a.date), m.headPen && a.pen, m.headMins && a.html && `قراءة ${readMins(a.html)} د`].filter(Boolean).join('، ');
async function mailHead(a, m) {
  const key = JSON.stringify([a.id, a.title, a.date, a.pen, (a.big || a.thumb)?.length, a.pos, mailBy(a, m), m.headPhoto, m.headName, m.headTitle, m.headH, m.h1, m.h2, m.hInk]); if (key === headWas) return headOut;
  await artReady;
  const W = 1200, H = m.headH * 10, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; x.direction = 'rtl';
  const F = 'Hail, serif', put = (t, z, px, y, col, al) => { x.font = `${z}px ${F}`; x.fillStyle = col; x.textAlign = al; x.fillText(t, px, y); };
  const { img } = (a.big || a.thumb) && m.headPhoto ? await withPhoto({ photo: a.big || a.thumb }) : {};
  if (img) {
    fillPhoto(x, img, W, H, a.pos ?? 40);
    const s = x.createLinearGradient(0, 0, 0, H); [[0, 'e6'], [.3, '99'], [.55, '66'], [1, 'f2']].forEach(([p, o]) => s.addColorStop(p, m.h2 + o)); x.fillStyle = s; x.fillRect(0, 0, W, H);
  } else {
    const g = x.createLinearGradient(W * .7, 0, W * .3, H); g.addColorStop(0, m.h1); g.addColorStop(1, m.h2); x.fillStyle = g; x.fillRect(0, 0, W, H);
    put('ش', H * .88, 380, H * .8, m.hInk + '14', 'center');
  }
  x.font = `150px ${F}`; const n = m.headName; if (n.trim()) put(n, Math.min(150, 150 * (W - 160) / x.measureText(n).width), W / 2, 200, m.hInk, 'center');
  // العنوان يصغر لين يدخل بسطرين كحد أقصى
  let z = 100, lines; const split = () => { x.font = `${z}px ${F}`; const r = []; let l = ''; for (const w of (a.title || '').split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > W - 140) { r.push(l); l = w; } else l = l ? l + ' ' + w : w; } r.push(l); return r; };
  while ((lines = split()).length > 2 && z > 44) z -= 6;
  const by = mailBy(a, m), low = by ? 130 : 70;
  if (m.headTitle) lines.forEach((l, i) => put(l, z, W - 70, H - low - (lines.length - 1 - i) * z * 1.3, m.hInk, 'right'));
  if (by) put(by, 44, W - 70, H - 54, m.hInk + 'c0', 'right');
  let q = .86, out; do { out = c.toDataURL('image/jpeg', q); q -= .1; } while (out.length > 160000 && q > .4);
  headWas = key; return headOut = out;
}
// ألوان النص اللي تختارونها: تغمق شوي على الورق الفاتح، وتفتح على الخلفية الليلية، عشان تنقرأ في الحالين
function mailInk(c) {
  const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  return ['min(l,.55)', 'max(l,.76)'].map(l => { x.fillStyle = c; x.fillStyle = `oklch(from ${c} ${l} c h)`; x.fillRect(0, 0, 1, 1); return '#' + [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); });
}
const MAILFONT = "Hail,Amiri,'Traditional Arabic','Geeza Pro','Times New Roman',serif", NIGHT = '@media (prefers-color-scheme:dark)';
function mailBody(a, m) {
  const d = new DOMParser().parseFromString(richLinks(richClean(fillWords(a.mail || a.html, a, nameTag(m), richEsc).replace(/⟦\d+⟧/g, ''), { out: true })), 'text/html').body, inks = [];
  const css = (q, t) => d.querySelectorAll(q).forEach(e => { e.style.cssText += ';' + t; });
  d.querySelectorAll('span[style]').forEach(e => {
    if (e.style.backgroundColor) return e.classList.add('mk');
    if (!e.style.color) return;
    const [day, night] = mailInk(e.style.color); let n = inks.indexOf(night); if (n < 0) n = inks.push(night) - 1;
    e.style.color = day; e.classList.add('i' + n);
  });
  if (!m.bodyAll) [...d.children].slice(m.bodyN).forEach(e => e.remove());
  css('p', 'margin:0 0 14px'); css('h2,h3', `font-weight:${m.hBold ? 'bold' : 'normal'};color:${m.d3};margin:32px 0 10px;line-height:1.5`); css('h2', `font-size:${m.hSize}px`); css('h3', `font-size:${Math.round(m.hSize * .86)}px`); css('a', `color:${m.d3}`);
  d.querySelectorAll('h2,h3,a').forEach(e => e.classList.add('hd'));
  // الأبيات: اقتباس كل أسطره قصيرة. مايلة ومن اليمين. والأحاديث والنقولات الطويلة تبقى مستقيمة
  d.querySelectorAll('blockquote').forEach(q => {
    const l = (q.children.length ? [...q.children] : [q]).map(e => e.textContent.trim()).filter(Boolean);
    if (l.length && l.every(t => t.length <= 95)) { q.style.cssText = 'margin:18px 0;padding:0;border:0;text-align:right' + (m.verse ? ';font-style:italic' : ''); q.querySelectorAll('p').forEach(p => { p.style.textAlign = 'right'; p.style.marginBottom = '6px'; }); }
    else { q.style.cssText = 'margin:18px 0;padding:0 16px 0 0;border:0;border-right:3px solid ' + m.d5; q.classList.add('ln'); }
  });
  // أخف وزن للرسالة: الاتجاه يجي من الورقة نفسها، والتنسيق بدون فراغات. جيميل يخفي ذيل الرسالة إذا زاد حجمها عن ١٠٠ كيلوبايت
  d.querySelectorAll('[dir=rtl]').forEach(e => e.removeAttribute('dir')); d.querySelectorAll('[style]').forEach(e => e.setAttribute('style', e.style.cssText.replace(/([:;,]) +/g, '$1').replace(/\b0px/g, '0').replace(/;$/, '')));
  return [d.innerHTML, inks.map((c, n) => `.i${n}{color:${c}!important}`).join('')];
}
// الورقة نفسها للعدد وللترحيب. الخلفية حولها بدون لون إلا إذا شغّلوها
function mailPaper(m, inner, foot, inks = '') {
  const o = 'https://shathrat101.web.app';
  // تنسيق الخط وتنسيق الليل منفصلين، لأن بعض برامج البريد تحذف الكتلة كلها إذا ما فهمت سطر منها
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>@font-face{font-family:Hail;src:url(${o}/hail.woff) format('woff')}</style>
<style>b,strong{-webkit-text-stroke:.038em currentColor}</style>
<style>:root{color-scheme:light dark}${NIGHT}{${m.bgOn ? `.bg{background:${m.n0}!important}` : ''}.pp{background:${m.n1}!important;color:${m.n2}!important}.hd{color:${m.n3}!important}.mt,.mt a{color:${m.n4}!important}.ln{border-color:${m.n5}!important}.go{background:${m.n6}!important;color:${m.n7}!important}${inks}.mk,.mk *{color:#3d090d!important}}</style></head>
<body class="bg" style="margin:0${m.bgOn ? `;background:${m.d0}` : ''}"><div class="bg" dir="rtl" style="${m.bgOn ? `background:${m.d0};` : ''}padding:20px 8px;text-align:right"><div class="pp" style="max-width:${m.width}px;margin:auto;background:${m.d1};color:${m.d2};border-radius:${m.round}px;overflow:hidden;padding-bottom:24px;font-family:${MAILFONT};font-size:${m.size}px;line-height:${m.lead / 10};text-align:right">
${inner}
<div style="padding:8px 24px 0"><p class="mt ln" dir="rtl" style="border-top:1px solid ${m.d5};padding-top:14px;margin:0;font-size:15px;line-height:1.8;color:${m.d4};text-align:center">${foot}</p></div></div></div></body></html>`;
}
const mailPara = t => richEsc(t.trim()).replace(/\n/g, '<br>');
const mailBtn = (m, url, t, k) => `<p dir="rtl" style="margin:12px 0;text-align:center"><a class="go" data-k="${k}" href="${richEsc(url)}" style="display:inline-block;background:${m.d6};color:${m.d7};text-decoration:none;padding:8px 26px;border-radius:${m.btnR}px">${richEsc(t)}</a></p>`;
// الروابط كلمات ورموز، وما يطلع أي رابط مكشوف. الرموز صور لأن جيميل ما يعرض SVG، ولونها وسط يبان بالنهاري والليلي
function mailLinks(m) {
  const l = [['site', 'https://shathrat101.web.app/blog?from=mail'], ...['kitabh', 'substack', 'more'].map(k => [k, m[k + 'Url']])].filter(([k, u]) => m[k].trim() && u).map(([k, u]) => `<a data-k="${k}" href="${richEsc(u)}" style="color:${m.d4}">${richEsc(m[k].trim())}</a>`);
  const pics = [['instagram', 'انستغرام'], ['whatsapp', 'واتساب']].filter(([k]) => m[k + 'On'] && m[k + 'Url']).map(([k, n]) => `<a data-k="${k}On" href="${richEsc(m[k + 'Url'])}" title="${n}" style="display:inline-block;padding:6px 9px;text-decoration:none;color:${m.d4}"><img src="https://shathrat101.web.app/${k}.png" width="26" height="26" alt="${n}" style="display:block;border:0"></a>`).join('');
  return (pics && `<span style="display:block;padding-bottom:4px">${pics}</span>`) + [...l, `<a data-k="no" href="{{no}}" style="color:${m.d4}">${richEsc(m.no)}</a>`].join(' · ');
}
// {{name|البديل}} تعبّيها أداة جيميل لكل قارئ لحاله
const nameTag = m => `{{name|${m.noName.replace(/[{}|]/g, '').trim()}}}`;
const mailWords = (m, f) => { m = { ...m }; for (const [k, , t] of MAIL_PARTS.flatMap(p => p[2])) if (isWords(t) && k !== 'noName') m[k] = f(m[k], k); return m; };
const mailPlain = html => html.replace(/ data-k="\w+"/g, ''); // علامات المحرر ما تطلع في الرسالة
async function mailBuild(a, origin, m = mailClean(), draft) {
  const tag = nameTag(m), off = m.noName, by = mailBy(a, m), own = /\{\s*العنوان\s*\}/.test(m.subject); m = mailWords(m, (t, k) => fillWords(t, { ...a, html: a.mail || a.html }, /^(from|headName|no)$/.test(k) ? off : tag)); // الغلاف صورة وحدة للكل
  const head = m.headOn ? await mailHead(a, m) : '', url = `${origin}/blog/${encodeURIComponent(a.id)}`, go = m.btnUrl || url + '?from=mail', sub = (a.sub || '').trim(), title = (a.title || '').trim(), [body, inks] = mailBody(a, m);
  const box = (t, top = 10) => `<div style="padding:${top}px 24px">${t}</div>`, P = {
    cover: m.headOn ? `<a href="${url}?from=mail"><img src="cid:head" data-k="headName" alt="${richEsc(`${m.headName}: ${title}`)}" width="${m.width}" style="display:block;width:100%;height:auto;border:0"></a>` : box(`<p class="hd" data-k="headOn" style="margin:12px 0 0;font-size:${m.hSize + 8}px;line-height:1.4;${m.hBold ? 'font-weight:bold;' : ''}color:${m.d3}">${richEsc(title)}</p>${by ? `<p class="mt" data-k="headOn" style="margin:0;font-size:${m.size - 3}px;color:${m.d4}">${richEsc(by)}</p>` : ''}`),
    hi: m.hi.trim() && box(`<p data-k="hi" style="margin:0">${mailPara(m.hi)}</p>`),
    sub: m.subOn && sub && box(`<p class="mt" data-k="subOn" dir="rtl" style="margin:0;text-align:right;${m.verse ? 'font-style:italic;' : ''}font-size:${m.size + 2}px;color:${m.d4}">${mailPara(sub)}</p>`),
    body: box(`<div data-k="bodyAll">${body}</div>`), btn: m.btnOn && m.btnText.trim() && box(mailBtn(m, go, m.btnText, 'btnText')),
    extra: (m.exTitle + m.exText + (m.exUrl && m.exLink)).trim() && box(`${m.exTitle.trim() ? `<p class="hd" data-k="exTitle" style="margin:0 0 6px;font-size:${Math.round(m.hSize * .86)}px;${m.hBold ? 'font-weight:bold;' : ''}color:${m.d3}">${richEsc(m.exTitle)}</p>` : ''}${m.exText.trim() ? `<p data-k="exText" style="margin:0 0 6px">${mailPara(m.exText)}</p>` : ''}${m.exUrl && m.exLink.trim() ? `<p style="margin:0"><a class="hd" data-k="exLink" href="${richEsc(m.exUrl)}" style="color:${m.d3}">${richEsc(m.exLink)}</a></p>` : ''}`),
    sign: m.sign.trim() && box(`<p class="hd" data-k="sign" style="margin:0;color:${m.d3}">${mailPara(m.sign)}</p>`),
  };
  const pre = m.pre.trim() ? `<div style="display:none;max-height:0;overflow:hidden">${richEsc(m.pre)}</div>` : '';
  const html = mailPaper(m, pre + m.order.map(k => P[k] || '').join('\n'), `${m.why.trim() ? `<span data-k="why">${mailPara(m.why)}</span><br>` : ''}${mailLinks(m)}`, inks);
  const gist = m.bodyAll ? richPlain(richClean(fillWords(a.mail || a.html, a, tag, richEsc))).replace(/⟦\d+⟧/g, '') : '';
  return { id: a.id, from: m.from.trim(), subject: ((own ? m.subject : [title, m.subject.trim()].filter(Boolean).join(' | ')).replace(/\s+/g, ' ').trim() || title).slice(0, 240), html: draft ? html : mailPlain(html), head: head.split(',')[1] || '', text: [title, by, m.hi, m.subOn && sub, gist, go, m.exTitle, m.exText, m.sign, `${m.no}: {{no}}`].filter(Boolean).join('\n\n') };
}
// الترحيب: ينحفظ جاهز مع الشكل، وأداة جيميل ترسله مثل ما هو. {{no}} رابط الإلغاء
function mailHello(m, draft) {
  const tag = nameTag(m), off = m.noName; m = mailWords(m, (t, k) => t.replace(/\{\s*الاسم\s*\}/g, /^(from|no)$/.test(k) ? off : tag));
  const g = k => m['hello' + k], url = m.helloUrl || 'https://shathrat101.web.app/blog?from=mail';
  const inner = `<div style="padding:26px 24px 10px">${g('Title').trim() ? `<p class="hd" data-k="helloTitle" style="font-size:${m.hSize + 2}px;${m.hBold ? 'font-weight:bold;' : ''}color:${m.d3};margin:0 0 14px;line-height:1.5">${mailPara(g('Title'))}</p>` : ''}${g('Text').split(/\n\s*\n/).filter(t => t.trim()).map(t => `<p data-k="helloText" style="margin:0 0 16px">${mailPara(t)}</p>`).join('')}${g('Btn').trim() ? mailBtn(m, url, g('Btn'), 'helloBtn') : ''}${m.helloSign.trim() ? `<p class="hd" data-k="helloSign" style="margin:16px 0 0;color:${m.d3}">${mailPara(m.helloSign)}</p>` : ''}</div>`;
  const html = mailPaper(m, inner, mailLinks(m));
  return { from: m.from.trim(), subject: g('Subject').replace(/\s+/g, ' ').trim().slice(0, 240) || partsClean(MAIL_PARTS)['helloSubject'], html: draft ? html : mailPlain(html), text: [g('Title'), g('Text'), url, m.helloSign, `${m.no}: {{no}}`].filter(Boolean).join('\n\n') };
}
