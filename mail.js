// رسالة العدد: رأس مرسوم بخط شذرات (البريد ما يدعم الخطوط الخاصة)، وتحته النص بالتنسيق نفسه.
async function mailHead(a) {
  await artReady;
  const W = 1200, H = 700, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; x.direction = 'rtl';
  const F = 'Hail, serif', put = (t, z, px, y, col, al) => { x.font = `${z}px ${F}`; x.fillStyle = col; x.textAlign = al; x.fillText(t, px, y); };
  const { img } = a.thumb ? await withPhoto({ photo: a.thumb }) : {};
  if (img) {
    fillPhoto(x, img, W, H, 40);
    const s = x.createLinearGradient(0, 0, 0, H); [[0, 'e6'], [.3, '99'], [.55, '66'], [1, 'f2']].forEach(([p, o]) => s.addColorStop(p, '#260608' + o)); x.fillStyle = s; x.fillRect(0, 0, W, H);
  } else {
    const g = x.createLinearGradient(W * .7, 0, W * .3, H); g.addColorStop(0, '#4a1319'); g.addColorStop(.5, '#360a0f'); g.addColorStop(1, '#260608'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    put('ش', 620, 380, 560, '#4d1a20', 'center');
  }
  x.font = `150px ${F}`; const n = 'شَذرات المِحبرة'; put(n, Math.min(150, 150 * (W - 160) / x.measureText(n).width), W / 2, 200, '#efe6cf', 'center');
  // العنوان يصغر لين يدخل بسطرين كحد أقصى
  let z = 100, lines; const split = () => { x.font = `${z}px ${F}`; const r = []; let l = ''; for (const w of (a.title || '').split(/\s+/)) { if (l && x.measureText(l + ' ' + w).width > W - 140) { r.push(l); l = w; } else l = l ? l + ' ' + w : w; } r.push(l); return r; };
  while ((lines = split()).length > 2 && z > 44) z -= 6;
  lines.forEach((l, i) => put(l, z, W - 70, H - 130 - (lines.length - 1 - i) * z * 1.3, '#efe6cf', 'right'));
  put(hijri(a.date), 44, W - 70, H - 54, '#c9ab93', 'right');
  let q = .86, out; do { out = c.toDataURL('image/jpeg', q); q -= .1; } while (out.length > 160000 && q > .4);
  return out;
}
// ألوان النص اللي تختارونها: تغمق شوي على الورق الفاتح، وتفتح على الخلفية الليلية، عشان تنقرأ في الحالين
function mailInk(c) {
  const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  return ['min(l,.55)', 'max(l,.76)'].map(l => { x.fillStyle = c; x.fillStyle = `oklch(from ${c} ${l} c h)`; x.fillRect(0, 0, 1, 1); return '#' + [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); });
}
const MAILFONT = "Hail,Amiri,'Traditional Arabic','Geeza Pro','Times New Roman',serif", NIGHT = '@media (prefers-color-scheme:dark)';
function mailBody(a) {
  const d = new DOMParser().parseFromString(richLinks(richClean((a.html || '').replace(/⟦\d+⟧/g, ''), { out: true })), 'text/html').body, inks = [];
  const css = (q, t) => d.querySelectorAll(q).forEach(e => { e.style.cssText += ';' + t; });
  d.querySelectorAll('span[style]').forEach(e => {
    if (e.style.backgroundColor) return e.classList.add('mk');
    if (!e.style.color) return;
    const [day, night] = mailInk(e.style.color); let n = inks.indexOf(night); if (n < 0) n = inks.push(night) - 1;
    e.style.color = day; e.classList.add('i' + n);
  });
  css('p', 'margin:0 0 14px'); css('h2,h3', 'font-weight:bold;color:#8b0a1a;margin:32px 0 10px;line-height:1.5'); css('h2', 'font-size:28px'); css('h3', 'font-size:24px'); css('a', 'color:#8b0a1a');
  d.querySelectorAll('h2,h3,a').forEach(e => e.classList.add('hd'));
  // الأبيات: اقتباس كل أسطره قصيرة. مايلة ومن اليمين. والأحاديث والنقولات الطويلة تبقى مستقيمة
  d.querySelectorAll('blockquote').forEach(q => {
    const l = (q.children.length ? [...q.children] : [q]).map(e => e.textContent.trim()).filter(Boolean);
    if (l.length && l.every(t => t.length <= 95)) { q.style.cssText = 'margin:18px 0;padding:0;border:0;font-style:italic;text-align:right'; q.querySelectorAll('p').forEach(p => { p.style.textAlign = 'right'; p.style.marginBottom = '6px'; }); }
    else { q.style.cssText = 'margin:18px 0;padding:0 16px 0 0;border:0;border-right:3px solid #dcc39f'; q.classList.add('ln'); }
  });
  return [d.innerHTML, inks.map((c, n) => `.i${n}{color:${c}!important}`).join('')];
}
async function mailBuild(a, origin) {
  const head = await mailHead(a), url = `${origin}/blog/${encodeURIComponent(a.id)}`, sub = (a.sub || '').trim(), [body, inks] = mailBody(a);
  // تنسيق الخط وتنسيق الليل منفصلين، لأن بعض برامج البريد تحذف الكتلة كلها إذا ما فهمت سطر منها
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<style>@font-face{font-family:Hail;src:url(${origin}/hail.woff) format('woff')}</style>
<style>:root{color-scheme:light dark}${NIGHT}{.bg{background:#260608!important}.pp{background:#360a0f!important;color:#efe6cf!important}.hd{color:#e8cfa6!important}.mt,.mt a{color:#c9ab93!important}.ln{border-color:#6d3434!important}.go{background:#efe6cf!important;color:#3d090d!important}${inks}.mk,.mk *{color:#3d090d!important}}</style></head>
<body class="bg" style="margin:0;background:#f5e6c6"><div class="bg" dir="rtl" style="background:#f5e6c6;padding:20px 8px;text-align:right"><div class="pp" style="max-width:640px;margin:auto;background:#fffef3;color:#3d090d;border-radius:10px;overflow:hidden">
<a href="${url}?from=mail"><img src="cid:head" alt="${richEsc(`شَذرات المِحبرة: ${a.title || ''}`)}" width="640" style="display:block;width:100%;height:auto;border:0"></a>
<div style="padding:26px 24px;font-family:${MAILFONT};font-size:20px;line-height:2;text-align:right">${sub ? `<p class="mt" dir="rtl" style="margin:0 0 26px;text-align:right;font-style:italic;font-size:22px;color:#7c4a45">${richEsc(sub).replace(/\n/g, '<br>')}</p>` : ''}${body}
<p dir="rtl" style="margin:30px 0 26px;text-align:center"><a class="go" href="${url}?from=mail" style="display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:8px 26px;border-radius:8px">اقرؤوه في مدونتنا</a></p>
<p class="mt ln" dir="rtl" style="border-top:1px solid #dcc39f;padding-top:14px;margin:0;font-size:15px;line-height:1.8;color:#7c4a45;text-align:center">تصلكم هذه الرسالة لأنكم اشتركتم في شَذرات المِحبرة.<br><a href="${origin}/blog?from=mail" style="color:#7c4a45">موقع شَذرات المِحبرة</a> · <a href="{{no}}" style="color:#7c4a45">إلغاء الاشتراك</a></p></div></div></div></body></html>`;
  return { id: a.id, subject: `${(a.title || '').trim()} | شَذرات المِحبرة`, html, head: head.split(',')[1], text: `${a.title}\n${sub}\n\n${richPlain(richClean(a.html || '')).replace(/⟦\d+⟧/g, '')}\n\n${url}\n\nإلغاء الاشتراك: {{no}}` };
}
