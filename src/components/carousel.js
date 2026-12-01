// Swipeable thumbnail carousel. The centred thumbnail is the selected dish.
import { menu, formatPrice } from '../data/menu.js';
import { prefersReducedMotion } from '../core/capabilities.js';

export function mountCarousel(root, store) {
  root.innerHTML = `
    <div class="carousel__track" role="listbox" aria-label="Dishes – swipe to browse" aria-orientation="horizontal" tabindex="0">
      ${menu
        .map(
          (m, i) => `
        <button class="thumb" type="button" role="option" data-index="${i}" aria-label="${m.name}, ${formatPrice(m.price)}">
          <img src="${m.thumbnail}" alt="" width="128" height="128" decoding="async" loading="${i < 5 ? 'eager' : 'lazy'}" draggable="false">
        </button>`
        )
        .join('')}
    </div>`;
  const track = root.firstElementChild;
  const thumbs = [...track.children];
  let settleTimer = 0;
  let raf = 0;

  const centreOf = (i) => thumbs[i].offsetLeft + thumbs[i].offsetWidth / 2 - track.clientWidth / 2;

  function nearest() {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    thumbs.forEach((el, i) => {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  // Scale thumbnails by their distance from the centre.
  function paint() {
    raf = 0;
    const mid = track.scrollLeft + track.clientWidth / 2;
    for (const el of thumbs) {
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid) / (el.offsetWidth + 14);
      el.style.setProperty('--k', Math.max(0, 1 - d).toFixed(3));
    }
  }

  function settle() {
    const i = nearest();
    if (i !== store.index) store.select(i);
  }

  track.addEventListener(
    'scroll',
    () => {
      if (!raf) raf = requestAnimationFrame(paint);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 'onscrollend' in window ? 400 : 140);
    },
    { passive: true }
  );
  if ('onscrollend' in window) {
    track.addEventListener('scrollend', () => {
      clearTimeout(settleTimer);
      settle();
    });
  }

  track.addEventListener('click', (e) => {
    const t = e.target.closest('.thumb');
    if (t) store.select(Number(t.dataset.index));
  });

  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') store.step(1);
    else if (e.key === 'ArrowLeft') store.step(-1);
    else return;
    e.preventDefault();
  });

  function scrollToIndex(i, smooth = true) {
    track.scrollTo({ left: centreOf(i), behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
  }

  function mark() {
    thumbs.forEach((el, i) => el.setAttribute('aria-selected', i === store.index ? 'true' : 'false'));
  }

  store.on((type) => {
    if (type !== 'item') return;
    mark();
    if (nearest() !== store.index) scrollToIndex(store.index);
  });

  const relayout = () => {
    scrollToIndex(store.index, false);
    paint();
  };
  new ResizeObserver(relayout).observe(track);
  mark();
  relayout();

  return {
    setLoading(index, loading) {
      thumbs[index]?.classList.toggle('is-loading', loading);
    },
    relayout,
  };
}
