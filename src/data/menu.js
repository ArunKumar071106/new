/**
 * CREAMY BITES – MENU DATA
 * ------------------------------------------------------------------
 * This is the only file staff need to edit to change the menu.
 *
 * To add a dish:
 *   1. Put its 3D model in /public/models/<id>.glb   (real-world scale, metres)
 *   2. Optional: /public/models/<id>.usdz            (iPhone AR; generated automatically if missing)
 *   3. Put a square photo or render in /public/thumbs/<id>.webp (or .jpg/.png)
 *   4. Add an entry below.
 *
 * Paths are relative to the site root so the site works on any domain or sub-folder.
 */

export const CAFE = {
  name: 'Creamy Bites',
  tagline: 'Cafe',
  currency: '₹',
};

export const categories = [
  { id: 'burgers', name: 'Burgers' },
  { id: 'pizza', name: 'Pizza' },
  { id: 'fries', name: 'French Fries' },
  { id: 'desserts', name: 'Desserts' },
  { id: 'drinks', name: 'Drinks' },
  { id: 'coffee', name: 'Coffee' },
];

const item = (id, category, name, price, description) => ({
  id,
  category,
  name,
  price,
  description,
  model: `models/${id}.glb`,
  usdz: `models/${id}.usdz`,
  thumbnail: `thumbs/${id}.webp`,
});

export const menu = [
  item('classic-cheese-burger', 'burgers', 'Classic Cheese Burger', 189,
    'Juicy grilled patty, melted cheddar, fresh lettuce and tomato in a toasted sesame bun.'),
  item('double-smash-burger', 'burgers', 'Double Smash Burger', 279,
    'Two crispy-edged smashed patties with double cheese and our creamy house sauce.'),

  item('margherita-pizza', 'pizza', 'Margherita Pizza', 299,
    'Stone-baked crust, rich tomato sauce, fresh mozzarella and basil leaves.'),
  item('pepperoni-pizza', 'pizza', 'Pepperoni Pizza', 349,
    'Loaded with spicy pepperoni and golden, bubbling mozzarella.'),

  item('classic-salted-fries', 'fries', 'Classic Salted Fries', 119,
    'Crispy golden fries, lightly salted and served piping hot.'),
  item('peri-peri-fries', 'fries', 'Peri Peri Fries', 139,
    'Our golden fries tossed in a smoky, tangy peri peri spice mix.'),

  item('strawberry-cupcake', 'desserts', 'Strawberry Cupcake', 99,
    'Chocolate sponge topped with a swirl of strawberry cream and a fresh berry.'),
  item('choco-glazed-donut', 'desserts', 'Choco Glazed Donut', 89,
    'Soft, fluffy donut dipped in dark chocolate glaze with rainbow sprinkles.'),

  item('strawberry-milkshake', 'drinks', 'Strawberry Milkshake', 169,
    'Thick strawberry shake with whipped cream and a cherry on top.'),
  item('virgin-mojito', 'drinks', 'Virgin Mojito', 149,
    'Fresh lime, crushed mint and soda over plenty of ice.'),

  item('cappuccino', 'coffee', 'Cappuccino', 149,
    'Double espresso with silky steamed milk and latte art.'),
  item('iced-latte', 'coffee', 'Iced Latte', 179,
    'Chilled espresso poured over cold milk and ice.'),
];

export const formatPrice = (price) => `${CAFE.currency}${price}`;
export const categoryName = (id) => categories.find((c) => c.id === id)?.name ?? '';
