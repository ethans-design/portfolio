// Homepage playground: Ethan's objects drop from above the screen, land on the bottom
// of whatever part of the page you're looking at, and can be grabbed and thrown
// anywhere. They land on and ride headings, text, cards and the photo, and those
// react when hit. A see-through, click-through layer fixed over the page.
// three.js for drawing, cannon-es for physics. Bundled into assets/3d/playground.js.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILDERS } from './models.js';

const ITEMS = [
  { key: 'chair', size: 5.2, mass: 4, href: 'hardgoods/index.html#chair' },
  { key: 'lamp', size: 3.7, mass: 2.5, href: 'hardgoods/index.html#lamp' },
  { key: 'can', size: 2.6, mass: 0.6, round: true },
  { key: 'dashboard', size: 2.9, mass: 1.2, href: 'hardgoods/index.html#dashboard' },
  { key: 'backpack', size: 3.3, mass: 1.4, href: 'hardgoods/index.html#backpack' },
  { key: 'bag', size: 3.2, mass: 0.8, href: 'hardgoods/index.html#bag' },
];
// page things the objects can land on, and how each one reacts to a hit
const SURFACES = [
  ['main h1', 'letters'],
  ['.about-text p', 'words'],
  ['.about-photo', 'spin'],
  ['.project-card', 'wobble'],
  ['.filter', 'pop'],
  ['.skills-list li', 'pop'],
];

function splitText(el, mode) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        const parts = mode === 'letters' ? [...n.textContent] : n.textContent.split(/(\s+)/);
        parts.forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
          const s = document.createElement('span');
          s.className = 'hop'; s.textContent = t;
          frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
}

function react(el, kind, clientX, strength) {
  const k = Math.min(1, strength / 25);
  if (kind === 'letters' || kind === 'words') {
    const reach = kind === 'letters' ? 160 : 220;
    el.querySelectorAll('.hop').forEach((s) => {
      const r = s.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - clientX);
      if (d > reach) return;
      const f = (1 - d / reach) * k;
      s.animate([
        { transform: 'translateY(0) rotate(0)' },
        { transform: `translateY(${-(kind === 'letters' ? 34 : 16) * f}px) rotate(${(Math.random() - 0.5) * 30 * f}deg)`, offset: 0.35 },
        { transform: 'translateY(0) rotate(0)' },
      ], { duration: 520 + Math.random() * 160, delay: d * 0.9, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    });
  } else if (kind === 'spin') {
    el.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${Math.random() < 0.5 ? 360 : -360}deg)` }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1)' });
  } else if (kind === 'wobble') {
    const r = el.getBoundingClientRect();
    const side = clientX < r.left + r.width / 2 ? -1 : 1;
    const a = 4 * k * side;
    el.animate([
      { rotate: '0deg', scale: '1' }, { rotate: `${a}deg`, scale: `${1 - 0.03 * k}` },
      { rotate: `${-a * 0.6}deg` }, { rotate: `${a * 0.3}deg` }, { rotate: '0deg', scale: '1' },
    ], { duration: 700, easing: 'ease-out' });
  } else if (kind === 'pop') {
    el.animate([{ scale: '1' }, { scale: `${1 + 0.12 * k}`, offset: 0.3 }, { scale: '1' }], { duration: 380, easing: 'ease-out' });
  }
}

function start() {
  const U = window.innerWidth < 700 ? 30 : 40; // css px per world unit
  const shrink = window.innerWidth < 700 ? 0.78 : 1;

  const canvas = document.createElement('canvas');
  canvas.className = 'toybox';
  // inline so it is pinned to the screen even if an old cached stylesheet is in use
  Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', zIndex: '40', pointerEvents: 'none' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  document.documentElement.classList.add('toy-on');
  const tag = document.createElement('span');
  tag.className = 'toybox-tag';
  Object.assign(tag.style, { position: 'fixed', left: '0', top: '0', zIndex: '41', pointerEvents: 'none' });
  tag.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tag);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3a32, 0.8));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.0);
  sun.position.set(-0.6, 1, 1.2);
  scene.add(sun);
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, 0.1, 200);
  camera.position.z = 60;

  // physics, in a thin slab the size of the screen: y = 0 is the bottom edge
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -55, 0) });
  world.allowSleep = true;
  const stuff = new CANNON.Material('stuff');
  const hard = new CANNON.Material('hard');
  world.addContactMaterial(new CANNON.ContactMaterial(stuff, stuff, { friction: 0.35, restitution: 0.4 }));
  world.addContactMaterial(new CANNON.ContactMaterial(stuff, hard, { friction: 0.45, restitution: 0.45 }));
  const plane = (rx, ry) => { const b = new CANNON.Body({ mass: 0, material: hard, shape: new CANNON.Plane() }); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b; };
  const floor = plane(-Math.PI / 2, 0), ceil = plane(Math.PI / 2, 0);
  const left = plane(0, Math.PI / 2), right = plane(0, -Math.PI / 2);
  const back = plane(0, 0), front = plane(0, Math.PI);

  const objects = [];
  const pickables = [];
  let VW = 1, VH = 1, ZH = 2;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    VW = w / U; VH = h / U;
    camera.left = 0; camera.right = VW; camera.top = VH; camera.bottom = 0;
    camera.updateProjectionMatrix();
    floor.position.set(0, 0, 0);
    ceil.position.set(0, VH + 14, 0);
    left.position.set(0, 0, 0);
    right.position.set(VW, 0, 0);
    back.position.set(0, 0, -ZH);
    front.position.set(0, 0, ZH);
    objects.forEach(({ body }) => { if (body.position.x > VW - 0.5) { body.position.x = VW - 2; body.wakeUp(); } });
  }

  // the objects
  ITEMS.forEach((item) => {
    const { group } = BUILDERS[item.key]();
    const box = new THREE.Box3();
    group.updateMatrixWorld(true);
    group.traverse((o) => { if (o.isMesh && !o.userData.noCollide) box.expandByObject(o); });
    const size = box.getSize(new THREE.Vector3());
    const k = (item.size * shrink) / Math.max(size.x, size.y, size.z);
    group.position.sub(box.getCenter(new THREE.Vector3()));
    const holder = new THREE.Group();
    holder.add(group);
    holder.scale.setScalar(k);
    scene.add(holder);
    const half = size.clone().multiplyScalar(k / 2);
    ZH = Math.max(ZH, Math.max(half.x, half.z) + 0.05);
    const body = new CANNON.Body({ mass: item.mass, material: stuff, linearDamping: 0.03, angularDamping: 0.15, sleepSpeedLimit: 0.2, sleepTimeLimit: 0.8 });
    if (item.round) body.addShape(new CANNON.Cylinder(Math.max(half.x, half.z), Math.max(half.x, half.z), half.y * 2, 16));
    else if (item.key === 'chair') {
      // chair: the seat block plus the tall back, so it doesn't float on its own bounding box
      const seatH = half.y * 0.45, backD = half.z * 0.18;
      body.addShape(new CANNON.Box(new CANNON.Vec3(half.x, seatH, half.z)), new CANNON.Vec3(0, -half.y + seatH, 0));
      body.addShape(new CANNON.Box(new CANNON.Vec3(half.x * 0.85, half.y, backD)), new CANNON.Vec3(0, 0, -half.z + backD));
    } else body.addShape(new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)));
    world.addBody(body);
    const obj = { item, holder, body, half };
    holder.traverse((o) => { if (o.isMesh) { o.userData.obj = obj; pickables.push(o); } });
    objects.push(obj);
    body.addEventListener('collide', (e) => onHit(obj, e));
  });

  // page surfaces: thin kinematic shelves on top of each element, kept in step with scrolling
  const shelves = [];
  SURFACES.forEach(([sel, kind]) => document.querySelectorAll(sel).forEach((el) => {
    if (kind === 'letters' || kind === 'words') splitText(el, kind);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: hard, shape: new CANNON.Box(new CANNON.Vec3(1, 0.2, 1)) });
    body.position.set(-999, -999, 0);
    world.addBody(body);
    const s = { el, kind, body, on: false, w: 0, lastHit: 0 };
    body.shelf = s;
    shelves.push(s);
  }));
  function syncShelves(dt) {
    shelves.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      const topY = (window.innerHeight - r.top) / U;
      const w = r.width / U / 2;
      const visible = r.width > 0 && r.height > 0 && topY > 0.3 && topY < VH - 0.3;
      if (!visible) {
        if (s.on) { s.on = false; s.body.position.set(-999, -999, 0); s.body.velocity.set(0, 0, 0); }
        return;
      }
      if (Math.abs(w - s.w) > 0.01) {
        s.body.shapes[0].halfExtents.set(w, 0.2, ZH);
        s.body.shapes[0].updateConvexPolyhedronRepresentation();
        s.body.updateBoundingRadius();
        s.body.aabbNeedsUpdate = true;
        s.w = w;
      }
      const x = (r.left + r.width / 2) / U, y = topY - 0.2;
      if (s.on && dt > 0) s.body.velocity.set((x - s.body.position.x) / dt, (y - s.body.position.y) / dt, 0);
      else s.body.velocity.set(0, 0, 0);
      s.body.position.set(x, y, 0);
      if (!s.on) { s.on = true; objects.forEach((o) => o.body.wakeUp()); }
    });
  }
  // scrolling moves the shelves; wake everything so riders follow and fallers fall
  let scrolled = false;
  window.addEventListener('scroll', () => { scrolled = true; }, { passive: true });

  function onHit(obj, e) {
    const s = e.body.shelf;
    if (!s) return;
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    const now = performance.now();
    if (v < 6 || now - s.lastHit < 250) return;
    s.lastHit = now;
    react(s.el, s.kind, obj.body.position.x * U, v);
  }

  function drop() {
    const order = objects.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((idx, j) => {
      const { body, half } = objects[idx];
      const pad = Math.max(half.x, half.y) + 0.3;
      body.position.set(pad + Math.random() * Math.max(0.1, VW - pad * 2), VH + 3 + j * 3.5, 0);
      body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      body.velocity.set((Math.random() - 0.5) * 6, 0, 0);
      body.angularVelocity.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);
      body.wakeUp();
    });
  }

  // grabbing: the layer lets clicks through, so listen on the page and only take
  // the pointer when it lands on an object
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hand = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
  hand.collisionResponse = false;
  world.addBody(hand);
  let joint = null, held = null, hovered = null, downAt = null;
  function pick(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? { obj: hit.object.userData.obj, point: hit.point } : null;
  }
  const toWorld = (x, y) => [x / U, (window.innerHeight - y) / U];

  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const hit = pick(e.clientX, e.clientY);
    if (!hit) return;
    e.preventDefault();
    held = hit.obj;
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    const b = held.body;
    hand.position.set(hit.point.x, hit.point.y, 0);
    const local = b.pointToLocalFrame(new CANNON.Vec3(hit.point.x, hit.point.y, b.position.z));
    joint = new CANNON.PointToPointConstraint(b, local, hand, new CANNON.Vec3(0, 0, 0), 500 * b.mass);
    world.addConstraint(joint);
    b.angularDamping = 0.7;
    b.wakeUp();
    document.documentElement.classList.add('toy-grabbing');
    tag.classList.remove('is-on');
  });
  // phones: a finger that lands on an object drags it instead of scrolling
  window.addEventListener('touchstart', (e) => { if (held) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchmove', (e) => { if (held) e.preventDefault(); }, { passive: false });

  window.addEventListener('pointermove', (e) => {
    if (held) {
      const [x, y] = toWorld(e.clientX, e.clientY);
      hand.position.set(THREE.MathUtils.clamp(x, 0.2, VW - 0.2), THREE.MathUtils.clamp(y, 0.2, VH + 6), 0);
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const hit = pick(e.clientX, e.clientY);
    hovered = hit ? hit.obj : null;
    document.documentElement.classList.toggle('toy-over', !!hovered);
    if (hovered) {
      tag.textContent = hovered.item.key === 'can' ? 'mnty can' : hovered.item.key;
      tag.style.transform = `translate(${e.clientX + 14}px, ${e.clientY - 30}px)`;
      tag.classList.add('is-on');
    } else tag.classList.remove('is-on');
  });

  function release(e) {
    if (!held) return;
    world.removeConstraint(joint);
    joint = null;
    const b = held.body;
    b.angularDamping = 0.15;
    const v = b.velocity, max = 45, len = v.length();
    if (len > max) v.scale(max / len, v);
    v.z = 0;
    const tapped = e && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && performance.now() - downAt.t < 260;
    if (tapped && e.detail >= 2) {
      if (held.item.href) window.location.href = held.item.href;
      else document.querySelector('[data-model="can"]')?.closest('button')?.click();
    }
    held = null;
    document.documentElement.classList.remove('toy-grabbing');
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // a click that ends a drag or throw shouldn't also follow a link underneath
  window.addEventListener('click', (e) => {
    if (downAt && performance.now() - downAt.t < 3000) { e.preventDefault(); e.stopPropagation(); }
    downAt = null;
  }, true);

  window.addEventListener('resize', resize);
  resize();
  syncShelves(0);
  drop();
  document.querySelectorAll('[data-drop-again]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); drop(); }));

  const timer = new THREE.Timer();
  let needsRender = true;
  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 1 / 20);
    syncShelves(dt);
    if (scrolled) { objects.forEach((o) => o.body.wakeUp()); scrolled = false; }
    world.step(1 / 60, dt, 4);
    let moving = !!held;
    objects.forEach(({ holder, body }) => {
      if (body.position.y < -4 || body.position.x < -4 || body.position.x > VW + 4) {
        body.position.set(VW / 2, VH + 3, 0); body.velocity.set(0, 0, 0); body.wakeUp();
      }
      if (body.sleepState !== CANNON.Body.SLEEPING) moving = true;
      holder.position.copy(body.position);
      holder.quaternion.copy(body.quaternion);
    });
    if (moving || needsRender) { renderer.render(scene, camera); needsRender = false; }
  });
  THREE.DefaultLoadingManager.onLoad = () => { needsRender = true; };
  setTimeout(() => { needsRender = true; }, 1500);
  window.addEventListener('resize', () => { needsRender = true; });

  if (location.search.includes('pgdebug')) {
    window.__pg = {
      screen(key) {
        const o = objects.find((x) => x.item.key === key);
        return [o.body.position.x * U, window.innerHeight - o.body.position.y * U, o.body.position.y];
      },
      drop,
    };
  }
}

function init() {
  // people who ask for less motion get the page without things falling on it
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { start(); } catch (err) { console.warn('playground failed', err); }
}
if (document.readyState === 'complete') init();
else window.addEventListener('load', init);
