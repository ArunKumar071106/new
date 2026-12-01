// Full menu bottom sheet, grouped by category.
import { categories, menu, formatPrice } from '../data/menu.js';
import { icons } from './icons.js';

export function mountSheet({ overlay, sheet, backdrop, opener }, store) {
  sheet.innerHTML = `
    <div class="sheet__handle" aria-hidden="true"></div>
    <div class="sheet__header">
      <div>
        <h2 id="sheet-title">Our Menu</h2>
        <p>Tap a dish to see it in 3D</p>
      </div>
      <button class="icon-btn sheet__close" type="button" aria-label="Close menu">${icons.chevronDown}</button>
    </div>
    <div class="sheet__body">
      ${categories
        .map((c) => {
          const items = menu.map((m, i) => ({ m, i })).filter(({ m }) => m.category === c.id);
          if (!items.length) return '';
          return `
          <div class="sheet__section" data-cat="${c.id}">
            <h3>${c.name}</h3>
            ${items
              .map(
                ({ m, i }) => `
              <button class="dish" type="button" data-index="${i}">
                <img src="${m.thumbnail}" alt="" width="60" height="60" loading="lazy" decoding="async">
                <span class="dish__text">
                  <span class="dish__name">${m.name}</span>
                  <span class="dish__desc">${m.description}</span>
                </span>
                <span class="dish__price">${formatPrice(m.price)}</span>
              </button>`
              )
              .join('')}
          </div>`;
        })
        .join('')}
    </div>`;

  const body = sheet.querySelector('.sheet__body');
  const closeBtn = sheet.querySelector('.sheet__close');
  const dishes = [...sheet.querySelectorAll('.dish')];
  let lastFocus = null;

  const isOpen = () => overlay.classList.contains('is-sheet-open');

  function open() {
    lastFocus = document.activeElement;
    mark();
    overlay.classList.add('is-sheet-open');
    opener.setAttribute('aria-expanded', 'true');
    const current = dishes.find((d) => Number(d.dataset.index) === store.index);
    const section = current?.closest('.sheet__section');
    body.scrollTop = section ? section.offsetTop - 8 : 0;
    setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  }

  function close() {
    if (!isOpen()) return;
    overlay.classList.remove('is-sheet-open');
    opener.setAttribute('aria-expanded', 'false');
    lastFocus?.focus?.({ preventScroll: true });
  }

  function mark() {
    for (const d of dishes) d.setAttribute('aria-current', Number(d.dataset.index) === store.index ? 'true' : 'false');
  }

  opener.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
  body.addEventListener('click', (e) => {
    const d = e.target.closest('.dish');
    if (!d) return;
    store.select(Number(d.dataset.index));
    close();
  });

  // Drag the handle/header down to close.
  let startY = null;
  const header = sheet.querySelector('.sheet__header');
  for (const el of [sheet.querySelector('.sheet__handle'), header]) {
    el.addEventListener('pointerdown', (e) => (startY = e.clientY));
  }
  window.addEventListener('pointerup', (e) => {
    if (startY !== null && e.clientY - startY > 60) close();
    startY = null;
  });

  store.on((type) => type === 'item' && mark());
  return { open, close, isOpen };
}
