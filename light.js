// 26,000 points of light that rebuild themselves into each section's shape.
import * as T from './three.module.min.js';
const $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, COUNT = 26000;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const LOOK = { // main colour, accent colour, kind (1 rainbow wave, 2 spinning rotors), spin speed
  name: ['#f5f5f7', '#ffffff', 0, 0], drone: ['#dfe6f2', '#ffb52e', 2, .16], helmet: ['#ffb21a', '#5c6068', 0, .28], mail: ['#5a9bff', '#ff4438', 0, 0],
  wave: ['#ffffff', '#ffffff', 1, 0], globe: ['#d5f1f3', '#ffb52e', 0, 0], helix: ['#e9eef2', '#2fd0c2', 0, .35], dust: ['#8d93a0', '#8d93a0', 0, .02], runner: ['#fff1e4', '#ff7a3c', 0, 0], link: ['#eef3ff', '#5b8cff', 0, 0], diya: ['#e08a52', '#ffb52e', 3, 0], spark: ['#ffffff', '#ff9d3c', 0, .12], reach: ['#dfe8fb', '#6f9dff', 0, 0],
  ujjain: ['#ffc188', '#fff0b0', 0, 0], pune: ['#ffd3bd', '#ff9a5c', 0, 0], mumbai: ['#e6eeff', '#4aa8ff', 0, 0], patna: ['#ffe3b8', '#7fd4ff', 0, .12], panna: ['#b9ffe2', '#ffffff', 0, .3], nagar: ['#f6e8d2', '#ff8d78', 0, 0] };
const canvas = document.createElement('canvas'); canvas.id = 'light'; canvas.setAttribute('aria-hidden', 'true');
let gl = null;
try { gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { /* the page still works as text */ }
let onArrive = () => {}; // filled in once the light is running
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
      if(K>1.5&&K<2.5&&f==2.){vec2 h=vec2(sign(p.x)*1.51,sign(p.z)*1.55),d=p.xz-h;float s=sign(p.x*p.z)*T*9.+seed.x*.55,cs=cos(s),sn=sin(s);p.xz=h+mat2(cs,sn,-sn,cs)*d;}
      if(K>.5&&K<1.5){p.y*=.3+.7*abs(sin(T*1.5+p.x*1.35)*cos(T*.9-p.x*.6))+.12;}
      if(K>2.5&&f!=0.&&p.y>-1.5){float h=clamp((p.y+.75)/3.35,0.,1.);p.x+=(sin(T*2.1+p.y*1.5)*.13+sin(T*5.3+p.y*3.)*.04)*h;p.y+=sin(T*3.7)*.07*h;}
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
  const read = () => $$('[data-shape]').map(el => ({ el, my: el.dataset.my, md: el.dataset.mdim, id: el.dataset.shape, x: +(el.dataset.x ?? 0), y: +(el.dataset.y ?? 0), s: +(el.dataset.s ?? 1), rx: +(el.dataset.rx ?? 0), ry: +(el.dataset.ry ?? 0), dim: +(el.dataset.dim ?? 1), top: 0, h: 1 }));
  let stops = read();
  const measure = () => { for (const s of stops) { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; } };
  function size() {
    const was = wide; W = innerWidth; H = innerHeight; wide = W > H * .95; hh = Math.tan(16 * Math.PI / 180) * 12; hw = hh * W / H;
    const dpr = Math.min(devicePixelRatio, small ? 2 : 1.75) * [1, 1, .8, .65][level]; gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    u.size.value = dpr * clamp(H / 400, 1.65, 2.8) * (small ? .85 : 1); if (glow) glow.material.uniforms.size.value = u.size.value * 6.5;
    if (cache.name) { cache.name = word(); shown = ''; }
    measure();
  }
  // Atmosphere: a soft pool of coloured light behind each shape, and slow drifting dust in front and behind
  const TINT = { name: '#5b6cff', drone: '#4d7dff', helmet: '#ff9d1a', mail: '#2f6bff', wave: '#b548ff', globe: '#1fb7b0', helix: '#12b3a4', dust: '#3a4a86', runner: '#ff5a1f', link: '#2f5fff', diya: '#ff8a14', spark: '#8a5bff', reach: '#1d4fd8', ujjain: '#ff7a14', pune: '#d8452b', mumbai: '#2468e0', patna: '#c98a1c', panna: '#0fae6c', nagar: '#b5493a' };
  const air = { c: { value: new T.Color() }, at: { value: new T.Vector2() }, asp: { value: 1 }, k: { value: 0 }, T: u.T };
  const pool = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: air, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform vec3 c;uniform vec2 at;uniform float asp,k;float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 d=(v-at)*vec2(asp,1.);float r=length(d*vec2(.8,1.));float g=exp(-r*r*1.7)*.072+exp(-r*r*7.)*.05;vec3 o=c*g*k+(n(gl_FragCoord.xy)-.5)*.006;gl_FragColor=vec4(max(o,0.),1.);
    #include <colorspace_fragment>
    }` })); pool.frustumCulled = false; pool.renderOrder = -2; world.add(pool);
  const MOTES = small ? 260 : 620, mp = new Float32Array(MOTES * 3), ms = new Float32Array(MOTES); for (let i = 0; i < MOTES; i++) { mp.set([(Math.random() - .5) * 26, (Math.random() - .5) * 16, (Math.random() - .5) * 14 + 1], i * 3); ms[i] = Math.random(); }
  const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3)); mg.setAttribute('s', new T.BufferAttribute(ms, 1));
  let lamps = !!document.querySelector('[data-shape=diya]'); // on the travel page the dust becomes floating lamps
  const mu = { T: u.T, y: { value: 0 }, m: { value: new T.Vector2() }, d: { value: 1 }, c: air.c };
  const motes = new T.Points(mg, new T.ShaderMaterial({ uniforms: mu, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float s;uniform float T,y,d;uniform vec2 m;varying float a;void main(){vec3 p=position;float z=(p.z+8.)/16.;p.x+=sin(T*.12+s*40.)*.5+m.x*z*.5;p.y=mod(p.y+T*(.05+s*.09)+y*(.6+z*2.4)+8.,16.)-8.;p.y+=m.y*z*.3;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=d*(1.1+s*2.2)*12./-v.z;a=(.18+.5*s)*(.55+.45*sin(T*(.5+s)+s*50.));}`,
    fragmentShader: `uniform vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(mix(vec3(1.),c,.45),a*(1.-r)*.6);
    #include <colorspace_fragment>
    }` })); motes.frustumCulled = false; motes.renderOrder = -1; world.add(motes);
  const ta = new T.Color(), tb = new T.Color(), spot = new T.Vector3(), spotB = new T.Vector3();
  let shown = '', lastW = innerWidth; size();
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(innerHeight - H) > 160) { lastW = innerWidth; size(); } });
  new ResizeObserver(measure).observe(document.body);
  const e = new T.Euler(), m4 = new T.Matrix4();
  function place(s, M, R, now) {
    const L = LOOK[s.id], isName = s.id === 'name', flat = s.id === 'dust' || isName, k = flat ? 1 : s.s * (wide ? Math.min(1, hw / 4.6) : (s.id === 'wave' ? hw / 4.5 : Math.min(1, hw / 2.35) * .72));
    const sway = calm ? 0 : 1; e.set(s.rx + ptr.y * (isName ? -.1 : -.16) + Math.sin(now * .5) * .03 * sway, s.ry + ptr.x * (isName ? .13 : .3) + (L[3] >= .1 ? now * L[3] * sway : Math.sin(now * .35) * (isName ? .04 : (s.id === 'globe' || s.id === 'reach') ? .4 : .16) * sway), 0);
    M.makeRotationFromEuler(e); R.setFromMatrix4(M); M.scale(new T.Vector3(k, k, k)); const lift = Math.sin(now * .8) * (flat ? 0 : .07) * sway;
    M.setPosition(wide ? s.x * hw : 0, (wide ? s.y * hh : (flat ? s.y * hh : hh * (s.my ?? .42))) + lift, 0);
  }
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 99, py: 99, on: 0 };
  addEventListener('pointermove', ev => { ptr.tx = ev.clientX / W * 2 - 1; ptr.ty = 1 - ev.clientY / H * 2; ptr.px = ptr.tx * hw; ptr.py = ptr.ty * hh; ptr.on = 1; }, { passive: true });
  addEventListener('pointerdown', ev => { ptr.px = (ev.clientX / W * 2 - 1) * hw; ptr.py = (1 - ev.clientY / H * 2) * hh; u.mouse.value.set(ptr.px, ptr.py, 0); ptr.on = 1.7; }, { passive: true });
  addEventListener('pointerup', ev => { if (ev.pointerType !== 'mouse') ptr.on = 0; else ptr.on = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.on = 0; });

  // Changing page never reloads anything. The text fades, and the same points fly from the shape you see into the next page's shape.
  let jump = null, last = null, settle = null;
  const wait = ms => new Promise(f => setTimeout(f, ms)), key = u => { const l = new URL(u, location); return l.origin + l.pathname.replace(/index\.html$/, ''); }, store = new Map();
  const fetchPage = u => { const k = key(u); if (!store.has(k)) store.set(k, fetch(k, { cache: 'no-cache' }).then(x => { if (!x.ok) throw x.status; return x.text(); }).then(t => new DOMParser().parseFromString(t, 'text/html')).catch(err => { store.delete(k); throw err; })); return store.get(k); };
  const ours = a => a && a.origin === location.origin && !a.target && !a.hasAttribute('download') && /(\/|\.html)$/.test(a.pathname);
  const warm = async u => { const d = await fetchPage(u); await load(d.querySelector('[data-shape]')?.dataset.shape || 'dust'); return d; };
  store.set(key(location.href), Promise.resolve(new DOMParser().parseFromString(document.documentElement.outerHTML, 'text/html'))); store.delete(key(location.href));
  addEventListener('pointerover', ev => { const a = ev.target.closest?.('a[href]'); if (ours(a)) warm(a.href).catch(() => {}); }, { passive: true });
  let busy = false, queued = null; const mine = document.querySelector('script[src*="light.js"]')?.getAttribute('src');
  const visit = (url, push) => go(url, push).catch(() => { location.href = url; });
  async function go(url, push) {
    if (busy) { queued = [url, push]; return; } busy = true; root.classList.add('leaving'); settle = {};
    let page; try { [page] = await Promise.all([warm(url), wait(calm ? 0 : 240)]); if (!page.querySelector('[data-shape]') || page.querySelector('script[src*="light.js"]')?.getAttribute('src') !== mine) throw 0; } catch { location.href = url; return; } // a page from another version of the site opens the ordinary way
    if (push) { history.replaceState({ y: scrollY }, ''); history.pushState({}, '', url); }
    const main = document.importNode(page.querySelector('main'), true); document.title = page.title;
    for (const q of ['meta[name=description]', 'link[rel=canonical]']) { const o = document.head.querySelector(q), n = page.head.querySelector(q); if (o && n) o.replaceWith(document.importNode(n, true)); }
    const on = key(url); $$('.nav nav a').forEach(a => key(a.href) === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    $$('main')[0].replaceWith(main); onArrive.dress(main); root.style.scrollBehavior = 'auto'; const h = new URL(url, location).hash; scrollTo(0, 0); if (h) document.getElementById(h.slice(1))?.scrollIntoView(); else if (!push && history.state?.y) scrollTo(0, history.state.y); root.style.scrollBehavior = '';
    stops = read(); measure(); y = scrollY; lamps = stops.some(q => q.id === 'diya'); const c = spotFor(y); await load(c.a.id).catch(() => { c.a.id = 'dust'; });
    jump = { from: last || c.a, to: c.a, t: calm ? 1 : 0 }; settle = null; for (const q of stops) load(q.id).catch(() => { q.id = 'dust'; });
    root.classList.remove('leaving'); await wait(calm ? 0 : 180); onArrive.reveal(main); main.tabIndex = -1; main.focus({ preventScroll: true });
    while (jump) await wait(60); busy = false; onArrive.settled(main); if (queued) { const q = queued; queued = null; if (key(q[0]) !== key(location.href) || q[1] === false) visit(...q); }
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]'); if (!ours(a) || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    if (key(a.href) === key(location.href)) { if (!a.hash) { ev.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } return; }
    ev.preventDefault(); visit(a.href, true);
  });
  history.scrollRestoration = 'manual'; let where = key(location.href); addEventListener('popstate', () => { const k = key(location.href); if (k !== where || k !== document.querySelector('link[rel=canonical]')?.href.replace(/^https?:\/\/[^/]+/, location.origin)) visit(location.href, false); where = k; });
  const leaving = false;
  // Which two shapes belong to a scroll position, and how far between them
  function spotFor(y) { const mid = y + H / 2; let i = 0; while (i < stops.length - 1 && mid > stops[i + 1].top) i++; const a = stops[i], b = stops[Math.min(i + 1, stops.length - 1)], span = Math.min(H * .62, a.h * .5); return { i, a, b, mid, t: a === b ? 0 : clamp((mid - (a.top + a.h - span)) / span) }; }

  const setAB = (a, b) => { const k = a.id + '|' + b.id; if (k === shown) return; shown = k; const A = cache[a.id], B = cache[b.id]; geo.setAttribute('pA', A.p); geo.setAttribute('nA', A.n); geo.setAttribute('pB', B.p); geo.setAttribute('nB', B.n); for (const n of ['pA', 'nA', 'pB', 'nB']) few.setAttribute(n, geo.getAttribute(n)); };
  await load('dust'); await load(stops[0]?.id || 'dust').catch(() => {});
  if (stops.length) for (const s of stops) load(s.id).catch(() => { s.id = 'dust'; });
  world.add(cloud); root.classList.add('ready');
  // Have the other pages and their first shapes waiting before they are asked for
  const idle = window.requestIdleCallback || (f => setTimeout(f, 400)); setTimeout(() => idle(async () => { for (const a of $$('.nav a')) if (key(a.href) !== key(location.href)) await warm(a.href).catch(() => {}); await load('name').catch(() => {}); }), 1200);
  // If the device can't keep up, quietly lower the quality instead of stuttering
  let spent = 0, frames = 0;
  function ease(raw) {
    if (document.hidden || raw > .25 || now < 3 || busy) { spent = frames = 0; return; } // ignore the first moments, while the page is still loading
    spent += raw; if (++frames < 60) return;
    if (spent / frames > [.024, .027, .036][level] && level < 3) { level++; glow.visible = false; if (level > 1) size(); geo.setDrawRange(0, [0, small ? 15000 : 22000, small ? 12000 : 17000, small ? 9000 : 12000][level]); if (level > 1) u.size.value *= 1.18; }
    spent = frames = 0;
  }
  const clock = new T.Clock(); let now = 0, y = scrollY;
  function tick() {
    const raw = clock.getDelta(), dt = Math.min(raw, .05); ease(raw); now += dt; const k = 1 - Math.exp(-dt * 5); if (!jump && !settle) y = calm ? scrollY : mix(y, scrollY, 1 - Math.exp(-dt * 9));
    ptr.x = mix(ptr.x, ptr.tx, k); ptr.y = mix(ptr.y, ptr.ty, k); u.mouse.value.x = mix(u.mouse.value.x, ptr.px, 1 - Math.exp(-dt * 14)); u.mouse.value.y = mix(u.mouse.value.y, ptr.py, 1 - Math.exp(-dt * 14)); u.push.value = calm ? 0 : mix(u.push.value, ptr.on, k);
    let { i, a, b, t, mid } = spotFor(y);
    if (settle) { settle.a ??= a; settle.b ??= b; settle.t ??= t; settle.go ??= t > .5 ? 1 : 0; settle.t += (settle.go - settle.t) * (1 - Math.exp(-dt * 14)); a = settle.a; b = settle.b; t = settle.t; last = settle.go ? b : a; }
    else if (jump) { jump.t = Math.min(1, jump.t + dt / 1.25); a = jump.from; b = jump.to; t = jump.t; if (jump.t >= 1) jump = null; }
    const A = cache[a.id] ? a : { ...a, id: 'dust' }, B = cache[b.id] ? b : { ...b, id: 'dust' }; setAB(A, B); u.mixed.value = calm ? Math.round(t) : t;
    place(A, u.MA.value, u.RA.value, now); place(B, u.MB.value, u.RB.value, now);
    const LA = LOOK[A.id], LB = LOOK[B.id]; u.a0.value.set(LA[0]); u.a1.value.set(LA[1]); u.b0.value.set(LB[0]); u.b1.value.set(LB[1]); u.KA.value = LA[2]; u.KB.value = LB[2]; const dm = q => q.dim * (!wide && q.md ? +q.md : 1); u.dimA.value = A.id === 'dust' ? .34 * dm(a) : dm(a); u.dimB.value = B.id === 'dust' ? .34 * dm(b) : dm(b);
    u.T.value = calm ? 0 : now; u.scan.value = calm ? 99 : hh * 1.5 - (now * .75 % (hh * 3.6)); u.burst.value = calm ? 0 : leaving ? Math.min(1, u.burst.value + dt * 1.9) : Math.max(0, u.burst.value - dt * .7);
    spot.setFromMatrixPosition(u.MA.value).lerp(spotB.setFromMatrixPosition(u.MB.value), smooth(t)); air.at.value.set(spot.x / hw, spot.y / hh); air.asp.value = W / H;
    air.c.value.copy(ta.set(TINT[A.id])).lerp(tb.set(TINT[B.id]), smooth(t)); const lum = q => q.id === 'dust' ? .35 : q.id === 'name' ? .75 : 1; air.k.value = mix(lum(A), lum(B), t) * (1 - u.burst.value * .8) * (1 + Math.sin(t * 3.1416) * .5) * (wide ? 1 : .8);
    mu.y.value = y / H; mu.m.value.set(ptr.x, ptr.y); mu.d.value = u.size.value * (lamps ? 1.7 : .8);
    const here = mid > stops.at(-1).top + stops.at(-1).h * .2 ? stops.length - 1 : t > .5 ? Math.min(i + 1, stops.length - 1) : i; if (here !== place.here) { place.here = here; root.dispatchEvent(new CustomEvent('stop', { detail: here })); }
    gl.render(world, cam); requestAnimationFrame(tick);
  }
  u.burst.value = calm ? 0 : 1; tick();
}
// The parts of a page that need setting up each time one arrives
let mark = () => {}, io = null; addEventListener('scroll', () => mark(), { passive: true });
function dress(main) {
  document.querySelector('.rail')?.remove(); mark = () => {};
  const named = $$('[data-label]', main); if (named.length > 2) { // a quiet index down the side
    const nav = document.createElement('nav'); nav.className = 'rail'; nav.setAttribute('aria-label', 'On this page');
    named.forEach(s => { const a = document.createElement('a'); a.href = '#' + s.id; a.innerHTML = '<i></i><span></span>'; a.lastChild.textContent = s.dataset.label; nav.append(a); }); document.body.append(nav);
    mark = () => { let on = 0; named.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .5) on = i; }); [...nav.children].forEach((a, i) => i === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }; mark();
  }
  // headlines arrive word by word
  if (!calm) $$('.say h1.rise, .say h2.rise, .read h2', main).forEach(h => {
    const t = h.textContent; h.setAttribute('aria-label', t); h.classList.add('words'); h.replaceChildren(...t.split(' ').flatMap((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.setAttribute('aria-hidden', 'true'); n.textContent = w; n.style.setProperty('--w', i); o.append(n); return i ? [' ', o] : [o]; }));
  });
}
// Numbers count up to their real value
const count = b => { const end = b.textContent, m = end.match(/[\d.,]+/); if (!m) return; const v = parseFloat(m[0].replace(/,/g, '')), dp = (m[0].split('.')[1] || '').length, t0 = performance.now(); b.setAttribute('aria-label', end); b.style.minWidth = b.offsetWidth + 'px';
  (function f(n) { const k = clamp((n - t0) / 1500), e = 1 - (1 - k) ** 4; b.textContent = k < 1 ? end.replace(m[0], (v * e).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp }).replace(/^(\d+),(\d+)$/, '$1,$2')) : end; if (k < 1) requestAnimationFrame(f); })(t0); };
// Text rises in once, as you reach it
function reveal(main) {
  if (calm || !('IntersectionObserver' in window)) return; io?.disconnect();
  io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); if (x.target.matches('.nums')) x.target.querySelectorAll('b').forEach(count); io.unobserve(x.target); } }), { threshold: .18 });
  root.classList.add('reveal'); $$('.rise', main).forEach(x => io.observe(x));
}
// The medals are built once, only after the page has settled, and kept for the next visit
const settled = main => { const m = main.querySelector('.medals[data-src]'); if (m) import(m.dataset.src).then(x => x.mount(m)).catch(() => {}); };
onArrive = Object.assign(() => {}, { dress, reveal, settled });
{ const main = document.querySelector('main'); dress(main); reveal(main); setTimeout(() => settled(main), gl ? 900 : 0); }
