// 26,000 points of light. Each one is pulled towards its place by a soft spring, so the
// picture can change its mind at any moment and still move smoothly.
import * as T from './three.module.min.js';
const $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, COLS = 200, ROWS = 130, COUNT = COLS * ROWS;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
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
  const world = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 60); cam.position.z = 12; gl.setClearColor(0x000000); gl.autoClear = true;
  const small = Math.min(innerWidth, innerHeight) < 600; let W, H, hw, hh, wide, level = 0;
  const cache = {}, seed = new Float32Array(COUNT * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();

  // The shape files are already sorted so that each point has a near partner in every other shape
  function pack(pos, n) {
    const d = new Float32Array(COUNT * 8), half = COUNT * 4; for (let i = 0, a = 0, b = 0; i < COUNT; i++, a += 3, b += 4) { d[b] = pos[a]; d[b + 1] = pos[a + 1]; d[b + 2] = pos[a + 2]; d[b + 3] = 1; const q = half + b; d[q] = n[b] / 127; d[q + 1] = n[b + 1] / 127; d[q + 2] = n[b + 2] / 127; d[q + 3] = n[b + 3]; }
    const tex = new T.DataTexture(d, COLS, ROWS * 2, T.RGBAFormat, T.FloatType); tex.needsUpdate = true; gl.initTexture(tex); return { tex, some: pos.slice(0, 1200) };
  }
  function fromBin(buf) { const p = new Int16Array(buf, 0, COUNT * 3), n = new Int8Array(buf, COUNT * 6, COUNT * 4), pos = new Float32Array(COUNT * 3); for (let i = 0; i < p.length; i++) pos[i] = p[i] / 7000; return pack(pos, n); }
  function dust() {
    const pos = new Float32Array(COUNT * 3), n = new Int8Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) { const r = 5 + Math.random() * 9, a = Math.random() * 6.283, y = (Math.random() - .5) * 15; pos.set([Math.cos(a) * r, y, Math.sin(a) * r * .7 - 1], i * 3); n.set([0, 0, 127, 0], i * 4); }
    return pack(pos, n);
  }
  // never unpack more than one shape in a single frame
  let line = Promise.resolve(); const turnOf = () => line = line.then(() => new Promise(f => { let done = 0; const g = () => { if (!done) { done = 1; f(); } }; requestAnimationFrame(() => setTimeout(g, 0)); setTimeout(g, 120); }));
  const coming = {};
  const load = id => coming[id] ??= (async () => {
    if (id === 'dust') return cache[id] = dust();
    if (id === 'name') { const d = await load('dust'); await document.fonts.load('700 100px Inter').catch(() => {}); letter(); return cache[id] = d; } // the name is lettering, not points
    const r = await fetch(id + '.bin?v=2'); if (!r.ok) throw new Error(id); const b = await r.arrayBuffer(); await turnOf(); return cache[id] = fromBin(b);
  })().catch(err => { delete coming[id]; throw err; });

  // Where every point wants to be right now, and what colour. Shared by the motion and the drawing.
  const u = { T: { value: 0 }, dt: { value: .016 }, age: { value: 0 }, fresh: { value: 1 }, shape: { value: null }, M: { value: new T.Matrix4() }, R: { value: new T.Matrix3() }, K: { value: 0 }, c0: { value: new T.Color() }, c1: { value: new T.Color() }, dim: { value: 1 }, still: { value: calm ? 1 : 0 },
    sPos: { value: null }, sVel: { value: null }, sCol: { value: null }, size: { value: 1 }, fit: { value: 1 }, mouse: { value: new T.Vector3(99, 99, 0) }, push: { value: 0 } };
  const AIM = `
    uniform highp sampler2D shape; uniform float T,K,dim,age,still; uniform mat4 M; uniform mat3 R; uniform vec3 c0,c1;
    vec3 hash(ivec2 c){vec3 q=fract(vec3(c.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
    vec3 rainbow(float t){return clamp(.6+.55*cos(6.2832*(vec3(.62,.30,-.02)+t*vec3(.86,.9,.8))),0.,1.);}
    void aim(ivec2 cell,out vec3 w,out vec4 c){
      vec3 p=texelFetch(shape,cell,0).xyz; vec4 n=texelFetch(shape,cell+ivec2(0,${ROWS}),0); float f=floor(n.w+.5);
      if(K>1.5&&K<2.5&&f==2.){vec2 h=vec2(sign(p.x)*1.51,sign(p.z)*1.55),d=p.xz-h;float s=sign(p.x*p.z)*T*7.,cs=cos(s),sn=sin(s);p.xz=h+mat2(cs,sn,-sn,cs)*d;}
      if(K>.5&&K<1.5){p.y*=.42+.7*abs(sin(T*1.1+p.x*1.35)*cos(T*.7-p.x*.6));}
      if(K>2.5&&f!=0.&&p.y>-1.5){float h=clamp((p.y+.75)/3.35,0.,1.);p.x+=(sin(T*1.7+p.y*1.5)*.11+sin(T*3.9+p.y*3.)*.03)*h;p.y+=sin(T*2.6)*.05*h;}
      w=(M*vec4(p,1.)).xyz; vec3 N=normalize(R*n.xyz+vec3(1e-4));
      float lit=.42+1.05*max(dot(N,normalize(vec3(-.45,.75,.6))),0.)+.35*pow(1.-abs(N.z),3.),face=smoothstep(-.15,.2,N.z);
      vec3 base=f==1.?c1:(f==3.?vec3(1.):c0); if(f==1.||f==3.)lit=max(lit,.85); if(K>.5&&K<1.5)base=rainbow((p.x+4.2)/8.4)*1.25;
      c=vec4(base*lit,mix(.1,1.,face)*dim);}`;
  gl.extensions.get('EXT_color_buffer_float'); gl.extensions.get('EXT_color_buffer_half_float');
  const pool3 = type => new T.WebGLRenderTarget(COLS, ROWS, { count: 3, type, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false });
  let here = pool3(T.FloatType), next = pool3(T.FloatType);
  { const c = gl.getContext(); gl.setRenderTarget(here); if (c.checkFramebufferStatus(c.FRAMEBUFFER) !== c.FRAMEBUFFER_COMPLETE) { here.dispose(); next.dispose(); here = pool3(T.HalfFloatType); next = pool3(T.HalfFloatType); } gl.setRenderTarget(null); }
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sim = new T.Scene(), quad = new T.PlaneGeometry(2, 2);
  const move = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: u, glslVersion: T.GLSL3, depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;
    layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel; layout(location=2) out vec4 oCol;
    uniform highp sampler2D sPos,sVel,sCol; uniform float dt,fresh;${AIM}
    vec3 drift(vec3 p){return vec3(sin(p.y*.9+T*.35)+cos(p.z*1.1),sin(p.z*.8-T*.3)+cos(p.x*.9),sin(p.x*.8)+cos(p.y*1.1-T*.2));}
    void main(){
      ivec2 cell=ivec2(gl_FragCoord.xy); vec3 h=hash(cell),w; vec4 c; aim(cell,w,c);
      if(still>.5){oPos=vec4(w,1.);oVel=vec4(0.);oCol=c;return;}
      if(fresh>.5){vec3 o=(h-.5)*vec3(17.,10.,9.);oPos=vec4(o,1.);oVel=vec4(0.);oCol=vec4(c.rgb,0.);return;}
      vec3 x=texelFetch(sPos,cell,0).xyz,v=texelFetch(sVel,cell,0).xyz,was=x; vec4 k=texelFetch(sCol,cell,0);
      float late=age-h.x*.22, loose=1.-smoothstep(.1,1.15,late), hold=smoothstep(1.5,2.3,age);
      vec3 to=w+drift(w*.7+h*.6)*.3*loose; to.z+=loose*(h.y-.35)*1.1;       // a gentle current on the way
      float om=mix(4.6+h.z*1.2,17.,smoothstep(.55,1.7,late)),e=exp(-om*dt); vec3 d=x-to,t=(v+om*d)*dt; // critically damped spring, exact for any frame rate
      v=(v-om*t)*e; x=to+(d+t)*e;
      x=mix(x,w,hold); v=mix(v,(x-was)/max(dt,.004),hold); k=mix(k,c,max(1.-exp(-dt*5.5),hold));
      oPos=vec4(x,1.); oVel=vec4(v,0.); oCol=k;}` })); move.frustumCulled = false; sim.add(move);
  function advance() { u.sPos.value = here.textures[0]; u.sVel.value = here.textures[1]; u.sCol.value = here.textures[2]; gl.setRenderTarget(next); gl.render(sim, flat); gl.setRenderTarget(null); [here, next] = [next, here]; u.sPos.value = here.textures[0]; u.sVel.value = here.textures[1]; u.sCol.value = here.textures[2]; u.fresh.value = 0; }

  const geo = new T.BufferGeometry(); geo.setAttribute('seed', new T.BufferAttribute(seed, 4));
  const DRAW = `attribute vec4 seed; varying vec3 col; varying float al; uniform highp sampler2D sPos,sCol; uniform float T,size,fit,push; uniform vec3 mouse;
    void main(){
      ivec2 cell=ivec2(gl_VertexID%${COLS},gl_VertexID/${COLS}); vec3 p=texelFetch(sPos,cell,0).xyz; vec4 c=texelFetch(sCol,cell,0);
      vec2 d=p.xy-mouse.xy; float r=length(d),k=push*exp(-r*r*1.5); p.xy+=normalize(d+1e-4)*k*(.32+seed.y*.4); p.z+=k*(seed.z*1.4-.3);
      c.rgb+=k*.2*c.a; col=c.rgb; al=c.a;
      vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=size*fit*(.74+seed.w*.5)*12./-v.z;
    }`;
  const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: DRAW, fragmentShader: `varying vec3 col;varying float al;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;float a=al*smoothstep(.5,.26,r);gl_FragColor=vec4(col*a,a);
    #include <colorspace_fragment>
    }`, transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const cloud = new T.Points(geo, mat); cloud.frustumCulled = false; geo.setDrawRange(0, small ? 18000 : COUNT);
  // a soft bloom: some of the same points again, large and very faint
  const haze = new T.ShaderMaterial({ uniforms: { ...u, size: { value: 8 } }, vertexShader: DRAW, transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, fragmentShader: `varying vec3 col;varying float al;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=pow(1.-r,2.4)*al*.022;gl_FragColor=vec4(col*a,a);
    #include <colorspace_fragment>
    }` });
  const few = new T.BufferGeometry(); few.setDrawRange(0, 4500); few.setAttribute('seed', geo.getAttribute('seed'));
  const glow = new T.Points(few, haze); glow.frustumCulled = false; glow.visible = !small; world.add(glow);

  // Your name: solid letters with one soft light travelling across them
  const name = { mask: { value: null }, box: { value: new T.Vector2(1, 1) }, px: { value: new T.Vector2(1, 1) }, pad: { value: 1 }, at: { value: new T.Vector2() }, on: { value: 0 }, sweep: { value: 0 }, c: { value: new T.Color() } };
  const sign = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: name, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 p;uniform vec2 box;uniform float pad;void main(){p=position.xy*(box+pad);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,0.,1.);}',
    fragmentShader: `varying vec2 p;uniform sampler2D mask;uniform vec2 box,px,at;uniform float on,sweep;uniform vec3 c;
    float m(vec2 q,float l){return textureLod(mask,q/box*.5+.5,l).r;}
    void main(){
      float ink=texture2D(mask,p/box*.5+.5).r,h=box.y; vec2 to=at-p; float d=length(to*vec2(.62,1.))/h;
      float beam=exp(-d*d*.42),core=exp(-d*d*1.5);
      vec2 e=px*5.; vec2 g=vec2(m(p-vec2(e.x,0.),2.6)-m(p+vec2(e.x,0.),2.6),m(p-vec2(0.,e.y),2.6)-m(p+vec2(0.,e.y),2.6));
      float rim=max(dot(g,normalize(to+vec2(0.,h*.35))),0.);
      vec3 face=mix(vec3(.105,.115,.17),vec3(.19,.205,.29),smoothstep(-h,h,p.y));
      face=mix(face,vec3(.80,.83,.95),beam*.86)+vec3(1.,.97,.92)*core*.22+rim*(.16+beam*.9);
      float spill=0.,w=1.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); // light slipping past the letters
      for(int i=0;i<18;i++){float k=(float(i)+j)/18.;spill+=m(p+to*k*.34,3.)*w;w*=.9;}
      vec3 air=mix(c,vec3(.62,.68,.9),.22)*spill*.021*exp(-d*d*.16)*smoothstep(1.,.55,length(p/(box+h*.9)));
      float x=p.x/box.x*.5+.5,front=sweep*1.5-.25,open=1.-smoothstep(front-.24,front,x),lead=exp(-pow((x-front+.13)*9.,2.))*(1.-smoothstep(.8,1.,sweep));
      ink*=open; gl_FragColor=vec4((face+lead*.7)*ink+air*(1.-ink)*open,ink)*on;
      #include <colorspace_fragment>
    }` })); sign.frustumCulled = false; sign.renderOrder = 2; world.add(sign);
  function letter() {
    const c = document.createElement('canvas'), k = c.getContext('2d'), lines = wide ? ['Sumit Pandey'] : ['Sumit', 'Pandey'], edge = 72, full = small ? 1100 : 2200, px = 300, step = px * .93;
    const font = f => { k.font = `700 ${f}px Inter, sans-serif`; try { k.letterSpacing = `${-f * .045}px`; } catch { /* optional */ } };
    font(px); const b = lines.map(l => k.measureText(l)), left = Math.max(...b.map(q => q.actualBoundingBoxLeft)), wide_ = Math.max(...b.map(q => q.actualBoundingBoxLeft + q.actualBoundingBoxRight)), up = b[0].actualBoundingBoxAscent, down = b.at(-1).actualBoundingBoxDescent, z = (full - edge * 2) / wide_;
    c.width = full; c.height = Math.ceil((up + down + step * (lines.length - 1)) * z + edge * 2); font(px * z); k.fillStyle = '#000'; k.fillRect(0, 0, c.width, c.height); k.fillStyle = '#fff';
    lines.forEach((l, i) => { const own = b[i].actualBoundingBoxLeft + b[i].actualBoundingBoxRight; k.fillText(l, edge + ((wide_ - own) / 2 + b[i].actualBoundingBoxLeft) * z, edge + (up + step * i) * z); });
    name.mask.value?.dispose(); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; gl.initTexture(t); name.mask.value = t; sign.ink = { w: c.width, h: c.height, iw: c.width - edge * 2, ih: c.height - edge * 2 }; seats.clear();
  }
  let written = null;
  function shine(dt) { // where the light is: it drifts by itself, and leans towards your pointer
    const s = now_?.id === 'name' && !root.classList.contains('leaving') ? now_ : null; if (s && s.at?.iw && (s !== written || name.on.value < .02)) { if (name.on.value > .02 && s !== written) name.on.value = 0; written = s; name.sweep.value = calm ? 1 : 0; const q = sign.ink, k = s.at.iw / q.iw; name.box.value.set(q.w * k / 2, q.h * k / 2); name.px.value.set(k, k); name.pad.value = s.at.ih * (wide ? .55 : .2); sign.position.set(s.at.x, s.at.y, 0); }
    else if (s && s.at?.iw) { const q = sign.ink, k = s.at.iw / q.iw; name.box.value.set(q.w * k / 2, q.h * k / 2); name.px.value.set(k, k); sign.position.set(s.at.x, s.at.y, 0); }
    name.on.value = mix(name.on.value, s ? 1 : 0, 1 - Math.exp(-dt * (s ? 9 : 7))); if (s) name.sweep.value = Math.min(1, name.sweep.value + dt / 1.7);
    const b = name.box.value, t = calm ? 1.1 : now * .42, lx = Math.sin(t) * b.x * .72, ly = b.y * (.35 + .25 * Math.sin(t * 1.7)), g = 1 - Math.exp(-dt * 2.4), p = u.push.value * .8; name.at.value.x = mix(name.at.value.x, mix(lx, ptr.px - sign.position.x, p * (ptr.on ? 1 : 0)), g); name.at.value.y = mix(name.at.value.y, mix(ly, ptr.py - sign.position.y, p * (ptr.on ? 1 : 0)), g);
    name.c.value.copy(air.c.value); sign.visible = !!name.mask.value && (name.on.value > .004 || now < 1.5);
  }

  // Each section says which shape it wants. The shape then takes the space its words leave free.
  const read = () => $$('main [data-shape]').map(el => ({ el, say: el.querySelector(':scope>.say'), id: el.dataset.shape, s: +(el.dataset.s ?? 1), rx: +(el.dataset.rx ?? 0), ry: +(el.dataset.ry ?? 0), dim: +(el.dataset.dim ?? 1), top: 0, h: 1, at: null }));
  let stops = read();
  const loose = id => id === 'dust', TRIM = { spark: .035, diya: .012 };
  const e = new T.Euler(), m4 = new T.Matrix4(), v3 = new T.Vector3();
  const xs = new Float32Array(400), ys = new Float32Array(400), seats = new Map();
  function seat(s, i) {
    if (loose(s.id)) { s.at = { k: 1, x: 0, y: 0 }; return; }
    if (!s.dim) { s.at = stops[i - 1]?.at || { k: 1, x: 0, y: 0 }; s.rx = stops[i - 1]?.rx ?? s.rx; s.ry = stops[i - 1]?.ry ?? s.ry; return; }
    const got = cache[s.id]; if (!got || !s.say) { s.at = null; return; }
    const side = wide && !s.el.classList.contains('mid'), right = s.el.classList.contains('right'), nav = 76, gap = Math.max(20, W * .028); let x0 = W * .05, x1 = W * .95, y0 = nav, y1 = H - 36;
    if (side) { const l = s.say.offsetLeft, r = l + s.say.offsetWidth; if (right) { x0 = Math.max(56, W * .045); x1 = l - gap; } else { x0 = r + gap; x1 = W - Math.max(28, W * .035); } }
    else { const first = [...s.say.children].find(c => !c.matches('.drawn')); y1 = Math.max(nav + 110, Math.min(H, first ? first.offsetTop - 22 : H * .6)); }
    if (s.id === 'name') { const q = sign.ink, iw = Math.min((x1 - x0) / W * 2 * hw * (wide ? .94 : .98), (y1 - y0) / H * 2 * hh * (wide ? .84 : .9) * q.iw / q.ih); s.at = { k: 1, iw, ih: iw * q.ih / q.iw, x: 0, y: (1 - (y0 + y1) / H) * hh }; return; }
    const same = [s.id, s.rx, s.ry, s.s, W, H, x0 | 0, x1 | 0, y1 | 0].join(); if (seats.has(same)) { s.at = seats.get(same); return; }
    // measure the shape as it will be seen, through its whole sway
    const turn = LOOK[s.id][3] >= .1 ? [0, .8, 1.6, 2.4, 3.2, 4, 4.8, 5.6] : [-.2, 0, .2], q = TRIM[s.id] ?? .004, boxW = (x1 - x0) / W * 2 * hw, boxH = (y1 - y0) / H * 2 * hh; let k = 1, cx = 0, cy = 0;
    for (let pass = 0; pass < 2; pass++) {
      let ax = 1e9, bx = -1e9, ay = 1e9, by = -1e9;
      for (const t of turn) { e.set(s.rx, s.ry + t, 0); m4.makeRotationFromEuler(e); let c = 0; for (let j = 0; j < 1200; j += 3) { v3.set(got.some[j], got.some[j + 1], got.some[j + 2]).applyMatrix4(m4); const z = 12 / (12 - v3.z * k); xs[c] = v3.x * z; ys[c++] = v3.y * z; } xs.sort(); ys.sort(); const lo = Math.floor(xs.length * q), hi = xs.length - 1 - lo, tail = s.id === 'runner' ? Math.floor(xs.length * .06) : lo; ax = Math.min(ax, xs[tail]); bx = Math.max(bx, xs[hi]); ay = Math.min(ay, ys[lo]); by = Math.max(by, ys[hi]); }
      k = Math.min(boxW / (bx - ax), boxH / (by - ay)) * (s.id === 'wave' ? 1.12 : .93); k = Math.min(k, s.s * 1.25); cx = (ax + bx) / 2; cy = (ay + by) / 2;
    }
    seats.set(same, s.at = { k, x: ((x0 + x1) / W - 1) * hw - cx * k, y: (1 - (y0 + y1) / H) * hh - cy * k });
  }
  const measure = () => { stops.forEach((s, i) => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; seat(s, i); }); };
  let sharp = 1;
  function size() {
    const was = wide; W = innerWidth; H = innerHeight; wide = W > H * .95; hh = Math.tan(16 * Math.PI / 180) * 12; hw = hh * W / H;
    const dpr = Math.min(devicePixelRatio, small ? 2 : 1.75) * [1, 1, .8, .65][level]; sharp = dpr; gl.setPixelRatio(dpr); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    u.size.value = dpr * clamp(H / 400, 1.6, 2.6) * (small ? .85 : 1); haze.uniforms.size.value = u.size.value * 6.5;
    if (cache.name && was !== wide) letter();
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
  let lamps = !!document.querySelector('[data-shape=diya]'), lampSize = lamps ? 1.7 : .8; // on the travel page the dust becomes floating lamps
  const mu = { T: u.T, y: { value: 0 }, m: { value: new T.Vector2() }, d: { value: 1 }, c: air.c };
  const motes = new T.Points(mg, new T.ShaderMaterial({ uniforms: mu, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute float s;uniform float T,y,d;uniform vec2 m;varying float a;void main(){vec3 p=position;float z=(p.z+8.)/16.;p.x+=sin(T*.12+s*40.)*.5+m.x*z*.5;p.y=mod(p.y+T*(.05+s*.09)+y*(.6+z*2.4)+8.,16.)-8.;p.y+=m.y*z*.3;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=d*(1.1+s*2.2)*12./-v.z;a=(.18+.5*s)*(.55+.45*sin(T*(.5+s)+s*50.));}`,
    fragmentShader: `uniform vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(mix(vec3(1.),c,.45),a*(1.-r)*.6);
    #include <colorspace_fragment>
    }` })); motes.frustumCulled = false; motes.renderOrder = -1; world.add(motes);
  let now_ = null, clockAge = 0, lastW = innerWidth, want = .7, fitTo = 1; const tint = new T.Color();
  // Ask the points to become a section's shape. Safe to call at any moment, even mid-flight.
  function aimAt(s, force) {
    if (s === now_ && !force) return; const got = cache[s.id]; if (!got || !s.at) return;
    now_ = s; clockAge = 0; const L = LOOK[s.id]; u.shape.value = got.tex; u.K.value = L[2]; u.c0.value.set(L[0]); u.c1.value.set(L[1]); u.dim.value = loose(s.id) ? .2 * s.dim : s.id === 'name' ? 0 : s.dim;
    tint.set(TINT[s.id]); want = !s.dim ? .3 : loose(s.id) ? .3 : s.id === 'name' ? .75 : 1; fitTo = loose(s.id) || s.id === 'name' ? .8 : clamp(s.at.k / (s.s * .95), .66, 1);
  }
  size();
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(innerHeight - H) > 160) { lastW = innerWidth; size(); } });
  let due = 0; const again = () => { cancelAnimationFrame(due); due = requestAnimationFrame(measure); }; const sizes = new ResizeObserver(again); sizes.observe(document.body); document.fonts.ready.then(again);
  const ready = s => load(s.id).then(() => { seat(s, stops.indexOf(s)); }).catch(() => { s.id = 'dust'; seat(s, 0); });
  function place(s, now) {
    const free = loose(s.id) || s.id === 'name', L = LOOK[free ? 'dust' : s.id], sway = calm ? 0 : 1;
    e.set(s.rx + ptr.y * (free ? -.04 : -.12) + Math.sin(now * .45) * .025 * sway, s.ry + ptr.x * (free ? .05 : .2) + (L[3] >= .1 ? now * L[3] * sway : L[3] ? now * L[3] * sway : Math.sin(now * .32) * .15 * sway), 0);
    u.M.value.makeRotationFromEuler(e); u.R.value.setFromMatrix4(u.M.value); u.M.value.scale(v3.set(s.at.k, s.at.k, s.at.k)); u.M.value.setPosition(free ? 0 : s.at.x, free ? 0 : s.at.y + Math.sin(now * .7) * .045 * sway, 0);
  }
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, px: 99, py: 99, on: 0 };
  addEventListener('pointermove', ev => { if (ev.pointerType === 'touch') return; ptr.tx = ev.clientX / W * 2 - 1; ptr.ty = 1 - ev.clientY / H * 2; ptr.px = ptr.tx * hw; ptr.py = ptr.ty * hh; if (!ptr.on) u.mouse.value.set(ptr.px, ptr.py, 0); ptr.on = 1; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.on = 0; });

  // Changing page never reloads anything. The words fade while the same points already flow into the next page's shape.
  const wait = ms => new Promise(f => setTimeout(f, ms)), key = u => { const l = new URL(u, location); return l.origin + l.pathname.replace(/index\.html$/, ''); }, store = new Map();
  const fetchPage = u => { const k = key(u); if (!store.has(k)) store.set(k, fetch(k, { cache: 'no-cache' }).then(x => { if (!x.ok) throw x.status; return x.text(); }).then(t => new DOMParser().parseFromString(t, 'text/html')).catch(err => { store.delete(k); throw err; })); return store.get(k); };
  const ours = a => a && a.origin === location.origin && !a.target && !a.hasAttribute('download') && /(\/|\.html)$/.test(a.pathname);
  const warm = async u => { const d = await fetchPage(u); await load(d.querySelector('[data-shape]')?.dataset.shape || 'dust'); return d; };
  addEventListener('pointerover', ev => { const a = ev.target.closest?.('a[href]'); if (ours(a)) warm(a.href).catch(() => {}); }, { passive: true });
  addEventListener('pointerdown', ev => { const a = ev.target.closest?.('a[href]'); if (ours(a)) warm(a.href).catch(() => {}); }, { passive: true });
  let turn = 0, busy = false, shownAt = key(location.href); const mine = document.querySelector('script[src*="light.js"]')?.getAttribute('src');
  const light = url => { const on = key(url); $$('.nav nav a').forEach(a => key(a.href) === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
  const visit = (url, push) => go(url, push).catch(() => { location.href = url; });
  async function go(url, push) { // the newest click always wins, straight away
    const mineNow = ++turn; busy = true; if (push) { history.replaceState({ y: scrollY }, ''); history.pushState({}, '', url); } shownAt = key(url); light(url); root.classList.add('leaving');
    const [page] = await Promise.all([warm(url), wait(calm ? 0 : 200)]); if (mineNow !== turn) return;
    if (!page.querySelector('[data-shape]') || page.querySelector('script[src*="light.js"]')?.getAttribute('src') !== mine) throw 0; // a page from another version of the site opens the ordinary way
    const main = document.importNode(page.querySelector('main'), true); document.title = page.title;
    for (const q of ['meta[name=description]', 'link[rel=canonical]']) { const o = document.head.querySelector(q), n = page.head.querySelector(q); if (o && n) o.replaceWith(document.importNode(n, true)); }
    $$('main')[0].replaceWith(main); onArrive.dress(main); root.style.scrollBehavior = 'auto'; const h = new URL(url, location).hash; scrollTo(0, 0); if (h) document.getElementById(h.slice(1))?.scrollIntoView(); else if (!push && history.state?.y) scrollTo(0, history.state.y); root.style.scrollBehavior = '';
    stops = read(); lamps = stops.some(q => q.id === 'diya'); measure(); y = scrollY; const first = stops[spotFor(y)]; await ready(first); if (mineNow !== turn) return; measure(); aimAt(first); for (const q of stops) ready(q);
    await new Promise(requestAnimationFrame); root.classList.remove('leaving'); onArrive.reveal(main); main.tabIndex = -1; main.focus({ preventScroll: true });
    await wait(calm ? 0 : 1900); if (mineNow !== turn) return; busy = false; onArrive.settled(main);
  }
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href]'); if (!ours(a) || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    if (key(a.href) === shownAt) { if (!a.hash) { ev.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); } return; }
    ev.preventDefault(); visit(a.href, true);
  });
  history.scrollRestoration = 'manual'; addEventListener('popstate', () => { if (key(location.href) !== shownAt) visit(location.href, false); });
  function spotFor(y) { const line = y + H * .62; let i = 0; while (i < stops.length - 1 && line > stops[i + 1].top) i++; return i; }

  await load('dust'); if (stops[0]) await ready(stops[0]); for (const s of stops) ready(s); measure();
  world.add(cloud);
  // Have the other pages and their first shapes waiting before they are asked for
  const idle = window.requestIdleCallback || (f => setTimeout(f, 400)); setTimeout(() => idle(async () => { for (const a of $$('.nav a')) if (key(a.href) !== key(location.href)) { await warm(a.href).catch(() => {}); await wait(120); } }), 1800);
  // If the device can't keep up, quietly lower the quality instead of stuttering
  let spent = 0, frames = 0;
  function ease(raw) {
    if (document.hidden || raw > .09 || now < 4 || busy) { spent = frames = 0; return; } // ignore loading, and a covered window that the browser itself slows down
    spent += raw; if (++frames < 60) return;
    if (spent / frames > [.024, .027, .036][level] && level < 3) { level++; glow.visible = false; if (level > 1) { size(); u.size.value *= 1.18; } geo.setDrawRange(0, [0, small ? 15000 : 22000, small ? 12000 : 17000, small ? 9000 : 12000][level]); }
    spent = frames = 0;
  }
  canvas.addEventListener('webglcontextrestored', () => { u.fresh.value = 1; clockAge = 0; });
  const clock = new T.Clock(); let now = 0, y = scrollY;
  function tick() {
    requestAnimationFrame(tick);
    const raw = clock.getDelta(), dt = Math.min(raw, .034); ease(raw); now += dt; clockAge += dt; const k = 1 - Math.exp(-dt * 4), g = 1 - Math.exp(-dt * 2.6); y = scrollY;
    ptr.x = mix(ptr.x, ptr.tx, k); ptr.y = mix(ptr.y, ptr.ty, k); u.mouse.value.x = mix(u.mouse.value.x, ptr.px, 1 - Math.exp(-dt * 10)); u.mouse.value.y = mix(u.mouse.value.y, ptr.py, 1 - Math.exp(-dt * 10)); u.push.value = calm ? 0 : mix(u.push.value, ptr.on, k);
    if (!root.classList.contains('leaving') && stops.length) aimAt(stops[spotFor(y)]);
    if (!now_) return;
    // words leave softly as they scroll away, instead of sliding under the menu
    for (const s of stops) if (s.say) { const out = clamp(1 - (y - (s.top + s.h - H) - H * .06) / (H * .36)), o = Math.round(out * 100) / 100; if (s.o !== o) { s.o = o; s.say.style.opacity = o === 1 ? '' : o; } }
    if (now_.at) place(now_, now); u.T.value = calm ? 0 : now; u.dt.value = Math.max(dt, .001); u.age.value = clockAge; u.fit.value = mix(u.fit.value, fitTo, g); advance();
    air.asp.value = W / H; const ax = now_.at.x / hw, ay = now_.at.y / hh; air.at.value.x = mix(air.at.value.x, ax, g); air.at.value.y = mix(air.at.value.y, ay, g); air.c.value.lerp(tint, g); air.k.value = mix(air.k.value, want * (wide ? 1 : .8), g);
    mu.y.value = mix(mu.y.value, y / H, 1 - Math.exp(-dt * 7)); mu.m.value.set(ptr.x, ptr.y); lampSize = mix(lampSize, lamps ? 1.7 : .8, g); mu.d.value = u.size.value * lampSize;
    shine(dt); gl.render(world, cam);
  }
  aimAt(stops[spotFor(scrollY)] || stops[0]); if (now_) air.c.value.copy(tint); tick(); root.classList.add('ready');
}
// The parts of a page that need setting up each time one arrives
let mark = () => {}, io = null; addEventListener('scroll', () => mark(), { passive: true });
function dress(main) {
  develop(main);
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
// Photographs fade in only once they are fully ready
const develop = main => $$('.gem img', main).forEach(i => { const f = i.closest('figure'), ok = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => f.classList.add('on')); if (i.complete && i.naturalWidth) ok(); else i.addEventListener('load', ok, { once: true }); });
// Text rises in once, as you reach it
function reveal(main) {
  if (calm || !('IntersectionObserver' in window)) return; io?.disconnect();
  io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); if (x.target.matches('.nums')) x.target.querySelectorAll('b').forEach(count); io.unobserve(x.target); } }), { threshold: .18 });
  root.classList.add('reveal'); $$('.rise', main).forEach(x => io.observe(x));
}
// The medals are built once, only after the page has settled, and kept for the next visit
const settled = main => { const m = main.querySelector('.medals[data-src]'); if (m) import(m.dataset.src).then(x => x.mount(m)).catch(() => {}); };
onArrive = Object.assign(() => {}, { dress, reveal, settled });
{ const main = document.querySelector('main'); dress(main); reveal(main); setTimeout(() => { if (main.isConnected) settled(main); }, gl ? 2200 : 0); }
