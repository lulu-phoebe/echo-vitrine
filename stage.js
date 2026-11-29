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
scene.background = new THREE.Color(0xf8f8fb);
scene.fog = new THREE.Fog(0xf8f8fb, 12, 26);

const camera = new THREE.PerspectiveCamera(33, window.innerWidth / window.innerHeight, 0.1, 120);

/* ---------------- 灯光：冷 → 暖 两套 ---------------- */

const key = new THREE.DirectionalLight(0xcbd8ff, 2.6);
key.position.set(-3.8, 6.5, 4.8);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 1;
key.shadow.camera.far = 30;
key.shadow.bias = -0.0008;
scene.add(key);

const fill = new THREE.DirectionalLight(0xb9adf0, 1.0);
fill.position.set(4.5, 3.2, 4.0);
scene.add(fill);

const warm = new THREE.PointLight(0xffc38f, 5.0, 26, 2);
warm.position.set(1.8, 2.45, 1.35);
scene.add(warm);

const rim = new THREE.DirectionalLight(0xffffff, 0.0);
rim.position.set(0, 2.4, -7);
scene.add(rim);

scene.add(new THREE.HemisphereLight(0xf0f2ff, 0xc7c2cd, 1.35));

/* ---------------- 展台 ---------------- */

const stage = new THREE.Group();
scene.add(stage);

const floorGeo = new THREE.CircleGeometry(9, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0xe5e6ed, roughness: 0.92, metalness: 0.05
});
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.331;
floor.receiveShadow = true;
stage.add(floor);

const ringGeo = new THREE.RingGeometry(2.35, 2.42, 96);
const ringMat = new THREE.MeshBasicMaterial({ color: 0x6f8aa3, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.02;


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
    const width = box2.max.x - box2.min.x + 0.58;
    const depth = Math.min(box2.max.z - box2.min.z + 0.72, width * 0.66);
    const layers = [
      { width: width + 0.12, depth: depth + 0.12, height: 0.10, y: -0.28, color: 0x777f92 },
      { width, depth, height: 0.24, y: -0.11, color: 0xddd3c7 }
    ];
    for (const layer of layers) {
      const geometry = new THREE.BoxGeometry(layer.width, layer.height, layer.depth);
      const material = new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.78 });
      const base = new THREE.Mesh(geometry, material);
      base.position.set(0, layer.y, -0.24);
      base.castShadow = base.receiveShadow = true;
      stage.add(base);
    }

    bootPct.textContent = '100%';
    boot.classList.add('done');
    document.body.classList.add('ready');
  },
  (evt) => {
    if (evt.total) {
      const p = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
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

const HOME = { theta: -0.16, phi: 1.28, radius: 7.15 };
const state = {
  ...HOME,
  targetRadius: HOME.radius,
  vTheta: 0,
  vPhi: 0
};
const target = new THREE.Vector3(0, 1.15, 0);

let dragging = false;
let lastX = 0, lastY = 0;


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
});
const endDrag = () => {
  dragging = false;
  canvas.style.cursor = 'grab';
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', endDrag);

canvas.addEventListener('wheel', (e) => {
  if (!e.shiftKey) return;
  e.preventDefault();
  state.targetRadius = THREE.MathUtils.clamp(state.targetRadius + e.deltaY * 0.0045, fitRadius * 0.62, fitRadius * 1.5);
}, { passive: false });

canvas.style.cursor = 'grab';

/* R：回正视角（截图、演示前按一下） */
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
  const ease = THREE.MathUtils.smoothstep(progress, 0.06, 0.9);

  key.intensity = 2.6 - 0.75 * ease;
  fill.intensity = 1.02 - 0.22 * ease;
  warm.intensity = 5 + 8.5 * ease;
  rim.intensity = 1.15 * ease;
  key.color.lerpColors(new THREE.Color(0xcbd8ff), new THREE.Color(0xe9d9fa), ease);
  ringMat.opacity = 0.13 + 0.10 * ease;
  ringMat.color.lerpColors(new THREE.Color(0x6f8aa3), new THREE.Color(0xd8a06a), ease);

  act1.style.opacity = String(Math.max(0, 1 - progress * 2.4));
  act2.style.opacity = String(ease);
  hint.style.opacity = String(Math.max(0, 1 - progress * 3));
}
window.addEventListener('scroll', updateProgress, { passive: true });

/* ---------------- 渲染循环 ---------------- */

const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(0.05, clock.getDelta());


  // 惯性
  if (!dragging) {
    state.theta += state.vTheta;
    state.vTheta *= 0.94;
  }

  const push = 1 - 0.43 * progress;
  const portraitFit = Math.max(1, 1.25 / camera.aspect);
  target.set(0.08 * progress, 0.86 + 0.15 * progress, 0.42 * progress);
  state.radius += (state.targetRadius * push * portraitFit - state.radius) * Math.min(1, dt * 5);

  const sp = Math.sin(state.phi);
  camera.position.set(
    target.x + state.radius * sp * Math.sin(state.theta),
    target.y + state.radius * Math.cos(state.phi),
    target.z + state.radius * sp * Math.cos(state.theta)
  );
  camera.lookAt(target);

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
