// Runs in a headless browser (see tools/build-assets.mjs).
// Builds every food, exports GLB + USDZ and renders a transparent thumbnail.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { builders } from './foods.js';

const SIZE = 512;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function stage(model) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight('#fff8f0', '#e9c9b8', 0.6));
  const box = new THREE.Box3().setFromObject(model);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const key = new THREE.DirectionalLight('#fff4e6', 2.2);
  key.position.set(sphere.radius * 2, sphere.radius * 5, sphere.radius * 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  const s = sphere.radius * 1.6;
  Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.001, far: sphere.radius * 12 });
  key.shadow.bias = -0.0004;
  scene.add(key);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.receiveShadow = true;
  scene.add(ground, model);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.001, 10);
  const elev = THREE.MathUtils.degToRad(26);
  const az = THREE.MathUtils.degToRad(24);
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(14))) * 1.02;
  const target = sphere.center.clone();
  camera.position.set(
    target.x + dist * Math.cos(elev) * Math.sin(az),
    target.y + dist * Math.sin(elev),
    target.z + dist * Math.cos(elev) * Math.cos(az)
  );
  camera.lookAt(target);
  return { scene, camera };
}

window.listIds = () => Object.keys(builders);

window.buildOne = async (id) => {
  const model = builders[id]();
  model.name = id;
  model.updateMatrixWorld(true);
  const glb = await new GLTFExporter().parseAsync(model, { binary: true, maxTextureSize: 1024 });
  const usdz = await new USDZExporter().parseAsync(model, { quickLookCompatible: true, maxTextureSize: 1024 });
  const { scene, camera } = stage(model);
  renderer.render(scene, camera);
  const thumb = renderer.domElement.toDataURL('image/webp', 0.9);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  return { glb: toBase64(glb), usdz: toBase64(usdz), thumb, size: size.toArray().map((v) => +v.toFixed(3)) };
};

window.__ready = true;
