/**
 * CREAMY BITES – MENU DATA
 * ------------------------------------------------------------------
 * The menu lives in `menu.json` and is edited from the admin panel
 * (/admin). This module loads it once at start-up and exposes it to the
 * rest of the app. The exported objects are filled in place, so modules
 * can import them directly.
 *
 * menu.json shape:
 * {
 *   "version": 3, "updatedAt": "…",
 *   "cafe": { "name": "Creamy Bites", "currency": "₹" },
 *   "categories": [{ "id": "burgers", "name": "Burgers" }, …],
 *   "items": [{
 *     "id": "classic-cheese-burger", "category": "burgers",
 *     "name": "…", "price": 189, "description": "…",
 *     "model": "models/….glb",       // real-world scale (metres)
 *     "usdz": "models/….usdz",        // optional – iPhone AR Quick Look
 *     "thumbnail": "thumbs/….webp",
 *     "scale": 1                      // optional – multiplies the model size
 *   }, …]
 * }
 */

export const CAFE = { name: 'Creamy Bites', currency: '₹' };
export const categories = [];
export const menu = [];

export async function loadMenu() {
  const res = await fetch(new URL('menu.json', document.baseURI), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`menu.json: HTTP ${res.status}`);
  const data = await res.json();
  Object.assign(CAFE, data.cafe || {});
  // Only show categories that have at least one dish, in the admin's order.
  const used = new Set(data.items.map((i) => i.category));
  categories.splice(0, categories.length, ...data.categories.filter((c) => used.has(c.id)));
  const order = new Map(categories.map((c, i) => [c.id, i]));
  const items = data.items.filter((i) => order.has(i.category));
  // Keep dishes grouped by category so swiping walks through the menu in order.
  items.sort((a, b) => order.get(a.category) - order.get(b.category));
  menu.splice(0, menu.length, ...items);
  return data;
}

export const formatPrice = (price) => `${CAFE.currency}${price}`;
export const categoryName = (id) => categories.find((c) => c.id === id)?.name ?? '';
