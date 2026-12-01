// Shared renderer, lighting and the animated "food display" used by both the
// 3D viewer and the WebXR AR scene.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadModel } from './library.js';
import { prefersReducedMotion } from '../core/capabilities.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.xr.enabled = true;
  return renderer;
}

const envMaps = new WeakMap(); // one environment map per renderer (WebGL context)
export function lightScene(scene, renderer) {
  let envMap = envMaps.get(renderer);
  if (!envMap) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    envMaps.set(renderer, envMap);
  }
  scene.environment = envMap;
  scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight('#fff8f0', '#e9c9b8', 0.6));
}

function contactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(60,30,20,0.55)');
  g.addColorStop(0.55, 'rgba(60,30,20,0.18)');
  g.addColorStop(1, 'rgba(60,30,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/**
 * A group that shows one dish at a time with a soft shadow, and animates
 * between dishes. `turn` is the user's rotation (drag to rotate).
 */
export class FoodDisplay extends THREE.Group {
  constructor({ shadowOpacity = 0.2 } = {}) {
    super();
    this.turn = new THREE.Group();
    this.add(this.turn);

    this.key = new THREE.DirectionalLight('#fff4e6', 2.0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 5;
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.002;
    this.keyTarget = new THREE.Object3D();
    this.key.target = this.keyTarget;
    this.add(this.key, this.keyTarget);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: shadowOpacity }));
    this.ground.receiveShadow = true;
    this.contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: contactShadowTexture(), transparent: true, depthWrite: false })
    );
    this.contact.position.y = 0.0005;
    this.add(this.ground, this.contact);

    this.current = null;
    this.incoming = null;
    this.outgoing = [];
    this.token = 0;
    this.metrics = { height: 0.1, footprint: 0.06, radius: 0.08 };
    this.onLoading = () => {};
  }

  /** Show a dish. Resolves to true when it is on screen, false if superseded. */
  async show(item, direction = 0) {
    const token = ++this.token;
    this.onLoading(true);
    let model;
    try {
      model = await loadModel(item);
    } finally {
      if (token === this.token) this.onLoading(false);
    }
    if (token !== this.token) return false;

    if (this.current) this.outgoing.push({ obj: this.current, t: 0 });
    this.current = model;
    this.metrics = { ...model.userData };
    this.fitShadow();
    const instant = prefersReducedMotion();
    model.scale.setScalar(instant ? 1 : 0.001);
    model.rotation.y = instant ? 0 : -direction * 0.9;
    this.turn.add(model);
    this.incoming = instant ? null : { obj: model, t: -0.06, from: model.rotation.y };
    return true;
  }

  fitShadow() {
    const { radius, footprint } = this.metrics;
    const r = Math.max(radius, 0.05);
    this.key.position.set(r * 1.2, r * 4.5, r * 1.8);
    const cam = this.key.shadow.camera;
    Object.assign(cam, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: 0.01, far: r * 10 });
    cam.updateProjectionMatrix();
    this.ground.scale.setScalar(r * 6);
    this.contact.scale.setScalar(footprint * 2.7);
  }

  update(dt) {
    for (const o of this.outgoing) {
      o.t += dt / 0.2;
      o.obj.scale.setScalar(Math.max(0.001, 1 - easeOutCubic(Math.min(1, o.t))));
    }
    this.outgoing = this.outgoing.filter((o) => {
      if (o.t < 1) return true;
      this.turn.remove(o.obj);
      return false;
    });
    if (this.incoming) {
      const a = this.incoming;
      a.t += dt / 0.55;
      const t = Math.min(1, Math.max(0, a.t));
      a.obj.scale.setScalar(Math.max(0.001, easeOutBack(t)));
      a.obj.rotation.y = a.from * (1 - easeOutCubic(t));
      if (t >= 1) this.incoming = null;
    }
  }
}
