// Space: planets, the rocket and everything that glows. The rules are in rules.js; this only draws them.
import { ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BackSide, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, RingGeometry, SRGBColorSpace, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer, mergeGeometries } from './vendor/three.js';
import { PAINT, dice, joint, loft, mesh, tint } from './kit.js';

const at = (x, y, up = 0) => new Vector3(x, up, -y); // the rules' flat space, laid out in front of the camera
const LOOKS = [ // low, high, extra, air
  { name: 'rock', low: '#5b3a52', high: '#d98a63', top: '#ffd9a0', air: '#ff9d6b', bumps: 0.13 },
  { name: 'sea', low: '#1557a8', high: '#4fb06a', top: '#f4f7ee', air: '#6cc4ff', bumps: 0.08, sea: true },
  { name: 'gas', low: '#c96f4a', high: '#f5d9a8', top: '#8f4a58', air: '#ffcf9a', bumps: 0, bands: true, hoop: true },
  { name: 'ice', low: '#7fb7e6', high: '#eaf8ff', top: '#ffffff', air: '#bfeaff', bumps: 0.1 },
  { name: 'lava', low: '#ff6a1f', high: '#3a2027', top: '#1f141c', air: '#ff5a2b', bumps: 0.12, sea: true, glow: true },
  { name: 'violet', low: '#3d2a86', high: '#c46be0', top: '#ffd1f3', air: '#c792ff', bumps: 0.09, hoop: true },
];

function noise(seed) { const roll = dice(seed * 7919 + 11), waves = Array.from({ length: 9 }, (_, i) => [new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize().multiplyScalar(1.3 + i * 0.75), roll() * 7, 1 / (1.2 + i * 0.55)]); return (v) => waves.reduce((t, [w, o, a]) => t + Math.sin(v.dot(w) * 2 + o) * a, 0) / 2.4; }

function globe(r, look, seed) {
  const g = new IcosahedronGeometry(1, 9), p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), rough = noise(seed), v = new Vector3(), mid = new Vector3(), c = new Color(), low = new Color(look.low), high = new Color(look.high), top = new Color(look.top), up = [];
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); let h = rough(v); if (look.bands) h = Math.sin(v.y * 11 + rough(v) * 0.8); up.push(h); const lift = look.bands ? 0 : look.sea ? Math.max(0, h) : h; v.multiplyScalar(r * (1 + lift * look.bumps)); p.setXYZ(i, v.x, v.y, v.z); }
  for (let i = 0; i < n; i += 3) { // one colour per face
    mid.fromBufferAttribute(p, i); const h = (up[i] + up[i + 1] + up[i + 2]) / 3, polar = Math.abs(mid.y / r);
    if (look.sea) { if (h <= 0.02) c.copy(low).multiplyScalar(look.glow ? 1.6 + h * 0.4 : 1 + h * 0.25); else c.copy(high).lerp(top, Math.min(1, Math.max(0, h - 0.45) * 2.2)); if (!look.glow && polar > 0.86) c.copy(top); } else c.copy(low).lerp(high, Math.min(1, Math.max(0, h * 0.5 + 0.5))).lerp(top, Math.max(0, h - 0.55));
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}

const halo = (colour, power, strength) => new ShaderMaterial({ side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { tint: { value: new Color(colour) }, k: { value: strength } }, vertexShader: 'varying vec3 n, p; void main(){ n = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); p = normalize(v.xyz); gl_Position = projectionMatrix * v; }', fragmentShader: `uniform vec3 tint; uniform float k; varying vec3 n, p; void main(){ float a = pow(clamp(dot(n, p) * 1.5, 0., 1.), ${power.toFixed(1)}); gl_FragColor = vec4(tint, a * k); }` });
const SPRITE = 'varying vec3 c; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(c, a * pow(1. - d, 1.6)); }';
function sparks(max) { // glowing dots that drift and fade
  const g = new BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 3), life = new Float32Array(max * 2), list = Array.from({ length: max }, () => ({ left: 0, v: new Vector3() })); let next = 0;
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('life', new Float32BufferAttribute(life, 2));
  const m = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { size: { value: 1 } }, vertexShader: 'attribute vec3 color; attribute vec2 life; uniform float size; varying vec3 c; varying float a; void main(){ c = color; a = life.x; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * life.y * (.35 + .65 * life.x) / -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: SPRITE });
  const points = new Points(g, m); points.frustumCulled = false; const A = g.attributes, c = new Color();
  return { points, m, add(p, v, colour, time, size) { const i = next; next = (next + 1) % max; const o = list[i]; o.left = o.time = time; o.v.copy(v); A.position.setXYZ(i, p.x, p.y, p.z); c.set(colour); A.color.setXYZ(i, c.r, c.g, c.b); A.life.setXY(i, 1, size); A.color.needsUpdate = true; },
    step(dt) { for (let i = 0; i < max; i++) { const o = list[i]; if (o.left <= 0) continue; o.left -= dt; A.position.setXYZ(i, A.position.getX(i) + o.v.x * dt, A.position.getY(i) + o.v.y * dt, A.position.getZ(i) + o.v.z * dt); A.life.setX(i, Math.max(0, o.left / o.time)); } A.position.needsUpdate = A.life.needsUpdate = true; } };
}

function rocket() {
  const W = '#f7f3ea', R = '#e8483f', D = '#26304f', parts = [
    loft([[-0.5, 0, 0, 0.1, 0.1, D], [-0.44, 0, 0, 0.17, 0.17, D], [-0.4, 0, 0, 0.2, 0.2, W], [-0.1, 0, 0, 0.25, 0.25, W], [0.2, 0, 0, 0.22, 0.22, W], [0.21, 0, 0, 0.22, 0.22, R], [0.48, 0, 0, 0.1, 0.1, R], [0.6, 0, 0, 0.015, 0.015, R]], 12),
    ...[0, 1, 2].map((i) => tint(new ConeGeometry(0.17, 0.5, 4).rotateY(Math.PI / 4).scale(1, 1, 0.18), R).rotateZ(Math.PI / 2 - 0.45).translate(-0.4, 0.24, 0).rotateX((i * Math.PI * 2) / 3)),
    tint(new CylinderGeometry(0.17, 0.2, 0.06, 14), '#26304f').translate(0.02, 0.2, 0),
  ].map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); f.computeVertexNormals(); return f; });
  // the pilot, under a glass dome
  const FUR = '#f5782a', flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); f.computeVertexNormals(); return f; }, ball = (r, c, x, y, z) => flat(tint(new IcosahedronGeometry(r, 1), c).translate(x, y, z));
  parts.push(ball(0.15, FUR, 0.02, 0.33, 0), ball(0.07, '#fff1dc', 0.12, 0.3, 0.05), ball(0.07, '#fff1dc', 0.12, 0.3, -0.05), flat(tint(new ConeGeometry(0.055, 0.14, 6), '#fff1dc').rotateZ(-Math.PI / 2).translate(0.2, 0.31, 0)), ball(0.028, '#24161c', 0.27, 0.315, 0), ...[1, -1].flatMap((k) => [flat(tint(new ConeGeometry(0.062, 0.17, 5), FUR).rotateX(k * 0.45).translate(-0.02, 0.49, k * 0.1)), flat(tint(new ConeGeometry(0.032, 0.08, 5), '#43262b').rotateX(k * 0.45).translate(-0.02, 0.54, k * 0.124)), ball(0.022, '#24161c', 0.14, 0.38, k * 0.07)]));
  const g = joint(0, 0, 0, mesh(mergeGeometries(parts), PAINT, false)), dome = new Mesh(new SphereGeometry(0.3, 20, 14), new MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.2, depthWrite: false })), rim = new Mesh(new TorusGeometry(0.2, 0.03, 6, 22).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#ffcf5a' })); dome.position.set(0.03, 0.36, 0); rim.position.set(0.02, 0.215, 0); g.add(dome, rim); g.scale.setScalar(1.25); return g;
}

export function makeScene(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new Scene(), camera = new PerspectiveCamera(46, 1, 0.1, 400);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.outputColorSpace = SRGBColorSpace; renderer.toneMappingExposure = 1.15;
  const sun = new DirectionalLight('#fff0d6', 3.6), rim = new DirectionalLight('#5a7bff', 1.4); sun.position.set(-7, 9, 6); rim.position.set(8, 2, -9); scene.add(sun, rim, new AmbientLight('#7c86d6', 0.75));

  const sky = new Mesh(new SphereGeometry(200, 32, 20), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: { far: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float far; varying vec3 p; float h(vec3 v){ return fract(sin(dot(v, vec3(12.98, 78.23, 37.72))) * 43758.5); } float n(vec3 v){ vec3 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
    vec3 wheel(float t){ return .5 + .5 * cos(6.283 * (t + vec3(0., .33, .67))); }
    void main(){ vec3 q = p * 2.6 + vec3(far * .05, 0., far * .03); float a = n(q) * .55 + n(q * 2.1) * .28 + n(q * 4.3) * .17, b = n(q * 1.4 + 9.), cloud = smoothstep(.42, .85, a); vec3 base = mix(vec3(.012, .016, .055), vec3(.035, .03, .12), p.y * .5 + .5), one = mix(vec3(.10, .07, .42), vec3(.05, .32, .46), b), two = wheel(.62 + far * .012) * .5; gl_FragColor = vec4(base + cloud * mix(one, two, smoothstep(.45, .7, b)) * .62, 1.); }` }));
  scene.add(sky);
  const STARS = 1500, roll = dice(5), sp = [], sc = []; for (let i = 0; i < STARS; i++) { const v = new Vector3(roll() - 0.5, (roll() - 0.5) * 0.9, roll() - 0.5).normalize().multiplyScalar(190); sp.push(v.x, v.y, v.z); const b = 0.35 + roll() ** 5 * 1.6, w = roll(); sc.push(b * (w > 0.8 ? 1 : 0.8), b * 0.88, b * (w > 0.8 ? 0.75 : 1)); }
  const stars = new Points(new BufferGeometry(), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { size: { value: 2 } }, vertexShader: 'attribute vec3 color; uniform float size; varying vec3 c; varying float a; void main(){ c = color; a = 1.; gl_PointSize = size * (1. + color.g * 1.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SPRITE }));
  stars.geometry.setAttribute('position', new Float32BufferAttribute(sp, 3)); stars.geometry.setAttribute('color', new Float32BufferAttribute(sc, 3)); scene.add(stars);
  const DUST = 260, dust = new Points(new BufferGeometry(), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { size: { value: 2 }, mid: { value: new Vector3() } }, vertexShader: 'uniform float size; uniform vec3 mid; varying vec3 c; varying float a; void main(){ vec3 box = vec3(40., 16., 60.), q = mod(position - mid + box * .5, box) - box * .5 + mid; c = vec3(.6, .75, 1.); a = .55; vec4 v = modelViewMatrix * vec4(q, 1.); gl_PointSize = size * 5. / -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: SPRITE })); // specks that slide past, so speed can be felt
  dust.geometry.setAttribute('position', new Float32BufferAttribute(Array.from({ length: DUST * 3 }, () => roll() * 60), 3)); dust.frustumCulled = false; scene.add(dust);

  const glow = sparks(700); scene.add(glow.points); const ship = rocket(); scene.add(ship);
  const flame = new Mesh(new ConeGeometry(0.13, 0.9, 10, 1, true).translate(0, 0.45, 0), new MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })); flame.rotation.z = Math.PI / 2; flame.position.x = -0.5; ship.add(flame);
  const AIM = 26, aim = new Points(new BufferGeometry(), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: 4 }, k: { value: 1 } }, vertexShader: 'attribute float n; uniform float size, k; varying vec3 c; varying float a; void main(){ c = vec3(1., .86, .45); a = k * (1. - n) * .95; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * 9. / -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: SPRITE }));
  aim.geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(AIM * 3), 3)); aim.geometry.setAttribute('n', new Float32BufferAttribute(Array.from({ length: AIM }, (_, i) => i / AIM), 1)); aim.frustumCulled = false; scene.add(aim);

  let worlds = new Map(), size = 1, wide = 1;
  function build(p, i, seed) {
    const look = LOOKS[p.kind], group = new Group(), body = new Mesh(globe(p.r, look, seed + i * 13), PAINT), air = new Mesh(new SphereGeometry(p.r * 1.22, 32, 20), halo(look.air, 3.2, 0.85)), dots = [], n = Math.round(p.ring * 26); body.rotation.set(0.35, i, 0.2); if (look.glow) { body.material = PAINT.clone(); body.material.emissive = new Color('#ff5a1a'); body.material.emissiveIntensity = 0.16; }
    group.add(body, air); if (look.hoop && i % 2) { const g = new RingGeometry(p.r * 1.3, p.r * 1.72, 56, 3), col = [], c = new Color(look.top); for (let k = 0; k < g.attributes.position.count; k++) { const s = 0.45 + ((Math.floor(k / 57) * 37) % 10) / 14; col.push(c.r * s, c.g * s, c.b * s); } g.setAttribute('color', new Float32BufferAttribute(col, 3)); const hoop = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })); hoop.rotation.set(-1.15, 0.35, 0); group.add(hoop); }
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; dots.push(Math.cos(a), 0, Math.sin(a)); }
    const ring = new Points(new BufferGeometry(), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { size: { value: 3 }, k: { value: 0.5 }, r: { value: p.ring }, tint: { value: new Color('#9fd8ff') } }, vertexShader: 'uniform float size, k, r; uniform vec3 tint; varying vec3 c; varying float a; void main(){ c = tint; a = k; vec4 v = modelViewMatrix * vec4(position * r, 1.); gl_PointSize = size * 9. / -v.z; gl_Position = projectionMatrix * v; }', fragmentShader: SPRITE }));
    ring.geometry.setAttribute('position', new Float32BufferAttribute(dots, 3)); ring.frustumCulled = false; group.add(ring);
    const band = new Mesh(new TorusGeometry(p.ring, 0.022, 6, 90).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false })); group.add(band);
    let moon = null; if (p.moon) { moon = new Group(); moon.add(new Mesh(globe(0.34, LOOKS[0], i + 3), PAINT), new Mesh(new SphereGeometry(0.5, 20, 14), halo('#ff6a5c', 2.4, 1))); scene.add(moon); }
    scene.add(group); return { group, body, ring, band, moon, spin: 0.12 + (i % 3) * 0.05, air };
  }
  function drop(w) { for (const o of [w.group, w.moon]) if (o) { scene.remove(o); o.traverse((m) => { m.geometry?.dispose(); if (m.material && m.material !== PAINT) m.material.dispose(); }); } }

  const eye = new Vector3(0, 12, 9), look = new Vector3(), goal = new Vector3(), aimAt = new Vector3(), tail = new Vector3(), away = new Vector3(); let shake = 0, spin = 0, sank = null, hidden = false, seed = 1;
  return {
    reset(n) { seed = n % 9973; for (const w of worlds.values()) drop(w); worlds = new Map(); hidden = false; sank = null; ship.visible = true; },
    resize(w, h) { renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; wide = Math.max(1, 0.72 / camera.aspect); camera.updateProjectionMatrix(); size = h * renderer.getPixelRatio(); glow.m.uniforms.size.value = size * 0.9; stars.material.uniforms.size.value = 1.6 * renderer.getPixelRatio(); dust.material.uniforms.size.value = size * 0.006; aim.material.uniforms.size.value = size * 0.012; },
    boom(x, y, colour = '#ffb35c') { hidden = true; shake = 1; const p = at(x, y); for (let i = 0; i < 170; i++) { away.set(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize().multiplyScalar(1 + Math.random() * 6); glow.add(p, away, i % 3 ? colour : '#ffffff', 0.5 + Math.random() * 1.1, 0.25 + Math.random() * 0.5); } },
    puff(x, y, colour) { const p = at(x, y); for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2; away.set(Math.cos(a) * 3.2, Math.random(), Math.sin(a) * 3.2); glow.add(p, away, colour, 0.45 + Math.random() * 0.3, 0.22); } },
    lose() { sank = 0; },
    screen(x, y, up = 0) { const v = at(x, y, up).project(camera); return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight }; },
    draw(s, dt, mode, help) {
      const here = s.planets[s.at], next = s.planets[s.at + 1], now = performance.now() / 1000; spin += dt;
      for (const [i, w] of worlds) if (i < s.at - 2) { drop(w); worlds.delete(i); }
      for (let i = Math.max(0, s.at - 1); i < Math.min(s.planets.length, s.at + 5); i++) {
        const p = s.planets[i]; let w = worlds.get(i); if (!w) worlds.set(i, (w = build(p, i, seed)));
        w.group.position.copy(at(p.x, p.y)); w.body.rotation.y += w.spin * dt; if (w.moon) { const [x, y] = s.moonAt(p); w.moon.position.copy(at(x, y)); w.moon.rotation.y += dt; }
        const mine = i === s.at && !s.flying, sink = mine ? s.sink || 0 : 0, colour = mine ? (sink > 0.05 ? '#ff7a4d' : '#8dffce') : i > s.at ? '#ffe08a' : '#6f7dc0', k = mine ? 0.75 + Math.sin(now * (4 + sink * 16)) * 0.2 : i === s.at + 1 ? 0.75 : i > s.at ? 0.38 : 0.12;
        w.ring.material.uniforms.k.value = k; w.ring.material.uniforms.tint.value.set(colour); w.ring.material.uniforms.size.value = size * 0.011; w.ring.material.uniforms.r.value = mine ? s.dist : p.ring; w.ring.rotation.y = now * 0.12 * (i % 2 ? 1 : -1); w.band.material.color.set(colour); w.band.material.opacity = mine ? 0.12 : k * 0.5;
      }
      const pos = at(s.x, s.y), way = Math.atan2(s.vy, s.vx); if (sank != null) { sank += dt; ship.scale.setScalar(Math.max(0.01, 1.25 * (1 - sank / 1.6))); } else ship.scale.setScalar(1.25);
      ship.visible = !hidden; ship.position.copy(pos); ship.rotation.set(0, way, 0); ship.rotateX(s.flying ? Math.sin(now * 4) * 0.3 : s.dir * -0.5 + Math.sin(now * 2) * 0.1);
      const push = s.flying ? 1 : 0.32; flame.scale.set(1, push * (0.85 + Math.random() * 0.4), 1);
      if (!hidden && mode !== 'over') { tail.set(-s.vx * 1.6, 0, s.vy * 1.6); for (let i = 0; i < (s.flying ? 3 : 1); i++) { away.copy(tail).multiplyScalar(0.3 + Math.random() * 0.5).add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.5)); glow.add(pos.clone().add(new Vector3(-s.vx * 0.6, 0, s.vy * 0.6)), away, s.flying ? '#7fd8ff' : '#ffab5e', s.flying ? 0.75 : 0.4, s.flying ? 0.34 : 0.17); } }
      aim.visible = help > 0 && !s.flying && mode === 'play'; if (aim.visible) { const a = aim.geometry.attributes.position; for (let i = 0; i < AIM; i++) { const d = 0.9 + i * 0.36; a.setXYZ(i, s.x + s.vx * d, 0, -(s.y + s.vy * d)); } a.needsUpdate = true; aim.material.uniforms.k.value = help; }
      glow.step(dt);
      if (mode === 'title') { goal.set(Math.sin(now * 0.12) * 2.2, 5.4, 9.6 * Math.min(1.35, wide)); aimAt.set(here.x + 0.4, -2.9, -here.y - 0.6); }
      else { const mx = here.x * 0.45 + next.x * 0.45 + (s.flying ? s.x * 0.15 : 0), my = s.flying ? s.y * 0.6 + here.y * 0.4 : here.y; goal.set(mx * 0.75, 12.6 * wide, -my + 7.6 * wide); aimAt.set(mx, 0, -my - 3.5 / wide); }
      if (mode === 'over') { goal.set(s.x * 0.8, 9, -s.y + 9); aimAt.set(s.x, -2.6, -s.y + 0.6); }
      const ease = 1 - Math.exp(-dt * (mode === 'title' ? 1.6 : 3.1)); eye.lerp(goal, ease); look.lerp(aimAt, ease); shake = Math.max(0, shake - dt * 1.7); camera.position.copy(eye).add(new Vector3((Math.random() - 0.5) * shake * 0.7, (Math.random() - 0.5) * shake * 0.7, 0)); camera.lookAt(look);
      sky.position.copy(camera.position); stars.position.copy(camera.position); sky.material.uniforms.far.value = s.at; dust.material.uniforms.mid.value.copy(look); renderer.render(scene, camera);
    },
  };
}
