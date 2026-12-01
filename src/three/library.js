// Loads, normalises and caches GLB food models.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { asset } from '../core/capabilities.js';

export const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

/** Resolves to a fresh clone of the dish, centred on x/z and resting on y = 0. */
export function loadModel(item) {
  if (!cache.has(item.id)) {
    const p = loader.loadAsync(asset(item.model)).then((gltf) => normalise(gltf.scene, item));
    p.catch(() => cache.delete(item.id));
    cache.set(item.id, p);
  }
  return cache.get(item.id).then((m) => m.clone(true));
}

/** Warm the cache without waiting (e.g. neighbours in the carousel). */
export function preload(item) {
  loadModel(item).catch(() => {});
}

export function normalise(root, item = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) if (m.transparent) m.depthWrite = false;
  });
  if (item.scale) root.scale.setScalar(item.scale);
  const box = new THREE.Box3().setFromObject(root);
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  root.position.set(-centre.x, -box.min.y, -centre.z);
  const wrapper = new THREE.Group();
  wrapper.name = item.id || 'model';
  wrapper.add(root);
  wrapper.userData = {
    height: size.y,
    footprint: Math.max(size.x, size.z) / 2,
    radius: size.length() / 2,
    size: { x: size.x, y: size.y, z: size.z },
  };
  return wrapper;
}
