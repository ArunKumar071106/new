// Generates the 3D food models (GLB for Android/WebXR, USDZ for iOS Quick Look)
// and their thumbnails by running the procedural factory in headless Chromium.
//
//   npm run assets            -> build everything
//   npm run assets -- burger  -> only ids containing "burger"
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

await MeshoptEncoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

/** Weld, quantize and meshopt-compress a GLB (decoded in the app by three's MeshoptDecoder). */
async function optimise(buffer) {
  const doc = await io.readBinary(new Uint8Array(buffer));
  await doc.transform(dedup(), prune(), weld(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  return Buffer.from(await io.writeBinary(doc));
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public');
const filter = process.argv[2];

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try {
    const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!p.startsWith(root)) throw new Error('outside root');
    const body = await fs.readFile(p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.error('[page]', m.text()));
page.on('pageerror', (e) => console.error('[page error]', e.message));
await page.goto(`http://127.0.0.1:${port}/tools/model-factory/index.html`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });

await fs.mkdir(path.join(out, 'models'), { recursive: true });
await fs.mkdir(path.join(out, 'thumbs'), { recursive: true });

const ids = (await page.evaluate(() => window.listIds())).filter((id) => !filter || id.includes(filter));
for (const id of ids) {
  const t = Date.now();
  const r = await page.evaluate((i) => window.buildOne(i), id);
  const glb = await optimise(Buffer.from(r.glb, 'base64'));
  const usdz = Buffer.from(r.usdz, 'base64');
  await fs.writeFile(path.join(out, 'models', `${id}.glb`), glb);
  await fs.writeFile(path.join(out, 'models', `${id}.usdz`), usdz);
  await fs.writeFile(path.join(out, 'thumbs', `${id}.webp`), Buffer.from(r.thumb.split(',')[1], 'base64'));
  console.log(`${id.padEnd(24)} glb ${(glb.length / 1024).toFixed(0).padStart(4)} KB  usdz ${(usdz.length / 1024).toFixed(0).padStart(4)} KB  size(m) ${r.size.join(' x ')}  ${Date.now() - t}ms`);
}

await browser.close();
server.close();
