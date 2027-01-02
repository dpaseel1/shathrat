// الدخول والحفظ. يوفّر لـ app.js: db و user و downloads و room.
const V = 'https://www.gstatic.com/firebasejs/11.6.0/firebase-';
const LOCAL = 'shadharat:local';
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '{}'); } catch { return {}; } };
const start = api => {
  window.claude = { use: async n => api[n] || null };
  const s = document.createElement('script'); s.src = 'app.js'; document.body.append(s);
};

// ---------- حفظ الصور ----------
const downloads = {
  async save({ filename, data }) {
    const file = new File([data], filename, { type: data.type });
    // في الجوال: قائمة المشاركة، ومنها «حفظ الصورة» إلى الاستديو
    if (matchMedia('(pointer:coarse)').matches && data.type === 'image/png' && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') throw { code: 'declined' }; }
    }
    const a = document.createElement('a'), url = URL.createObjectURL(data);
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
};

// ---------- أداة الإرسال في جيميل شذرات ----------
const mailer = token => window.MAIL ? { call: async (a, d = {}) => {
  const body = JSON.stringify({ ...d, a, token: await token() });
  // بدون ترويسات، عشان يقبلها سكربت Google. والإعادة لغير الإرسال فقط، عشان ما تنرسل رسالة مرتين
  for (let n = /^(status|stats|add|del|unplan|name)$/.test(a) ? 4 : 1; ; n--) try { const r = await fetch(window.MAIL, { method: 'POST', body, keepalive: a === 'name' }); if (!r.ok) throw r.status; return await r.json(); } catch (x) { if (n < 2) throw x; }
} } : null;

// ---------- شاشة الدخول ----------
const gate = document.getElementById('gate');
function show(text, label, act) {
  gate.hidden = false;
  gate.querySelector('p').textContent = text;
  const b = gate.querySelector('button'); b.hidden = !label; b.textContent = label || ''; b.onclick = act;
}

// ---------- بدون Firebase: الحفظ في هذا الجهاز ----------
function local() {
  const subs = [], fire = () => subs.forEach(f => f());
  addEventListener('storage', e => e.key === LOCAL && fire());
  const write = async (p, d) => {
    const o = readLocal(); o[p] = { ...o[p], ...d };
    try { localStorage.setItem(LOCAL, JSON.stringify(o)); } catch { throw { code: 'quota_exceeded' }; }
    fire();
  };
  document.getElementById('mode').textContent = 'الحفظ في هذا الجهاز فقط، والمشاركة ما تفعّلت بعد';
  start({
    downloads, mail: mailer(async () => 'local'),
    user: { id: async () => 'me', can: async () => true, profiles: async () => ({}) },
    db: {
      get: async p => readLocal()[p] || null,
      doc: p => ({ set: d => write(p, d), update: d => write(p, d) }),
      collection: c => ({ onSnapshot(next) {
        const go = () => next({ docs: Object.entries(readLocal()).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.slice(c.length + 1), data: () => v })), metadata: { fromCache: false } });
        subs.push(go); setTimeout(go);
      } }),
    },
  });
}

// ---------- مع Firebase: كتابة مشتركة ----------
// اسم الكاتبة من حسابها. هنا أول أربع خانات من بصمة الإيميل فقط، لأن هذا الملف عام
const PENS = { '3ce5': 'أثر', 'ef18': 'ومضة' };
const penFor = async mail => { try { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('shathrat:' + (mail || '').trim().toLowerCase())); return PENS[[...new Uint8Array(h)].slice(0, 2).map(x => x.toString(16).padStart(2, '0')).join('')] || ''; } catch { return ''; } };
async function shared() {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${V}${m}.js`)));
  const app = initializeApp(window.FIREBASE), auth = A.getAuth(app), fs = F.getFirestore(app);
  const enter = async () => {
    try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); }
    catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      show(e.code === 'auth/unauthorized-domain' ? 'رابط الموقع غير مضاف في Firebase، ضمن Authorized domains.' : e.code === 'auth/popup-blocked' ? 'المتصفح منع نافذة الدخول. اسمحي بالنوافذ لهذا الموقع وجرّبي مرة ثانية.' : 'ما تم الدخول. جرّبي مرة ثانية.', 'الدخول بحساب Google', enter);
    }
  };
  let started = false;
  A.onAuthStateChanged(auth, async me => {
    if (!me) { if (started) return location.reload(); return show('مساحة خاصة بكاتبتين. ادخلي بإيميلك المضاف.', 'الدخول بحساب Google', enter); }
    if (started) return;
    show('نفتح المِحبرة…');
    try { await F.getDocs(F.query(F.collection(fs, 'people'), F.limit(1))); }
    catch (e) {
      return e.code === 'permission-denied'
        ? show('هذا الإيميل ما له دخول هنا. ادخلي بإيميل ثاني، أو أضيفيه في قواعد Firebase.', 'تبديل الحساب', () => A.signOut(auth))
        : show('ما قدرنا نوصل للدفتر. تأكدي من الإنترنت.', 'جرّبي مرة ثانية', () => location.reload());
    }
    started = true;
    await moveLocal(F, fs, me.uid).catch(() => {});
    gate.hidden = true;
    const out = document.getElementById('out'); out.hidden = false; out.onclick = () => A.signOut(auth);

    const fail = e => { throw { code: { 'permission-denied': 'not_granted', 'invalid-argument': 'invalid_argument' }[e.code] || 'unavailable', message: e.message }; };
    const pen = await penFor(me.email), names = { [me.uid]: pen || me.displayName || '' }; if (pen) out.textContent = `خروج من حساب ${pen}`;
    const put = (p, d) => F.setDoc(F.doc(fs, p), d, { merge: true }).catch(fail);
    const seen = {}; let mine = {}, handlers = [];
    const FRESH = 100000;
    const tellPeers = () => { const peers = Object.entries(seen).filter(([u, p]) => u !== me.uid && !document.hidden && Date.now() - p.at < FRESH).map(([by, presence]) => ({ by, presence, isMe: false, kind: 'viewer' })); handlers.forEach(h => h({ peers })); };
    const beat = () => { if (!document.hidden) put(`presence/${me.uid}`, { tab: null, typing: null, ...mine, name: names[me.uid], at: Date.now() }).catch(() => {}); };
    F.onSnapshot(F.collection(fs, 'presence'), s => { s.docs.forEach(d => { seen[d.id] = d.data(); if (d.id !== me.uid) names[d.id] = d.data().name || ''; }); tellPeers(); }, () => {});
    setInterval(() => { beat(); tellPeers(); }, 45000);
    document.addEventListener('visibilitychange', () => document.hidden ? put(`presence/${me.uid}`, { at: 0 }).catch(() => {}) : beat());

    start({
      downloads, mail: mailer(() => me.getIdToken()),
      user: { id: async () => me.uid, pen: async () => pen, can: async () => true, profiles: async ids => {
        const missing = ids.filter(i => !(i in names));
        await Promise.all(missing.map(async i => { try { names[i] = (await F.getDoc(F.doc(fs, 'presence/' + i))).data()?.name || ''; } catch {} }));
        return Object.fromEntries(ids.map(i => [i, { name: names[i] || '' }]));
      } },
      db: {
        get: async p => (await F.getDoc(F.doc(fs, p))).data() || null,
        doc: p => ({ set: d => put(p, d), update: d => put(p, d) }),
        collection: c => ({ onSnapshot: (next, err) => F.onSnapshot(F.collection(fs, c), { includeMetadataChanges: true }, next, e => err?.({ code: 'revoked', message: e.message })) }),
      },
      room: {
        presence: async p => { const changed = Object.keys(p).some(k => mine[k] !== p[k]); mine = { ...mine, ...p }; if (changed) beat(); },
        onPeers: h => { handlers.push(h); setTimeout(tellPeers); },
      },
    });
  });
}

// اللي انكتب قبل تفعيل Firebase ينتقل مرة وحدة للدفتر المشترك
async function moveLocal(F, fs, uid) {
  const o = readLocal(), keys = Object.keys(o); if (!keys.length) return;
  for (const k of keys) {
    const d = { ...o[k] }; if (d.by === 'me') d.by = uid;
    if (d.love?.me) d.love = { [uid]: true };
    await F.setDoc(F.doc(fs, k.replace(/~me$/, '~' + uid).replace(/^people\/me$/, 'people/' + uid)), d, { merge: true });
  }
  localStorage.setItem(LOCAL + ':moved', localStorage.getItem(LOCAL)); localStorage.removeItem(LOCAL); localStorage.removeItem('shadharat:pend');
}

window.FIREBASE ? shared().catch(() => show('ما قدرنا نحمّل الموقع. تأكدي من الإنترنت.', 'جرّبي مرة ثانية', () => location.reload())) : local();
