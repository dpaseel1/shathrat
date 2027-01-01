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
  let q = .86, out; do { out = c.toDataURL('image/jpeg', q); q -= .1; } while (out.length > 220000 && q > .4);
  return out;
}
async function mailBuild(a, origin) {
  const head = await mailHead(a), url = `${origin}/blog/${encodeURIComponent(a.id)}`, sub = (a.sub || '').trim();
  const body = richClean((a.html || '').replace(/⟦\d+⟧/g, ''), { out: true }).replace(/<h2 /g, '<h2 style="font-size:28px;font-weight:400;color:#8b0a1a;margin:30px 0 8px" ').replace(/<p /g, '<p data-p ').replace(/<p data-p dir="rtl">/g, '<p dir="rtl" style="margin:0 0 14px">').replace(/ data-p/g, '');
  const html = `<div dir="rtl" style="background:#f5e6c6;padding:20px 8px;text-align:right"><div style="max-width:640px;margin:auto;background:#fffef3;color:#3d090d;border-radius:10px;overflow:hidden">
<a href="${url}"><img src="cid:head" alt="${richEsc(`شَذرات المِحبرة: ${a.title || ''}`)}" width="640" style="display:block;width:100%;height:auto;border:0"></a>
<div style="padding:26px 24px;font:19px/2 'Amiri','Traditional Arabic','Times New Roman',serif">${sub ? `<p dir="rtl" style="margin:0 0 24px;text-align:center;font-size:21px;color:#7c4a45">${richEsc(sub).replace(/\n/g, '<br>')}</p>` : ''}${body}
<p dir="rtl" style="margin:30px 0 26px;text-align:center"><a href="${url}" style="display:inline-block;background:#5b0e14;color:#efe6cf;text-decoration:none;padding:8px 26px;border-radius:8px">اقرؤوه في مدونتنا</a></p>
<p dir="rtl" style="border-top:1px solid #dcc39f;padding-top:14px;margin:0;font-size:14px;line-height:1.8;color:#7c4a45;text-align:center">تصلكم هذه الرسالة لأنكم اشتركتم في شَذرات المِحبرة.<br><a href="{{no}}" style="color:#7c4a45">إلغاء الاشتراك</a></p></div></div></div>`;
  return { id: a.id, subject: `${(a.title || '').trim()} | شَذرات المِحبرة`, html, head: head.split(',')[1], text: `${a.title}\n${sub}\n\n${richPlain(richClean(a.html || '')).replace(/⟦\d+⟧/g, '')}\n\n${url}\n\nإلغاء الاشتراك: {{no}}` };
}
