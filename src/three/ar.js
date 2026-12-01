// In-browser AR with WebXR: live camera, surface detection (hit-test),
// tap to place, drag to rotate. The page's UI stays on top via the
// WebXR DOM Overlay so guests can keep swiping through the menu.
import * as THREE from 'three';
import { FoodDisplay, lightScene } from './stage.js';

function makeReticle() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.052, 0.062, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f6b9c9', transparent: true, opacity: 0.95, depthWrite: false })
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.052, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false })
  );
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.008, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffffff', depthWrite: false })
  );
  g.add(disc, ring, dot);
  g.visible = false;
  g.userData.materials = [ring.material, disc.material, dot.material];
  return g;
}

export class ARSession {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {HTMLElement} overlay   element used as the WebXR DOM overlay root
   * @param {object} hooks          { onStatus(state), onEnd(), onLoading(bool) }
   */
  constructor(renderer, overlay, hooks) {
    this.renderer = renderer;
    this.overlay = overlay;
    this.hooks = hooks;
    this.session = null;
    this.scene = new THREE.Scene();
    lightScene(this.scene, renderer);
    this.camera = new THREE.PerspectiveCamera();
    this.display = new FoodDisplay({ shadowOpacity: 0.32 });
    this.display.visible = false;
    this.display.onLoading = (on) => hooks.onLoading?.(on);
    this.reticle = makeReticle();
    this.scene.add(this.display, this.reticle);

    this.hit = new THREE.Vector3();
    this.hasHit = false;
    this.lastHitTime = 0;
    this.placed = false;
    this.item = null;
    this.status = 'idle';
    this._m = new THREE.Matrix4();
    this._elapsed = 0;

    this._onEnd = () => this.cleanup();
    this._onSelect = () => this.place();
    this.bindGestures(overlay.querySelector('.ar-gesture'));
  }

  get active() {
    return !!this.session;
  }

  /** Must be called directly from a user gesture (tap). */
  async start(item) {
    this.item = item;
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: this.overlay },
    });
    try {
      this.session = session;
      session.addEventListener('end', this._onEnd);
      // Without DOM overlay (rare) a screen tap arrives as an XR "select".
      if (!session.domOverlayState) session.addEventListener('select', this._onSelect);
      this.renderer.xr.setReferenceSpaceType('local');
      await this.renderer.xr.setSession(session);
      const viewerSpace = await session.requestReferenceSpace('viewer');
      this.hitSource = await session.requestHitTestSource({ space: viewerSpace });
    } catch (err) {
      session.end().catch(() => {});
      throw err;
    }
    this.placed = false;
    this.display.visible = false;
    this.setStatus('scanning');
  }

  end() {
    this.session?.end().catch(() => {});
  }

  cleanup() {
    this.hitSource?.cancel?.();
    this.hitSource = null;
    this.session?.removeEventListener('select', this._onSelect);
    this.session = null;
    this.placed = false;
    this.display.visible = false;
    this.reticle.visible = false;
    this.status = 'idle';
    this.hooks.onEnd?.();
  }

  setStatus(s) {
    if (s === this.status) return;
    this.status = s;
    this.hooks.onStatus?.(s);
  }

  /** Called when the guest swipes to another dish. */
  setItem(item, direction) {
    this.item = item;
    if (this.placed) this.display.show(item, direction).catch(() => {});
    else if (this.status === 'ready') this.hooks.onStatus?.('ready');
  }

  place() {
    if (!this.session || !this.hasHit) return;
    const first = !this.placed;
    this.display.position.copy(this.hit);
    // Turn the dish so its front faces the guest.
    const cam = new THREE.Vector3().setFromMatrixPosition(this.renderer.xr.getCamera().matrixWorld);
    this.display.rotation.y = Math.atan2(cam.x - this.hit.x, cam.z - this.hit.z);
    this.display.turn.rotation.y = 0;
    this.display.visible = true;
    if (first) this.display.show(this.item, 0).catch(() => {});
    this.placed = true;
    navigator.vibrate?.(12);
    this.setStatus('placed');
  }

  bindGestures(layer) {
    // Never let overlay taps leak into the XR scene as "select" events;
    // placement is driven by the gesture layer below instead.
    this.overlay.addEventListener('beforexrselect', (e) => e.preventDefault());
    let start = null;
    let lastX = 0;
    let moved = false;
    layer.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      start = { x: e.clientX, y: e.clientY };
      lastX = e.clientX;
      moved = false;
      layer.setPointerCapture(e.pointerId);
    });
    layer.addEventListener('pointermove', (e) => {
      if (!start || !e.isPrimary) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) moved = true;
      if (moved && this.placed) {
        this.display.turn.rotation.y += (e.clientX - lastX) * 0.012;
      }
      lastX = e.clientX;
    });
    const up = (e) => {
      if (!start || !e.isPrimary) return;
      if (!moved) this.place();
      start = null;
    };
    layer.addEventListener('pointerup', up);
    layer.addEventListener('pointercancel', () => (start = null));
  }

  update(dt, frame) {
    if (!this.session || !frame) return;
    this._elapsed += dt;
    const ref = this.renderer.xr.getReferenceSpace();
    let ok = false;
    if (this.hitSource && ref) {
      const results = frame.getHitTestResults(this.hitSource);
      if (results.length) {
        const pose = results[0].getPose(ref);
        if (pose) {
          const e = this._m.fromArray(pose.transform.matrix).elements;
          // Only accept roughly horizontal surfaces (tables, counters, floors).
          if (e[5] > 0.75) {
            ok = true;
            this.hit.set(e[12], e[13], e[14]);
          }
        }
      }
    }
    const now = performance.now();
    if (ok) this.lastHitTime = now;
    this.hasHit = ok || now - this.lastHitTime < 300;

    const r = this.reticle;
    r.visible = ok;
    if (ok) {
      r.position.copy(this.hit);
      const pulse = 1 + Math.sin(this._elapsed * 4) * 0.04;
      r.scale.setScalar(this.placed ? 0.6 : pulse);
      const [ring, disc] = r.userData.materials;
      ring.opacity = this.placed ? 0.5 : 0.95;
      disc.opacity = this.placed ? 0.08 : 0.18;
    }

    if (!this.placed) {
      if (ok) this.setStatus('ready');
      else if (now - this.lastHitTime > 1200) this.setStatus('scanning');
    }

    this.display.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
