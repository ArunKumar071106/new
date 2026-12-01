// Category chips: tap a category to jump to its first dish.
import { categories, menu } from '../data/menu.js';

export function mountChips(root, store) {
  root.innerHTML = categories
    .map((c) => `<button class="chip" type="button" data-cat="${c.id}">${c.name}</button>`)
    .join('');
  const chips = [...root.children];

  root.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const i = menu.findIndex((m) => m.category === chip.dataset.cat);
    if (i >= 0) store.select(i);
  });

  function update() {
    const cat = store.item.category;
    for (const chip of chips) {
      const active = chip.dataset.cat === cat;
      chip.setAttribute('aria-current', active ? 'true' : 'false');
      if (active) {
        root.scrollTo({ left: chip.offsetLeft - (root.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
      }
    }
  }

  store.on((type) => type === 'item' && update());
  update();
}
