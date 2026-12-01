// Creamy Bites – web server + admin API
// ------------------------------------------------------------------
// Serves the AR menu website, the admin panel (/admin) and a tiny API that
// lets staff upload GLB models / photos and edit the menu.
//
//   npm run dev                     development (Vite, hot reload)
//   npm run dev -- --https          same, over HTTPS (to test the camera on a phone)
//   npm run build && npm start      production
//
// Environment:
//   ADMIN_PASSWORD   password for /admin (required in production)
//   PORT             default 3000
//   DATA_DIR         where menu.json and uploads are stored (default ./data) – use a persistent disk
//   TRUST_PROXY=1    set when running behind an HTTPS proxy / load balancer
import express from 'express';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { fileURLToPath } from 'node:url';
import { validateMenu, UPLOAD_RULES } from './validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = process.argv.includes('--dev');
const HTTPS = process.argv.includes('--https');
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
const UPLOADS = path.join(DATA_DIR, 'uploads');
const MENU_FILE = path.join(DATA_DIR, 'menu.json');
const SITE_DIR = path.join(ROOT, DEV ? 'public' : 'dist');

let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  if (!DEV) {
    console.error('ADMIN_PASSWORD is not set. Refusing to start without an admin password.');
    process.exit(1);
  }
  ADMIN_PASSWORD = 'creamybites';
  console.warn('⚠  ADMIN_PASSWORD not set – using the development password "creamybites".');
}
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update(`creamy-bites:${ADMIN_PASSWORD}`).digest('hex');
const SESSION_HOURS = 12;

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

await fs.mkdir(path.join(UPLOADS, 'models'), { recursive: true });
await fs.mkdir(path.join(UPLOADS, 'thumbs'), { recursive: true });
if (!existsSync(MENU_FILE)) {
  // First run: start from the menu shipped with the site.
  const seed = existsSync(path.join(SITE_DIR, 'menu.json')) ? path.join(SITE_DIR, 'menu.json') : path.join(ROOT, 'public', 'menu.json');
  await fs.copyFile(seed, MENU_FILE);
  console.log(`Created ${MENU_FILE} from ${path.relative(ROOT, seed)}`);
}

const readMenu = async () => JSON.parse(await fs.readFile(MENU_FILE, 'utf8'));

async function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, data);
  await fs.rename(tmp, file);
}

/** Delete uploaded files that the menu no longer uses (older than an hour, so in-progress edits are safe). */
async function cleanUploads(menu) {
  const used = new Set();
  for (const i of menu.items) for (const p of [i.model, i.usdz, i.thumbnail]) if (p?.startsWith('uploads/')) used.add(p);
  for (const kind of ['models', 'thumbs']) {
    for (const name of await fs.readdir(path.join(UPLOADS, kind))) {
      const rel = `uploads/${kind}/${name}`;
      if (used.has(rel)) continue;
      const file = path.join(UPLOADS, kind, name);
      const { mtimeMs } = await fs.stat(file);
      if (Date.now() - mtimeMs > 3600_000) await fs.unlink(file).catch(() => {});
    }
  }
}

let writing = Promise.resolve();
const serialise = (fn) => (writing = writing.then(fn, fn));

/* ------------------------------------------------------------------ */
/* Auth (single admin password, signed cookie)                         */
/* ------------------------------------------------------------------ */

const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');

function makeToken() {
  const exp = String(Date.now() + SESSION_HOURS * 3600_000);
  return `${exp}.${sign(exp)}`;
}

function validToken(token) {
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const isAdmin = (req) => validToken(cookies(req).cb_admin);

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Please sign in again.' });
  // CSRF guard: browsers cannot send this custom header cross-site without CORS (which we never allow).
  if (req.get('X-CB-Admin') !== '1') return res.status(403).json({ error: 'Forbidden' });
  next();
}

function passwordMatches(input) {
  const a = crypto.createHash('sha256').update(String(input)).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

const attempts = new Map(); // ip -> { count, first }
function tooManyAttempts(ip) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || now - a.first > 15 * 60_000) {
    attempts.set(ip, { count: 1, first: now });
    return false;
  }
  a.count++;
  return a.count > 10;
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  if (req.path.startsWith('/admin') || req.path.startsWith('/api')) res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});

// Public menu data (always fresh).
app.get('/menu.json', async (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.type('application/json').send(await fs.readFile(MENU_FILE));
});

// Uploaded models & photos. File names are unique per upload, so cache them forever.
app.use(
  '/uploads',
  express.static(UPLOADS, {
    immutable: true,
    maxAge: '365d',
    setHeaders(res, file) {
      if (file.endsWith('.glb')) res.set('Content-Type', 'model/gltf-binary');
      if (file.endsWith('.usdz')) res.set('Content-Type', 'model/vnd.usdz+zip');
    },
  })
);

app.get('/api/session', (req, res) => res.json({ authenticated: isAdmin(req) }));

app.post('/api/login', express.json({ limit: '4kb' }), (req, res) => {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
  if (!passwordMatches(req.body?.password ?? '')) return res.status(401).json({ error: 'Wrong password.' });
  attempts.delete(req.ip);
  res.cookie('cb_admin', makeToken(), {
    httpOnly: true,
    sameSite: 'strict',
    secure: req.secure,
    maxAge: SESSION_HOURS * 3600_000,
    path: '/',
  });
  res.json({ authenticated: true });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('cb_admin', { path: '/' });
  res.json({ authenticated: false });
});

// Save the whole menu. `baseVersion` protects against two people overwriting each other.
app.put('/api/menu', requireAdmin, express.json({ limit: '1mb' }), async (req, res) => {
  let clean;
  try {
    clean = validateMenu(req.body?.menu);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  await serialise(async () => {
    const current = await readMenu();
    if (req.body.baseVersion !== current.version) {
      return res.status(409).json({ error: 'The menu was changed somewhere else. Reloaded the latest version.', menu: current });
    }
    clean.version = (current.version || 0) + 1;
    clean.updatedAt = new Date().toISOString();
    await writeAtomic(MENU_FILE, JSON.stringify(clean, null, 2) + '\n');
    res.json({ menu: clean });
    cleanUploads(clean).catch((e) => console.warn('cleanup failed', e));
  });
});

// Upload a file as the raw request body: PUT /api/upload/models/burger-lx3k.glb
app.put('/api/upload/:kind/:name', requireAdmin, express.raw({ type: () => true, limit: '60mb' }), async (req, res) => {
  const { kind, name } = req.params;
  const rule = UPLOAD_RULES[kind];
  const ext = path.extname(name).slice(1).toLowerCase();
  if (!rule || !/^[a-z0-9][a-z0-9-]{0,90}\.[a-z]{3,4}$/.test(name) || !rule[ext]) {
    return res.status(400).json({ error: 'File type not allowed.' });
  }
  const body = req.body;
  if (!Buffer.isBuffer(body) || body.length < 16) return res.status(400).json({ error: 'The file is empty.' });
  if (!rule[ext](body)) return res.status(400).json({ error: `This doesn't look like a valid .${ext} file.` });
  await writeAtomic(path.join(UPLOADS, kind, name), body);
  res.json({ path: `uploads/${kind}/${name}`, bytes: body.length });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Errors (e.g. upload too large) as JSON.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 413 ? 'The file is too large (max 60 MB).' : 'Something went wrong.' });
});

/* ------------------------------------------------------------------ */
/* Website (Vite in development, built files in production)            */
/* ------------------------------------------------------------------ */

let server;
if (HTTPS) {
  const { getCertificate } = await import('@vitejs/plugin-basic-ssl');
  const pem = await getCertificate(path.join(ROOT, 'node_modules', '.vite', 'basic-ssl'));
  server = https.createServer({ key: pem, cert: pem }, app);
} else {
  server = http.createServer(app);
}

if (DEV) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: ROOT,
    appType: 'mpa',
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
} else {
  if (!existsSync(path.join(SITE_DIR, 'index.html'))) {
    console.error('No build found. Run "npm run build" first.');
    process.exit(1);
  }
  app.use(express.static(SITE_DIR, { maxAge: '1h', setHeaders: (res, f) => f.includes(`${path.sep}assets${path.sep}`) && res.set('Cache-Control', 'public, max-age=31536000, immutable') }));
}

server.listen(PORT, () => {
  const proto = HTTPS ? 'https' : 'http';
  console.log(`\n  Creamy Bites menu   ${proto}://localhost:${PORT}/`);
  console.log(`  Admin panel         ${proto}://localhost:${PORT}/admin/`);
  console.log(`  Data directory      ${DATA_DIR}\n`);
});
