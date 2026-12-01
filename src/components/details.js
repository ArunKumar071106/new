// Dish details card (name, price, description). Swipe left / right for the next dish.
import { menu, formatPrice, categoryName } from '../data/menu.js';
import { prefersReducedMotion } from '../core/capabilities.js';

export function mountDetails(root, store) {
  root.innerHTML = `
    <div class="details__inner">
      <p class="eyebrow"></p>
      <div class="details__row">
        <h2 class="details__name"></h2>
        <span class="price"></span>
      </div>
      <p class="details__desc"></p>
    </div>`;
  const inner = root.firstElementChild;
  const $ = (s) => inner.querySelector(s);

  function fill() {
    const item = store.item;
    const inCat = menu.filter((m) => m.category === item.category);
    $('.eyebrow').textContent = `${categoryName(item.category)} · ${inCat.indexOf(item) + 1} of ${inCat.length}`;
    $('.details__name').textContent = item.name;
    $('.price').textContent = formatPrice(item.price);
    $('.price').setAttribute('aria-label', `Price ${formatPrice(item.price)}`);
    $('.details__desc').textContent = item.description;
  }

  function animateIn(dir) {
    if (prefersReducedMotion()) return;
    inner.animate(
      [
        { transform: `translateX(${dir * 48}px)`, opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  }

  // --- swipe gesture ---------------------------------------------------
  let start = null;
  let dx = 0;
  let dragging = false;

  root.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
    dx = 0;
    dragging = false;
  });

  root.addEventListener('pointermove', (e) => {
    if (!start || !e.isPrimary) return;
    const mx = e.clientX - start.x;
    const my = e.clientY - start.y;
    if (!dragging && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) {
      dragging = true;
      root.setPointerCapture(e.pointerId);
    }
    if (dragging) {
      dx = mx;
      inner.style.transform = `translateX(${dx}px)`;
      inner.style.opacity = String(1 - Math.min(Math.abs(dx) / 260, 0.6));
    }
  });

  const end = () => {
    if (!start) return;
    const v = Math.abs(dx) / Math.max(1, performance.now() - start.t);
    const swiped = dragging && (Math.abs(dx) > 60 || v > 0.45);
    if (swiped) {
      store.step(dx < 0 ? 1 : -1);
    }
    inner.style.transform = '';
    inner.style.opacity = '';
    if (!swiped && dragging && !prefersReducedMotion()) {
      inner.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    start = null;
    dragging = false;
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);

  store.on((type, s) => {
    if (type !== 'item') return;
    fill();
    animateIn(s.direction || 1);
  });
  fill();
}
