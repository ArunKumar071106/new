// Interactive 3D viewer (used on the start screen, on devices without AR,
// and whenever the guest exits the camera).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FoodDisplay, lightScene } from './stage.js';

export class Viewer {
  constructor(renderer, canvas) {
    this.renderer = renderer;
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    lightScene(this.scene, renderer);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    const elev = THREE.MathUtils.degToRad(32);
    const az = THREE.MathUtils.degToRad(22);
    this.camera.position.set(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).multiplyScalar(0.5);

    this.display = new FoodDisplay({ shadowOpacity: 0.16 });
    this.scene.add(this.display);

    const c = (this.controls = new OrbitControls(this.camera, canvas));
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.rotateSpeed = 0.9;
    c.minPolarAngle = THREE.MathUtils.degToRad(20);
    c.maxPolarAngle = THREE.MathUtils.degToRad(82);
    c.autoRotate = true;
    c.autoRotateSpeed = 1.4;
    c.target.set(0, 0.05, 0);
    let idle = 0;
    c.addEventListener('start', () => {
      c.autoRotate = false;
      this.framing = false;
      clearTimeout(idle);
    });
    c.addEventListener('end', () => {
      idle = setTimeout(() => (c.autoRotate = true), 5000);
    });

    this.insets = { top: 0, bottom: 0 };
    this.fitDistance = 0.5;
    this.targetY = 0.05;
    this.framing = true;
    this.resize();
  }

  /** Space (px) covered by UI at the top and bottom, so the dish is centred in the visible area. */
  setInsets(top, bottom) {
    this.insets = { top, bottom };
    this.resize();
  }

  resize() {
    if (this.renderer.xr.isPresenting) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    const freeH = Math.max(120, h - this.insets.top - this.insets.bottom);
    const centreY = this.insets.top + freeH / 2;
    cam.setViewOffset(w, h, 0, h / 2 - centreY, w, h);
    cam.updateProjectionMatrix();
    this.freeFraction = freeH / h;
    this.frame();
  }

  frame() {
    const { radius, height } = this.display.metrics;
    const halfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const tanFit = Math.min(halfV * this.freeFraction * 0.92, halfV * this.camera.aspect * 0.86);
    this.fitDistance = radius / Math.sin(Math.atan(tanFit));
    this.targetY = height * 0.42;
    this.controls.minDistance = this.fitDistance * 0.55;
    this.controls.maxDistance = this.fitDistance * 1.6;
    this.framing = true;
  }

  async show(item, direction) {
    const shown = await this.display.show(item, direction);
    if (shown) this.frame();
    return shown;
  }

  update(dt) {
    this.display.update(dt);
    const c = this.controls;
    const k = 1 - Math.exp(-dt * 5);
    c.target.y += (this.targetY - c.target.y) * k;
    if (this.framing) {
      const offset = this.camera.position.clone().sub(c.target);
      const d = offset.length();
      const nd = d + (this.fitDistance - d) * k;
      this.camera.position.copy(c.target).add(offset.setLength(nd));
      if (Math.abs(nd - this.fitDistance) < 0.0005) this.framing = false;
    }
    c.update(dt);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
