// Small and quiet: things settle in as you reach them, and the photo you tap grows into the next page.
document.documentElement.classList.add('js');
const seen = new IntersectionObserver(L => L.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
addEventListener('DOMContentLoaded', () => document.querySelectorAll('.in').forEach(e => seen.observe(e)));
const panel = url => { const f = url && new URL(url).pathname.split('/').pop(); return f && document.querySelector(`.panels a[href="${f}"]`); };
addEventListener('pageswap', e => { const a = e.viewTransition && panel(e.activation?.entry?.url); if (a) a.style.viewTransitionName = 'hero'; });
addEventListener('pagereveal', async e => {
  if (!e.viewTransition || !window.navigation?.activation?.from) return;
  const a = panel(navigation.activation.from.url); if (!a) return;
  a.style.viewTransitionName = 'hero'; await e.viewTransition.finished; a.style.viewTransitionName = '';
});
