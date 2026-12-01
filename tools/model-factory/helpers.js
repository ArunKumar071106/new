// Shared helpers for the procedural food model factory.
// Everything is built in real-world metres with the base of each dish at y = 0.
// Colours come from materials + canvas textures (no vertex colours) so the
// exported USDZ files look identical in Apple Quick Look.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

export { THREE, mergeGeometries };

export const V2 = (x, y) => new THREE.Vector2(x, y);
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP = new THREE.Vector3(0, 1, 0);
export const TAU = Math.PI * 2;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const perlin = new ImprovedNoise();
export const noise = (x, y, z = 0) => perlin.noise(x, y, z);

/** Small deterministic PRNG so every build produces identical models. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Textures                                                            */
/* ------------------------------------------------------------------ */

export function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function colorTexture(canvas, { png = false, wrap = false } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.mimeType = png ? 'image/png' : 'image/jpeg';
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function dataTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

/** Draw soft blobs / speckles. */
export function speckle(ctx, rand, { count, colors, rMin, rMax, alpha = 1, blur = 0, area }) {
  const [x0, y0, w, h] = area || [0, 0, ctx.canvas.width, ctx.canvas.height];
  ctx.save();
  if (blur) ctx.filter = `blur(${blur}px)`;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.5 + rand() * 0.5);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    const r = lerp(rMin, rMax, rand());
    ctx.beginPath();
    ctx.ellipse(x0 + rand() * w, y0 + rand() * h, r, r * lerp(0.6, 1, rand()), rand() * Math.PI, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Convert a greyscale height canvas into a tangent-space normal map. */
export function heightToNormal(src, strength = 3) {
  const w = src.width;
  const h = src.height;
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const H = (x, y) => data[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Materials & meshes                                                  */
/* ------------------------------------------------------------------ */

export const std = (color, roughness = 0.6, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });

export const phys = (opts) => new THREE.MeshPhysicalMaterial({ metalness: 0, ...opts });

export const glassMaterial = (opacity = 0.2) =>
  std('#ffffff', 0.03, { transparent: true, opacity, depthWrite: false, envMapIntensity: 1.6 });

export function mesh(geometry, material, name) {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

/**
 * Smooth normals across UV seams while keeping hard edges sharper than
 * `angle` degrees.
 */
export function creaseNormals(g, angle = 55) {
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const groups = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 2e5)},${Math.round(pos.getY(i) * 2e5)},${Math.round(pos.getZ(i) * 2e5)}`;
    let arr = groups.get(key);
    if (!arr) groups.set(key, (arr = []));
    arr.push(i);
  }
  const cos = Math.cos((angle * Math.PI) / 180);
  const orig = nor.array.slice();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const sum = new THREE.Vector3();
  for (const arr of groups.values()) {
    if (arr.length < 2) continue;
    for (const i of arr) {
      a.fromArray(orig, i * 3);
      sum.set(0, 0, 0);
      for (const j of arr) {
        b.fromArray(orig, j * 3);
        if (a.dot(b) >= cos) sum.add(b);
      }
      if (sum.lengthSq() > 0) sum.normalize();
      nor.setXYZ(i, sum.x, sum.y, sum.z);
    }
  }
  nor.needsUpdate = true;
  return g;
}

export function lathe(points, segments = 72) {
  return creaseNormals(new THREE.LatheGeometry(points, segments));
}

/** Push every vertex along its normal by fn(position). */
export function displace(g, fn) {
  creaseNormals(g);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = fn(v);
    p.setXYZ(i, v.x + n.getX(i) * d, v.y + n.getY(i) * d, v.z + n.getZ(i) * d);
  }
  p.needsUpdate = true;
  return creaseNormals(g);
}

/** Copy a geometry, orient its +Y to `normal`, spin by `yaw`, scale and move to `pos`. */
export function placeGeometry(geo, pos, normal = UP, yaw = 0, scale = new THREE.Vector3(1, 1, 1)) {
  const g = geo.clone();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, normal.clone().normalize());
  q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  g.applyMatrix4(new THREE.Matrix4().compose(pos, q, scale));
  return g;
}

/** A frosting / whipped-cream swirl: a star-profiled tube swept along a shrinking helix. */
export function swirlGeometry({
  turns = 2.5, r0 = 0.026, r1 = 0.003, y0 = 0, y1 = 0.03,
  tube0 = 0.012, tube1 = 0.004, ridges = 8, ridgeDepth = 0.18,
  tubular = 220, radial = 26, squash = 0.8,
}) {
  class Helix extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      const a = t * turns * TAU;
      const r = lerp(r0, r1, Math.pow(t, 0.85));
      return target.set(r * Math.cos(a), lerp(y0, y1, t), r * Math.sin(a));
    }
  }
  const curve = new Helix();
  const frames = curve.computeFrenetFrames(tubular, false);
  const positions = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, P);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    let tr = lerp(tube0, tube1, t);
    tr *= smoothstep(1.0, 0.93, t) * 0.85 + 0.15; // taper to a soft peak
    tr *= smoothstep(0, 0.05, t) * 0.4 + 0.6;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      const rr = tr * (1 + ridgeDepth * Math.cos(ridges * a + t * 30));
      const cx = Math.cos(a) * rr;
      const cy = Math.sin(a) * rr * squash;
      positions.push(P.x + cx * N.x + cy * B.x, P.y + cx * N.y + cy * B.y, P.z + cx * N.z + cy * B.z);
      uvs.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return creaseNormals(g, 80);
}

/** A soft, curled leaf lying along +X with its stem at the origin. */
export function leafGeometry(L, W, { curl = 0.3, bend = 0.12, serrate = 0 } = {}) {
  const nu = 14;
  const nv = 6;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    let w = W * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.98 + 0.02)), 0.8);
    if (serrate) w *= 1 + serrate * Math.abs(Math.sin(u * 46));
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1;
      const z = (v * w) / 2;
      const y = Math.abs(v) * w * curl * 0.5 - bend * L * u * u;
      positions.push(u * L, y, z);
      uvs.push(u, j / nv);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = (i + 1) * (nv + 1) + j;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function leafTexture(base = '#3f8f2f', light = '#8cc56b', seed = 3) {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');
  const rand = rng(seed);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, light);
  g.addColorStop(0.25, base);
  g.addColorStop(1, base);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  speckle(ctx, rand, { count: 120, colors: ['#2c6b22', light], rMin: 2, rMax: 8, alpha: 0.12, blur: 3 });
  ctx.strokeStyle = light;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.45;
  for (let i = 1; i < 8; i++) {
    const x = i * 30;
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.quadraticCurveTo(x + 20, 30, x + 40, 6);
    ctx.moveTo(x, 64);
    ctx.quadraticCurveTo(x + 20, 98, x + 40, 122);
    ctx.stroke();
  }
  return colorTexture(c);
}

export function stripeTexture(a, b, { diagonal = true } = {}) {
  const c = makeCanvas(64, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 64, 512);
  ctx.fillStyle = b;
  for (let y = -64; y < 576; y += 48) {
    ctx.beginPath();
    if (diagonal) {
      ctx.moveTo(0, y);
      ctx.lineTo(64, y + 32);
      ctx.lineTo(64, y + 52);
      ctx.lineTo(0, y + 20);
    } else {
      ctx.rect(0, y, 64, 20);
    }
    ctx.fill();
  }
  return colorTexture(c);
}

/** Merge geometries (dropping attributes that do not exist on all of them). */
export function merge(list) {
  const keep = ['position', 'normal', 'uv'];
  for (const g of list) {
    for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
  }
  const indexed = list.map((g) => (g.index ? g : g));
  return mergeGeometries(indexed, false);
}
