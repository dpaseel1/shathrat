// فاتح أو غامق. قبل ما تختار الزائرة، يمشي الموقع على وضع جهازها.
(() => {
  const root = document.documentElement, sys = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => root.dataset.theme ? root.dataset.theme === 'dark' : sys.matches;
  const name = () => document.querySelectorAll('[data-theme-flip]').forEach(b => { b.textContent = dark() ? 'الوضع الفاتح' : 'الوضع الغامق'; });
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-theme-flip]')) return;
    root.dataset.theme = dark() ? 'light' : 'dark';
    try { localStorage.setItem('shadharat:theme', root.dataset.theme); } catch {}
    name();
  });
  sys.addEventListener('change', name);
  addEventListener('storage', e => { if (e.key === 'shadharat:theme' && /^(light|dark)$/.test(e.newValue)) { root.dataset.theme = e.newValue; name(); } });
  name();
})();
