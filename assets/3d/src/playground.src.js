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
  { key: 'chair', turn: 0.55, size: 5.2, mass: 4, href: 'hardgoods/index.html#chair' },
  { key: 'lamp', turn: 0.5, size: 3.7, mass: 2.5, href: 'hardgoods/index.html#lamp' },
  { key: 'can', turn: -0.4, size: 2.6, mass: 0.6, round: true },
  { key: 'dashboard', turn: 0.3, size: 2.9, mass: 1.2, href: 'hardgoods/index.html#dashboard' },
  { key: 'backpack', turn: 0.45, size: 3.3, mass: 1.4, href: 'hardgoods/index.html#backpack' },
  { key: 'bag', turn: 0.35, size: 3.2, mass: 0.8, href: 'hardgoods/index.html#bag' },
];
// page things the objects can land on, and how each one reacts to a hit
const SURFACES = [
  ['.bento > .tile', 'tile'],
  ['.site-footer', 'wobble'],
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
        { transform: `translateY(${-18 * f}px) rotate(${(Math.random() - 0.5) * 12 * f}deg)`, offset: 0.35 },
        { transform: 'translateY(0) rotate(0)' },
      ], { duration: 560, delay: d * 0.6, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    });
  } else if (kind === 'spin') {
    el.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${Math.random() < 0.5 ? 360 : -360}deg)` }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1)' });
  } else if (kind === 'tile' || kind === 'wobble') {
    // a hit tile wobbles (big tiles less), and any heading in it hops
    if (kind === 'tile') el.querySelectorAll('h1').forEach((h) => react(h, 'letters', clientX, strength));
    // jelly: the bubble squashes under the hit, springs back, and leans a touch
    // toward the side that was hit
    const r = el.getBoundingClientRect();
    const side = clientX < r.left + r.width / 2 ? -1 : 1;
    const big = Math.min(1, 320 / r.width);
    const a = 1.4 * k * side * big;
    const sq = 0.045 * k * (0.5 + 0.5 * big);
    el.animate([
      { rotate: '0deg', scale: '1 1' },
      { rotate: `${a}deg`, scale: `${1 + sq * 0.6} ${1 - sq}`, offset: 0.18 },
      { rotate: `${-a * 0.5}deg`, scale: `${1 - sq * 0.35} ${1 + sq * 0.5}`, offset: 0.45 },
      { rotate: `${a * 0.2}deg`, scale: `${1 + sq * 0.12} ${1 - sq * 0.15}`, offset: 0.72 },
      { rotate: '0deg', scale: '1 1' },
    ], { duration: 720, easing: 'cubic-bezier(.25,.8,.35,1)' });
  } else if (kind === 'pop') {
    el.animate([{ scale: '1' }, { scale: `${1 + 0.12 * k}`, offset: 0.3 }, { scale: '1' }], { duration: 380, easing: 'ease-out' });
  }
}

function start() {
  const U = window.innerWidth < 700 ? 30 : 40; // css px per world unit
  const shrink = window.innerWidth < 700 ? 0.72 : 1;

  const canvas = document.createElement('canvas');
  canvas.className = 'toybox';
  // inline so it is pinned to the screen even if an old cached stylesheet is in use
  Object.assign(canvas.style, { position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh', zIndex: '40', pointerEvents: 'none' });
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  document.documentElement.classList.add('toy-on');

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
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -45, 0) });
  world.allowSleep = true;
  world.solver.iterations = 20;
  const stuff = new CANNON.Material('stuff');
  const hard = new CANNON.Material('hard');
  // stiff, well-damped contacts: a couple of clean bounces, then rest without buzzing
  const cm = (a, b, friction, restitution) => world.addContactMaterial(new CANNON.ContactMaterial(a, b, {
    friction, restitution,
    contactEquationStiffness: 5e6, contactEquationRelaxation: 4,
    frictionEquationStiffness: 5e6, frictionEquationRelaxation: 4,
  }));
  cm(stuff, stuff, 0.55, 0.04);
  cm(stuff, hard, 0.65, 0.12);
  const plane = (rx, ry) => { const b = new CANNON.Body({ mass: 0, material: hard, shape: new CANNON.Plane() }); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b; };
  const ceil = plane(Math.PI / 2, 0); // no floor: the bubbles are the only ground
  const left = plane(0, Math.PI / 2), right = plane(0, -Math.PI / 2);
  const back = plane(0, 0), front = plane(0, Math.PI);

  const objects = [];
  const pickables = [];
  let VW = 1, VH = 1, ZH = 2;
  function resize() {
    shelves?.forEach((sh) => { sh.radius = undefined; });
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    VW = w / U; VH = h / U;
    camera.left = 0; camera.right = VW; camera.top = VH; camera.bottom = 0;
    camera.updateProjectionMatrix();
    ceil.position.set(0, VH + 14, 0);
    left.position.set(0, 0, 0);
    right.position.set(VW, 0, 0);
    back.position.set(0, 0, -ZH);
    front.position.set(0, 0, ZH);
    objects.forEach(({ body }) => { if (body.position.x > VW - 0.5) { body.position.x = VW - 2; body.wakeUp(); } });
  }

  // the objects
  ITEMS.forEach((item) => {
    const { group: model } = BUILDERS[item.key]();
    // each object keeps a fixed three-quarter view toward you and only tumbles in the
    // screen's plane, so it always reads clearly and never ends up edge-on
    const group = new THREE.Group();
    group.add(model);
    group.rotation.set(0.12, item.turn, 0);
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
    const body = new CANNON.Body({ mass: item.mass, material: stuff, linearDamping: 0.08, angularDamping: 0.35, sleepSpeedLimit: 0.4, sleepTimeLimit: 0.5 });
    // stay in the screen's plane and only turn like a picture frame: reads cleanly, no wobble
    body.linearFactor.set(1, 1, 0);
    body.angularFactor.set(0, 0, 1);
    body.addShape(new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)));
    world.addBody(body);
    const obj = { item, holder, body, half };
    holder.traverse((o) => { if (o.isMesh) { o.userData.obj = obj; pickables.push(o); } });
    objects.push(obj);
    body.addEventListener('collide', (e) => {
      if (obj.floating) { obj.floating = false; body.linearDamping = 0.08; }
      onHit(obj, e);
    });
  });

  // toys that land on their side slowly roll back up onto their feet, like weebles,
  // so the page ends up tidy instead of a pile of things lying edge-on
  // a speed limit: nothing should ever get launched, whatever the contacts do
  const MAXV = 26, MAXW = 7;
  world.addEventListener('postStep', () => {
    objects.forEach(({ body }) => {
      const v = body.velocity, len = v.length();
      if (len > MAXV) v.scale(MAXV / len, v);
      const w = body.angularVelocity;
      if (Math.abs(w.z) > MAXW) w.z = Math.sign(w.z) * MAXW;
    });
  });

  world.addEventListener('preStep', () => {
    objects.forEach((o) => {
      const b = o.body;
      if (o === held || b.velocity.length() > 5) return;
      let ang = 2 * Math.atan2(b.quaternion.z, b.quaternion.w);
      ang = Math.atan2(Math.sin(ang), Math.cos(ang));
      if (Math.abs(ang) < 0.02 && Math.abs(b.angularVelocity.z) < 0.05) return;
      // keep a tipped toy awake until it's back up (it gives up after a few seconds)
      const now = performance.now();
      if (Math.abs(ang) > 0.15) {
        o.tippedSince ??= now;
        if (now - o.tippedSince > 4000) return;
        if (b.sleepState !== CANNON.Body.AWAKE) b.wakeUp();
      } else o.tippedSince = null;
      if (b.sleepState === CANNON.Body.SLEEPING) return;
      b.torque.z += b.inertia.z * (-38 * ang - 11 * b.angularVelocity.z);
    });
  });

  // page surfaces: every solid bubble gets a thin kinematic ledge along its top (pulled in
  // at the rounded corners); the round photo is a real ball the toys roll off. Bubbles
  // marked data-ghost let the toys fall straight through.
  const shelves = [];
  const ghosts = [];
  SURFACES.forEach(([sel, kind]) => document.querySelectorAll(sel).forEach((el) => {
    if (kind === 'letters' || kind === 'words') splitText(el, kind);
    if (kind === 'tile') el.querySelectorAll('h1').forEach((h) => splitText(h, 'letters'));
    if (el.hasAttribute('data-ghost')) { ghosts.push({ el, until: 0 }); return; }
    const round = el.classList.contains('tile--photo') || el.classList.contains('tile--ball');
    const shape = round ? new CANNON.Sphere(1) : new CANNON.Box(new CANNON.Vec3(1, 0.2, 1));
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: hard, shape });
    body.position.set(-999, -999, 0);
    world.addBody(body);
    const sh = { el, kind, body, round, on: false, w: 0, lastHit: 0, riders: [], riding: false };
    body.shelf = sh;
    shelves.push(sh);
  }));
  // where a bubble sits in the layout, ignoring its hover tilt, jelly squash and pop-in,
  // so the ledges stay perfectly still unless the page actually moves
  function layoutRect(el) {
    let x = 0, y = 0, n = el;
    while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    const left = x - window.scrollX, top = y - window.scrollY;
    return { left, top, width: el.offsetWidth, height: el.offsetHeight, right: left + el.offsetWidth, bottom: top + el.offsetHeight };
  }
  // Scrolling: things resting on a surface ride along with it, surfaces with nothing on
  // them step aside so they never shove into anything, and they come back once the
  // page stops, only where they're clear. Nothing gets flung.
  let scrollingUntil = 0;
  const park = (sh) => { sh.on = false; sh.body.position.set(-999, -999, 0); sh.body.aabbNeedsUpdate = true; sh.riders = []; };
  function ridersOf(sh) {
    if (sh.round) return [];
    const top = sh.body.position.y + 0.2;
    return objects.filter((o) => {
      if (o === held) return false;
      o.body.updateAABB();
      const lb = o.body.aabb.lowerBound, ub = o.body.aabb.upperBound;
      return Math.abs(lb.y - top) < 0.4 && lb.x < sh.body.position.x + sh.w && ub.x > sh.body.position.x - sh.w;
    });
  }
  function clearOf(sh) {
    sh.body.updateAABB();
    return !objects.some((o) => { o.body.updateAABB(); return o.body.aabb.overlaps(sh.body.aabb); });
  }
  function syncShelves() {
    const scrolling = performance.now() < scrollingUntil;
    shelves.forEach((sh) => {
      const r = layoutRect(sh.el);
      const topY = (window.innerHeight - r.top) / U;
      const radius = sh.radius ??= parseFloat(getComputedStyle(sh.el).borderTopLeftRadius) || 0;
      const w = sh.round ? r.width / U / 2 : Math.max(0.5, (r.width - Math.min(radius, 40) * 1.1) / U / 2);
      const visible = r.width > 0 && r.height > 0 && !sh.el.hidden && topY > 0.6 && topY < VH - 0.6;
      if (!visible) {
        if (sh.on) { sh.riders.forEach((o) => { o.body.velocity.set(0, 0, 0); o.body.wakeUp(); }); park(sh); }
        return;
      }
      if (Math.abs(w - sh.w) > 0.01) {
        const shape = sh.body.shapes[0];
        if (sh.round) { shape.radius = w; shape.updateBoundingSphereRadius(); }
        else { shape.halfExtents.set(w, 0.2, ZH); shape.updateConvexPolyhedronRepresentation(); }
        sh.body.updateBoundingRadius();
        sh.w = w;
      }
      const x = (r.left + r.width / 2) / U, y = sh.round ? topY - w : topY - 0.2;
      if (sh.on) {
        const dx = x - sh.body.position.x, dy = y - sh.body.position.y;
        if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) {
          if (!scrolling) { sh.riding = false; sh.riders = []; }
          return;
        }
        if (!sh.riding) { sh.riders = ridersOf(sh); sh.riding = true; }
        if (!sh.riders.length) { park(sh); return; }
        sh.riders.forEach(({ body }) => {
          body.position.x += dx; body.position.y += dy;
          body.previousPosition.copy(body.position);
          body.interpolatedPosition.copy(body.position);
          body.velocity.set(0, 0, 0); body.angularVelocity.set(0, 0, 0);
          body.aabbNeedsUpdate = true;
        });
      } else {
        if (scrolling) return;
        sh.body.position.set(x, y, 0);
        sh.body.aabbNeedsUpdate = true;
        if (!clearOf(sh)) { park(sh); return; }
        sh.on = true;
      }
      sh.body.position.set(x, y, 0);
      sh.body.velocity.set(0, 0, 0);
      sh.body.aabbNeedsUpdate = true;
      if (!scrolling) { sh.riding = false; sh.riders = []; }
    });
  }
  window.addEventListener('scroll', () => { scrollingUntil = performance.now() + 200; }, { passive: true });

  function onHit(obj, e) {
    const s = e.body.shelf;
    if (!s) return;
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    const now = performance.now();
    if (v < 9 || now - s.lastHit < 500) return;
    s.lastHit = now;
    react(s.el, s.kind, obj.body.position.x * U, v);
  }

  // Toys only ever rest on bubbles. Anything that falls past the bottom of the screen
  // (or starts the page) waits a moment, then drifts down from just above the screen
  // over a solid bubble in view, slowed like a little parachute until it first touches.
  let lastScroll = 0;
  window.addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  function rehome(o, delay = 0) {
    if (o.body.world) world.removeBody(o.body);
    o.holder.visible = false;
    o.waiting = true;
    o.readyAt = performance.now() + delay;
    o.body.position.set(VW / 2, VH + 200, 0);
    o.body.velocity.set(0, 0, 0);
  }
  function landingSpots() {
    // solid bubbles whose tops are in view, with room for a toy
    return shelves.filter((sh) => sh.on && !sh.round && sh.body.position.y < VH - 2.5 && sh.w > 1.2);
  }
  function spawn(o) {
    const spots = landingSpots();
    if (!spots.length) return false;
    // prefer the bubble with the fewest toys on it, then a random one of those
    // a bubble holds about one toy per three units of width; past that, toys wait in
    // the wings until a bubble with room scrolls into view (no towers of toys)
    const load = (sh) => objects.filter((x) => !x.waiting && x !== o && x.body.world &&
      ((x.floating && x.target === sh) ||
      (Math.abs(x.body.position.x - sh.body.position.x) < sh.w + 0.5 &&
      x.body.position.y > sh.body.position.y && x.body.position.y < sh.body.position.y + 7))).length;
    const roomy = spots.filter((sh) => load(sh) < Math.max(1, Math.floor((sh.w * 2) / 3.2)));
    if (!roomy.length) return false;
    roomy.sort((a, b) => load(a) - load(b) || Math.random() - 0.5);
    const sh = roomy[Math.floor(Math.random() * Math.min(2, roomy.length))];
    const { body, half } = o;
    const room = Math.max(0, sh.w - half.x - 0.2);
    const x = THREE.MathUtils.clamp(sh.body.position.x + (Math.random() * 2 - 1) * room, half.x + 0.3, VW - half.x - 0.3);
    o.tippedSince = null;
    o.target = sh;
    body.position.set(x, VH + half.y + 0.4, 0);
    body.previousPosition.copy(body.position);
    body.interpolatedPosition.copy(body.position);
    body.quaternion.setFromEuler(0, 0, (Math.random() - 0.5) * 0.35);
    body.previousQuaternion.copy(body.quaternion);
    body.interpolatedQuaternion.copy(body.quaternion);
    body.velocity.set(0, -3, 0);
    body.angularVelocity.set(0, 0, (Math.random() - 0.5) * 0.5);
    body.linearDamping = 0.996;
    o.floating = true;
    o.waiting = false;
    world.addBody(body);
    body.wakeUp();
    o.holder.position.copy(body.position);
    o.holder.quaternion.copy(body.quaternion);
    o.holder.visible = true;
    return true;
  }
  function serveWaiting() {
    const now = performance.now();
    if (now - lastScroll < 450) return;           // let the page settle first
    let spawned = 0;
    objects.forEach((o) => {
      if (!o.waiting || now < o.readyAt || spawned) return;
      if (spawn(o)) { spawned++; objects.forEach((x) => { if (x.waiting) x.readyAt = Math.max(x.readyAt, now + 380); }); }
    });
  }
  function drop() {
    objects.map((o) => o).sort(() => Math.random() - 0.5).forEach((o, j) => rehome(o, 300 + j * 380));
  }

  // grabbing: the layer lets clicks through, so listen on the page and only take
  // the pointer when it lands on an object
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hand = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
  hand.collisionResponse = false;
  world.addBody(hand);
  let joint = null, held = null, hovered = null, downAt = null;
  const trail = [];
  function pick(x, y) {
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false).find((h) => !h.object.userData.obj.waiting);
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
    joint = new CANNON.PointToPointConstraint(b, local, hand, new CANNON.Vec3(0, 0, 0), 220 * b.mass);
    // a soft spring: the toy follows the pointer smoothly instead of snapping to it
    joint.equations.forEach((eq) => { eq.setSpookParams(3e5, 5, 1 / 120); });
    world.addConstraint(joint);
    b.angularDamping = 0.95;
    b.linearDamping = 0.4;
    b.wakeUp();
    trail.length = 0;
    trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    document.documentElement.classList.add('toy-grabbing');
  });
  // phones: a finger that lands on an object drags it instead of scrolling
  window.addEventListener('touchstart', (e) => { if (held) e.preventDefault(); }, { passive: false });
  window.addEventListener('touchmove', (e) => { if (held) e.preventDefault(); }, { passive: false });

  window.addEventListener('pointermove', (e) => {
    if (held) {
      const now = performance.now();
      trail.push({ x: e.clientX, y: e.clientY, t: now });
      while (trail.length > 2 && now - trail[0].t > 120) trail.shift();
      const [x, y] = toWorld(e.clientX, e.clientY);
      hand.position.set(THREE.MathUtils.clamp(x, 0.2, VW - 0.2), THREE.MathUtils.clamp(y, 0.2, VH + 6), 0);
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const hit = pick(e.clientX, e.clientY);
    hovered = hit ? hit.obj : null;
    document.documentElement.classList.toggle('toy-over', !!hovered);
  });

  function release(e) {
    if (!held) return;
    world.removeConstraint(joint);
    joint = null;
    const b = held.body;
    b.angularDamping = 0.35;
    b.linearDamping = 0.08;
    held.tippedSince = null;
    // throw with the pointer's own recent speed, so the same flick always throws the same
    const first = trail[0], last = trail[trail.length - 1];
    const span = first && last ? (last.t - first.t) / 1000 : 0;
    const stale = last ? performance.now() - last.t > 60 : true;
    if (span > 0.03 && !stale) {
      let vx = (last.x - first.x) / span / U, vy = -(last.y - first.y) / span / U;
      // soft response: small flicks barely move, real throws ease toward a cap
      // (no flick ever launches a toy across the page)
      const len = Math.hypot(vx, vy), max = 20;
      const out = len < 5 ? 0 : max * (1 - Math.exp(-(len - 5) / 28));
      const k = len > 0 ? out / len : 0;
      vx *= k; vy *= k;
      b.velocity.set(vx, vy, 0);
      b.angularVelocity.set(0, 0, THREE.MathUtils.clamp(-vx * 0.05, -2.5, 2.5));
    } else { b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); }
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
  syncShelves();
  drop();

  // a toy falling through a soft bubble makes it glow for a moment
  let passTick = 0;
  function passThrough() {
    if (!ghosts.length || ++passTick % 4) return;
    const now = performance.now();
    const boxes = objects.filter((o) => !o.waiting && o.body.velocity.length() > 2).map((o) => {
      const x = o.body.position.x * U, y = window.innerHeight - o.body.position.y * U;
      return [x - o.half.x * U * 0.6, y - o.half.y * U * 0.6, x + o.half.x * U * 0.6, y + o.half.y * U * 0.6];
    });
    ghosts.forEach((g) => {
      const r = g.el.getBoundingClientRect();
      const hit = boxes.some(([a, b, c, d]) => a < r.right && c > r.left && b < r.bottom && d > r.top);
      if (hit) { g.until = now + 450; g.el.classList.add('is-passing'); }
      else if (g.until && now > g.until) { g.until = 0; g.el.classList.remove('is-passing'); }
    });
  }

  const timer = new THREE.Timer();
  let needsRender = true;
  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 1 / 20);
    syncShelves();
    serveWaiting();
    world.step(1 / 120, dt, 8);
    let moving = !!held;
    objects.forEach((o) => {
      const { holder, body, half } = o;
      if (o.waiting) return;
      // fell off the bottom (or got flung sideways out of the page): send it home
      if (o !== held && (body.position.y < -Math.max(half.x, half.y) - 0.5 || body.position.x < -4 || body.position.x > VW + 4)) {
        rehome(o, 500); moving = true; return;
      }
      if (body.sleepState !== CANNON.Body.SLEEPING) moving = true;
      holder.position.copy(body.interpolatedPosition);
      holder.quaternion.copy(body.interpolatedQuaternion);
    });
    passThrough();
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
      speeds: () => objects.map((o) => o.body.velocity.length()),
      state: () => objects.map((o) => [o.item.key, +(2 * Math.atan2(o.body.quaternion.z, o.body.quaternion.w)).toFixed(2), +o.body.position.y.toFixed(2), +o.body.angularVelocity.z.toFixed(2), o.body.sleepState]),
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
