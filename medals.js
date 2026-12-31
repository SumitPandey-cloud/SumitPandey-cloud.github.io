// My race medals, modelled in metal. Swipe to change, tap to spin.
import * as T from './three.module.min.js';
let box, hang, plates, kept; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let gl = null; const breathe = () => new Promise(f => setTimeout(f, 24));
export function mount(section) {
  if (kept) { if (kept !== section) section.replaceWith(kept); return; }
  kept = section; box = section.querySelector('.case'); hang = section.querySelector('.hang'); plates = [...section.querySelectorAll('.plates article')];
  try { gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return; /* the race details still show as text */ }
  start();
}

async function start() {
  const data = await (await fetch('medals.json')).json(); await breathe();
  gl.domElement.style.cssText = 'opacity:.01;will-change:opacity;transition:opacity .7s'; gl.domElement.setAttribute('aria-hidden', 'true');
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const world = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 60);

  // A photo studio for the metal to reflect: dark room, long softboxes, warm and cool edges
  const room = new T.Scene(); room.background = new T.Color('#0b0b0d');
  const lamp = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(-5, 4, 5, 3, 7, '#ffffff', 9); lamp(5.5, 1, 4, 1.2, 8, '#fff0dc', 8); lamp(0, 7, 1, 9, 3, '#ffffff', 6); lamp(-7, -1, -1, 2, 8, '#8fb4ff', 4); lamp(7, -2, -3, 3, 7, '#ffb27a', 4); lamp(0, -6, 4, 8, 1.4, '#ffffff', 1.8); lamp(-1.5, 3.4, 9, 9, 2.6, '#ffffff', 2.6); lamp(2, -1.2, 9, 5, .7, '#ffe6cc', 1.6);
  const pm = new T.PMREMGenerator(gl); world.environment = pm.fromScene(room, .025).texture; pm.dispose();
  const key = new T.DirectionalLight('#ffffff', 1.6); key.position.set(-3, 4, 5); world.add(key); const rim = new T.DirectionalLight('#ffd9b0', .8); rim.position.set(4, -1, 3); world.add(rim);

  // Fine grain, so the metal never looks like plastic
  const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (rep) t.repeat.set(...rep); return t; };
  const grain = tex(256, 256, (k, w, h) => { const d = k.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 190 + Math.random() * 65; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } k.putImageData(d, 0, 0); }, [5, 5]);
  const metal = (c, r, b = .6) => new T.MeshStandardMaterial({ color: c, metalness: 1, roughness: r * .82, roughnessMap: grain, bumpMap: grain, bumpScale: b * .12, envMapIntensity: 2.15 });
  const METAL = { pchm: { a: metal('#f2b32f', .38, 1.3) }, unity: { a: metal('#dd9466', .3), b: metal('#7a412a', .42, .9), c: metal('#a96440', .38) }, navi: { a: metal('#e3e6ea', .26), b: metal('#5d6167', .44, .9) } };
  const steel = metal('#cfd3d8', .3, .2);

  // Ribbons, woven and printed
  const weave = (k, w, h) => { k.globalAlpha = .1; for (let y = 0; y < h; y += 3) { k.fillStyle = y % 6 ? '#000' : '#fff'; k.fillRect(0, y, w, 1); } k.globalAlpha = 1; };
  const up = (k, s, x, y, px, c) => { k.save(); k.translate(x, y); k.rotate(Math.PI / 2); k.font = `800 ${px}px Inter, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = c; k.fillText(s, 0, 0); k.restore(); };
  await document.fonts.load('800 60px Inter').catch(() => {});
  const CLOTH = {
    pchm: tex(256, 1536, (k, w, h) => { const g = k.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#0b2f9e'); g.addColorStop(.5, '#1d55dc'); g.addColorStop(1, '#0b2f9e'); k.fillStyle = g; k.fillRect(0, 0, w, h); up(k, 'PCHM 2026', w / 2, 1080, 92, '#cfe0ff'); up(k, 'FINISHER', w / 2, 400, 92, '#cfe0ff'); weave(k, w, h); }),
    unity: tex(256, 1536, (k, w, h) => { k.fillStyle = '#f3f3ec'; k.fillRect(0, 0, w, h); k.strokeStyle = '#b5dc9a'; k.lineWidth = 9; for (const y of [120, 900, 1330]) for (let r = 24; r < 230; r += 26) { k.beginPath(); k.arc(y % 200 ? 40 : 210, y, r, 0, 7); k.stroke(); } k.fillStyle = '#f0642f'; for (const y of [250, 1000]) { k.beginPath(); k.moveTo(28, y - 210); k.lineTo(228, y - 210); k.lineTo(228, y + 210); k.lineTo(128, y + 170); k.lineTo(28, y + 210); k.fill(); up(k, 'FINISHER', w / 2, y - 12, 74, '#fff'); } weave(k, w, h); }),
    navi: tex(256, 1536, (k, w, h) => { k.fillStyle = '#12b04c'; k.fillRect(0, 0, w, h); k.fillStyle = '#c9e22b'; for (const y of [60, 820]) { k.beginPath(); k.moveTo(0, y + 260); k.lineTo(90, y); k.lineTo(170, y); k.lineTo(0, y + 480); k.fill(); } k.fillStyle = '#0a6e35'; for (const y of [420, 1180]) { k.beginPath(); k.moveTo(256, y); k.lineTo(190, y + 260); k.lineTo(256, y + 330); k.fill(); }
      up(k, '10 KM', w / 2 + 14, 300, 104, '#fff'); up(k, '10 KM', w / 2 + 14, 1070, 104, '#fff'); k.strokeStyle = '#0b2b18'; k.lineCap = 'round'; for (const [x, y, s] of [[90, 700, 1], [165, 750, .8], [100, 1440, 1]]) { k.lineWidth = 8 * s; k.beginPath(); k.moveTo(x, y); k.lineTo(x + 6 * s, y - 80 * s); k.stroke(); for (let a = -2.9; a < .1; a += .47) { k.beginPath(); k.moveTo(x + 6 * s, y - 80 * s); k.quadraticCurveTo(x + 6 * s + Math.cos(a) * 34 * s, y - 80 * s + Math.sin(a) * 40 * s, x + 6 * s + Math.cos(a) * 58 * s, y - 80 * s + Math.sin(a) * 26 * s + 8 * s); k.stroke(); } } weave(k, w, h); }) };
  for (const t of Object.values(CLOTH)) t.colorSpace = T.SRGBColorSpace;
  const SHAPE = { pchm: { top: 1.1, w: .74, v: .1, clip: true, k: .8 }, unity: { top: 1.37, w: .7, v: .1, clip: true, k: 1 }, navi: { top: 1.36, w: .72, v: 1.15, k: 1 } }, LEN = 7, ROWS = 44;

  function build(id) {
    const g = new T.Group(), body = new T.Group(), rear = new T.Group(), S = SHAPE[id]; g.add(body); body.add(rear); rear.rotation.y = Math.PI;
    for (const l of data[id]) {
      const shapes = l.p.map(p => { const v = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new T.Vector2(r[i], r[i + 1])); return o; }; const s = new T.Shape(v(p[0])); s.holes = p.slice(1).map(h => new T.Path(v(h))); return s; });
      const geo = new T.ExtrudeGeometry(shapes, { depth: Math.max(.004, l.h - l.b * 2), bevelEnabled: true, bevelThickness: l.b, bevelSize: l.b, bevelOffset: -l.b, bevelSegments: 3, curveSegments: 1 });
      const m = new T.Mesh(geo, METAL[id][l.m]); m.position.z = l.z + l.b - .05; (l.back ? rear : body).add(m);
    }
    const cloth = new T.MeshStandardMaterial({ map: CLOTH[id], roughness: .62, side: T.DoubleSide, envMapIntensity: .75 }), straps = [];
    for (const side of [-1, 1]) { const geo = new T.PlaneGeometry(1, 1, 8, ROWS), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 1.9 + (side > 0 ? .42 : 0)); const m = new T.Mesh(geo, cloth); m.frustumCulled = false; g.add(m); straps.push([m, side]); }
    let clip = null; if (S.clip) { clip = new T.Mesh(new T.BoxGeometry(S.w + .05, .52, .1), steel); g.add(clip); }
    g.scale.setScalar(S.k); return { id, g, body, straps, clip, S, yaw: 0, spin: 0, x: 0, v: 0, tilt: 0, tv: 0 };
  }
  // The ribbon follows the medal: fully turned at the bottom, straight at the top
  function drape(m, yaw, now) {
    const S = m.S, half = S.w / 2;
    for (const [mesh, side] of m.straps) {
      const p = mesh.geometry.attributes.position, cols = 9;
      for (let r = 0; r <= ROWS; r++) { // r=0 is the top edge
        const t = 1 - r / ROWS, y = S.top - .14 + t * LEN, free = clamp((t * LEN - (S.clip ? .75 : .15)) / 2.6, 0, 1), a = yaw * (1 - free) ** 2, open = S.v * (S.clip ? free * free * 1.4 : Math.min(1, t * 1.25));
        const cx = side * open * (S.clip ? 1 : 1.5) + (S.clip ? 0 : side * .02), gap = side * (.022 + .05 * free) + (S.clip ? 0 : side * .06 * t), ripple = Math.sin(t * 9 + now * .9 + side) * .035 * free * (calm ? 0 : 1);
        const lean = S.clip ? side * free * .02 : -side * Math.min(.17, t * 1.4), cs = Math.cos(a), sn = Math.sin(a);
        for (let c = 0; c < cols; c++) { const q = c / 8 * 2 - 1, u = q * half, z = gap + ripple + (1 - q * q) * .03 * side; p.setXYZ(r * cols + c, cx + u * cs + z * sn, y - u * lean, z * cs - u * sn - .01); }
      }
      p.needsUpdate = true; mesh.geometry.computeVertexNormals();
    }
    if (m.clip) { m.clip.position.set(0, S.top + .34, 0); m.clip.rotation.y = yaw; }
  }

  const list = []; for (const p of plates) { const m = build(p.dataset.medal); list.push(m); world.add(m.g); await breathe(); } // a little at a time, so nothing stutters
  document.documentElement.classList.add('metal'); box.append(gl.domElement);
  let at = 0, W = 1, H = 1, gapX = 6, drag = 0, held = null, mx = 0, my = 0, tx = 0, ty = 0, seen = false, base = 0, cur = 0, last = 0;
  function size() { const r = box.getBoundingClientRect(); W = r.width; H = r.height; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(W, H, false); cam.aspect = W / H; const need = Math.max(6, 3.7 / cam.aspect); cam.position.set(0, 0, need / 2 / Math.tan(13 * Math.PI / 180)); base = need * .1; cam.updateProjectionMatrix(); gapX = need * cam.aspect * .5 + 3; }
  size(); new ResizeObserver(size).observe(box);
  function show() { plates.forEach((p, i) => { p.classList.toggle('on', i === at); p.setAttribute('aria-hidden', i !== at); }); hang.style.setProperty('--metal', getComputedStyle(plates[at]).getPropertyValue('--metal')); }
  const go = d => { at = (at + d + list.length) % list.length; dir = d; const m = list[at]; m.spin = m.yaw = 0; show(); }; let dir = 1; show();
  hang.querySelectorAll('.turn button').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));
  const spin = () => { list[at].spin += Math.PI * (tx < 0 ? -1 : 1); };
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Enter' || e.key === ' ') spin(); else return; e.preventDefault(); });
  box.addEventListener('pointerdown', e => { if (e.button) return; held = { x: e.clientX, y: e.clientY, t: performance.now() }; try { box.setPointerCapture(e.pointerId); } catch { /* fine */ } });
  box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); tx = (e.clientX - r.left) / W * 2 - 1; ty = (e.clientY - r.top) / H * 2 - 1; if (held) drag = e.clientX - held.x; });
  const drop = e => { if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y, ms = performance.now() - held.t; held = null; drag = 0; if (e.type === 'pointercancel') return; if (Math.abs(dx) > Math.min(110, W * .16) || (Math.abs(dx) > 28 && Math.abs(dx) / ms > .35)) go(dx < 0 ? 1 : -1); else if (Math.hypot(dx, dy) < 8) spin(); };
  box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop); box.addEventListener('pointerleave', () => { if (!held) tx = ty = 0; });

  const clock = new T.Clock(); let now = 0, warm = 0, going = false; const frames = () => { if (!going) { going = true; clock.getDelta(); tick(); } };
  // Draw every part once, tiny and unseen, a piece at a time, so the first real look is instant
  if (gl.compileAsync) await gl.compileAsync(world, cam);
  { const parts = []; world.traverse(o => { if (o.isMesh) { parts.push(o); o.visible = false; } }); const tiny = new T.WebGLRenderTarget(8, 8); for (const o of parts) { o.visible = true; gl.setRenderTarget(tiny); gl.render(world, cam); gl.setRenderTarget(null); gl.setScissorTest(true); gl.setScissor(0, 0, 2, 2); gl.render(world, cam); gl.setScissorTest(false); o.visible = false; await breathe(); } for (const o of parts) o.visible = true; tiny.dispose(); }
  warm = 8; frames(); // a few full frames while nobody is looking

  function tick() {
    if (!seen && !(warm-- > 0)) { going = false; return; } requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), .04); now += dt; const k = 1 - Math.exp(-dt * 6); mx = mix(mx, tx, k); my = mix(my, ty, k);
    // slide the shortest way round, so the last medal leads back to the first
    const n = list.length; let d = ((at - cur) % n + n) % n; if (d > n / 2) d -= n; if (dir > 0 && d < -.6 && Math.abs(d) >= n / 2) d += n; const step = calm ? d : d * (1 - Math.exp(-dt * 5.2)); cur = ((cur + step) % n + n) % n;
    const speed = step / Math.max(dt, .001), pull = drag / W * 1.1;
    list.forEach((m, i) => {
      let o = i - cur; o = ((o + n / 2) % n + n) % n - n / 2; o += pull; m.g.visible = Math.abs(o) < .98; if (!m.g.visible) { m.tilt = m.tv = 0; return; }
      // hangs from above and swings like a real weight
      const want = clamp(-speed * .05 - (held ? drag / W * .55 : 0), -.42, .42); m.tv += ((want - m.tilt) * 42 - m.tv * 4.2) * dt; m.tilt += m.tv * dt; if (calm) m.tilt = 0;
      m.yaw = mix(m.yaw, m.spin, 1 - Math.exp(-dt * 3.1)); const near = Math.abs(o) < .5 ? 1 : 0, yaw = m.yaw + mx * .5 * near + (calm ? 0 : Math.sin(now * .7 + i) * .16) + clamp(-o * 1.1, -.9, .9), piv = 5.2;
      m.g.position.set(o * gapX + Math.sin(m.tilt) * piv, base + piv - Math.cos(m.tilt) * piv, 0); m.g.rotation.z = m.tilt; m.body.rotation.set(my * .12 * near, yaw, 0); drape(m, yaw, now);
    });
    gl.render(world, cam);
  }
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { frames(); gl.domElement.style.opacity = 1; if (!last) { last = 1; if (!calm) list[at].yaw = -Math.PI * 2; } } }, { rootMargin: '10%' }).observe(box);
}
