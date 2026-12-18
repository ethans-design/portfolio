// 3D product viewers. Source for assets/3d/viewer3d.js (bundled with esbuild).
// Any element with data-model="can|chair|lamp|dashboard|bag|backpack" gets a
// live model you can drag to spin. Models are built from simple shapes here,
// with textures cut from Ethan's own photos and label art.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const BASE = new URL('.', import.meta.url).href; // assets/3d/
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const loader = new THREE.TextureLoader();

function tex(name, cb) {
  const t = loader.load(BASE + name, cb);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function mat(color, rough = 0.7, metal = 0, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

// Soft rounded box (for fabric things)
function roundBox(w, h, d, r, m) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 5, curveSegments: 8 });
  g.translate(0, 0, -(d - r * 2) / 2);
  return new THREE.Mesh(g, m);
}

// Wood grain drawn on a canvas, so the chair and lamp look like stained wood
function woodTexture(base, dark, light) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256;
    g.strokeStyle = Math.random() < 0.6 ? dark : light;
    g.globalAlpha = 0.15 + Math.random() * 0.35;
    g.lineWidth = 0.6 + Math.random() * 2.4;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= 1024; y += 64) g.lineTo(x + Math.sin(y * 0.01 + i) * 4, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---------------- MNTY can: tall slim 355 ml style ---------------- */
function buildCan() {
  const g = new THREE.Group();
  const R = 2.85, H = 15.7;
  const metal = mat(0xdfe3e8, 0.26, 1);
  const profile = [
    [0.01, 0.55], [0.8, 0.5], [1.5, 0.38], [1.95, 0.2], [2.2, 0.04], [2.35, 0], [2.5, 0.03],
    [2.68, 0.18], [2.8, 0.45], [R, 0.8], [R, 14.45], [2.78, 14.75], [2.6, 15.1], [2.42, 15.35],
    [2.36, 15.5], [2.38, 15.62], [2.33, H], [2.24, 15.68], [2.2, 15.55], [2.18, 15.4],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile, 96), metal);
  shell.material.side = THREE.DoubleSide;
  g.add(shell);

  const lid = new THREE.Mesh(new THREE.CircleGeometry(2.18, 64), mat(0xcfd4da, 0.32, 1));
  lid.rotation.x = -Math.PI / 2; lid.position.y = 15.4;
  g.add(lid);
  // pull tab + rivet
  const tabShape = new THREE.Shape();
  tabShape.absellipse(0, 0, 0.55, 0.95, 0, Math.PI * 2);
  const hole = new THREE.Path(); hole.absellipse(0, -0.35, 0.3, 0.32, 0, Math.PI * 2);
  tabShape.holes.push(hole);
  const tab = new THREE.Mesh(new THREE.ExtrudeGeometry(tabShape, { depth: 0.06, bevelEnabled: false, curveSegments: 24 }), mat(0xc8cdd3, 0.3, 1));
  tab.rotation.x = -Math.PI / 2; tab.position.set(0, 15.45, 0.35);
  g.add(tab);
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 16), metal);
  rivet.position.set(0, 15.47, 0);
  g.add(rivet);
  const opening = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), mat(0xaab0b7, 0.5, 1));
  opening.scale.set(1.1, 0.7, 1); opening.rotation.x = -Math.PI / 2; opening.position.set(0, 15.41, -1.0);
  g.add(opening);

  // Label: Ethan's art centred on a full pink wrap, like a printed can
  const y0 = 0.9, y1 = 14.4;
  const circ = 2 * Math.PI * R;
  const cw = 2048, ch = Math.round(cw * (y1 - y0) / circ);
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8b6c4'; ctx.fillRect(0, 0, cw, ch);
  const labelTex = new THREE.CanvasTexture(canvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.anisotropy = 8;
  const img = new Image();
  img.onload = () => {
    const h = Math.min(ch, img.height * cw / img.width);
    const w = img.width * h / img.height;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    labelTex.needsUpdate = true;
  };
  img.src = BASE + 'mnty-label.jpg';
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.008, R + 0.008, y1 - y0, 128, 1, true),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.32, metalness: 0.15 })
  );
  label.position.y = (y0 + y1) / 2;
  label.rotation.y = Math.PI - 1.2; // middle of the art (the logo) faces the camera
  g.add(label);
  return { group: g, view: { polar: 1.32 } };
}

/* ---------------- Chair: stepped pointed throne ---------------- */
function buildChair() {
  const g = new THREE.Group();
  const wood = mat(0xffffff, 0.8, 0, { map: woodTexture('#2a221d', '#0f0b09', '#54473d') });
  const log = mat(0xffffff, 0.9, 0, { map: woodTexture('#3d3936', '#1a1715', '#77706a') });
  const W = 6, D = 5.2, seatY = 4.4;
  // seat slats
  for (let i = 0; i < 9; i++) {
    g.add(box(W - 0.4, 0.22, 0.48, wood, 0, seatY, -D / 2 + 0.45 + i * 0.55));
  }
  g.add(box(W, 0.5, 0.35, wood, 0, seatY - 0.4, D / 2 - 0.3));
  g.add(box(W, 0.5, 0.35, wood, 0, seatY - 0.4, -D / 2 + 0.3));
  // back slats, stepping up to a point in the middle
  const n = 11, sw = W / n;
  for (let i = 0; i < n; i++) {
    const c = Math.abs(i - (n - 1) / 2);
    const top = 16 - c * 1.25;
    const h = top - seatY + 0.2;
    g.add(box(sw - 0.06, h, 0.32, wood, -W / 2 + sw / 2 + i * sw, seatY - 0.1 + h / 2, -D / 2 + 0.05));
  }
  g.add(box(W, 0.4, 0.3, wood, 0, seatY + 5.5, -D / 2 - 0.25));
  // log legs and arms
  const legGeo = new THREE.CylinderGeometry(0.3, 0.36, 1, 10);
  const leg = (x, z, h) => { const m = new THREE.Mesh(legGeo, log); m.scale.y = h; m.position.set(x, h / 2, z); m.rotation.z = (Math.random() - 0.5) * 0.04; return m; };
  [[-1, 1], [1, 1]].forEach(([sx, sz]) => g.add(leg(sx * (W / 2 + 0.1), sz * (D / 2 - 0.3), seatY + 2.6)));
  [[-1, -1], [1, -1]].forEach(([sx, sz]) => g.add(leg(sx * (W / 2 - 0.15), sz * (D / 2 - 0.3), seatY)));
  [-1, 1].forEach((sx) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, D + 0.4, 10), log);
    arm.rotation.x = Math.PI / 2; arm.position.set(sx * (W / 2 + 0.1), seatY + 2.7, 0.1);
    g.add(arm);
  });
  return { group: g, view: { polar: 1.2, azimuth: 0.55 } };
}

/* ---------------- Lamp: slatted tower with a stepped roof ---------------- */
function buildLamp() {
  const g = new THREE.Group();
  const wood = mat(0xffffff, 0.75, 0, { map: woodTexture('#4b3424', '#2a1c12', '#7a5a40') });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffb3a6, emissive: 0xff6f6a, emissiveIntensity: 1.6, roughness: 0.6, side: THREE.DoubleSide });
  const S = 4.4, H = 9.5;
  g.add(box(S + 0.6, 0.35, S + 0.6, wood, 0, 0.175, 0));
  // glowing inner diffuser
  g.add(box(S - 0.5, H - 0.4, S - 0.5, glowMat, 0, 0.35 + H / 2, 0));
  // slats on all four sides
  const n = 5, sw = 0.42;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < n; i++) {
      const t = -S / 2 + sw / 2 + i * ((S - sw) / (n - 1));
      const slat = box(sw, H, 0.18, wood, t, 0.35 + H / 2, S / 2 - 0.09);
      const holder = new THREE.Group(); holder.add(slat); holder.rotation.y = side * Math.PI / 2;
      g.add(holder);
    }
  }
  // corner posts
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => g.add(box(0.4, H, 0.4, wood, a * (S / 2 - 0.2), 0.35 + H / 2, b * (S / 2 - 0.2))));
  // stepped roof
  let y = 0.35 + H;
  [S + 1.1, S - 0.2, S - 1.6, S - 2.9].forEach((w, i) => { g.add(box(w, 0.28, w, wood, 0, y + 0.14 + i * 0.55, 0)); if (i < 3) g.add(box(w - 0.9, 0.3, w - 0.9, wood, 0, y + 0.42 + i * 0.55, 0)); });
  g.add(box(0.35, 0.8, 0.35, wood, 0, y + 2.2, 0));
  g.add(box(0.9, 0.2, 0.2, wood, 0, y + 2.3, 0));
  const light = new THREE.PointLight(0xff8a7a, 30, 20, 1.6);
  light.position.set(0, 5, 0);
  g.add(light);
  return { group: g, view: { polar: 1.22, azimuth: 0.6 } };
}

/* ---------------- Dashboard: octagon enclosure, screen, shift lights ---------------- */
function buildDashboard() {
  const g = new THREE.Group();
  const shell = mat(0x17181a, 0.55, 0.05);
  const W = 9.6, H = 7, c = 1.6, D = 2.6;
  const s = new THREE.Shape();
  s.moveTo(-W / 2 + c, -H / 2); s.lineTo(W / 2 - c, -H / 2); s.lineTo(W / 2, -H / 2 + c);
  s.lineTo(W / 2, H / 2 - c); s.lineTo(W / 2 - c, H / 2); s.lineTo(-W / 2 + c, H / 2);
  s.lineTo(-W / 2, H / 2 - c); s.lineTo(-W / 2, -H / 2 + c); s.closePath();
  const sw = 6.4, sh = 4.0, sy = -0.55;
  const hole = new THREE.Path();
  hole.moveTo(-sw / 2, sy - sh / 2); hole.lineTo(sw / 2, sy - sh / 2); hole.lineTo(sw / 2, sy + sh / 2); hole.lineTo(-sw / 2, sy + sh / 2); hole.closePath();
  s.holes.push(hole);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3 }), shell);
  body.position.z = -D;
  g.add(body);
  // screen sits a little behind the faceplate
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex('dash-screen.jpg'), toneMapped: false }));
  screen.position.set(0, sy, -0.25);
  g.add(screen);
  g.add(box(sw + 0.2, sh + 0.2, 0.2, mat(0x0c0c0d, 0.4), 0, sy, -0.4));
  // LED shift light bar: 5 lit green, 3 off
  for (let i = 0; i < 8; i++) {
    const lit = i < 5;
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.12),
      new THREE.MeshStandardMaterial({ color: lit ? 0x7dff8a : 0x3a2c22, emissive: lit ? 0x37ff5a : 0x000000, emissiveIntensity: lit ? 2.2 : 0, roughness: 0.4 }));
    led.position.set(-2.2 + i * 0.63, H / 2 - 0.95, 0.14);
    g.add(led);
  }
  // clamp mount on the back
  const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 24), shell);
  mount.rotation.x = Math.PI / 2; mount.position.set(0, -1, -D - 0.9);
  g.add(mount);
  g.position.y = H / 2;
  const wrap = new THREE.Group(); wrap.add(g);
  return { group: wrap, view: { polar: 1.4, azimuth: 0.35 } };
}

/* ---------------- Bag: dark denim messenger, Gengar face, wavy strap ---------------- */
function buildBag() {
  const g = new THREE.Group();
  const denim = mat(0x2d2d30, 0.95);
  const W = 9, H = 6.2, D = 1.3;
  const bag = roundBox(W, H, D, 0.4, denim);
  bag.position.y = H / 2;
  g.add(bag);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.5, (W - 0.5) * 596 / 870), mat(0xffffff, 0.95, 0, { map: tex('bag-face.jpg') }));
  face.scale.y = (H - 0.5) / ((W - 0.5) * 596 / 870);
  face.position.set(0, H / 2, D / 2 + 0.02);
  g.add(face);
  // strap: black and white zigzag ribbon over the top
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (t - 0.5) * (W - 1);
    const y = H - 0.2 + Math.sin(t * Math.PI) * 7.5;
    pts.push(new THREE.Vector3(x, y, -0.1 * Math.sin(t * Math.PI)));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const c = document.createElement('canvas'); c.width = 512; c.height = 32;
  const cx = c.getContext('2d'); cx.fillStyle = '#f2f2f2'; cx.fillRect(0, 0, 512, 32);
  cx.fillStyle = '#111'; cx.beginPath(); cx.moveTo(0, 32);
  for (let x = 0; x <= 512; x += 16) cx.lineTo(x, (x / 16) % 2 ? 8 : 20);
  cx.lineTo(512, 32); cx.fill();
  const stex = new THREE.CanvasTexture(c); stex.colorSpace = THREE.SRGBColorSpace; stex.wrapS = THREE.RepeatWrapping; stex.repeat.set(10, 1);
  const strapGeo = new THREE.TubeGeometry(curve, 120, 0.28, 8, false);
  strapGeo.scale(1, 1, 0.35);
  const strap = new THREE.Mesh(strapGeo, mat(0xffffff, 0.8, 0, { map: stex }));
  g.add(strap);
  // snaps
  [-1, 1].forEach((sx) => { const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), mat(0xbfc3c8, 0.3, 1)); snap.rotation.x = Math.PI / 2; snap.position.set(sx * 3.95, H * 0.62, D / 2 + 0.05); g.add(snap); });
  return { group: g, view: { polar: 1.4, azimuth: 0.3 } };
}

/* ---------------- Backpack: black body, blue flap, white star, red strap ---------------- */
function buildBackpack() {
  const g = new THREE.Group();
  const black = mat(0x161616, 0.95), blue = mat(0x1f45a8, 0.9), red = mat(0xd8201e, 0.85), white = mat(0xe8eef4, 0.95);
  const W = 7.6, H = 8.4, D = 2.6;
  const body = roundBox(W, H, D, 0.5, black);
  body.position.y = H / 2;
  g.add(body);
  const flap = roundBox(W - 0.6, 1.6, D + 0.25, 0.3, blue);
  flap.position.y = H - 0.2;
  g.add(flap);
  const flapFront = roundBox(W - 0.8, 1.2, 0.3, 0.12, blue);
  flapFront.position.set(0, H - 1.0, D / 2 + 0.1);
  g.add(flapFront);
  // puffy four point star
  const s = new THREE.Shape();
  const outer = 3.3, inner = 0.95;
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 4 + i * Math.PI / 4;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else {
      const pa = a - Math.PI / 8, pr = i % 2 === 0 ? inner * 1.25 : inner * 1.25;
      s.quadraticCurveTo(Math.cos(pa) * pr, Math.sin(pa) * pr, x, y);
    }
  }
  s.quadraticCurveTo(Math.cos(Math.PI / 4 - Math.PI / 8) * inner * 1.25, Math.sin(Math.PI / 4 - Math.PI / 8) * inner * 1.25, Math.cos(Math.PI / 4) * outer, Math.sin(Math.PI / 4) * outer);
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.45, bevelSize: 0.35, bevelSegments: 8, curveSegments: 16 }), white);
  star.position.set(0, H * 0.42, D / 2 + 0.3);
  g.add(star);
  // red tie at the top of the star
  const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.35, 6), red);
  tie.rotation.x = Math.PI / 2; tie.position.set(0, H - 1.9, D / 2 + 0.55);
  g.add(tie);
  // padded red strap: top handle down the back
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, H + 0.3, -0.2), new THREE.Vector3(-0.8, H + 1.6, -0.4), new THREE.Vector3(0.8, H + 1.6, -0.4),
    new THREE.Vector3(1.6, H + 0.2, -0.9), new THREE.Vector3(2.6, H * 0.5, -D / 2 - 0.45), new THREE.Vector3(3.0, 0.8, -D / 2 - 0.4),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.42, 12, false), red));
  const curve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.4, H + 0.3, -0.2), new THREE.Vector3(-2.2, H * 0.6, -D / 2 - 0.5), new THREE.Vector3(-3.0, 0.8, -D / 2 - 0.4),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve2, 60, 0.42, 12, false), red));
  return { group: g, view: { polar: 1.36, azimuth: 0.4 } };
}

const BUILDERS = { can: buildCan, chair: buildChair, lamp: buildLamp, dashboard: buildDashboard, bag: buildBag, backpack: buildBackpack };

function mount(el) {
  const build = BUILDERS[el.dataset.model];
  if (!build) return;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  el.appendChild(renderer.domElement);
  el.classList.add('is-3d');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3a32, 0.7));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 6;
  scene.add(sun);

  const { group, view } = build();
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(group);
  const bb = new THREE.Box3().setFromObject(group);
  const size = bb.getSize(new THREE.Vector3());
  const center = bb.getCenter(new THREE.Vector3());
  group.position.x -= center.x; group.position.z -= center.z; group.position.y -= bb.min.y;
  const radius = size.length() / 2;
  const cy = size.y / 2;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(radius * 8, radius * 8), new THREE.ShadowMaterial({ opacity: 0.28 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);
  sun.position.set(radius * 1.2, radius * 2.6, radius * 1.6);
  sun.target.position.set(0, cy, 0); scene.add(sun.target);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -radius * 1.5; sc.right = sc.top = radius * 1.5; sc.near = 0.1; sc.far = radius * 8;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, radius * 40);
  const fit = Number(el.dataset.fit || 1);
  const dist = (radius / Math.sin(THREE.MathUtils.degToRad(14))) * 1.05 * fit;
  const polar = view.polar || 1.3, az = (view.azimuth || 0) + (Number(el.dataset.turn) || 0);
  camera.position.set(Math.sin(polar) * Math.sin(az) * dist, cy + Math.cos(polar) * dist, Math.sin(polar) * Math.cos(az) * dist);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, cy, 0);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.62;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 1.6;
  controls.update();
  // let phones still scroll the page past the model
  renderer.domElement.style.touchAction = 'pan-y';

  // Drag spins; a tap still counts as a click (the can card opens its lightbox)
  let downX = 0, downY = 0, idle;
  renderer.domElement.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; controls.autoRotate = false; el.classList.add('is-grabbing'); });
  window.addEventListener('pointerup', () => {
    el.classList.remove('is-grabbing');
    clearTimeout(idle);
    if (!reduced) idle = setTimeout(() => { controls.autoRotate = true; }, 2500);
  });
  renderer.domElement.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  function resize() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el);
  resize();

  let running = false;
  const loop = () => { controls.update(); renderer.render(scene, camera); };
  const setRunning = (on) => { if (on === running) return; running = on; renderer.setAnimationLoop(on ? loop : null); if (!on) loop(); };
  new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { rootMargin: '100px' }).observe(el);
  THREE.DefaultLoadingManager.onLoad = () => loop();
  loop();
}

function init() {
  const els = document.querySelectorAll('[data-model]');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); try { mount(e.target); } catch (err) { console.warn('3D viewer failed', err); } } });
  }, { rootMargin: '300px' });
  els.forEach((el) => io.observe(el));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
