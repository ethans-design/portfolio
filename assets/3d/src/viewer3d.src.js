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
function roundBox(w, h, d, r, m, corner = r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2, k = corner;
  const r_ = r; r = k;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  r = r_;
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelSegments: 8, curveSegments: 12 });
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

/* ---------------- Chair: black painted throne, sawtooth pointed back, log arms ---------------- */
function buildChair() {
  const g = new THREE.Group();
  const paint = mat(0xffffff, 0.55, 0, { map: woodTexture('#2b2927', '#111', '#4a4642') });
  const log = mat(0xffffff, 0.85, 0, { map: woodTexture('#2c2b2a', '#111', '#5a5753') });
  const W = 6.4, D = 5.4, seatY = 4.4, peak = 15.5;
  const back = new THREE.Group();
  // back: vertical boards from the floor up, stepping up to the peak, each capped with a tall little pyramid
  const n = 13, sw = W / n, peakX = 0, bt = sw - 0.05; // 13 2x2s
  const outline = (x) => peak - Math.abs(x - peakX) * 1.55;
  const capH = sw * 1.25;
  const capGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  capGeo.rotateY(Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const xc = -W / 2 + sw / 2 + i * sw, bw = sw - 0.05;
    const h = outline(xc) - capH;
    const slat = box(bw, h, bt, paint, xc, h / 2, bt / 2);
    back.add(slat);
    const cap = new THREE.Mesh(capGeo, paint);
    cap.scale.set(bw, capH, bt);
    cap.position.set(xc, h + capH / 2, bt / 2);
    back.add(cap);
  }
  back.position.z = -D / 2;
  back.rotation.x = -0.07; // slight lean back
  g.add(back);
  // seat: boards running front to back on side rails
  const ns = 11, ss = (W - 0.3) / ns;
  for (let i = 0; i < ns; i++) g.add(box(ss - 0.07, 0.22, D - 0.4, paint, -W / 2 + 0.15 + ss / 2 + i * ss, seatY, 0.1));
  g.add(box(W, 0.55, 0.3, paint, 0, seatY - 0.38, D / 2 - 0.05));
  [-1, 1].forEach((sx) => g.add(box(0.3, 0.55, D - 0.3, paint, sx * (W / 2 - 0.1), seatY - 0.38, 0)));
  // rough log front legs running up into log arms
  const knobby = (r0, r1, h) => {
    const geo = new THREE.CylinderGeometry(r0, r1, h, 10, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getY(i) * 3.1 + i) * 0.06); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals();
    return geo;
  };
  const armY = seatY + 2.6;
  [-1, 1].forEach((sx) => {
    const leg = new THREE.Mesh(knobby(0.32, 0.38, armY), log);
    leg.position.set(sx * (W / 2 + 0.25), armY / 2, D / 2 - 0.2);
    leg.rotation.z = sx * 0.03;
    g.add(leg);
    const arm = new THREE.Mesh(knobby(0.34, 0.3, D + 0.5), log);
    arm.rotation.x = Math.PI / 2; arm.position.set(sx * (W / 2 + 0.25), armY, 0.05);
    g.add(arm);
    const rear = new THREE.Mesh(knobby(0.3, 0.34, armY), log);
    rear.position.set(sx * (W / 2 + 0.25), armY / 2, -D / 2 + 0.35);
    g.add(rear);
  });
  return { group: g, view: { polar: 1.22, azimuth: 0.5 } };
}

/* ---------------- Lamp: boxy slatted body, slotted lid, floating stepped plates, cross finial ---------------- */
function buildLamp() {
  const g = new THREE.Group();
  const wood = mat(0xffffff, 0.7, 0, { map: woodTexture('#3e2a1d', '#24170f', '#6a4c36') });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffb8ac, emissive: 0xff6a64, emissiveIntensity: 1.5, roughness: 0.6 });
  const S = 5.2, H = 8.2, t = 0.16;
  g.add(box(S + 0.5, t, S + 0.5, wood, 0, t / 2, 0));               // base plate
  g.add(box(S - 0.4, H - 0.2, S - 0.4, glowMat, 0, t + H / 2, 0));  // diffuser
  // four wide boards per side with glowing gaps
  const nb = 4, bw = 0.95, gap = (S - nb * bw) / (nb - 1);
  for (let side = 0; side < 4; side++) {
    const holder = new THREE.Group(); holder.rotation.y = side * Math.PI / 2;
    for (let i = 0; i < nb; i++) holder.add(box(bw, H, t, wood, -S / 2 + bw / 2 + i * (bw + gap), t + H / 2, S / 2 - t / 2));
    g.add(holder);
  }
  let y = t + H;
  // lid with laser cut slots
  g.add(box(S + 0.6, t, S + 0.6, wood, 0, y + t / 2, 0));
  const slotM = mat(0x140c07, 0.9);
  for (let side = 0; side < 4; side++) {
    const holder = new THREE.Group(); holder.rotation.y = side * Math.PI / 2;
    for (let i = 0; i < 7; i++) holder.add(box(0.34, 0.02, 0.09, slotM, -S / 2 + 0.6 + i * ((S - 1.2) / 6), y + t + 0.005, S / 2 - 0.1));
    g.add(holder);
  }
  // stepped plates, each floating a little above the last on a centre post
  y += t;
  const plates = [S - 0.3, S - 1.5, S - 2.7, S - 3.7];
  plates.forEach((w, i) => { y += i === 0 ? 0.25 : 0.45; g.add(box(w, t, w, wood, 0, y + t / 2, 0)); y += t; });
  g.add(box(0.3, y - (t + H) + 0.05, 0.3, wood, 0, (t + H + y) / 2, 0));
  // cross finial: two notched fins slotted together
  g.add(box(0.9, 0.3, 0.1, wood, 0, y + 0.15, 0));
  g.add(box(0.1, 0.3, 0.9, wood, 0, y + 0.15, 0));
  const light = new THREE.PointLight(0xff8a7a, 25, 18, 1.6);
  light.position.set(0, 3.5, 0);
  g.add(light);
  return { group: g, view: { polar: 1.2, azimuth: 0.6 } };
}

// The dash's driving screen, drawn flat: gear, speed, RPM arc, lap times
function drivingScreen() {
  const c = document.createElement('canvas'); c.width = 960; c.height = 600;
  const x = c.getContext('2d');
  x.fillStyle = '#0d1418'; x.fillRect(0, 0, 960, 600);
  const cx = 480, cy = 370, r0 = 255, r1 = 300, segs = 28;
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI + (i / segs) * Math.PI + 0.012, a1 = Math.PI + ((i + 1) / segs) * Math.PI - 0.012;
    const f = i / (segs - 1);
    x.fillStyle = f < 0.6 ? '#35e04f' : f < 0.82 ? '#ffd21f' : '#ff3b2a';
    x.beginPath(); x.arc(cx, cy, r1, a0, a1); x.arc(cx, cy, r0, a1, a0, true); x.closePath(); x.fill();
  }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#ffffff'; x.font = '900 230px Arial, sans-serif'; x.fillText('N', cx, 360);
  x.font = '800 80px Arial, sans-serif'; x.fillStyle = '#e9f2f5'; x.fillText('0', 335, 330);
  x.font = '700 26px Arial, sans-serif'; x.fillStyle = '#b8f0c0'; x.fillText('SPEED', 335, 372);
  x.font = '800 40px Courier New, monospace'; x.fillStyle = '#ff5a2a'; x.fillText('0000', 630, 318);
  x.font = '700 26px Arial, sans-serif'; x.fillStyle = '#ff8a6a'; x.fillText('RPM', 630, 372);
  x.strokeStyle = '#3a4a52'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(20, 420); x.lineTo(940, 420); x.moveTo(330, 430); x.lineTo(330, 590); x.moveTo(630, 430); x.lineTo(630, 590); x.stroke();
  x.font = '800 34px Arial, sans-serif'; x.fillStyle = '#e9f2f5';
  x.fillText('LAP 1', 175, 480); x.fillText('LAST', 480, 480); x.fillText('BEST', 785, 480);
  x.font = '800 44px Courier New, monospace'; x.fillStyle = '#ffffff'; x.fillText('3:08.680', 175, 550);
  x.fillStyle = '#8fa1a8'; x.fillText('-:--.---', 480, 550);
  x.fillStyle = '#8f9cff'; x.fillText('-:--.---', 785, 550);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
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
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: drivingScreen(), toneMapped: false }));
  screen.position.set(0, sy, -0.25);
  g.add(screen);
  g.add(box(sw + 0.2, sh + 0.2, 0.2, mat(0x0c0c0d, 0.4), 0, sy, -0.4));
  // LED shift light bar: 5 lit green, 3 off
  for (let i = 0; i < 8; i++) {
    const col = [0x2bff4a, 0x2bff4a, 0x2bff4a, 0xd8ff2a, 0xffd21f, 0xff9a1a, 0xff6a14, 0xff2a1a][i];
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.12),
      new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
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

/* ---------------- Bag: thin denim messenger, Gengar face, wavy strap ---------------- */
function buildBag() {
  const g = new THREE.Group();
  const denim = mat(0x343033, 0.95);
  const W = 9, H = W * 544 / 810, D = 0.5;
  const bag = roundBox(W, H, D, 0.16, denim);
  bag.position.y = H / 2;
  g.add(bag);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat(0xffffff, 0.95, 0, { map: tex('bag-face.jpg') }));
  face.position.set(0, H / 2, D / 2 + 0.004);
  g.add(face);
  // strap: black and white zigzag ribbon over the top
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(new THREE.Vector3((t - 0.5) * (W - 0.6), H - 0.15 + Math.sin(t * Math.PI) * 7.5, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const c = document.createElement('canvas'); c.width = 512; c.height = 32;
  const cx = c.getContext('2d'); cx.fillStyle = '#f2f2f2'; cx.fillRect(0, 0, 512, 32);
  cx.fillStyle = '#111'; cx.beginPath(); cx.moveTo(0, 32);
  for (let x = 0; x <= 512; x += 16) cx.lineTo(x, (x / 16) % 2 ? 8 : 20);
  cx.lineTo(512, 32); cx.fill();
  const stex = new THREE.CanvasTexture(c); stex.colorSpace = THREE.SRGBColorSpace; stex.wrapS = THREE.RepeatWrapping; stex.repeat.set(10, 1);
  const strapGeo = new THREE.TubeGeometry(curve, 120, 0.26, 8, false);
  strapGeo.scale(1, 1, 0.3);
  g.add(new THREE.Mesh(strapGeo, mat(0xffffff, 0.8, 0, { map: stex })));
  return { group: g, view: { polar: 1.42, azimuth: 0.3 } };
}

/* ---------------- Backpack: black body, one-piece blue flap, puffy star, Greninja crest, red side strap ---------------- */
function buildBackpack() {
  const g = new THREE.Group();
  const black = mat(0x161616, 0.95), blue = mat(0x1f45a8, 0.88), red = mat(0xd8201e, 0.8), white = mat(0xe6edf4, 0.95);
  const W = 7.6, H = 8.4, D = 1.9;
  const body = roundBox(W, H, D, 0.6, black, 1.3);
  body.position.y = H / 2;
  g.add(body);

  // flap: one piece of fabric over the top and down the front (side profile extruded across)
  const T = 0.22, fz0 = -D / 2 - 0.15, fz1 = D / 2 + 0.1, top = H + 0.5, drop = 2.0, rr = 0.45;
  const p = new THREE.Shape();
  // drawn in (z, y); negated z because the extrusion is turned sideways below
  const P = (z, y) => [-z, y];
  p.moveTo(...P(fz0, top - 0.5));
  p.lineTo(...P(fz0, top + T - rr)); p.quadraticCurveTo(...P(fz0, top + T), ...P(fz0 + rr, top + T));
  p.lineTo(...P(fz1 + T - rr, top + T)); p.quadraticCurveTo(...P(fz1 + T, top + T), ...P(fz1 + T, top + T - rr));
  p.lineTo(...P(fz1 + T, top - drop)); p.lineTo(...P(fz1, top - drop));
  p.lineTo(...P(fz1, top - rr + 0.1)); p.quadraticCurveTo(...P(fz1, top), ...P(fz1 - rr + 0.1, top));
  p.lineTo(...P(fz0 + rr, top)); p.quadraticCurveTo(...P(fz0 + T, top), ...P(fz0 + T, top - rr));
  p.lineTo(...P(fz0 + T, top - 0.5)); p.closePath();
  const fw = W + 0.1;
  const flapGeo = new THREE.ExtrudeGeometry(p, { depth: fw, bevelEnabled: true, bevelThickness: 0.28, bevelSize: 0.12, bevelSegments: 8, curveSegments: 14 });
  flapGeo.translate(0, 0, -fw / 2);
  const flap = new THREE.Mesh(flapGeo, blue);
  flap.rotation.y = Math.PI / 2;
  g.add(flap);

  // puffy four point star, like a stuffed pillow
  // shuriken: a small square with a triangle on each side (base = the side), turned so the points sit on the diagonals
  const s = new THREE.Shape();
  const hs = 0.85, blade = 2.9, fr = 0.45; // fr: fillet on every corner
  const raw = [[-hs, hs], [0, hs + blade], [hs, hs], [hs + blade, 0], [hs, -hs], [0, -hs - blade], [-hs, -hs], [-hs - blade, 0]];
  const rot = Math.PI / 4;
  const SP = raw.map(([x, y]) => new THREE.Vector2(x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)));
  SP.forEach((v, i) => {
    const prev = SP[(i + SP.length - 1) % SP.length], next = SP[(i + 1) % SP.length];
    const r = i % 2 ? fr * 0.6 : fr; // tips a touch sharper than the inner corners
    const a1 = v.clone().add(prev.clone().sub(v).setLength(r)), a2 = v.clone().add(next.clone().sub(v).setLength(r));
    if (i === 0) s.moveTo(a1.x, a1.y); else s.lineTo(a1.x, a1.y);
    s.quadraticCurveTo(v.x, v.y, a2.x, a2.y);
  });
  s.closePath();
  const starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.3, bevelSegments: 14, curveSegments: 12 });
  const star = new THREE.Mesh(starGeo, white);
  star.position.set(0, H * 0.4, D / 2 + 0.75);
  g.add(star);

  // red crest on the flap: Ash-Greninja's head crest, pointing down into the star
  // crest: right half traced from Ethan's photo, mirrored so it is symmetric
  const half = [[0, 0.70], [1.12, 0.73], [1.20, 0.54], [0.91, 0.26], [1.07, -0.07], [0.44, -0.75], [0, -0.62]];
  const crestPts = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const c = new THREE.Shape();
  crestPts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  const crest = new THREE.Mesh(new THREE.ExtrudeGeometry(c, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.1, bevelSegments: 6 }), red);
  crest.position.set(0, (top + T + top - drop) / 2, fz1 + T + 0.1);
  g.add(crest);

  // padded red crossbody strap across the back, top corner to the opposite bottom corner
  const bz = -D / 2 - 0.5;
  const strap = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-W / 2 + 0.5, H - 0.3, -D / 2 + 0.1), new THREE.Vector3(-W / 2 + 1.2, H - 1.1, bz),
    new THREE.Vector3(0, H / 2, bz - 0.15),
    new THREE.Vector3(W / 2 - 1.2, 1.1, bz), new THREE.Vector3(W / 2 - 0.5, 0.4, -D / 2 + 0.1),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 100, 0.45, 14, false), red));
  return { group: g, view: { polar: 1.36, azimuth: 0.45 } };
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
