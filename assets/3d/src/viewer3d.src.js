// 3D product viewers: any element with data-model="can|chair|lamp|dashboard|bag|backpack"
// gets a live model you can drag to spin. Bundled with esbuild into assets/3d/viewer3d.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BUILDERS, reduced } from './models.js';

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

// the homepage's photo / 3D switches ask for a model on demand
document.addEventListener('mount-model', (e) => {
  const el = e.detail;
  if (el && !el.classList.contains('is-3d')) { try { mount(el); } catch (err) { console.warn('3D viewer failed', err); } }
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
