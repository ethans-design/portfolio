// Homepage playground: Ethan's objects drop in from the top, bounce on the ground,
// and can be grabbed and thrown. three.js for drawing, cannon-es for physics.
// Bundled with esbuild into assets/3d/playground.js.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILDERS, reduced } from './models.js';

const ITEMS = [
  { key: 'chair', size: 7, mass: 4, href: 'hardgoods/index.html#chair' },
  { key: 'lamp', size: 5, mass: 2.5, href: 'hardgoods/index.html#lamp' },
  { key: 'can', size: 3.4, mass: 0.6, round: true },
  { key: 'dashboard', size: 3.8, mass: 1.2, href: 'hardgoods/index.html#dashboard' },
  { key: 'backpack', size: 4.4, mass: 1.4, href: 'hardgoods/index.html#backpack' },
  { key: 'bag', size: 4.3, mass: 0.8, href: 'hardgoods/index.html#bag' },
];

function start(section) {
  const stage = section.querySelector('.playground-stage');
  const tag = section.querySelector('.playground-tag');
  const again = section.querySelector('.playground-again');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  stage.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'pan-y';

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3a32, 0.7));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.0);
  sun.position.set(8, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -18; sc.right = 18; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 200);
  const target = new THREE.Vector3(0, 1.2, 0.6);

  // physics
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -30, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  const stuff = new CANNON.Material('stuff');
  world.defaultContactMaterial.friction = 0.4;
  world.addContactMaterial(new CANNON.ContactMaterial(stuff, stuff, { friction: 0.35, restitution: 0.45 }));
  const floorMat = new CANNON.Material('floor');
  world.addContactMaterial(new CANNON.ContactMaterial(stuff, floorMat, { friction: 0.5, restitution: 0.5 }));
  const wallMat = new CANNON.Material('wall');
  world.addContactMaterial(new CANNON.ContactMaterial(stuff, wallMat, { friction: 0.1, restitution: 0.6 }));

  const floor = new CANNON.Body({ mass: 0, material: floorMat, shape: new CANNON.Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floor);
  const walls = [0, 1, 2, 3].map(() => { const b = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Plane() }); world.addBody(b); return b; });
  const ceiling = new CANNON.Body({ mass: 0, material: wallMat, shape: new CANNON.Plane() });
  ceiling.quaternion.setFromEuler(Math.PI / 2, 0, 0); ceiling.position.set(0, 60, 0);
  world.addBody(ceiling);

  let AX = 11, AZ = 4.5; // arena half width / depth, set in resize()
  function placeWalls() {
    const set = (b, x, z, ry) => { b.position.set(x, 0, z); b.quaternion.setFromEuler(0, ry, 0); };
    set(walls[0], -AX, 0, Math.PI / 2);   // left wall, faces +x
    set(walls[1], AX, 0, -Math.PI / 2);   // right wall, faces -x
    set(walls[2], 0, -AZ * 0.55, 0);      // back wall, faces +z
    set(walls[3], 0, AZ, Math.PI);        // front wall, faces -z
  }

  // objects
  const objects = [];
  const pickables = [];
  const r0 = stage.clientWidth / Math.max(1, stage.clientHeight);
  const shrink = r0 < 0.9 ? 0.62 : r0 < 1.3 ? 0.8 : 1; // smaller things on narrow screens
  ITEMS.forEach((item) => {
    const { group } = BUILDERS[item.key]();
    const box = new THREE.Box3();
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        if (!o.userData.noCollide) box.expandByObject(o);
      }
    });
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const k = item.size * shrink / Math.max(size.x, size.y, size.z);
    group.position.sub(center);
    const holder = new THREE.Group();
    holder.add(group);
    holder.scale.setScalar(k);
    scene.add(holder);
    const half = size.clone().multiplyScalar(k / 2);
    const shape = item.round
      ? new CANNON.Cylinder(Math.max(half.x, half.z), Math.max(half.x, half.z), half.y * 2, 16)
      : new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z));
    const body = new CANNON.Body({ mass: item.mass, material: stuff, shape, linearDamping: 0.04, angularDamping: 0.12, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.6 });
    world.addBody(body);
    const obj = { item, holder, body, half };
    holder.traverse((o) => { if (o.isMesh) { o.userData.obj = obj; pickables.push(o); } });
    objects.push(obj);
  });

  function drop(resting) {
    const n = objects.length;
    const order = objects.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((idx, j) => {
      const { body, half } = objects[idx];
      const x = -AX * 0.75 + (AX * 1.5) * (j + 0.5) / n + (Math.random() - 0.5);
      const z = (Math.random() * 0.8 - 0.1) * AZ;
      body.velocity.set(0, 0, 0); body.angularVelocity.set(0, 0, 0);
      if (resting) {
        body.position.set(x, half.y + 0.01, z);
        body.quaternion.setFromEuler(0, (Math.random() - 0.5) * 1.2, 0);
      } else {
        body.position.set(x, 16 + j * 3 + Math.random() * 2, z);
        body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        body.angularVelocity.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      }
      body.wakeUp();
    });
  }

  // camera fits the arena: wide screens get a wide floor, phones a narrow, deeper one
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    AX = aspect > 1.3 ? 12 : aspect > 0.9 ? 9 : 5.2;
    AZ = aspect > 0.9 ? 5 : 4;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max((AX + 1.2) / (aspect * tanH) + AZ, 6.2 / tanH);
    const elev = THREE.MathUtils.degToRad(30);
    camera.position.set(0, target.y + Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    placeWalls();
    // pull anything left outside a narrowed arena back in
    objects.forEach(({ body }) => {
      if (Math.abs(body.position.x) > AX - 0.5) { body.position.x = Math.sign(body.position.x) * (AX - 1.5); body.wakeUp(); }
      if (body.position.z > AZ - 0.3 || body.position.z < -AZ * 0.55 + 0.3) { body.position.z = Math.sign(body.position.z) * (AZ - 1); body.wakeUp(); }
    });
    needsRender = true;
  }

  // grabbing and throwing
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const dragPlane = new THREE.Plane();
  const hitPoint = new THREE.Vector3();
  const hand = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC });
  hand.collisionResponse = false;
  world.addBody(hand);
  let joint = null, held = null, hovered = null, needsRender = true;
  let downAt = { x: 0, y: 0, t: 0 };

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? { obj: hit.object.userData.obj, point: hit.point } : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const hit = pick(e);
    if (!hit) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    held = hit.obj;
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    const camDir = new THREE.Vector3(); camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);
    hand.position.set(hit.point.x, hit.point.y, hit.point.z);
    const b = held.body;
    const local = b.pointToLocalFrame(new CANNON.Vec3(hit.point.x, hit.point.y, hit.point.z));
    joint = new CANNON.PointToPointConstraint(b, local, hand, new CANNON.Vec3(0, 0, 0), 400 * b.mass);
    world.addConstraint(joint);
    b.angularDamping = 0.6;
    b.wakeUp();
    section.classList.add('is-grabbing');
    tag.classList.remove('is-on');
  });
  // phones: a finger that lands on an object drags it instead of scrolling the page
  canvas.addEventListener('touchstart', (e) => { if (held) e.preventDefault(); }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { if (held) e.preventDefault(); }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    if (held) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
        hitPoint.x = THREE.MathUtils.clamp(hitPoint.x, -AX + 0.3, AX - 0.3);
        hitPoint.y = Math.max(hitPoint.y, 0.3);
        hitPoint.z = THREE.MathUtils.clamp(hitPoint.z, -AZ * 0.55 + 0.3, AZ - 0.3);
        hand.position.set(hitPoint.x, hitPoint.y, hitPoint.z);
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const hit = pick(e);
    hovered = hit ? hit.obj : null;
    section.classList.toggle('is-over', !!hovered);
    if (hovered) {
      tag.textContent = hovered.item.key === 'can' ? 'mnty can' : hovered.item.key;
      const r = canvas.getBoundingClientRect();
      tag.style.transform = `translate(${e.clientX - r.left + 14}px, ${e.clientY - r.top - 30}px)`;
      tag.classList.add('is-on');
    } else tag.classList.remove('is-on');
  });

  function release(e) {
    if (!held) return;
    world.removeConstraint(joint);
    joint = null;
    const b = held.body;
    b.angularDamping = 0.12;
    // cap throws so things don't tunnel through the walls
    const v = b.velocity, max = 38, len = v.length();
    if (len > max) v.scale(max / len, v);
    const tapped = e && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && performance.now() - downAt.t < 250;
    if (tapped && e.detail >= 2) open(held.item);
    held = null;
    section.classList.remove('is-grabbing');
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!held) { hovered = null; tag.classList.remove('is-on'); section.classList.remove('is-over'); } });

  function open(item) {
    if (item.href) window.location.href = item.href;
    else document.querySelector('[data-model="can"]')?.closest('button')?.click();
  }

  again?.addEventListener('click', () => drop(reduced));

  new ResizeObserver(resize).observe(stage);
  resize();
  drop(reduced);

  // loop: only while on screen, and only redraw when something moved
  const clock = new THREE.Timer();
  function frame() {
    clock.update(); const dt = Math.min(clock.getDelta(), 1 / 20);
    world.step(1 / 60, dt, 4);
    let moving = !!held;
    objects.forEach(({ holder, body, half }) => {
      if (body.position.y < -5 || Math.abs(body.position.x) > AX + 3 || Math.abs(body.position.z) > AZ + 3) {
        body.position.set((Math.random() - 0.5) * AX, 14, 0); body.velocity.set(0, 0, 0); body.wakeUp();
      }
      if (body.sleepState !== CANNON.Body.SLEEPING) moving = true;
      holder.position.copy(body.position);
      holder.quaternion.copy(body.quaternion);
    });
    if (moving || needsRender) { renderer.render(scene, camera); needsRender = false; }
  }
  let running = false;
  new IntersectionObserver(([en]) => {
    const on = en.isIntersecting;
    if (on === running) return;
    running = on;
    if (on) clock.update();
    renderer.setAnimationLoop(on ? frame : null);
  }).observe(section);
  THREE.DefaultLoadingManager.onLoad = () => { needsRender = true; };
  setTimeout(() => { needsRender = true; }, 1500);
  section.classList.add('is-live');
  if (location.search.includes('pgdebug')) {
    window.__pg = {
      screen(key) {
        const o = objects.find((x) => x.item.key === key);
        const v = new THREE.Vector3().copy(o.body.position).project(camera);
        const r = canvas.getBoundingClientRect();
        return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, o.body.position.y];
      },
    };
  }
}

function init() {
  const section = document.getElementById('playground');
  if (!section) return;
  try { start(section); } catch (err) { console.warn('playground failed', err); section.hidden = true; }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
