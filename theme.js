// فاتح أو غامق. قبل ما تختار الزائرة، يمشي الموقع على وضع جهازها.
(() => {
  const root = document.documentElement;
  try { const t = localStorage.getItem('shadharat:theme'); if (t === 'light' || t === 'dark') root.dataset.theme = t; } catch {}
  const sys = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : sys.matches;
  const name = () => document.querySelectorAll('[data-theme-flip]').forEach(b => {
    const t = dark() ? 'الوضع الفاتح' : 'الوضع الغامق', d = dark() ? 'M10 6.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7M10 1.500v2M10 16.500v2M1.500 10h2M16.500 10h2M4 4l1.400 1.400M14.600 14.600L16 16M4 16l1.400-1.400M14.600 5.400L16 4' : 'M16.500 12A7 7 0 0 1 8 3.500a7 7 0 1 0 8.500 8.500z';
    b.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg><span>${t}</span>`; b.setAttribute('aria-label', t); b.title = t;
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-theme-flip]')) return;
    root.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('shadharat:theme', root.dataset.theme); } catch {}
    name();
  });
  sys.addEventListener('change', name);
  addEventListener('storage', e => { if (e.key === 'shadharat:theme' && /^(light|dark)$/.test(e.newValue)) { root.dataset.theme = e.newValue; name(); } });
  document.addEventListener('DOMContentLoaded', name);
})();
