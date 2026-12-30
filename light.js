// 26,000 points of light that rebuild themselves into each section's shape.
import * as T from './three.module.min.js';
const $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, COUNT = 26000;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const LOOK = { // main colour, accent colour, kind (1 rainbow wave, 2 spinning rotors), spin speed
  name: ['#f5f5f7', '#ffffff', 0, 0], drone: ['#dfe6f2', '#ffb52e', 2, .16], helmet: ['#ffb21a', '#5c6068', 0, .28], mail: ['#5a9bff', '#ff4438', 0, 0],
  wave: ['#ffffff', '#ffffff', 1, 0], globe: ['#d5f1f3', '#ffb52e', 0, 0], helix: ['#e9eef2', '#2fd0c2', 0, .35], dust: ['#8d93a0', '#8d93a0', 0, .02] };
const canvas = document.createElement('canvas'); canvas.id = 'light'; canvas.setAttribute('aria-hidden', 'true');
let gl = null;
try { gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { /* the page still works as text */ }
if (gl) run();

async function run() {
  document.body.prepend(canvas); root.classList.add('lit');
  const world = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 60); cam.position.z = 12; gl.setClearColor(0x000000);
  const small = Math.min(innerWidth, innerHeight) < 600; let W, H, hw, hh, wide, level = 0;
  const cache = {}, seed = new Float32Array(COUNT * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();

  function fromBin(buf) { const p = new Int16Array(buf, 0, COUNT * 3), n = new Int8Array(buf, COUNT * 6, COUNT * 4), pos = new Float32Array(COUNT * 3); for (let i = 0; i < p.length; i++) pos[i] = p[i] / 7000; return pack(pos, n); }
  const pack = (pos, n) => ({ p: new T.BufferAttribute(pos, 3), n: new T.BufferAttribute(n, 4) });
  function dust() {
    const pos = new Float32Array(COUNT * 3), n = new Int8Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) { const r = 5 + Math.random() * 9, a = Math.random() * 6.283, y = (Math.random() - .5) * 15; pos.set([Math.cos(a) * r, y, Math.sin(a) * r * .7 - 1], i * 3); n.set([0, 0, 127, 0], i * 4); }
    return pack(pos, n);
  }
  function word() { // your name, drawn to a canvas and turned into points that fit the screen
    const c = document.createElement('canvas'), k = c.getContext('2d', { willReadFrequently: true }), lines = wide ? ['Sumit Pandey'] : ['Sumit', 'Pandey'];
    c.width = 1800; c.height = wide ? 420 : 1000; let px = 400; const font = () => { k.font = `700 ${px}px Inter, sans-serif`; try { k.letterSpacing = `${-px * .045}px`; } catch { /* optional */ } };
    font(); const w = Math.max(...lines.map(l => k.measureText(l).width)); px *= 1740 / w; font(); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#fff';
    const step = px * .95; lines.forEach((l, i) => k.fillText(l, 900, c.height / 2 + (i - (lines.length - 1) / 2) * step));
    const d = k.getImageData(0, 0, c.width, c.height).data, spots = []; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 128) spots.push(x, y);
    const pos = new Float32Array(COUNT * 3), n = new Int8Array(COUNT * 4), size = 2 * hw * (wide ? .8 : .86) / c.width;
    for (let i = 0; i < COUNT; i++) { const s = Math.floor(Math.random() * spots.length / 2) * 2; pos.set([(spots[s] + Math.random() * 2 - c.width / 2) * size, -(spots[s + 1] + Math.random() * 2 - c.height / 2) * size, (Math.random() - .5) * .16], i * 3); n.set([0, 0, 127, 0], i * 4); }
    return pack(pos, n);
  }
  async function load(id) {
    if (cache[id]) return cache[id];
    if (id === 'dust') return cache[id] = dust();
    if (id === 'name') { await document.fonts.load('700 100px Inter').catch(() => {}); return cache[id] = word(); }
    const r = await fetch(id + '.bin'); if (!r.ok) throw new Error(id); return cache[id] = fromBin(await r.arrayBuffer());
  }

  const u = { T: { value: 0 }, mixed: { value: 0 }, MA: { value: new T.Matrix4() }, MB: { value: new T.Matrix4() }, RA: { value: new T.Matrix3() }, RB: { value: new T.Matrix3() }, KA: { value: 0 }, KB: { value: 0 },
    a0: { value: new T.Color() }, a1: { value: new T.Color() }, b0: { value: new T.Color() }, b1: { value: new T.Color() }, size: { value: 1 }, mouse: { value: new T.Vector3(99, 99, 0) }, push: { value: 0 }, burst: { value: 1 }, dimA: { value: 1 }, dimB: { value: 1 }, scan: { value: 9 } };
  const geo = new T.BufferGeometry(); geo.setAttribute('seed', new T.BufferAttribute(seed, 4));
  const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: `
    attribute vec3 pA,pB; attribute vec4 nA,nB,seed; varying vec3 col; varying float al;
    uniform float T,mixed,KA,KB,size,push,burst,dimA,dimB,scan; uniform mat4 MA,MB; uniform mat3 RA,RB; uniform vec3 a0,a1,b0,b1,mouse;
    vec3 swirl(vec3 p){return vec3(sin(p.y*1.3+T*.35)+cos(p.z*1.7-T*.2),sin(p.z*1.1-T*.3)+cos(p.x*1.5+T*.25),sin(p.x*1.2+T*.28)+cos(p.y*1.6-T*.22));}
    vec3 rainbow(float t){return clamp(.6+.55*cos(6.2832*(vec3(.62,.30,-.02)+t*vec3(.86,.9,.8))),0.,1.);}
    void one(vec3 p,vec4 n,float K,mat4 M,mat3 R,vec3 c0,vec3 c1,float dim,out vec3 w,out vec4 c){
      float f=floor(n.w+.5); vec3 nn=n.xyz/127.;
      if(K>1.5&&f==2.){vec2 h=vec2(sign(p.x)*1.51,sign(p.z)*1.55),d=p.xz-h;float s=sign(p.x*p.z)*T*9.+seed.x*.55,cs=cos(s),sn=sin(s);p.xz=h+mat2(cs,sn,-sn,cs)*d;}
      if(K>.5&&K<1.5){p.y*=.3+.7*abs(sin(T*1.5+p.x*1.35)*cos(T*.9-p.x*.6))+.12;}
      w=(M*vec4(p,1.)).xyz; vec3 N=normalize(R*nn+vec3(1e-4));
      float lit=.42+1.05*max(dot(N,normalize(vec3(-.45,.75,.6))),0.)+.35*pow(1.-abs(N.z),3.), face=smoothstep(-.15,.2,N.z);
      vec3 base=f==1.?c1:(f==3.?vec3(1.):c0); if(f==1.||f==3.)lit=max(lit,.85); if(K>.5&&K<1.5)base=rainbow((p.x+4.2)/8.4)*1.25;
      c=vec4(base*lit,mix(.1,1.,face)*dim);}
    void main(){
      vec3 A,B;vec4 ca,cb; one(pA,nA,KA,MA,RA,a0,a1,dimA,A,ca); one(pB,nB,KB,MB,RB,b0,b1,dimB,B,cb);
      float t=smoothstep(0.,1.,clamp(mixed*1.55-seed.x*.55,0.,1.)),fly=sin(t*3.14159);
      vec3 p=mix(A,B,t); vec4 c=mix(ca,cb,t);
      p+=swirl(p*.55+seed.yzw*1.4)*fly*(.35+seed.y*1.15); p.z+=fly*(seed.z-.3)*3.;
      p+=swirl(p*1.7+seed.yzw*6.)*.008;
      vec3 o=normalize(seed.yzw-.5)*(3.+seed.x*11.); float e=burst*burst*(3.-2.*burst); p=mix(p,p*.25+o,e*(.55+.45*seed.w));
      vec2 d=p.xy-mouse.xy; float r=length(d),k=push*exp(-r*r*1.7); p.xy+=normalize(d+1e-4)*k*(.55+seed.y*.7); p.z+=k*(seed.z*2.6-.5);
      float line=exp(-pow((p.y-scan)*9.,2.)); c.rgb+=line*.55*c.a; c.rgb+=k*.25;
      col=c.rgb; al=c.a*(1.-e*.45);
      vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=size*(.72+seed.w*.62)*(1.+line*.35+fly*.25)*12./-v.z;
    }`, fragmentShader: `varying vec3 col;varying float al;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;float a=al*smoothstep(.5,.28,r);gl_FragColor=vec4(col*a,a);
    #include <colorspace_fragment>
    }`, transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const cloud = new T.Points(geo, mat); cloud.frustumCulled = false; geo.setDrawRange(0, small ? 17000 : COUNT);
  // a soft bloom: the same points again, large and very faint
  const haze = mat.clone(); haze.uniforms = { ...u, size: { value: 8 } }; haze.blending = T.AdditiveBlending;
  haze.fragmentShader = `varying vec3 col;varying float al;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=pow(1.-r,2.4)*al*.022;gl_FragColor=vec4(col*a,a);
    #include <colorspace_fragment>
    }`; haze.blendSrc = T.OneFactor; haze.blending = T.CustomBlending; haze.blendDst = T.OneFactor;
  const few = new T.BufferGeometry(); few.setDrawRange(0, 4500); few.setAttribute('seed', geo.getAttribute('seed'));
  const glow = new T.Points(few, haze); glow.frustumCulled = false; if (!small) world.add(glow);

  // Each section says which shape it wants and where
  const stops = $$('[data-shape]').map(el => ({ el, id: el.dataset.shape, x: +(el.dataset.x ?? 0), y: +(el.dataset.y ?? 0), s: +(el.dataset.s ?? 1), rx: +(el.dataset.rx ?? 0), ry: +(el.dataset.ry ?? 0), dim: +(el.dataset.dim ?? 1), top: 0, h: 1 }));
  function size() {
    const was = wide; W = innerWidth; H = innerHeight; wide = W > H * .95; hh = Math.tan(16 * Math.PI / 180) * 12; hw = hh * W / H;
    const dpr = Math.min(devicePixelRatio, small ? 2 : 1.75) * [1, 1, .8, .65][level]; gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    u.size.value = dpr * clamp(H / 400, 1.65, 2.8) * (small ? .85 : 1); if (glow) glow.material.uniforms.size.value = u.size.value * 6.5;
    if (cache.name && stops.some(s => s.id === 'name')) { cache.name = word(); shown = ''; }
    for (const s of stops) { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; }
  }
  let shown = '', lastW = innerWidth; size();
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(innerHeight - H) > 160) { lastW = innerWidth; size(); } });
  new ResizeObserver(() => { for (const s of stops) { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; } }).observe(document.body);
  const e = new T.Euler(), m4 = new T.Matrix4();
  function place(s, M, R, now) {
    const L = LOOK[s.id], isName = s.id === 'name', flat = s.id === 'dust' || isName, k = flat ? 1 : s.s * (wide ? Math.min(1, hw / 4.6) : (s.id === 'wave' ? hw / 4.5 : Math.min(1, hw / 2.35) * .72));
    const sway = calm ? 0 : 1; e.set(s.rx + ptr.y * (isName ? -.1 : -.16) + Math.sin(now * .5) * .03 * sway, s.ry + ptr.x * (isName ? .13 : .3) + (L[3] >= .1 ? now * L[3] * sway : Math.sin(now * .35) * (isName ? .04 : s.id === 'globe' ? .4 : .16) * sway), 0);
    M.makeRotationFromEuler(e); R.setFromMatrix4(M); M.scale(new T.Vector3(k, k, k)); const lift = Math.sin(now * .8) * (flat ? 0 : .07) * sway;
    M.setPosition(wide ? s.x * hw : 0, (wide ? s.y * hh : (flat ? s.y * hh : hh * (s.el.dataset.my ?? .42))) + lift, 0);
  }
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 99, py: 99, on: 0 };
  addEventListener('pointermove', ev => { ptr.tx = ev.clientX / W * 2 - 1; ptr.ty = 1 - ev.clientY / H * 2; ptr.px = ptr.tx * hw; ptr.py = ptr.ty * hh; ptr.on = 1; }, { passive: true });
  addEventListener('pointerdown', ev => { ptr.px = (ev.clientX / W * 2 - 1) * hw; ptr.py = (1 - ev.clientY / H * 2) * hh; u.mouse.value.set(ptr.px, ptr.py, 0); ptr.on = 1.7; }, { passive: true });
  addEventListener('pointerup', ev => { if (ev.pointerType !== 'mouse') ptr.on = 0; else ptr.on = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.on = 0; });

  // Leaving a page: the light scatters, then the next page gathers it again
  let leaving = false;
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]'); if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || calm) return;
    const to = new URL(a.href); if (to.origin !== location.origin || to.pathname === location.pathname) return;
    ev.preventDefault(); leaving = true; root.classList.add('leaving'); setTimeout(() => { location.href = a.href; }, 620);
  });
  addEventListener('pageshow', ev => { if (ev.persisted) { leaving = false; root.classList.remove('leaving'); } });

  const setAB = (a, b) => { const key = a.id + '|' + b.id; if (key === shown) return; shown = key; const A = cache[a.id], B = cache[b.id]; geo.setAttribute('pA', A.p); geo.setAttribute('nA', A.n); geo.setAttribute('pB', B.p); geo.setAttribute('nB', B.n); for (const n of ['pA', 'nA', 'pB', 'nB']) few.setAttribute(n, geo.getAttribute(n)); };
  await load('dust'); await load(stops[0]?.id || 'dust').catch(() => {});
  if (stops.length) for (const s of stops) load(s.id).catch(() => { s.id = 'dust'; });
  world.add(cloud); root.classList.add('ready');
  // If the device can't keep up, quietly lower the quality instead of stuttering
  let spent = 0, frames = 0;
  function ease(raw) {
    if (document.hidden || raw > .4) { spent = frames = 0; return; }
    spent += raw; if (++frames < 30) return;
    if (spent / frames > .0225 && level < 3) { level++; glow.visible = false; if (level > 1) size(); geo.setDrawRange(0, [0, small ? 15000 : 22000, small ? 12000 : 17000, small ? 9000 : 12000][level]); if (level > 1) u.size.value *= 1.18; }
    spent = frames = 0;
  }
  const clock = new T.Clock(); let now = 0, y = scrollY;
  function tick() {
    const raw = clock.getDelta(), dt = Math.min(raw, .05); ease(raw); now += dt; const k = 1 - Math.exp(-dt * 5); y = calm ? scrollY : mix(y, scrollY, 1 - Math.exp(-dt * 9));
    ptr.x = mix(ptr.x, ptr.tx, k); ptr.y = mix(ptr.y, ptr.ty, k); u.mouse.value.x = mix(u.mouse.value.x, ptr.px, 1 - Math.exp(-dt * 14)); u.mouse.value.y = mix(u.mouse.value.y, ptr.py, 1 - Math.exp(-dt * 14)); u.push.value = calm ? 0 : mix(u.push.value, ptr.on, k);
    const mid = y + H / 2; let i = 0; while (i < stops.length - 1 && mid > stops[i + 1].top) i++;
    const a = stops[i], b = stops[Math.min(i + 1, stops.length - 1)];
    // hold each shape while its section is on screen, change over near the boundary
    const span = Math.min(H * .62, a.h * .5), t = a === b ? 0 : clamp((mid - (a.top + a.h - span)) / span);
    const A = cache[a.id] ? a : { ...a, id: 'dust' }, B = cache[b.id] ? b : { ...b, id: 'dust' }; setAB(A, B); u.mixed.value = calm ? Math.round(t) : t;
    place(A, u.MA.value, u.RA.value, now); place(B, u.MB.value, u.RB.value, now);
    const LA = LOOK[A.id], LB = LOOK[B.id]; u.a0.value.set(LA[0]); u.a1.value.set(LA[1]); u.b0.value.set(LB[0]); u.b1.value.set(LB[1]); u.KA.value = LA[2]; u.KB.value = LB[2]; const dm = q => q.dim * (!wide && q.el.dataset.mdim ? +q.el.dataset.mdim : 1); u.dimA.value = A.id === 'dust' ? .34 : dm(a); u.dimB.value = B.id === 'dust' ? .34 : dm(b);
    u.T.value = calm ? 0 : now; u.scan.value = calm ? 99 : hh * 1.5 - (now * .75 % (hh * 3.6)); u.burst.value = calm ? 0 : leaving ? Math.min(1, u.burst.value + dt * 1.9) : Math.max(0, u.burst.value - dt * .52);
    gl.render(world, cam); requestAnimationFrame(tick);
  }
  u.burst.value = calm ? 0 : 1; tick();
}
// Text rises in once, as you reach it
if (!calm && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .18 });
  root.classList.add('reveal'); $$('.rise').forEach(x => io.observe(x));
}
