// Procedural, real-scale food models for the Creamy Bites menu.
// Each builder returns a THREE.Group whose base sits on y = 0 and whose
// "front" faces +Z. Units are metres.
import {
  THREE, V2, V3, UP, TAU, lerp, smoothstep, noise, rng,
  makeCanvas, colorTexture, dataTexture, speckle, heightToNormal,
  std, phys, glassMaterial, mesh, creaseNormals, lathe, displace,
  placeGeometry, swirlGeometry, leafGeometry, leafTexture, stripeTexture, merge,
} from './helpers.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

/* ================================================================== */
/* BURGERS                                                             */
/* ================================================================== */

function bunTexture(stops, seed) {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const rand = rng(seed);
  speckle(ctx, rand, { count: 500, colors: ['#8a4614', '#f6d39a'], rMin: 1, rMax: 3, alpha: 0.18, blur: 1 });
  speckle(ctx, rand, { count: 60, colors: ['#9b5119'], rMin: 10, rMax: 30, alpha: 0.12, blur: 10 });
  return colorTexture(c);
}

function crumbTexture(seed = 5) {
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, '#f6e2b8');
  g.addColorStop(0.85, '#efd3a0');
  g.addColorStop(1, '#d9a35a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, rng(seed), { count: 900, colors: ['#d6b47a', '#fff4dc'], rMin: 0.6, rMax: 2.2, alpha: 0.45 });
  return colorTexture(c);
}

function bottomBun(R = 0.054, H = 0.022) {
  const pts = [V2(0, 0)];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    pts.push(V2(R - 0.009 + Math.cos(a) * 0.009, 0.009 + Math.sin(a) * 0.009));
  }
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(V2(R - 0.005 + Math.cos(a) * 0.005, H - 0.005 + Math.sin(a) * 0.005));
  }
  const crust = mesh(
    lathe(pts, 72),
    std('#ffffff', 0.62, { map: bunTexture([[0, '#ebbb78'], [0.45, '#dc9d55'], [1, '#b86e2c']], 11) }),
    'bun-bottom'
  );
  const face = mesh(
    new THREE.CircleGeometry(R - 0.005, 72).rotateX(-Math.PI / 2).translate(0, H, 0),
    std('#ffffff', 0.9, { map: crumbTexture(7) }),
    'bun-bottom-crumb'
  );
  const g = new THREE.Group();
  g.add(crust, face);
  return g;
}

function topBun(R = 0.055, H = 0.044, seeds = 55, seed = 2) {
  const pts = [V2(R - 0.006, 0)];
  for (let i = 1; i <= 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2);
    pts.push(V2(R - 0.006 + Math.cos(a) * 0.006, 0.006 + Math.sin(a) * 0.006));
  }
  const domeH = H - 0.006;
  const ell = (t) => V2(R * Math.cos(t), 0.006 + domeH * Math.pow(Math.sin(t), 0.9));
  for (let i = 1; i <= 18; i++) pts.push(ell((i / 18) * (Math.PI / 2)));
  const geo = lathe(pts, 80);
  displace(geo, (v) => noise(v.x * 60, v.y * 60, v.z * 60) * 0.0012);
  const crust = mesh(
    geo,
    phys({
      color: '#ffffff', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.5,
      map: bunTexture([[0, '#9c4e17'], [0.35, '#b9661f'], [0.75, '#d68f3f'], [1, '#efcb8c']], seed),
    }),
    'bun-top'
  );
  const face = mesh(
    new THREE.CircleGeometry(R - 0.006, 72).rotateX(Math.PI / 2),
    std('#ffffff', 0.9, { map: crumbTexture(9) }),
    'bun-top-crumb'
  );
  // sesame seeds
  const rand = rng(seed * 13);
  const seedGeo = new THREE.SphereGeometry(1, 6, 4);
  const parts = [];
  for (let i = 0; i < seeds; i++) {
    const t = lerp(0.35, 1.45, Math.sqrt(rand()));
    const yaw = rand() * TAU;
    const p = ell(t);
    const normal2 = V2(Math.cos(t) / R, Math.pow(Math.sin(t), 0.9) / domeH).normalize();
    const pos = V3(Math.cos(yaw) * p.x, p.y + 0.0006, Math.sin(yaw) * p.x);
    const n = V3(Math.cos(yaw) * normal2.x, normal2.y, Math.sin(yaw) * normal2.x);
    parts.push(placeGeometry(seedGeo, pos, n, rand() * TAU, V3(0.0021, 0.0009, 0.0036)));
  }
  const sesame = mesh(merge(parts), std('#f6e8c6', 0.5), 'sesame');
  const g = new THREE.Group();
  g.add(crust, face, sesame);
  return g;
}

function pattyTexture(seed) {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c3423';
  ctx.fillRect(0, 0, 512, 512);
  const rand = rng(seed);
  speckle(ctx, rand, { count: 260, colors: ['#3a1d12', '#2b140b'], rMin: 4, rMax: 18, alpha: 0.55, blur: 4 });
  speckle(ctx, rand, { count: 220, colors: ['#81503a', '#94603f'], rMin: 2, rMax: 9, alpha: 0.5, blur: 2 });
  speckle(ctx, rand, { count: 900, colors: ['#1d0d06', '#a26a48'], rMin: 0.8, rMax: 2.2, alpha: 0.6 });
  return colorTexture(c);
}

function patty(R = 0.056, H = 0.017, seed = 4) {
  const pts = [V2(0, 0), V2(0.02, 0), V2(0.04, 0)];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(V2(R - 0.006 + Math.cos(a) * 0.006, 0.006 + Math.sin(a) * 0.006));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(V2(R - 0.006 + Math.cos(a) * 0.006, H - 0.006 + Math.sin(a) * 0.006));
  }
  pts.push(V2(0.04, H), V2(0.02, H), V2(0, H));
  const geo = lathe(pts, 96);
  const o = seed * 3.1;
  displace(geo, (v) => noise(v.x * 140 + o, v.y * 140, v.z * 140) * 0.0014 + noise(v.x * 420, v.y * 420 + o, v.z * 420) * 0.0005);
  return mesh(geo, std('#ffffff', 0.78, { map: pattyTexture(seed) }), 'patty');
}

function cheese(size = 0.1, seed = 1) {
  const geo = new THREE.PlaneGeometry(size, size, 30, 30).rotateX(-Math.PI / 2).rotateY(Math.PI / 4 + seed * 0.3);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const d = Math.hypot(x, z);
    const over = Math.max(0, d - 0.05);
    const y = -(over * 0.35 + over * over * 42) + noise(x * 50 + seed, z * 50) * 0.0008 * (over > 0 ? 1 : 0.3);
    p.setY(i, y);
  }
  geo.computeVertexNormals();
  return mesh(geo, std('#f3ac2b', 0.36, { side: THREE.DoubleSide }), 'cheese');
}

function lettuce(seed = 1) {
  const geo = new THREE.RingGeometry(0.016, 0.061, 110, 7).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    const th = Math.atan2(z, x);
    const t = (r - 0.016) / 0.045;
    const n = noise(Math.cos(th) * 2 + seed, Math.sin(th) * 2, 0.5);
    const y = t * t * 0.0065 * Math.sin(th * 13 + n * 4) - t * t * 0.006 + t * 0.002;
    const rr = r * (1 + 0.07 * t * noise(Math.cos(th) * 3, Math.sin(th) * 3, seed));
    p.setXYZ(i, Math.cos(th) * rr, y, Math.sin(th) * rr);
  }
  geo.computeVertexNormals();
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, '#e4efb4');
  g.addColorStop(0.45, '#b2d37a');
  g.addColorStop(0.8, '#7fae4c');
  g.addColorStop(1, '#5e9334');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e6f5b9';
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30);
    ctx.lineTo(128 + Math.cos(a) * 128, 128 + Math.sin(a) * 128);
    ctx.stroke();
  }
  return mesh(geo, std('#ffffff', 0.45, { map: colorTexture(c), side: THREE.DoubleSide }), 'lettuce');
}

function tomatoTexture() {
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c42a1c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e2442c';
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    ctx.fillStyle = '#f2694a';
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58, 38, 26, a, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f6c77e';
    for (let s = 0; s < 6; s++) {
      ctx.beginPath();
      ctx.ellipse(128 + Math.cos(a) * (44 + s * 5), 128 + Math.sin(a) * (44 + s * 5) + (s % 2 ? 8 : -8), 4, 2.6, a, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ef7a5a';
  ctx.beginPath();
  ctx.arc(128, 128, 20, 0, TAU);
  ctx.fill();
  return colorTexture(c);
}

function tomatoSlices(count, offset, y, seed = 1) {
  const geo = new THREE.CylinderGeometry(0.027, 0.027, 0.005, 48, 1);
  const tex = tomatoTexture();
  const mats = [std('#cf321f', 0.35), std('#ffffff', 0.3, { map: tex }), std('#ffffff', 0.3, { map: tex })];
  const g = new THREE.Group();
  const rand = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + 0.5;
    const m = mesh(geo, mats, 'tomato');
    m.position.set(Math.cos(a) * offset, y + 0.0025, Math.sin(a) * offset);
    m.rotation.set((rand() - 0.5) * 0.12, rand() * TAU, (rand() - 0.5) * 0.12);
    g.add(m);
  }
  return g;
}

export function burger({ double = false } = {}) {
  const g = new THREE.Group();
  g.add(bottomBun());
  const l = lettuce(1);
  l.position.y = 0.0232;
  g.add(l);
  let y = 0.0236;
  const pattyH = double ? 0.014 : 0.017;
  const layers = double ? 2 : 1;
  for (let i = 0; i < layers; i++) {
    const p = patty(double ? 0.058 : 0.056, pattyH, 4 + i);
    p.position.y = y;
    g.add(p);
    y += pattyH;
    const c = cheese(0.1, i);
    c.position.y = y + 0.0006;
    g.add(c);
    y += 0.0018;
  }
  if (!double) {
    g.add(tomatoSlices(3, 0.032, y - 0.0006, 3));
    y += 0.0055;
  }
  const top = topBun(0.055, 0.044, 58, double ? 6 : 2);
  top.position.y = y;
  g.add(top);
  return g;
}

/* ================================================================== */
/* PIZZA                                                               */
/* ================================================================== */

function woodBoard() {
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b98654';
  ctx.fillRect(0, 0, 512, 512);
  const rand = rng(21);
  for (let i = 0; i < 110; i++) {
    const y0 = rand() * 512;
    ctx.strokeStyle = rand() > 0.5 ? '#9a6a3e' : '#cf9d6c';
    ctx.globalAlpha = 0.18 + rand() * 0.3;
    ctx.lineWidth = 0.8 + rand() * 2.5;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = y0 + Math.sin(x * 0.012 + i) * 4 + noise(x * 0.01, i * 0.3) * 10;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = colorTexture(c);
  const top = std('#ffffff', 0.55, { map: tex });
  const side = std('#9c6c40', 0.6);
  const geo = new THREE.CylinderGeometry(0.162, 0.16, 0.014, 80, 1);
  const m = mesh(geo, [side, top, top], 'board');
  m.position.y = 0.007;
  return m;
}

function crust() {
  const rimC = V2(0.124, 0.0105);
  const pts = [V2(0, 0), V2(0.06, 0)];
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1)) * Math.PI * 1.5;
    pts.push(V2(rimC.x + Math.cos(a) * 0.013, Math.max(0, rimC.y + Math.sin(a) * 0.0108)));
  }
  pts.push(V2(0.105, 0.0075), V2(0, 0.0066));
  const geo = lathe(pts, 120);
  displace(geo, (v) => (noise(v.x * 55, v.y * 55, v.z * 55) * 0.0022 + noise(v.x * 200, v.y * 200, v.z * 200) * 0.0005) * smoothstep(0.1, 0.12, Math.hypot(v.x, v.z)));

  const vApex = (2 + (n - 1) * (2 / 3)) / (pts.length - 1);
  const c = makeCanvas(512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  const at = (v) => 1 - v; // canvas offset for a given lathe v
  g.addColorStop(at(1), '#d8a159');
  g.addColorStop(at(vApex + 0.12), '#c98a43');
  g.addColorStop(at(vApex), '#a9612a');
  g.addColorStop(at(vApex - 0.15), '#c07c38');
  g.addColorStop(at(0.12), '#d9aa6a');
  g.addColorStop(at(0), '#dcae70');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const rand = rng(8);
  const band = [0, at(vApex + 0.1) * 512, 512, 0.25 * 512];
  speckle(ctx, rand, { count: 90, colors: ['#4f2810', '#6b3516'], rMin: 3, rMax: 10, alpha: 0.75, blur: 2, area: band });
  speckle(ctx, rand, { count: 400, colors: ['#f3dfb8'], rMin: 0.6, rMax: 1.8, alpha: 0.35 });
  return mesh(geo, std('#ffffff', 0.7, { map: colorTexture(c) }), 'crust');
}

function pizzaTopping(type) {
  const R = 0.117;
  const geo = new THREE.RingGeometry(0, R, 128, 30).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    const y = 0.0086 + noise(x * 70, z * 70, 3) * 0.0009 - smoothstep(0.1, R, r) * 0.0015;
    p.setY(i, y);
  }
  geo.computeVertexNormals();

  const S = 1024;
  const color = makeCanvas(S);
  const height = makeCanvas(S);
  const ctx = color.getContext('2d');
  const htx = height.getContext('2d');
  ctx.fillStyle = '#b7311b';
  ctx.fillRect(0, 0, S, S);
  htx.fillStyle = '#000';
  htx.fillRect(0, 0, S, S);
  const rand = rng(type === 'pepperoni' ? 31 : 37);
  speckle(ctx, rand, { count: 140, colors: ['#9f2612', '#cc4524', '#d4572c'], rMin: 10, rMax: 40, alpha: 0.5, blur: 8 });
  const blobs = type === 'pepperoni' ? 340 : 70;
  const maxR = S * 0.44;
  for (let i = 0; i < blobs; i++) {
    const a = rand() * TAU;
    const rr = Math.sqrt(rand()) * maxR;
    const x = S / 2 + Math.cos(a) * rr;
    const y = S / 2 + Math.sin(a) * rr;
    const r = lerp(18, type === 'pepperoni' ? 58 : 44, rand());
    ctx.save();
    ctx.filter = 'blur(5px)';
    ctx.fillStyle = rand() > 0.3 ? '#f6dc96' : '#f2cf7c';
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * lerp(0.6, 1, rand()), rand() * Math.PI, 0, TAU);
    ctx.fill();
    ctx.restore();
    htx.save();
    htx.filter = 'blur(8px)';
    htx.fillStyle = '#fff';
    htx.globalAlpha = 0.5;
    htx.beginPath();
    htx.ellipse(x, y, r, r * 0.8, 0, 0, TAU);
    htx.fill();
    htx.restore();
  }
  const inner = [S * 0.08, S * 0.08, S * 0.84, S * 0.84];
  speckle(ctx, rand, { count: type === 'pepperoni' ? 160 : 40, colors: ['#dca154', '#c98538', '#a8642a'], rMin: 3, rMax: 14, alpha: 0.55, blur: 3, area: inner });
  speckle(ctx, rand, { count: 300, colors: ['#3e6b2a', '#5c8a32'], rMin: 1, rMax: 2.4, alpha: 0.6, area: inner }); // oregano
  const small = makeCanvas(512);
  small.getContext('2d').drawImage(height, 0, 0, 512, 512);
  const normal = dataTexture(heightToNormal(small, 3));
  return mesh(geo, std('#ffffff', 0.42, { map: colorTexture(color), normalMap: normal, normalScale: new THREE.Vector2(0.6, 0.6) }), 'topping');
}

function pepperoni(count = 17) {
  const pts = [V2(0, 0), V2(0.0155, 0), V2(0.0161, 0.0007), V2(0.0158, 0.0019), V2(0.0146, 0.0024), V2(0.008, 0.0015), V2(0, 0.0011)];
  const base = lathe(pts, 40);
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#b3301c');
  g.addColorStop(0.45, '#a12514');
  g.addColorStop(0.6, '#5d150b');
  g.addColorStop(1, '#7a2012');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, rng(41), { count: 260, colors: ['#e07a5c', '#f0a080'], rMin: 1, rMax: 3.2, alpha: 0.55, area: [0, 0, 256, 100] });
  const rand = rng(17);
  const placed = [];
  const parts = [];
  let tries = 0;
  while (placed.length < count && tries++ < 2000) {
    const a = rand() * TAU;
    const r = Math.sqrt(rand()) * 0.098;
    const pt = V2(Math.cos(a) * r, Math.sin(a) * r);
    if (placed.some((q) => q.distanceTo(pt) < 0.031)) continue;
    placed.push(pt);
    const n = V3((rand() - 0.5) * 0.12, 1, (rand() - 0.5) * 0.12);
    parts.push(placeGeometry(base, V3(pt.x, 0.0092, pt.y), n, rand() * TAU, V3(1, 1, 1).multiplyScalar(lerp(0.92, 1.05, rand()))));
  }
  return mesh(merge(parts), phys({ color: '#ffffff', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.4, map: colorTexture(c) }), 'pepperoni');
}

function mozzarella() {
  const base = new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, Math.PI / 2);
  const rand = rng(5);
  const parts = [];
  const spots = [[0.0, 0.0], [0.06, 0.035], [-0.055, 0.05], [-0.06, -0.045], [0.05, -0.06], [0.015, 0.085], [-0.085, 0.0], [0.088, -0.005]];
  for (const [x, z] of spots) {
    const g = placeGeometry(base, V3(x, 0.0082, z), UP, rand() * TAU, V3(lerp(0.017, 0.023, rand()), 0.0042, lerp(0.014, 0.019, rand())));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + noise(p.getX(i) * 120, p.getZ(i) * 120) * 0.0008);
    parts.push(g);
  }
  const geo = merge(parts);
  geo.computeVertexNormals();
  return mesh(geo, std('#fbf3de', 0.48), 'mozzarella');
}

function basil(count = 6) {
  const leaf = leafGeometry(0.036, 0.019, { curl: 0.5, bend: 0.06 });
  const rand = rng(9);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + rand() * 0.6;
    const r = lerp(0.03, 0.08, rand());
    parts.push(placeGeometry(leaf, V3(Math.cos(a) * r, 0.0118, Math.sin(a) * r), V3(0, 1, 0), rand() * TAU));
  }
  return mesh(merge(parts), std('#ffffff', 0.32, { map: leafTexture('#2f7a27', '#79b856', 4), side: THREE.DoubleSide }), 'basil');
}

export function pizza({ type = 'margherita' } = {}) {
  const g = new THREE.Group();
  g.add(woodBoard());
  const pz = new THREE.Group();
  pz.position.y = 0.014;
  pz.add(crust(), pizzaTopping(type));
  if (type === 'pepperoni') pz.add(pepperoni());
  else pz.add(mozzarella(), basil());
  g.add(pz);
  return g;
}

/* ================================================================== */
/* FRENCH FRIES                                                        */
/* ================================================================== */

function cartonTexture(main, accent, light) {
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = main;
  ctx.fillRect(0, 0, W, H);
  // stripes near the bottom & top
  ctx.fillStyle = accent;
  ctx.fillRect(0, H - 70, W, 18);
  ctx.fillRect(0, H - 40, W, 8);
  ctx.fillStyle = light;
  ctx.fillRect(0, 26, W, 6);
  // logo badge on front (u = 0.25) and back (u = 0.75). Mirrored so it reads correctly.
  for (const u of [0.25, 0.75]) {
    ctx.save();
    ctx.translate(u * W, H * 0.5);
    ctx.scale(-1, 1);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 92, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(0, 0, 80, 80, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = light;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 700 64px Georgia, serif';
    ctx.fillText('CB', 0, -8);
    ctx.font = '700 15px Arial, sans-serif';
    ctx.fillText('CREAMY  BITES', 0, 40);
    ctx.restore();
  }
  speckle(ctx, rng(3), { count: 600, colors: ['#000000', '#ffffff'], rMin: 0.5, rMax: 1.2, alpha: 0.05 });
  return colorTexture(c);
}

function carton({ main, accent, light }) {
  const N = 128;
  const M = 14;
  const n = 9;
  // arc-length parameterised superellipse (rounded rectangle) of unit size
  const dense = [];
  for (let i = 0; i <= 2000; i++) {
    const th = (i / 2000) * TAU;
    const c = Math.cos(th);
    const s = Math.sin(th);
    dense.push(V2(Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)));
  }
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const total = cum[cum.length - 1];
  const ring = [];
  let k = 0;
  for (let i = 0; i <= N; i++) {
    const target = (i / N) * total;
    while (k < cum.length - 2 && cum[k + 1] < target) k++;
    const t = (target - cum[k]) / (cum[k + 1] - cum[k] || 1);
    ring.push(dense[k].clone().lerp(dense[k + 1], t));
  }
  const a0 = 0.031, b0 = 0.017, a1 = 0.043, b1 = 0.027;
  const topH = (p) => {
    const front = smoothstep(0.55, 0.95, Math.abs(p.y));
    const curve = 0.083 - 0.014 * (1 - p.x * p.x);
    return lerp(0.066, curve, front);
  };
  const positions = [];
  const uvs = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const p = ring[i];
    const Ht = topH(p);
    for (let j = 0; j <= M; j++) {
      const t = j / M;
      const y = t * Ht;
      const f = y / 0.083;
      positions.push(p.x * lerp(a0, a1, f), y, p.y * lerp(b0, b1, f));
      uvs.push(i / N, t);
    }
  }
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j;
      const b = (i + 1) * (M + 1) + j;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  creaseNormals(geo, 70);
  const mat = std('#ffffff', 0.55, { map: cartonTexture(main, accent, light), side: THREE.DoubleSide });
  const bottom = new THREE.ShapeGeometry(new THREE.Shape(ring.map((p) => V2(p.x * a0, -p.y * b0))), 1).rotateX(-Math.PI / 2).translate(0, 0.0005, 0);
  const g = new THREE.Group();
  g.add(mesh(geo, mat, 'carton'), mesh(bottom, std(main, 0.6), 'carton-bottom'));
  return g;
}

function friesTexture(peri) {
  const c = makeCanvas(64, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#b8741f');
  g.addColorStop(0.1, '#dc9a35');
  g.addColorStop(0.5, '#eeb54a');
  g.addColorStop(1, '#f3c766');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const rand = rng(peri ? 2 : 1);
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#fff0b8' : '#d39a3c';
    ctx.fillRect(rand() * 64, 0, 1 + rand() * 3, 256);
  }
  ctx.globalAlpha = 1;
  if (peri) speckle(ctx, rand, { count: 420, colors: ['#c8361d', '#e0602a', '#a8240f'], rMin: 0.8, rMax: 2.4, alpha: 0.85 });
  speckle(ctx, rand, { count: 80, colors: ['#ffffff'], rMin: 0.6, rMax: 1.2, alpha: 0.6 });
  return colorTexture(c);
}

function friesSticks(peri, count = 46) {
  const rand = rng(peri ? 77 : 55);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const w = lerp(0.0072, 0.0088, rand());
    const L = lerp(0.085, 0.122, rand());
    const box = new THREE.BoxGeometry(w, L, w * lerp(0.9, 1.1, rand())).translate(0, L / 2, 0);
    const x = (rand() * 2 - 1) * 0.023;
    const z = (rand() * 2 - 1) * 0.0105;
    const rot = new THREE.Euler(z / 0.0105 * 0.1 + (rand() - 0.5) * 0.08, rand() * Math.PI, -x / 0.023 * 0.15 + (rand() - 0.5) * 0.1);
    box.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(rot));
    box.translate(x, lerp(0.012, 0.03, rand()), z);
    parts.push(box);
  }
  return mesh(merge(parts), std('#ffffff', 0.55, { map: friesTexture(peri) }), 'fries');
}

export function fries({ peri = false } = {}) {
  const g = new THREE.Group();
  g.add(carton(peri
    ? { main: '#f4a9bf', accent: '#4a2b21', light: '#fff7ee' }
    : { main: '#4a2b21', accent: '#f4a9bf', light: '#fff7ee' }));
  g.add(friesSticks(peri));
  return g;
}

/* ================================================================== */
/* DESSERTS                                                            */
/* ================================================================== */

function strawberry() {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const y = t * 0.024;
    const r = 0.0118 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.0)), 0.85) * (0.75 + 0.25 * t) + (i === 16 ? 0 : 0);
    pts.push(V2(i === 0 ? 0 : Math.max(r, 0.0006), y));
  }
  pts.push(V2(0, 0.0245));
  const body = lathe(pts, 40);
  const rand = rng(12);
  const seedGeo = new THREE.SphereGeometry(1, 6, 4);
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(body)).setRandomGenerator(rand).build();
  const P = V3(0, 0, 0);
  const N = V3(0, 0, 0);
  const seeds = [];
  for (let i = 0; i < 60; i++) {
    sampler.sample(P, N);
    if (P.y > 0.021) continue;
    seeds.push(placeGeometry(seedGeo, P.clone().addScaledVector(N, 0.0002), N, 0, V3(0.0007, 0.0004, 0.0011)));
  }
  const leaf = leafGeometry(0.009, 0.005, { curl: 0.2, bend: 0.4 });
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    leaves.push(placeGeometry(leaf, V3(0, 0.0238, 0), V3(0, 1, 0), (i / 7) * TAU));
  }
  const g = new THREE.Group();
  g.add(
    mesh(body, phys({ color: '#d1213a', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.3 }), 'strawberry'),
    mesh(merge(seeds), std('#f1d26a', 0.4), 'strawberry-seeds'),
    mesh(merge(leaves), std('#3f8f2f', 0.45, { side: THREE.DoubleSide }), 'strawberry-leaves'),
  );
  return g;
}

export function cupcake() {
  const g = new THREE.Group();
  // fluted liner
  const lp = [V2(0, 0), V2(0.026, 0), V2(0.0268, 0.001)];
  for (let i = 1; i <= 10; i++) lp.push(V2(lerp(0.027, 0.0345, i / 10), lerp(0.001, 0.035, i / 10)));
  const liner = new THREE.LatheGeometry(lp, 120);
  const p = liner.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const th = Math.atan2(z, x);
    const k = 1 + 0.045 * Math.cos(th * 30);
    p.setX(i, x * k);
    p.setZ(i, z * k);
  }
  creaseNormals(liner, 80);
  g.add(mesh(liner, std('#f2a2b6', 0.6, { side: THREE.DoubleSide }), 'liner'));
  // cake dome
  const cp = [V2(0.0335, 0.03)];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    cp.push(V2(0.0362 * Math.cos(a), 0.0355 + 0.006 * Math.sin(a)));
  }
  const cake = lathe(cp, 72);
  displace(cake, (v) => noise(v.x * 260, v.y * 260, v.z * 260) * 0.0008);
  g.add(mesh(cake, std('#6b3c26', 0.85), 'cake'));
  // frosting swirl
  const frost = swirlGeometry({ turns: 2.6, r0: 0.0275, r1: 0.002, y0: 0.039, y1: 0.08, tube0: 0.0152, tube1: 0.0045, ridges: 8, ridgeDepth: 0.16 });
  const frostMesh = mesh(frost, phys({ color: '#f7b3c6', roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#ffe0ea') }), 'frosting');
  g.add(frostMesh);
  // pearl sprinkles
  const sampler = new MeshSurfaceSampler(frostMesh).setRandomGenerator(rng(4)).build();
  const P = V3(0, 0, 0);
  const N = V3(0, 0, 0);
  const pearl = new THREE.SphereGeometry(0.0017, 8, 6);
  const pearls = [];
  let guard = 0;
  while (pearls.length < 26 && guard++ < 2000) {
    sampler.sample(P, N);
    if (N.y < 0.35 || P.y > 0.075 || P.y < 0.047) continue;
    pearls.push(placeGeometry(pearl, P.clone().addScaledVector(N, 0.0012), N));
  }
  g.add(mesh(merge(pearls), phys({ color: '#fff8f0', roughness: 0.2, clearcoat: 1, sheen: 0.2 }), 'pearls'));
  const berry = strawberry();
  berry.position.set(0.002, 0.073, 0.001);
  berry.rotation.set(0.25, 0.4, -0.15);
  g.add(berry);
  return g;
}

export function donut() {
  const g = new THREE.Group();
  const R = 0.04;
  const r = 0.0185;
  const dough = new THREE.TorusGeometry(R, r, 32, 96).rotateX(-Math.PI / 2);
  dough.translate(0, r * 0.82, 0);
  // flatten a little and add organic noise
  {
    const p = dough.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.82);
  }
  displace(dough, (v) => noise(v.x * 90, v.y * 90, v.z * 90) * 0.0012);
  const dc = makeCanvas(512);
  {
    const ctx = dc.getContext('2d');
    // v: 0 outer equator, 0.25 top, 0.5 inner, 0.75 bottom
    const gr = ctx.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#f0cf96');
    gr.addColorStop(0.06, '#d99c55');
    gr.addColorStop(0.5, '#c27c3a');
    gr.addColorStop(0.94, '#d99c55');
    gr.addColorStop(1, '#f0cf96');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 512, 512);
    speckle(ctx, rng(2), { count: 300, colors: ['#a86125', '#f3d7a6'], rMin: 1, rMax: 4, alpha: 0.25, blur: 1 });
  }
  g.add(mesh(dough, std('#ffffff', 0.72, { map: colorTexture(dc) }), 'dough'));

  // chocolate glaze: slightly larger torus; lower part tucked inside the dough with drippy edge
  const glaze = new THREE.TorusGeometry(R, r * 1.07, 32, 128).rotateX(-Math.PI / 2);
  glaze.translate(0, r * 0.82, 0);
  {
    const p = glaze.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 0.82);
    const centreY = r * 0.82 * 0.82;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const u = Math.atan2(z, x);
      const cx = Math.cos(u) * R;
      const cz = Math.sin(u) * R;
      const dx = x - cx;
      const dy = y - centreY;
      const dz = z - cz;
      const len = Math.hypot(dx, dy, dz);
      const sinPhi = dy / len;
      const drip = -0.1 + 0.28 * noise(Math.cos(u) * 3, Math.sin(u) * 3, 1.3) + 0.12 * Math.sin(u * 7);
      const k = lerp(0.88, 1.0, smoothstep(drip - 0.02, drip + 0.12, sinPhi));
      p.setXYZ(i, cx + dx * k, centreY + dy * k, cz + dz * k);
    }
  }
  creaseNormals(glaze, 80);
  const glazeMesh = mesh(glaze, phys({ color: '#4a2416', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 }), 'glaze');
  g.add(glazeMesh);

  // sprinkles in four brand colours
  const sampler = new MeshSurfaceSampler(glazeMesh).setRandomGenerator(rng(19)).build();
  const P = V3(0, 0, 0);
  const N = V3(0, 0, 0);
  const cap = new THREE.CapsuleGeometry(0.00085, 0.0042, 1, 5).rotateZ(Math.PI / 2);
  const colours = ['#f7a1c4', '#fff1d6', '#f8d46a', '#a6d8f2'];
  const buckets = colours.map(() => []);
  const rand = rng(23);
  let guard = 0;
  let placedCount = 0;
  while (placedCount < 110 && guard++ < 8000) {
    sampler.sample(P, N);
    if (N.y < 0.55) continue;
    buckets[placedCount % 4].push(placeGeometry(cap, P.clone().addScaledVector(N, 0.0007), N, rand() * TAU));
    placedCount++;
  }
  buckets.forEach((b, i) => g.add(mesh(merge(b), std(colours[i], 0.35), `sprinkles-${i}`)));
  return g;
}

/* ================================================================== */
/* DRINKS & COFFEE                                                     */
/* ================================================================== */

/** Closed glass profile (outer up, inner down). rOut(y) gives the outer radius. */
function glass({ height, rOut, wall = 0.0022, base = 0.01, opacity = 0.2 }) {
  const pts = [V2(0, 0), V2(rOut(0) - 0.002, 0), V2(rOut(0.002), 0.002)];
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    const y = lerp(0.002, height, i / steps);
    pts.push(V2(rOut(y), y));
  }
  pts.push(V2(rOut(height) - wall / 2, height + 0.0008));
  for (let i = steps; i >= 0; i--) {
    const y = lerp(base, height, i / steps);
    pts.push(V2(rOut(y) - wall, y));
  }
  pts.push(V2(0, base));
  return mesh(lathe(pts, 72), glassMaterial(opacity), 'glass');
}

/** Liquid body filling a glass up to `level`. Lathe v runs evenly up the side wall. */
function liquid({ rIn, base, level, material, steps = 12 }) {
  const pts = [V2(0, base + 0.0004)];
  for (let i = 0; i <= steps; i++) {
    const y = lerp(base + 0.0004, level, i / steps);
    pts.push(V2(rIn(y) - 0.0004, y));
  }
  pts.push(V2(0, level));
  return mesh(lathe(pts, 64), material, 'liquid');
}

function straw(tex, length, from, dir) {
  const geo = new THREE.CylinderGeometry(0.0032, 0.0032, length, 18, 1, true).translate(0, length / 2, 0);
  const m = mesh(geo, std('#ffffff', 0.35, { map: tex, side: THREE.DoubleSide }), 'straw');
  m.position.copy(from);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return m;
}

function iceCubes(count, area, seed = 1) {
  const rand = rng(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const s = lerp(0.017, 0.022, rand());
    const g = new RoundedBoxGeometry(s, s * lerp(0.85, 1, rand()), s, 2, 0.0035);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3)));
    const a = rand() * TAU;
    const r = Math.sqrt(rand()) * area.r;
    g.translate(Math.cos(a) * r, lerp(area.y0, area.y1, rand()), Math.sin(a) * r);
    parts.push(g);
  }
  return mesh(merge(parts), std('#f2fbff', 0.04, { transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 1.4 }), 'ice');
}

function limeTexture() {
  const c = makeCanvas(256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f7f22';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#e9f2c4';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#bfdc68';
  for (let i = 0; i < 10; i++) {
    const a0 = (i / 10) * TAU + 0.05;
    const a1 = ((i + 1) / 10) * TAU - 0.05;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos((a0 + a1) / 2) * 14, 128 + Math.sin((a0 + a1) / 2) * 14);
    ctx.arc(128, 128, 104, a0, a1);
    ctx.closePath();
    ctx.fill();
  }
  speckle(ctx, rng(4), { count: 200, colors: ['#e2f09a', '#9cc944'], rMin: 1, rMax: 4, alpha: 0.5, area: [40, 40, 176, 176] });
  return colorTexture(c);
}

function limeSlice(pos, rot) {
  const tex = limeTexture();
  const geo = new THREE.CylinderGeometry(0.0175, 0.0175, 0.004, 40);
  const m = mesh(geo, [std('#4e9a2a', 0.4), std('#ffffff', 0.25, { map: tex }), std('#ffffff', 0.25, { map: tex })], 'lime');
  m.position.copy(pos);
  m.rotation.copy(rot);
  return m;
}

export function milkshake() {
  const g = new THREE.Group();
  const H = 0.145;
  const rOut = (y) => lerp(0.029, 0.04, Math.pow(y / H, 1.2));
  g.add(glass({ height: H, rOut }));
  // pink shake with strawberry sauce streaks on the glass wall
  const c = makeCanvas(256, 512);
  {
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f5a9bc';
    ctx.fillRect(0, 0, 256, 512);
    const rand = rng(6);
    ctx.save();
    ctx.filter = 'blur(3px)';
    for (let i = 0; i < 9; i++) {
      const x = rand() * 256;
      const len = lerp(120, 360, rand());
      ctx.fillStyle = rand() > 0.5 ? '#d23d5a' : '#e0607a';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 8, 20);
      ctx.quadraticCurveTo(x + 6, len * 0.5, x, len);
      ctx.quadraticCurveTo(x + 10, len * 0.5, x + 14, 20);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#f7b6c6';
    ctx.fillRect(0, 0, 256, 22);
  }
  g.add(liquid({ rIn: (y) => rOut(y) - 0.0022, base: 0.01, level: 0.128, material: std('#ffffff', 0.55, { map: colorTexture(c) }) }));
  const cream = swirlGeometry({ turns: 2.4, r0: 0.027, r1: 0.003, y0: 0.136, y1: 0.176, tube0: 0.0125, tube1: 0.0045, ridges: 7, ridgeDepth: 0.2 });
  g.add(mesh(cream, phys({ color: '#fffaf1', roughness: 0.55, sheen: 0.5, sheenColor: new THREE.Color('#ffffff') }), 'whipped-cream'));
  // cherry
  const cherryGeo = new THREE.SphereGeometry(0.0078, 28, 18);
  {
    const p = cherryGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const d = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, y * 0.92 - (y > 0 ? Math.exp(-d * d * 1e5) * 0.0025 : 0));
    }
    cherryGeo.computeVertexNormals();
  }
  const cherry = mesh(cherryGeo, phys({ color: '#a50f25', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }), 'cherry');
  cherry.position.set(0.0, 0.1835, 0.0);
  g.add(cherry);
  const stem = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(0, 0.189, 0), V3(0.002, 0.202, 0), V3(0.009, 0.209, 0.002)), 12, 0.0007, 6);
  g.add(mesh(stem, std('#6e7f2c', 0.6), 'stem'));
  g.add(straw(stripeTexture('#ffffff', '#ef8fab'), 0.19, V3(0.012, 0.03, -0.006), V3(0.28, 1, -0.12)));
  return g;
}

export function mojito() {
  const g = new THREE.Group();
  const H = 0.12;
  const rOut = (y) => lerp(0.033, 0.0375, y / H);
  g.add(glass({ height: H, rOut, base: 0.012, opacity: 0.18 }));
  g.add(liquid({
    rIn: (y) => rOut(y) - 0.0022, base: 0.012, level: 0.104,
    material: std('#dff3b4', 0.08, { transparent: true, opacity: 0.55, depthWrite: false }),
  }));
  g.add(iceCubes(7, { r: 0.016, y0: 0.07, y1: 0.105 }, 3));
  g.add(limeSlice(V3(-0.012, 0.05, 0.01), new THREE.Euler(1.2, 0.3, 0.4)));
  g.add(limeSlice(V3(0.013, 0.034, -0.006), new THREE.Euler(1.5, -0.6, 0.2)));
  g.add(limeSlice(V3(0.0, 0.106, 0.031), new THREE.Euler(Math.PI / 2 - 0.1, 0, 0)));
  // mint leaves
  const leaf = leafGeometry(0.022, 0.013, { curl: 0.45, bend: 0.25, serrate: 0.12 });
  const rand = rng(8);
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rand() * 0.4;
    leaves.push(placeGeometry(leaf, V3(Math.cos(a) * 0.006, 0.107 + rand() * 0.004, Math.sin(a) * 0.006), V3(Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2), -a + rand() * 0.3));
  }
  for (let i = 0; i < 5; i++) {
    const a = rand() * TAU;
    leaves.push(placeGeometry(leaf, V3(Math.cos(a) * 0.015, lerp(0.03, 0.09, rand()), Math.sin(a) * 0.015), V3(rand() - 0.5, rand() - 0.5, rand() - 0.5), rand() * TAU, V3(0.8, 0.8, 0.8)));
  }
  g.add(mesh(merge(leaves), std('#ffffff', 0.4, { map: leafTexture('#2f8a35', '#8fd17a', 7), side: THREE.DoubleSide }), 'mint'));
  g.add(straw(stripeTexture('#ffffff', '#5fae55'), 0.17, V3(-0.01, 0.025, -0.008), V3(-0.25, 1, -0.15)));
  return g;
}

function latteArtTexture() {
  const S = 512;
  const c = makeCanvas(S);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#b98250');
  g.addColorStop(0.7, '#99612f');
  g.addColorStop(0.92, '#7a4523');
  g.addColorStop(1, '#5e321a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.save();
  ctx.filter = 'blur(10px)';
  ctx.strokeStyle = '#d9b68c';
  ctx.lineWidth = 18;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.43, 0, TAU);
  ctx.stroke();
  ctx.restore();
  const heart = (scale, colour, blur) => {
    ctx.save();
    ctx.translate(S / 2, S * 0.53);
    ctx.scale(scale, scale);
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.bezierCurveTo(-60, 70, -150, 20, -140, -60);
    ctx.bezierCurveTo(-130, -140, -30, -150, 0, -70);
    ctx.bezierCurveTo(30, -150, 130, -140, 140, -60);
    ctx.bezierCurveTo(150, 20, 60, 70, 0, 120);
    ctx.fill();
    ctx.restore();
  };
  heart(1.05, '#f7ecdb', 3);
  heart(0.78, '#c99a68', 2);
  heart(0.62, '#f7ecdb', 2);
  heart(0.38, '#c99a68', 2);
  heart(0.25, '#f7ecdb', 2);
  ctx.save();
  ctx.strokeStyle = '#a87445';
  ctx.lineWidth = 4;
  ctx.filter = 'blur(1px)';
  ctx.beginPath();
  ctx.moveTo(S / 2, S * 0.2);
  ctx.lineTo(S / 2, S * 0.78);
  ctx.stroke();
  ctx.restore();
  speckle(ctx, rng(5), { count: 160, colors: ['#4b2614'], rMin: 0.6, rMax: 1.6, alpha: 0.4 });
  return colorTexture(c);
}

export function cappuccino() {
  const g = new THREE.Group();
  const ceramic = phys({ color: '#fbf7f1', roughness: 0.14, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const pinkCeramic = phys({ color: '#f5bccb', roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.12 });
  // saucer
  const sp = [V2(0, 0), V2(0.04, 0), V2(0.044, 0.002), V2(0.062, 0.0085), V2(0.07, 0.0128), V2(0.0715, 0.0145), V2(0.0705, 0.0156), V2(0.068, 0.0152), V2(0.058, 0.0112), V2(0.034, 0.0068), V2(0, 0.006)];
  g.add(mesh(lathe(sp, 96), pinkCeramic, 'saucer'));
  // cup
  const cup = new THREE.Group();
  cup.position.y = 0.006;
  const rOut = (y) => 0.023 + 0.019 * Math.sqrt(Math.max(0, (y - 0.004) / 0.06));
  const cp = [V2(0, 0), V2(0.0195, 0), V2(0.0222, 0.0012), V2(0.023, 0.004)];
  for (let i = 1; i <= 16; i++) {
    const y = lerp(0.004, 0.064, i / 16);
    cp.push(V2(rOut(y), y));
  }
  cp.push(V2(0.0428, 0.0652), V2(0.0414, 0.0658));
  for (let i = 16; i >= 1; i--) {
    const y = lerp(0.01, 0.064, i / 16);
    cp.push(V2(rOut(y) - 0.0026, y));
  }
  cp.push(V2(0.014, 0.0078), V2(0, 0.0072));
  cup.add(mesh(lathe(cp, 96), ceramic, 'cup'));
  // handle
  const yc = 0.036;
  const Rh = 0.0128;
  const arc = (2 * 140 * Math.PI) / 180;
  const handle = new THREE.TorusGeometry(Rh, 0.0042, 14, 48, arc).rotateZ(-arc / 2);
  handle.scale(1, 1, 0.75);
  handle.translate(rOut(yc) + Rh * 0.58, yc, 0);
  creaseNormals(handle, 80);
  cup.add(mesh(handle, ceramic, 'handle'));
  // coffee surface with latte art (rotate so the heart faces the guest)
  const surfY = 0.057;
  const coffee = new THREE.CircleGeometry(rOut(surfY) - 0.0024, 72).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0, surfY, 0);
  cup.add(mesh(coffee, std('#ffffff', 0.35, { map: latteArtTexture() }), 'coffee'));
  g.add(cup);
  return g;
}

export function icedLatte() {
  const g = new THREE.Group();
  const H = 0.14;
  const rOut = (y) => lerp(0.031, 0.038, y / H);
  g.add(glass({ height: H, rOut, base: 0.012, opacity: 0.18 }));
  const steps = 14;
  // canvas rows map to lathe v; side wall occupies v in [1/(steps+2), (steps+1)/(steps+2)]
  const c = makeCanvas(256, 512);
  {
    const ctx = c.getContext('2d');
    const total = steps + 2;
    const at = (v) => 1 - v;
    const vSide0 = 1 / total;
    const vSide1 = (steps + 1) / total;
    const sideV = (h) => lerp(vSide0, vSide1, h); // h = 0 bottom of liquid .. 1 top
    const gr = ctx.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(at(1), '#6f4022');
    gr.addColorStop(at(sideV(1)), '#7b4a27');
    gr.addColorStop(at(sideV(0.62)), '#a8774d');
    gr.addColorStop(at(sideV(0.45)), '#e3cdb0');
    gr.addColorStop(at(sideV(0.0)), '#f3e8da');
    gr.addColorStop(at(0), '#f3e8da');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 256, 512);
    // swirls where espresso meets milk
    ctx.save();
    ctx.filter = 'blur(6px)';
    const rand = rng(14);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = rand() > 0.5 ? '#8a5a35' : '#ead9c2';
      ctx.globalAlpha = 0.55;
      const y = at(sideV(lerp(0.4, 0.66, rand()))) * 512;
      ctx.beginPath();
      ctx.ellipse(rand() * 256, y, lerp(12, 40, rand()), lerp(4, 12, rand()), 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  g.add(liquid({ rIn: (y) => rOut(y) - 0.0022, base: 0.012, level: 0.112, steps, material: std('#ffffff', 0.3, { map: colorTexture(c) }) }));
  g.add(iceCubes(6, { r: 0.015, y0: 0.098, y1: 0.12 }, 9));
  g.add(straw(stripeTexture('#fff7ee', '#6b4130'), 0.18, V3(0.01, 0.025, 0.004), V3(0.22, 1, 0.08)));
  return g;
}

/* ================================================================== */
/* Registry                                                            */
/* ================================================================== */

export const builders = {
  'classic-cheese-burger': () => burger(),
  'double-smash-burger': () => burger({ double: true }),
  'margherita-pizza': () => pizza({ type: 'margherita' }),
  'pepperoni-pizza': () => pizza({ type: 'pepperoni' }),
  'classic-salted-fries': () => fries(),
  'peri-peri-fries': () => fries({ peri: true }),
  'strawberry-cupcake': () => cupcake(),
  'choco-glazed-donut': () => donut(),
  'strawberry-milkshake': () => milkshake(),
  'virgin-mojito': () => mojito(),
  cappuccino: () => cappuccino(),
  'iced-latte': () => icedLatte(),
};
