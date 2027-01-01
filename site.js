// شكل المدونة وكلامها كله هنا: القيم الأصلية، واللي تغيّرينه من صفحة «شكل المدونة» ينحفظ في القاعدة ويغلبها.
// كل خانة: [المفتاح، الاسم، النوع، القيمة الأصلية، حدود]
const SITE_PARTS = [
  ['head', 'الهيدر', [['name', 'اسم المدونة', 'text', 'شَذرات المِحبرة'], ['navAll', 'رابط الأعداد', 'text', 'الأعداد'], ['navAbout', 'رابط صفحة التعريف', 'text', 'سيرة المِحبرة'], ['navAsk', 'رابط الاقتراحات', 'text', 'الاقتراحات'], ['flip', 'زر الوضع الفاتح والغامق', 'bool', true]]],
  ['front', 'الواجهة', [['pin', 'العدد المعروض', 'issue', ''], ['when', 'الكلمة فوق العنوان', 'text', 'العدد الأخير'], ['read', 'زر القراءة', 'text', 'اقرأ العدد'], ['joinGo', 'زر الاشتراك', 'text', 'اشترك في النشرة'], ['lead', 'عرض بداية النص', 'bool', true], ['titleSize', 'حجم العنوان', 'range', 100, [60, 130]]]],
  ['motto', 'العبارة', [['mottoOn', 'ظاهرة', 'bool', true], ['motto', 'العبارة', 'area', 'لأن الكتابة متنفسٌ وشعور، جمعتنا هذه المساحة الدافئة..']]],
  ['shelf', 'الأعداد السابقة', [['shelf', 'العنوان', 'text', 'الأعداد السابقة'], ['cols', 'كم غلاف في الصف', 'range', 4, [2, 5]], ['subs', 'عرض العنوان الفرعي تحت الغلاف', 'bool', true], ['find', 'خانة البحث (فضّيها إذا ما تبينها)', 'text', 'ابحث في الأعداد..']]],
  ['join', 'الاشتراك بالبريد', [['joinOn', 'ظاهر', 'bool', true], ['joinTitle', 'العنوان', 'text', 'لتصلك شَذراتنا في بريدك..'], ['joinText', 'الكلام', 'area', 'دوّن بريدك، ونرسل لك كلّ عددٍ فور نشره.. ولك أن تُلغي الاشتراك متى شئت.'], ['joinBtn', 'الزر', 'text', 'اشترك']]],
  ['ask', 'الاقتراحات', [['askOn', 'ظاهرة', 'bool', true], ['askTitle', 'العنوان', 'text', 'ما بخوالجك، وتودّ أن تنبري محبرتنا عنه..'], ['askText', 'الكلام', 'area', 'موضوع، بيت شعر، أو اقتباس أثار مخيّلتك، وكل الاقتراحات تصلنا..'], ['askBtn', 'الزر', 'text', 'أرسل اقتراحك']]],
  ['foot', 'الفوتر', [['footName', 'الاسم', 'text', 'شَذرات المِحبرة'], ['footLine', 'سطر تحت الاسم', 'area', ''], ['quill', 'عرض المحبرة والريشة', 'bool', true], ['kitabh', 'كلمة كتابة', 'text', 'النشرة على كتابة'], ['kitabhUrl', 'رابط كتابة', 'url', 'https://shathrat101.kitabh.com'], ['substack', 'كلمة سبستاك', 'text', 'سبستاك'], ['substackUrl', 'رابط سبستاك', 'url', 'https://substack.com/@shathrat101'], ['instagram', 'كلمة انستغرام', 'text', 'انستغرام'], ['instagramUrl', 'رابط انستغرام', 'url', 'https://www.instagram.com/shathrat101'], ['whatsapp', 'كلمة الواتس', 'text', 'قناة الواتس'], ['whatsappUrl', 'رابط الواتس', 'url', 'https://whatsapp.com/channel/0029VbEXAw31yT29IKUeNp1u']]],
  ['about', 'سيرة المِحبرة', [['aboutOn', 'الصفحة ظاهرة', 'bool', true], ['aboutTitle', 'العنوان', 'text', 'سيرة المِحبرة'], ['aboutHead', 'العنوان الفرعي', 'text', 'ما الذي نقدّمه؟'], ['aboutText', 'النص', 'long', 'نكتب ما يسطّر معناه في دواخلنا، وما تنطوي عليه أفكارنا، نكتب لأن الكتابة شعور ومعنى، وأنها هبةٌ من الله تستحقّ الشكر والامتنان..\n\nنعدك بأن تكون نشراتنا مثرية ومثيرة، مليئة بكل الأشياء المتوقعة، وغيرها، وملأى بالمعرفة والثقافة والابتكار..'], ['aboutSign', 'التوقيع', 'area', 'مع كل الامتنان،\nومضة، وأثر..']]],
  ['issue', 'صفحة العدد', [['bodySize', 'حجم نص المقال', 'range', 22, [17, 30]], ['mins', 'عرض وقت القراءة', 'bool', true], ['share', 'زر المشاركة', 'text', 'شارك العدد'], ['allBtn', 'زر كل الأعداد', 'text', 'كل الأعداد'], ['prev', 'كلمة السابق', 'text', 'العدد السابق'], ['next', 'كلمة التالي', 'text', 'العدد التالي']]],
  ['ink', 'الألوان', [['c1', 'الواجهة من فوق', 'color', '#5b0e14'], ['c2', 'الواجهة من النص', 'color', '#3d0a10'], ['c3', 'الواجهة من تحت', 'color', '#260608'], ['cream', 'كلام الواجهة', 'color', '#efe6cf'], ['dayBg', 'الفاتح: الخلفية', 'color', '#fffbd6'], ['dayInk', 'الفاتح: الكلام', 'color', '#3d090d'], ['dayRed', 'الفاتح: العناوين', 'color', '#8b0a1a'], ['daySoft', 'الفاتح: الأقسام', 'color', '#f5e6c6'], ['nightBg', 'الغامق: الخلفية', 'color', '#260608'], ['nightInk', 'الغامق: الكلام', 'color', '#efe6cf'], ['nightRed', 'الغامق: العناوين', 'color', '#f0cfcb'], ['nightSoft', 'الغامق: الأقسام', 'color', '#4a1319']]],
];
const SITE_ORDER = ['motto', 'shelf', 'join', 'ask'];
// ما يدخل إلا اللي نعرفه وبنوعه الصحيح، عشان أي قيمة غريبة ما تخرّب المدونة
function partsClean(parts, s) {
  s = s && typeof s === 'object' ? s : {}; const out = {};
  for (const [, , fs] of parts) for (const [k, , t, d, lim] of fs) {
    const v = s[k];
    out[k] = t === 'bool' ? (typeof v === 'boolean' ? v : d)
      : t === 'range' ? (typeof v === 'number' && v >= lim[0] && v <= lim[1] ? v : d)
      : t === 'color' ? (/^#[0-9a-f]{6}$/i.test(v) ? v : d)
      : t === 'url' ? (v === '' || /^https:\/\/[^\s"'<>]+$/.test(v) ? v : d)
      : t === 'issue' ? (/^[\w-]{1,60}$/.test(v) ? v : '')
      : typeof v === 'string' ? v.slice(0, t === 'long' ? 20000 : 600) : d;
  }
  return out;
}
function orderClean(o, all) { o = Array.isArray(o) ? o.filter((k, i, a) => all.includes(k) && a.indexOf(k) === i) : []; return [...o, ...all.filter(k => !o.includes(k))]; }
function siteClean(s) { return { ...partsClean(SITE_PARTS, s), order: orderClean(s?.order, SITE_ORDER) }; }

// رسالة النشرة: شكلها وكلامها وروابطها. تتعدّل من «النشرة»، وتنحفظ لحالها
const MAIL_PARTS = [
  ['top', 'المرسل والعنوان', [['from', 'اسم المرسل', 'text', 'شَذرات المِحبرة'], ['subject', 'بعد اسم العدد', 'text', 'شَذرات المِحبرة'], ['pre', 'سطر المعاينة', 'text', ''], ['noName', 'بديل الاسم', 'text', 'صديقنا']], 'اسم العدد يطلع لحاله أول العنوان. وسطر المعاينة هو الكلام الخفيف اللي يطلع جنب العنوان في صندوق البريد.'],
  ['cover', 'الغلاف', [['headOn', 'ظاهر', 'bool', true], ['headPhoto', 'صورة العدد', 'bool', true], ['headName', 'الاسم على الغلاف', 'text', 'شَذرات المِحبرة'], ['headTitle', 'عنوان العدد على الغلاف', 'bool', true], ['headDate', 'التاريخ الهجري', 'bool', true], ['headPen', 'اسم الكاتبة', 'bool', true], ['headMins', 'مدة القراءة', 'bool', true], ['headH', 'طول الغلاف', 'range', 70, [40, 130]], ['h1', 'لونه من فوق', 'color', '#4a1319'], ['h2', 'لونه من تحت', 'color', '#260608'], ['hInk', 'لون كلامه', 'color', '#efe6cf']], 'الألوان تبان إذا العدد بدون صورة، وفي الظل اللي ورا الكلام.'],
  ['text', 'النص', [['hi', 'تحية قبل النص', 'area', ''], ['subOn', 'بيت العدد أو مقدمته', 'bool', true], ['bodyAll', 'النص كامل', 'bool', true], ['bodyN', 'كم فقرة تظهر إذا مو كامل', 'range', 3, [1, 12]], ['size', 'حجم الخط', 'range', 20, [15, 28]], ['lead', 'المسافة بين الأسطر', 'range', 20, [14, 26]], ['hSize', 'حجم العناوين', 'range', 28, [20, 44]], ['hBold', 'العناوين غامقة', 'bool', true], ['verse', 'الأبيات مايلة', 'bool', true], ['sign', 'التوقيع في الأخير', 'area', '']]],
  ['btn', 'الزر', [['btnOn', 'ظاهر', 'bool', true], ['btnText', 'كلامه', 'text', 'اقرأه في مدونتنا'], ['btnUrl', 'رابطه', 'url', ''], ['btnR', 'استدارة أطرافه', 'range', 8, [0, 30]]], 'إذا تركتِ الرابط فاضي، يفتح العدد نفسه في مدونتكم.'],
  ['extra', 'فقرة إضافية', [['exTitle', 'العنوان', 'text', ''], ['exText', 'الكلام', 'area', ''], ['exLink', 'كلمة الرابط', 'text', ''], ['exUrl', 'الرابط', 'url', '']], 'لإعلان أو تنويه. تختفي إذا تركتيها فاضية.'],
  ['links', 'الروابط', [['site', 'كلمة المدونة', 'text', 'موقع شَذرات المِحبرة'], ['kitabh', 'كلمة كتابة', 'text', ''], ['kitabhUrl', 'رابط كتابة', 'url', 'https://shathrat101.kitabh.com'], ['substack', 'كلمة سبستاك', 'text', ''], ['substackUrl', 'رابط سبستاك', 'url', 'https://substack.com/@shathrat101'], ['instagramOn', 'رمز انستغرام', 'bool', true], ['instagramUrl', 'رابط انستغرام', 'url', 'https://www.instagram.com/shathrat101'], ['whatsappOn', 'رمز الواتس', 'bool', true], ['whatsappUrl', 'رابط الواتس', 'url', 'https://whatsapp.com/channel/0029VbEXAw31yT29IKUeNp1u'], ['more', 'كلمة رابط ثاني', 'text', ''], ['moreUrl', 'الرابط الثاني', 'url', '']], 'انستغرام والواتس رموز، والباقي كلمات. اكتبي الكلمة ويطلع رابطها تحت الرسالة، واللي كلمته فاضية ما يظهر.'],
  ['foot', 'آخر الرسالة', [['why', 'سبب وصول الرسالة', 'area', 'تصلك هذه الرسالة لأنك اشتركت في شَذرات المِحبرة.'], ['no', 'كلمة إلغاء الاشتراك', 'text', 'إلغاء الاشتراك']], 'رابط إلغاء الاشتراك يبقى دائمًا، لأن جيميل يعتبر الرسالة مزعجة بدونه.'],
  ['ink', 'الألوان والمقاس', [['bgOn', 'خلفية ملوّنة حول الرسالة', 'bool', false], ['width', 'عرض الرسالة', 'range', 640, [480, 760]], ['round', 'استدارة الورقة', 'range', 10, [0, 30]], ...[['d', 'الفاتح', ['#f5e6c6', '#fffef3', '#3d090d', '#8b0a1a', '#7c4a45', '#dcc39f', '#5b0e14', '#efe6cf']], ['n', 'الغامق', ['#260608', '#360a0f', '#efe6cf', '#e8cfa6', '#c9ab93', '#6d3434', '#efe6cf', '#3d090d']]].flatMap(([p, n, c]) => ['الخلفية', 'الورقة', 'الكلام', 'العناوين', 'الكلام الخفيف', 'الخطوط', 'الزر', 'كلام الزر'].map((t, i) => [p + i, `${n}: ${t}`, 'color', c[i]]))]],
  ['hello', 'الرسالة الترحيبية', [['helloOn', 'تنرسل لكل من يشترك بنفسه من المدونة', 'bool', true], ['helloSubject', 'عنوان الرسالة', 'text', 'أهلًا بك في شَذرات المِحبرة'], ['helloTitle', 'الترحيب', 'text', 'أهلًا بك بيننا..'], ['helloText', 'الكلام', 'long', 'سعدنا بانضمامك، ومن اليوم لك في هذه المساحة الدافئة مكان..\n\nستصلك شَذراتنا في بريدك فور نشرها، وإن شغلتك الأيام عنها، فهي تنتظرك حتى تعود.\n\nوإلى أن نلتقي في العدد القادم، هذا آخر ما خطّته محبرتنا:'], ['helloBtn', 'الزر', 'text', 'اقرأ العدد الأخير'], ['helloUrl', 'رابط الزر', 'url', ''], ['helloSign', 'التوقيع', 'area', 'مع كل الامتنان،\nومضة، وأثر..']]],
];
const MAIL_ORDER = ['cover', 'hi', 'sub', 'body', 'btn', 'extra', 'sign'];
function mailClean(s) { const m = { ...partsClean(MAIL_PARTS, s), order: orderClean(s?.order, MAIL_ORDER) }; for (const k of ['no', 'from', 'noName']) if (!m[k].trim()) m[k] = partsClean(MAIL_PARTS)[k]; m.subject = m.subject.replace(/^\s*\{\s*العنوان\s*\}\s*(\|\s*)?/, ''); return m; }

// الكتابة داخل المعاينة نفسها. end تنادى لما تخلص الكتابة
const isWords = t => t === 'text' || t === 'area' || t === 'long';
function inlineEdit(el, k, type, v, set, end) {
  [...el.parentNode.children].forEach(x => { if (x !== el && x.dataset.k === k) x.remove(); }); // الفقرات اللي من خانة وحدة تتعدّل سوا
  if (el.tagName === 'BUTTON') { const s = document.createElement('span'); for (const a of el.attributes) if (a.name !== 'type') s.setAttribute(a.name, a.value); el.replaceWith(s); el = s; } // الزر ما يقبل المسافات
  el.textContent = v; el.style.whiteSpace = 'pre-wrap'; el.style.minWidth = '2em'; el.classList.add('typing');
  try { el.contentEditable = 'plaintext-only'; } catch { el.contentEditable = 'true'; }
  el.spellcheck = false; el.focus({ preventScroll: true }); const s = getSelection(); s.selectAllChildren(el); s.collapseToEnd();
  el.addEventListener('input', () => { const t = el.innerText.replace(/\n$/, ''); set(type === 'text' ? t.replace(/\s*\n\s*/g, ' ') : t); });
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter' && type === 'text') { e.preventDefault(); el.blur(); } });
  el.stop = () => { if (!el.stop) return; el.stop = null; el.contentEditable = 'false'; el.classList.remove('typing'); end(); };
  el.addEventListener('blur', () => el.stop?.());
  return el;
}
