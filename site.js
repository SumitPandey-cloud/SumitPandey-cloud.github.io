// The page works as plain HTML. This file adds the 3D sky, the drone and the three project scenes.
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - (1 - clamp(t)) ** 3;
let T;
try { T = await import('./three.module.min.js'); } catch { /* plain page */ }
const canvas = $('#sky');
let gl;
if (T) try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { /* no WebGL */ }
if (gl) start();

function start() {
  const INK = 0x17263c, BOX = 0xffc21a;
  const world = new T.Scene(), cam = new T.PerspectiveCamera(35, 1, .1, 120), look = new T.Vector3();
  world.background = new T.Color(0xdfe6ee); world.fog = new T.Fog(0xdfe6ee, 22, 48);
  world.add(new T.HemisphereLight(0xffffff, 0x8fa3bd, 2.3));
  const sun = new T.DirectionalLight(0xffffff, 2.6); sun.position.set(5, 9, 7); world.add(sun);
  let W = 1, H = 1, halfW = 1, halfH = 1, wide = true;
  function size() {
    W = innerWidth; H = innerHeight; wide = W / H > 1.05;
    gl.setPixelRatio(Math.min(devicePixelRatio, 1.75)); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    halfH = Math.tan(17.5 * Math.PI / 180) * 12; halfW = halfH * cam.aspect;
  }
  addEventListener('resize', size); size();

  // ---- Drone
  const mat = (color, rough = .45, metal = .1) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const drone = new T.Group(), tilt = new T.Group(), rotors = []; drone.add(tilt); world.add(drone);
  {
    const white = mat(0xf7f9fb), dark = mat(INK, .5, .3), yellow = mat(BOX);
    const hull = add(tilt, new T.SphereGeometry(.62, 40, 24), white); hull.scale.set(1, .42, 1.35);
    const lid = add(tilt, new T.SphereGeometry(.44, 32, 20), dark, 0, .13, -.08); lid.scale.set(1, .42, 1.3);
    add(tilt, new T.BoxGeometry(.18, .04, 1), yellow, 0, .315, -.05);
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const arm = add(tilt, new T.CylinderGeometry(.075, .11, 1.25, 12), white, x * .72, .05, z * .72);
      arm.rotation.set(Math.PI / 2, 0, -Math.atan2(x, z), 'YXZ'); arm.rotation.order = 'YXZ'; arm.rotation.set(Math.PI / 2, Math.atan2(x, z), 0);
      add(tilt, new T.CylinderGeometry(.16, .18, .3, 20), z > 0 ? yellow : dark, x * 1.16, .12, z * 1.16);
      const r = new T.Group(); r.position.set(x * 1.16, .31, z * 1.16); r.userData.d = x * z; tilt.add(r); rotors.push(r);
      add(r, new T.BoxGeometry(1.42, .018, .1), dark);
      const blur = add(r, new T.CircleGeometry(.72, 40), new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false }));
      blur.rotation.x = -Math.PI / 2;
    }
    for (const x of [-.42, .42]) {
      const skid = add(tilt, new T.CapsuleGeometry(.04, 1.25, 4, 10), dark, x, -.55, 0); skid.rotation.x = Math.PI / 2;
      for (const z of [-.35, .35]) add(tilt, new T.CylinderGeometry(.03, .03, .42, 8), dark, x * .9, -.35, z);
    }
    add(tilt, new T.SphereGeometry(.21, 24, 18), dark, 0, -.24, .66);
    const lens = add(tilt, new T.CylinderGeometry(.11, .13, .12, 24), mat(0x2f7fe0, .15, .4), 0, -.24, .85); lens.rotation.x = Math.PI / 2;
  }
  drone.position.set(9, 6, -8);
  const vel = new T.Vector3(), goal = new T.Vector3(); let roll = 0;

  // ---- DroneAI scene: a small town with people to find
  const town = new T.Group(); town.visible = false; world.add(town);
  const STEP = 2.6, N = 5, blocks = [];
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) blocks.push({ x: i * STEP, z: j * STEP, h: .35 + Math.abs(Math.sin(i * 12.9 + j * 78.2)) * 1.25, d: Math.hypot(i, j) / 8 });
  const houses = new T.InstancedMesh(new T.BoxGeometry(1.5, 1, 1.5).translate(0, .5, 0), mat(0xffffff, .8), blocks.length);
  const roofs = new T.InstancedMesh(new T.BoxGeometry(1.1, .12, 1.1), mat(0xffffff, .8), blocks.length);
  const hue = new T.Color(), dummy = new T.Object3D();
  blocks.forEach((b, i) => { houses.setColorAt(i, hue.set([0x3c6aa8, 0x4a7cbf, 0x32598f, 0x5b8bcb][i % 4])); roofs.setColorAt(i, hue.set(i % 7 ? 0x86aede : 0xffd97a)); });
  houses.frustumCulled = roofs.frustumCulled = false; town.add(houses, roofs);
  const ground = add(town, new T.PlaneGeometry(90, 90), mat(0x234574, 1), 0, 0, 0); ground.rotation.x = -Math.PI / 2;
  const beam = add(town, new T.ConeGeometry(1.75, 1, 48, 1, true).translate(0, -.5, 0), new T.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, fog: false }));
  const pool = add(town, new T.CircleGeometry(1.75, 48), new T.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: .3, depthWrite: false }), 0, .02, 0); pool.rotation.x = -Math.PI / 2;
  const marks = $('#marks');
  const people = Array.from({ length: 12 }, (_, i) => {
    const m = add(town, new T.CapsuleGeometry(.13, .3, 4, 12), mat(0xffffff, .7)), el = document.createElement('div');
    add(m, new T.SphereGeometry(.12, 16, 12), mat(0xffffff, .7), 0, .38, 0);
    const known = i % 4 === 3; el.className = 'seen' + (known ? ' ok' : ''); el.innerHTML = `<b>${known ? 'Known' : 'Unknown'}</b>`; marks.append(el);
    return { m, el, known, found: false, axis: i % 2, lane: ((i * 5) % 6 - 3 + .5) * STEP, at: (i * 3.7) % 14 - 7, v: (.35 + (i % 4) * .14) * (i % 3 ? 1 : -1) };
  });
  const aim = new T.Vector3(), ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0);

  // ---- MailIntel scene: a storm of envelopes
  const mail = new T.Group(); mail.visible = false; world.add(mail);
  const face = document.createElement('canvas'); face.width = 480; face.height = 320;
  { const c = face.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 480, 320); c.strokeStyle = '#17263c'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeRect(5, 5, 470, 310);
    c.beginPath(); c.moveTo(6, 312); c.lineTo(178, 150); c.moveTo(474, 312); c.lineTo(302, 150); c.stroke();
    c.beginPath(); c.moveTo(6, 8); c.lineTo(240, 190); c.lineTo(474, 8); c.closePath(); c.fillStyle = '#f1f4f8'; c.fill(); c.stroke();
    c.beginPath(); c.arc(240, 176, 27, 0, 7); c.fillStyle = '#ffc21a'; c.fill(); }
  const tex = new T.CanvasTexture(face); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const paper = new T.MeshStandardMaterial({ map: tex, roughness: .85 }), envGeo = new T.BoxGeometry(1.5, 1, .05);
  const COUNT = 90, storm = new T.InstancedMesh(envGeo, paper, COUNT); storm.frustumCulled = false; mail.add(storm);
  const pick = add(mail, envGeo, paper); pick.visible = false;
  const letter = { t: 9, from: new T.Vector3(), out: 9, i: -1 }, tag = document.createElement('div'); tag.className = 'seen'; tag.innerHTML = '<b></b>'; marks.append(tag);
  const inbox = [
    ['Already emailed 3 times', 'Stop! You\'ve emailed this person 3 times. The last subject was "Price list".'],
    ['First email', 'You\'ve never emailed this person. Go ahead.'],
    ['Already emailed once', 'You\'ve emailed this person once. The last subject was "Quick introduction".'],
    ['Already emailed 7 times', '7 emails already. The last subject was "Following up again".']];

  // ---- Speech scene: a sphere that feels things
  const voice = new T.Group(); voice.visible = false; world.add(voice);
  const BARS = 900, bars = new T.InstancedMesh(new T.BoxGeometry(.075, .075, 1).translate(0, 0, .5), mat(INK, .5), BARS), dirs = []; bars.frustumCulled = false;
  for (let i = 0; i < BARS; i++) { const y = 1 - 2 * (i + .5) / BARS, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  voice.add(bars);
  const moods = { // colour, size of waves, speed, detail, spikiness
    Calm: [0x9fd8d0, .16, .6, 1.4, 1], Happy: [0xffd23f, .5, 2.6, 2.6, 1], Surprised: [0xffa3d1, .95, 1.6, 1.2, 2], Angry: [0xff7a6b, 1.05, 6.5, 6, 3],
    Fearful: [0xbfadec, .32, 11, 9, 1], Disgust: [0xaecb70, .5, 1.1, 4.2, 1], Sad: [0x8db4e6, .28, .45, 1, 1], Neutral: [0xced6df, .08, .9, 2, 1] };
  let mood = 'Calm'; const feel = moods.Calm.slice(1); let mic = null, micData = null, phase = 0;
  function setMood(m) {
    mood = m; info.speech.sky = moods[m][0];
    $$('#acts [data-mood]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mood === m));
    $('#say').textContent = mic ? 'Listening. Speak and watch it move.' : `This is what ${m.toLowerCase()} looks like.`;
  }
  function stopMic() { if (mic) { mic.stream.getTracks().forEach(t => t.stop()); mic.ctx.close(); mic = null; } const b = $('#acts .main'); if (b && open === 'speech') b.textContent = 'Use my microphone'; }
  async function toggleMic() {
    if (mic) { stopMic(); setMood(mood); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (open !== 'speech') { stream.getTracks().forEach(t => t.stop()); return; }
      const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .75; ctx.createMediaStreamSource(stream).connect(an);
      mic = { stream, ctx, an }; micData = new Uint8Array(an.frequencyBinCount); $('#acts .main').textContent = 'Stop the microphone'; setMood(mood);
    } catch { $('#say').textContent = 'The microphone is off. Allow it in your browser to try this, or pick an emotion.'; }
  }

  // ---- Scenes and their panels
  const info = {
    home: { sky: 0xdfe6ee, eye: [0, 0, 12] },
    droneai: { sky: 0x1b3a68, fg: '#fff', eye: [0, 11, 12.5], at: [0, 0, -.6], what: 'Fly with your mouse, finger or arrow keys. Find the 9 unknown people. This is a small game, not the real detector.' },
    mailintel: { sky: 0xff9c7d, fg: '#17263c', eye: [0, 0, 13], what: "Who's next on your list? Pick someone and see if you've already written to them. The people here are made up." },
    speech: { sky: 0x9fd8d0, fg: '#17263c', eye: [0, 0, 11.5], what: "Choose an emotion, or let it react to your own voice. Your sound stays in this browser, and this animation doesn't guess your emotion. The real app does that." } };
  let open = 'home', since = 0, back = null, lastMove = -9;
  const on = { droneai: 0, mailintel: 0, speech: 0 }, keys = new Set();
  function button(text, fn, cls) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; if (cls) b.className = cls; b.onclick = fn; $('#acts').append(b); return b; }
  function reset() { people.forEach(p => { p.found = false; p.m.material.color.set(0xffffff); }); tally(); }
  function tally() {
    const n = people.filter(p => !p.known && p.found).length;
    $('#say').textContent = n === 9 ? 'All 9 found. Nice flying!' : n ? `Found ${n} of 9. Alert sent.` : 'Drone is up. Start searching.';
  }
  function show(id, push = true) {
    if (!info[id] || id === open) return;
    if (open === 'home') back = document.activeElement;
    stopMic(); open = id; since = now; lastMove = -9; keys.clear();
    const s = info[id], sc = $('#scene'), home = id === 'home';
    root.classList.toggle('blown', !home); sc.inert = home; $('#page').inert = !home;
    if (push) history.pushState({ id }, '', home ? location.pathname : '#' + id);
    if (home) { back?.focus?.({ preventScroll: true }); return; }
    sc.style.setProperty('--fg', s.fg); sc.style.setProperty('--bg', id === 'speech' ? 'transparent' : '#' + s.sky.toString(16).padStart(6, '0')); $('#name').textContent = $(`#${id} h3`).textContent; $('#what').textContent = s.what; $('#code').href = $(`#${id} h3 a`).href;
    $('#acts').replaceChildren(); $('#say').textContent = '';
    if (id === 'droneai') { button('Start again', reset, 'main'); aim.set(0, 0, 0); reset(); }
    if (id === 'mailintel') { button('Pick someone', deal, 'main'); pick.visible = false; letter.t = 9; letter.i = -1; $('#say').textContent = 'Your mailbox is a storm. Pick someone.'; }
    if (id === 'speech') { for (const m in moods) button(m, () => setMood(m)).dataset.mood = m; button('Use my microphone', toggleMic, 'main'); setMood('Calm'); }
    setTimeout(() => $('#shut').focus({ preventScroll: true }), calm ? 0 : 500);
  }
  function deal() {
    letter.i = (letter.i + 1) % inbox.length; letter.t = 0; pick.visible = true;
    letter.from.set((Math.random() - .5) * 14, 6, -9); const it = inbox[letter.i];
    tag.className = 'seen' + (letter.i === 1 ? ' ok' : ''); tag.firstChild.textContent = it[0]; $('#say').textContent = 'Checking your Sent mail...';
    clearTimeout(letter.to); letter.to = setTimeout(() => { if (open === 'mailintel') $('#say').textContent = it[1]; }, calm ? 0 : 1000);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-scene]');
    if (a && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); show(a.dataset.scene); return; }
    if (open === 'home' && !e.target.closest('a,button')) { ray.setFromCamera(mouse, cam); if (ray.intersectObject(drone, true).length) roll = 1; }
  });
  $('#shut').onclick = () => show('home');
  addEventListener('popstate', () => { const id = location.hash.slice(1); show(info[id] ? id : 'home', false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && open !== 'home') show('home'); if (open === 'droneai' && e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); lastMove = now; } });
  addEventListener('keyup', e => keys.delete(e.key));

  // ---- Pointer, page setup and the detection box
  const mouse = new T.Vector2(.45, .1); let hovered = null, used = false;
  addEventListener('pointermove', e => { mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); used = true; if (!e.target.closest?.('#panel,#shut')) lastMove = now; if (e.pointerType === 'mouse') hovered = e.target.closest?.('[data-lock]') || null; }, { passive: true });
  addEventListener('pointerdown', e => { mouse.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (!e.target.closest('#panel,#shut')) lastMove = now; }, { passive: true });
  document.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) hovered = e.target.closest('[data-lock]'); });
  document.addEventListener('focusout', () => { hovered = null; });
  const h1 = $('h1'), role = $('.role'), text = h1.textContent;
  h1.setAttribute('aria-label', text); h1.innerHTML = [...text].map((c, i) => `<span class="bit" aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  const roleText = role.textContent; role.style.opacity = 0;
  $$('.bit').forEach((b, i) => { const a = i * 2.4; b.style.setProperty('--x', `${Math.cos(a) * 90}vw`); b.style.setProperty('--y', `${-30 - Math.abs(Math.sin(a)) * 70}vh`); b.style.setProperty('--r', `${Math.sin(a * 3) * 160}deg`); });
  root.classList.add('live', 'ready');
  const lock = $('#lock'), lockTag = $('#lock b'), titles = $$('article h3 a'), boxAt = { x: W / 2 - 40, y: -200, w: 80, h: 80 };
  function detect(dt) {
    let el = hovered, name = el?.dataset.lock;
    if (!el) {
      const r = h1.getBoundingClientRect(); el = h1; name = roleText;
      if (r.bottom < H * .16) { let best = 1e9; for (const t of titles) { const q = t.getBoundingClientRect(), d = Math.abs(q.top + q.height / 2 - H * .42); if (d < best) { best = d; el = t; name = t.dataset.lock; } } }
    }
    const r = el.getBoundingClientRect(), p = el === h1 ? 0 : el.closest('h3') ? 10 : 7, k = calm ? 1 : 1 - Math.exp(-dt * 13);
    boxAt.x = mix(boxAt.x, r.left - p, k); boxAt.y = mix(boxAt.y, r.top - (el === h1 ? 0 : p * .4), k); boxAt.w = mix(boxAt.w, r.width + p * 2, k); boxAt.h = mix(boxAt.h, r.height + p, k);
    lock.style.transform = `translate(${boxAt.x}px,${boxAt.y}px)`; lock.style.width = boxAt.w + 'px'; lock.style.height = boxAt.h + 'px';
    if (lockTag.textContent !== name) lockTag.textContent = name;
  }
  const spot = new T.Vector3();
  function frameAround(el, obj, hw, hh, visible) {
    if (!visible) { el.style.display = 'none'; return; }
    obj.getWorldPosition(spot); const d = spot.distanceTo(cam.position), px = H / (2 * Math.tan(17.5 * Math.PI / 180) * d); spot.project(cam);
    const w = hw * 2 * px, h = hh * 2 * px; el.style.display = 'block'; el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = `translate(${(spot.x + 1) / 2 * W - w / 2}px,${(1 - spot.y) / 2 * H - h / 2}px)`;
  }

  // ---- Every frame
  const clock = new T.Clock(), sky = new T.Color(), eye = new T.Vector3(), at = new T.Vector3(), Z = new T.Vector3(0, 0, 1), q = new T.Quaternion(); let now = 0;
  function tick() {
    const dt = Math.min(clock.getDelta(), .05); now += dt; const t = calm ? 0 : now, s = info[open], k = calm ? 1 : 1 - Math.exp(-dt * 2.6);
    sky.set(s.sky); world.background.lerp(sky, k); world.fog.color.copy(world.background);
    for (const id in on) on[id] = calm ? +(open === id) : clamp(on[id] + (open === id ? dt / 1.5 : -dt / .8));
    const far = open === 'home' ? 1 : Math.max(1, (open === 'droneai' ? 1.05 : .95) / cam.aspect);
    eye.set(...s.eye).multiplyScalar(far); at.set(...(s.at || [0, 0, 0])); if (open === 'home') eye.x += mouse.x * .35;
    cam.position.lerp(eye, k); look.lerp(at, k); cam.lookAt(look); world.fog.near = mix(world.fog.near, 22 * far, k); world.fog.far = mix(world.fog.far, 48 * far, k);

    // Where the drone wants to be
    if (open === 'home') {
      const y = scrollY / H, beside = W > 1150;
      if (y < .55) goal.set(wide ? mix(halfW * .56, mouse.x * halfW, used ? .3 : 0) : halfW * .15 + mouse.x * .5, (wide ? -halfH * .42 : halfH * .56) + mouse.y * .8 + scrollY / H * halfH, 0);
      else if (beside) goal.set(halfW * .84, Math.sin(y * 2.2) * 1.5 + mouse.y * .6, -.5);
      else goal.set(halfW + 3, halfH * .8, -2);
      goal.y += Math.sin(t * 1.7) * .16; goal.x += Math.cos(t * 1.1) * .12;
    } else if (open === 'droneai') {
      const sp = dt * 7; if (keys.size) { aim.x += (keys.has('ArrowRight') - keys.has('ArrowLeft')) * sp; aim.z += (keys.has('ArrowDown') - keys.has('ArrowUp')) * sp; }
      else if (now - lastMove < 3) { ray.setFromCamera(mouse, cam); ray.ray.intersectPlane(floor, spot) && aim.copy(spot); }
      else if (!calm) aim.set(Math.sin(now * .5) * 5, 0, Math.sin(now * .8) * 3.2);
      aim.x = clamp(aim.x, -9, 9); aim.z = clamp(aim.z, -8, 6); goal.set(aim.x, 3.7 + Math.sin(t * 2) * .1, aim.z);
    } else goal.set(halfW + 5, 7, -4);
    if (calm) { drone.position.copy(goal); vel.set(0, 0, 0); }
    else { vel.x += ((goal.x - drone.position.x) * 11 - vel.x * 5) * dt; vel.y += ((goal.y - drone.position.y) * 11 - vel.y * 5) * dt; vel.z += ((goal.z - drone.position.z) * 11 - vel.z * 5) * dt; drone.position.addScaledVector(vel, dt); }
    const sc = open === 'home' ? (wide ? (scrollY / H < .55 ? 1.02 : .62) : .62) : open === 'droneai' ? .62 : .8;
    drone.scale.setScalar(mix(drone.scale.x, sc, k)); roll = Math.max(0, roll - dt * 1.15);
    tilt.rotation.z = clamp(-vel.x * .085, -.75, .75) + ease(1 - roll) * (roll ? Math.PI * 2 : 0); tilt.rotation.x = clamp(vel.z * .07, -.6, .6) + (open === 'home' ? .3 : 0) - clamp(vel.y * .03, -.3, .3);
    const turn = open === 'home' ? -.42 + mouse.x * .3 : 0; drone.rotation.y = mix(drone.rotation.y, turn, k);
    if (!calm) for (const r of rotors) r.rotation.y += r.userData.d * dt * 34;

    // Town
    town.visible = on.droneai > 0;
    if (town.visible) {
      blocks.forEach((b, i) => { const e = ease(on.droneai * 2 - b.d); dummy.position.set(b.x, 0, b.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(e || .001, b.h * e || .001, e || .001); dummy.updateMatrix(); houses.setMatrixAt(i, dummy.matrix); dummy.position.y = b.h * e; dummy.scale.y = e || .001; dummy.updateMatrix(); roofs.setMatrixAt(i, dummy.matrix); });
      houses.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true; ground.material.color.set(0x234574); ground.visible = on.droneai > .15;
      const p = drone.position, lit = open === 'droneai' && on.droneai > .6; beam.visible = pool.visible = lit;
      beam.position.set(p.x, p.y - .2, p.z); beam.scale.set(1, Math.max(.1, p.y - .2), 1); pool.position.set(p.x, .02, p.z);
      let news = false;
      for (const o of people) {
        if (!calm) o.at += o.v * dt; if (o.at > 8) o.at = -9; if (o.at < -9) o.at = 8;
        const e = ease(on.droneai * 2 - .7); o.m.position.set(o.axis ? o.lane : o.at, .3 * e, o.axis ? o.at * .8 : o.lane * .72 > 5 ? 3.9 : Math.round((o.lane - 1.3) / 2.6) * 2.6 + 1.3); o.m.scale.setScalar(e || .001);
        const hit = lit && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < 1.75;
        if (hit && !o.found) { o.found = true; o.m.material.color.set(o.known ? 0x9fe0c0 : BOX); news ||= !o.known; }
        frameAround(o.el, o.m, .3, .5, hit);
      }
      if (news) tally();
    } else for (const o of people) o.el.style.display = 'none';

    // Mail
    mail.visible = on.mailintel > 0; const shift = wide ? halfW * .3 : 0, lift = wide ? 0 : 1.85 * far;
    if (mail.visible) {
      const e = ease(on.mailintel); mail.position.set(shift, lift, 0);
      for (let i = 0; i < COUNT; i++) { const u = i / COUNT, a = i * 2.4 + t * (.25 + u * .3), R = (3.4 + u * 5) * mix(4, 1, e); dummy.position.set(Math.cos(a) * R, ((u * 37 + t * .05) % 1 - .5) * 13, Math.sin(a) * R - 5); dummy.rotation.set(t * .5 + i, t * .7 + i * 2, i); dummy.scale.setScalar(.62 * e || .001); dummy.updateMatrix(); storm.setMatrixAt(i, dummy.matrix); }
      storm.instanceMatrix.needsUpdate = true;
      letter.t += calm ? 9 : dt; const v = ease(letter.t / 1); pick.position.lerpVectors(letter.from, spot.set(0, .2, 2.4), v); pick.rotation.set((1 - v) * 7 + Math.sin(t * 1.3) * .07, (1 - v) * 9 + Math.sin(t) * .16, (1 - v) * 4); pick.scale.setScalar(mix(.4, 1.75, v));
    }
    frameAround(tag, pick, 1.5, 1.05, open === 'mailintel' && pick.visible && letter.t > 1);

    // Voice
    voice.visible = on.speech > 0;
    if (voice.visible) {
      const m = moods[mood], e = ease(on.speech); for (let i = 0; i < 4; i++) feel[i] = mix(feel[i], m[i + 1], k);
      if (!calm) phase += dt * feel[1]; if (mic) mic.an.getByteFrequencyData(micData);
      voice.position.set(shift, lift, 0); voice.rotation.y = t * .25; voice.rotation.x = Math.sin(t * .3) * .2; voice.scale.setScalar(mix(.01, wide ? 1.12 : 1.05, e));
      for (let i = 0; i < BARS; i++) {
        const d = dirs[i], f = feel[2]; let n = (Math.sin(d.x * f + phase) + Math.sin(d.y * f * 1.3 - phase * 1.1) + Math.sin(d.z * f * .9 + phase * .7)) / 6 + .5;
        let len = .22 + feel[0] * n ** feel[3] * 1.15; if (mic) len = .15 + micData[2 + Math.floor(Math.abs(d.y) * 60)] / 255 * 1.9;
        dummy.position.copy(d).multiplyScalar(1.35 + feel[0] * .12 * Math.sin(phase * .8)); dummy.quaternion.copy(q.setFromUnitVectors(Z, d)); dummy.scale.set(1, 1, len); dummy.updateMatrix(); bars.setMatrixAt(i, dummy.matrix);
      }
      bars.instanceMatrix.needsUpdate = true;
    }
    if (open === 'home') detect(dt);
    gl.render(world, cam); requestAnimationFrame(tick);
  }
  tick();
  const first = location.hash.slice(1); if (info[first]?.what) show(first, false);
}
