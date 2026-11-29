/* 第 3 周 · 3D 数字展柜
   Three.js r170 · 拖拽旋转 / 滚轮缩距 / 滚动改变光线
   模型：window-desk-dream.glb（6.82MB）
*/
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const canvas = document.getElementById('stage');
const boot = document.getElementById('boot');
const bootBar = document.getElementById('bootbar');
const bootPct = document.getElementById('bootpct');
const act1 = document.getElementById('act1');
const act2 = document.getElementById('act2');
const hint = document.getElementById('hint');

if (new URLSearchParams(location.search).has('noboot')) boot.style.display = 'none';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x08090b);
scene.fog = new THREE.Fog(0x08090b, 12, 26);

const camera = new THREE.PerspectiveCamera(33, window.innerWidth / window.innerHeight, 0.1, 120);

/* ---------------- 灯光：冷 → 暖 两套 ---------------- */

const key = new THREE.DirectionalLight(0xdfeaff, 3.2);
key.position.set(4.2, 6.5, 4.0);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 1;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0008;
scene.add(key);

const fill = new THREE.DirectionalLight(0x9fb6cc, 0.85);
fill.position.set(-5, 3.2, -3.4);
scene.add(fill);

const warm = new THREE.PointLight(0xffb877, 0.0, 26, 2);
warm.position.set(-3.6, 2.6, 3.2);
scene.add(warm);

const rim = new THREE.DirectionalLight(0xffffff, 0.0);
rim.position.set(0, 2.4, -7);
scene.add(rim);

scene.add(new THREE.HemisphereLight(0x2b3a4c, 0x0a0c10, 0.78));

/* ---------------- 展台 ---------------- */

const stage = new THREE.Group();
scene.add(stage);

const floorGeo = new THREE.CircleGeometry(9, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x0d1013, roughness: 0.92, metalness: 0.05
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.001;
floor.receiveShadow = true;
stage.add(floor);

const ringGeo = new THREE.RingGeometry(2.35, 2.42, 96);
const ringMat = new THREE.MeshBasicMaterial({ color: 0x6f8aa3, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;
stage.add(ring);

/* ---------------- 载入模型 ---------------- */

const holder = new THREE.Group();
scene.add(holder);

let model = null;
let fitRadius = 7.2;

const loader = new GLTFLoader();
loader.load(
  './model.glb',
  (gltf) => {
    model = gltf.scene;
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) o.material.envMapIntensity = 0.6;
      }
      /* 隐藏模型自带的地板板条，改用暗色展台 */
      if (/^Floor[_ ]?board/i.test(o.name || '')) o.visible = false;
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 4.6 / maxDim;
    model.scale.setScalar(scale);

    const box2 = new THREE.Box3().setFromObject(model);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    model.position.sub(c2);
    model.position.y += (box2.max.y - box2.min.y) * 0.5 + 0.02;

    holder.add(model);

    fitRadius = Math.max(6.4, (box2.max.y - box2.min.y) * 2.6);
    ring.scale.setScalar(Math.max(0.6, (box2.max.x - box2.min.x) * 0.62 / 2.4));

    boot.classList.add('done');
    document.body.classList.add('ready');
  },
  (evt) => {
    if (evt.total) {
      const p = Math.round((evt.loaded / evt.total) * 100);
      bootBar.style.width = p + '%';
      bootPct.textContent = p + '%';
    } else {
      bootBar.style.width = '70%';
      bootPct.textContent = '载入中';
    }
  },
  (err) => {
    bootPct.textContent = '展品载入失败';
    console.error(err);
  }
);

/* ---------------- 轨道控制（手写，不引 OrbitControls） ---------------- */

const state = {
  theta: Math.PI * 0.17,
  phi: Math.PI * 0.44,
  radius: 7.6,
  targetRadius: 7.6,
  vTheta: 0,
  vPhi: 0
};
const target = new THREE.Vector3(0, 1.15, 0);

let dragging = false;
let lastX = 0, lastY = 0;
let idle = 0;

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX; lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  state.theta -= dx * 0.0052;
  state.phi = THREE.MathUtils.clamp(state.phi - dy * 0.0042, 0.28, Math.PI * 0.52);
  state.vTheta = -dx * 0.0009;
  idle = 0;
});
const endDrag = () => {
  dragging = false;
  canvas.style.cursor = 'grab';
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', endDrag);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.targetRadius = THREE.MathUtils.clamp(state.targetRadius + e.deltaY * 0.0045, fitRadius * 0.62, fitRadius * 1.5);
}, { passive: false });

canvas.style.cursor = 'grab';

/* R：回正视角（截图、演示前按一下） */
const HOME = { theta: Math.PI * 0.17, phi: Math.PI * 0.44, radius: 7.6 };
window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') {
    state.theta = HOME.theta;
    state.phi = HOME.phi;
    state.targetRadius = HOME.radius;
    state.vTheta = 0;
    state.vPhi = 0;
  }
});

/* ---------------- 滚动叙述 ---------------- */

let progress = 0;
const forceP = new URLSearchParams(location.search).get('p');

function updateProgress() {
  const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
  progress = forceP !== null ? THREE.MathUtils.clamp(parseFloat(forceP) || 0, 0, 1) : THREE.MathUtils.clamp(window.scrollY / max, 0, 1);
  const ease = progress < 0.5 ? 0 : Math.min(1, (progress - 0.5) / 0.35);

  key.intensity = 3.2 - 1.1 * ease;
  fill.intensity = 1.15 - 0.55 * ease;
  warm.intensity = 13.5 * ease;
  rim.intensity = 1.15 * ease;
  key.color.lerpColors(new THREE.Color(0xdfeaff), new THREE.Color(0xffd2a8), ease);
  ringMat.opacity = 0.28 + 0.42 * ease;
  ringMat.color.lerpColors(new THREE.Color(0x6f8aa3), new THREE.Color(0xd8a06a), ease);

  act1.style.opacity = String(Math.max(0, 1 - progress * 2.4));
  act2.style.opacity = String(ease);
  hint.style.opacity = String(Math.max(0, 1 - progress * 3));
  document.getElementById('hint').style.opacity = String(Math.max(0, 1 - progress * 3));
}
window.addEventListener('scroll', updateProgress, { passive: true });

/* ---------------- 渲染循环 ---------------- */

const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  idle += dt;

  // 惯性
  if (!dragging) {
    state.theta += state.vTheta;
    state.vTheta *= 0.94;
    if (idle > 2.6 && model) state.theta += dt * 0.055;
  }

  const push = 1 - 0.16 * progress;
  state.radius += (state.targetRadius * push - state.radius) * Math.min(1, dt * 5);

  const sp = Math.sin(state.phi);
  camera.position.set(
    target.x + state.radius * sp * Math.sin(state.theta),
    target.y + state.radius * Math.cos(state.phi),
    target.z + state.radius * sp * Math.cos(state.theta)
  );
  camera.lookAt(target);

  if (holder) {
    holder.position.y = Math.sin(t * 0.6) * 0.012;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

/* ---------------- 适配 ---------------- */

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
});

updateProgress();
