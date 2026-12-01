// Validation for everything the admin panel sends to the server.

const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
const MODEL = /^(models|uploads\/models)\/[a-z0-9][a-z0-9-]{0,90}\.glb$/;
const USDZ = /^(models|uploads\/models)\/[a-z0-9][a-z0-9-]{0,90}\.usdz$/;
const THUMB = /^(thumbs|uploads\/thumbs)\/[a-z0-9][a-z0-9-]{0,90}\.(webp|png|jpg)$/;

class InvalidMenu extends Error {}
const fail = (msg) => {
  throw new InvalidMenu(msg);
};

function text(v, label, min, max) {
  if (typeof v !== 'string') fail(`${label} is missing.`);
  const t = v.trim().replace(/\s+/g, ' ');
  if (t.length < min) fail(`${label} is required.`);
  if (t.length > max) fail(`${label} is too long (max ${max} characters).`);
  return t;
}

export function validateMenu(m) {
  if (!m || typeof m !== 'object') fail('Menu data is missing.');
  const cafe = {
    name: text(m.cafe?.name ?? 'Creamy Bites', 'Cafe name', 1, 60),
    currency: text(m.cafe?.currency ?? '₹', 'Currency', 1, 4),
  };

  if (!Array.isArray(m.categories) || m.categories.length > 50) fail('Categories are invalid.');
  const catIds = new Set();
  const categories = m.categories.map((c) => {
    const id = String(c?.id ?? '');
    if (!SLUG.test(id) || catIds.has(id)) fail(`Category id "${id}" is invalid or duplicated.`);
    catIds.add(id);
    return { id, name: text(c.name, 'Category name', 1, 40) };
  });

  if (!Array.isArray(m.items) || m.items.length > 300) fail('Dishes are invalid.');
  const ids = new Set();
  const items = m.items.map((i) => {
    const id = String(i?.id ?? '');
    if (!SLUG.test(id) || ids.has(id)) fail(`Dish id "${id}" is invalid or duplicated.`);
    ids.add(id);
    const name = text(i.name, 'Dish name', 1, 80);
    if (!catIds.has(i.category)) fail(`"${name}" needs a valid category.`);
    const price = Number(i.price);
    if (!Number.isFinite(price) || price < 0 || price > 1e6) fail(`"${name}" needs a valid price.`);
    if (!MODEL.test(i.model ?? '')) fail(`"${name}" needs a 3D model (.glb).`);
    if (i.usdz != null && !USDZ.test(i.usdz)) fail(`"${name}" has an invalid iPhone AR file.`);
    if (!THUMB.test(i.thumbnail ?? '')) fail(`"${name}" needs a picture.`);
    const out = {
      id,
      category: i.category,
      name,
      price: Math.round(price * 100) / 100,
      description: typeof i.description === 'string' ? text(i.description, 'Description', 0, 300) : '',
      model: i.model,
      thumbnail: i.thumbnail,
    };
    if (i.usdz) out.usdz = i.usdz;
    if (i.scale != null && i.scale !== 1) {
      const s = Number(i.scale);
      if (!Number.isFinite(s) || s <= 0 || s > 1000) fail(`"${name}" has an invalid size.`);
      out.scale = s;
    }
    return out;
  });

  return { version: 0, updatedAt: '', cafe, categories, items };
}

/* File signatures, so only real models / images are stored. */
const startsWith = (buf, bytes) => bytes.every((b, i) => buf[i] === b);
const isGlb = (b) => b.toString('ascii', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2;
const isZip = (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]);
const isWebp = (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
const isPng = (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]);
const isJpg = (b) => startsWith(b, [0xff, 0xd8, 0xff]);

export const UPLOAD_RULES = {
  models: { glb: isGlb, usdz: isZip },
  thumbs: { webp: isWebp, png: isPng, jpg: isJpg },
};
