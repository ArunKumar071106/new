// Browser-side tools for the admin panel: preview a GLB, measure it,
// render a menu thumbnail and export the iPhone (USDZ) AR file.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loader, normalise } from '../three/library.js';
import { createRenderer, lightScene } from '../three/stage.js';

/** Load a .glb File / ArrayBuffer / URL into a group centred on x/z with its base at y = 0 (scale 1). */
export async function loadGlb(source) {
  let gltf;
  if (typeof source === 'string') gltf = await loader.loadAsync(source);
  else gltf = await loader.parseAsync(source instanceof Blob ? await source.arrayBuffer() : source, '');
  const group = normalise(gltf.scene, { id: 'preview' });
  let triangles = 0;
  group.traverse((o) => {
    if (o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  group.userData.triangles = Math.round(triangles);
  return group;
}

/** Guess a scale for models not authored in metres (glTF's unit). */
export function guessScale(size) {
  const largest = Math.max(size.x, size.y, size.z);
  if (largest > 50) return 0.001; // millimetres
  if (largest > 3) return 0.01; // centimetres
  return 1;
}

function addShadowRig(scene, radius, opacity) {
  const key = new THREE.DirectionalLight('#fff4e6', 2.0);
  key.position.set(radius * 1.2, radius * 4.5, radius * 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0005;
  const r = radius * 1.6;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.001, far: radius * 12 });
  key.shadow.camera.updateProjectionMatrix();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(radius * 8, radius * 8).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity }));
  ground.receiveShadow = true;
  scene.add(key, ground);
  return [key, ground];
}

/** Interactive preview canvas. */
export class Preview {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = createRenderer(canvas);
    this.renderer.xr.enabled = false;
    this.scene = new THREE.Scene();
    lightScene(this.scene, this.renderer);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.001, 100);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.5;
    this.controls.addEventListener('start', () => (this.controls.autoRotate = false));
    this.model = null;
    this.rig = [];
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setModel(group) {
    if (this.model) this.scene.remove(this.model);
    for (const o of this.rig) this.scene.remove(o);
    this.model = group;
    if (!group) return;
    this.scene.add(group);
    const { radius, height } = group.userData;
    this.rig = addShadowRig(this.scene, radius, 0.18);
    this.controls.target.set(0, height * 0.45, 0);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(15))) * 1.05;
    this.camera.near = radius / 100;
    this.camera.far = radius * 100;
    this.camera.position.set(dist * 0.36, height * 0.45 + dist * 0.5, dist * 0.79);
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = dist * 0.4;
    this.controls.maxDistance = dist * 3;
    this.controls.autoRotate = true;
  }

  /** Render a 512×512 transparent WebP thumbnail of the current model. */
  thumbnail() {
    const group = this.model;
    const r = this.renderer;
    const scene = new THREE.Scene();
    lightScene(scene, r);
    const { radius } = group.userData;
    addShadowRig(scene, radius, 0.18);
    const clone = group.clone(true);
    scene.add(clone);
    const sphere = new THREE.Box3().setFromObject(clone).getBoundingSphere(new THREE.Sphere());
    const cam = new THREE.PerspectiveCamera(28, 1, sphere.radius / 100, sphere.radius * 100);
    const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(14))) * 1.02;
    const elev = THREE.MathUtils.degToRad(26);
    const az = THREE.MathUtils.degToRad(24);
    cam.position.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).multiplyScalar(dist).add(sphere.center);
    cam.lookAt(sphere.center);

    const prevSize = r.getSize(new THREE.Vector2());
    const prevRatio = r.getPixelRatio();
    r.setPixelRatio(1);
    r.setSize(512, 512, false);
    r.render(scene, cam);
    const out = document.createElement('canvas');
    out.width = out.height = 512;
    out.getContext('2d').drawImage(r.domElement, 0, 0);
    r.setPixelRatio(prevRatio);
    r.setSize(prevSize.x, prevSize.y, false);
    return canvasToBlob(out);
  }
}

/** Export an iPhone AR Quick Look file at the given scale. */
export async function exportUsdz(group, scale = 1) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const root = new THREE.Group();
  const clone = group.clone(true);
  clone.scale.setScalar(scale);
  root.add(clone);
  root.updateMatrixWorld(true);
  const buffer = await new USDZExporter().parseAsync(root, { quickLookCompatible: true, maxTextureSize: 1024 });
  return new Blob([buffer], { type: 'model/vnd.usdz+zip' });
}

/** Crop a photo to a 512×512 square WebP. */
export async function photoToThumb(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 512, 512);
  return canvasToBlob(c);
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/webp', 0.9)
  );
}
