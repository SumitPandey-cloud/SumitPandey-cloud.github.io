// The line between two sides: it follows the cursor and rings like a string.
const $ = q => document.querySelector(q), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js');

function string(el, x) {            // el is shown to the right of the line
  const s = { ends: x, mid: x, v: 0, to: x, y: .5, ty: .5 };
  s.step = dt => {
    s.v += ((s.to - s.mid) * 95 - s.v * 7.5) * dt; s.mid += s.v * dt;
    s.ends += (s.to - s.ends) * (1 - Math.exp(-dt * 5.2)); s.y += (s.ty - s.y) * (1 - Math.exp(-dt * 7));
    const H = innerHeight, W = innerWidth, a = s.ends, m = a + (s.mid - a) * 1.5, y = H * (.15 + s.y * .7);
    el.style.clipPath = `path("M${a.toFixed(1)} 0C${a.toFixed(1)} ${(y * .45).toFixed(1)} ${m.toFixed(1)} ${(y * .6).toFixed(1)} ${m.toFixed(1)} ${y.toFixed(1)}C${m.toFixed(1)} ${(y + (H - y) * .4).toFixed(1)} ${a.toFixed(1)} ${(y + (H - y) * .55).toFixed(1)} ${a.toFixed(1)} ${H + 2}L${W + 2} ${H + 2}L${W + 2} 0Z")`;
  };
  return s;
}
const run = f => { let t = performance.now(); (function g(n) { const dt = Math.min((n - t) / 1000, .034); t = n; if (f(Math.max(dt, .001)) !== false) requestAnimationFrame(g); })(t); };
const internal = e => { const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null; const u = new URL(a.href); return u.origin === location.origin && u.pathname !== location.pathname ? a : null; };
const isCode = a => /code/.test(new URL(a.href).pathname);

const split = $('.split');
if (split && !calm) {
  const s = string($('.side.code'), innerWidth * 1.02); let used = -99, now = 0, leaving = null, door = null;
  const aim = e => { s.to = e.clientX; s.ty = e.clientY / innerHeight; used = now; };
  split.addEventListener('pointermove', e => { if (!leaving) { door = e.pointerType === 'mouse' ? e.target.closest('.doors a') : null; aim(e); } }, { passive: true });
  split.addEventListener('pointerdown', e => { if (!leaving) aim(e); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { used = -99; door = null; });
  document.addEventListener('focusin', e => { door = e.target.matches(':focus-visible') ? e.target.closest('.doors a') : null; });
  document.addEventListener('click', e => { const a = internal(e); if (a && !leaving) { e.preventDefault(); leaving = a; } });
  addEventListener('pageshow', e => { if (e.persisted) { leaving = null; used = -99; s.to = innerWidth / 2; } });
  run(dt => {
    now += dt; const W = innerWidth;
    if (leaving) { s.to = isCode(leaving) ? -W * .35 : W * 1.35; if (isCode(leaving) ? Math.max(s.ends, s.mid) < 0 : Math.min(s.ends, s.mid) > W) { location.href = leaving.href; leaving = { href: leaving.href, done: 1 }; } }
    else if (door) s.to = isCode(door) ? W * .13 : W * .87;
    else if (now - used > 4) { s.to = W * (.5 + Math.sin(now * .55) * (W < 740 ? .24 : .13)); s.ty = .5 + Math.sin(now * .8) * .3; }
    s.step(dt);
  });
}

if (!split) {
  // Changing sides from an inner page uses the same line
  const w = document.createElement('div'); w.className = 'wipe'; document.body.append(w); let going = false;
  document.addEventListener('click', e => {
    const a = internal(e); if (!a || calm || going) return; e.preventDefault(); going = true;
    w.style.cssText = `display:block;background:${isCode(a) ? '#1626d9' : '#fff'}`; const s = string(w, innerWidth * 1.05); s.to = -innerWidth * .4; s.ty = e.clientY ? e.clientY / innerHeight : .5;
    run(dt => { s.step(dt); if (Math.max(s.ends, s.mid) < -2) { location.href = a.href; return false; } });
  });
  addEventListener('pageshow', e => { if (e.persisted) { going = false; w.style.display = 'none'; } });

  // Drawings draw themselves when they come into view
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }), { threshold: .25 });
  document.querySelectorAll('.draw').forEach(d => io.observe(d));

  // One thread runs down the business page, joining everything up
  const host = $('[data-thread]');
  if (host) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.classList.add('thread'); svg.setAttribute('aria-hidden', 'true'); svg.append(p); host.prepend(svg); let len = 1, shown = 0, W = 0, H = 0;
    const lay = () => {
      W = host.clientWidth; H = host.scrollHeight; const pts = [[W * .97, 40]]; host.querySelectorAll('[data-knot]').forEach(k => { const r = k.getBoundingClientRect(), o = host.getBoundingClientRect(); pts.push([+k.dataset.knot * W, r.top - o.top + r.height / 2]); });
      let d = `M${pts[0]}`; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i], g = (e - b) * .55; d += `C${a} ${b + g} ${c} ${e - g} ${c} ${e}`; } p.setAttribute('d', d); len = p.getTotalLength(); p.style.strokeDasharray = len; if (calm) p.style.strokeDashoffset = 0;
    };
    lay(); new ResizeObserver(lay).observe(host); document.fonts?.ready.then(lay);
    if (!calm) run(() => { const to = Math.min(1, Math.max(.06, (innerHeight * .78 - host.getBoundingClientRect().top) / H)); shown += (to - shown) * .09; p.style.strokeDashoffset = len * (1 - shown); });
  }
}
