// AR status: hints shown over the camera and full-screen cards for
// loading / permission denied / unsupported states.
import { icons } from './icons.js';

const CARDS = {
  starting: {
    spinner: true,
    title: 'Opening camera…',
    text: 'If your phone asks, allow camera access so we can place dishes on your table.',
  },
  denied: {
    icon: icons.lock,
    title: 'Camera access is off',
    text: 'To see dishes on your table, allow camera access for this site in your browser settings (tap the lock icon next to the address), then try again.',
    retry: 'Try again',
    browse: 'Browse in 3D instead',
  },
  unsupported: {
    icon: icons.cube,
    title: 'AR isn’t available here',
    text: 'This phone or browser can’t place 3D food on your table. You can still explore every dish in 3D.',
    browse: 'Explore in 3D',
  },
  error: {
    icon: icons.camera,
    title: 'Couldn’t start the camera',
    text: 'Something interrupted the AR view. Please try again.',
    retry: 'Try again',
    browse: 'Browse in 3D instead',
  },
};

export function mountHud(root, { onRetry, onBrowse }) {
  const pillIcon = root.querySelector('.hud__icon');
  const pillText = root.querySelector('.hud__text');
  const cardInner = root.querySelector('.hud__card-inner');
  let hideTimer = 0;

  cardInner.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'retry') onRetry();
    if (action === 'browse') onBrowse();
  });

  function pill(icon, text) {
    pillIcon.innerHTML = icon;
    pillText.textContent = text;
  }

  return {
    get state() {
      return root.dataset.state;
    },
    set(state, { name } = {}) {
      clearTimeout(hideTimer);
      root.classList.remove('is-hint-hidden');
      root.dataset.state = state;
      if (state === 'scanning') pill(icons.camera, 'Point at your table and move your phone slowly');
      if (state === 'ready') pill(icons.hand, `Tap to place the ${name}`);
      if (state === 'placed') {
        pill(icons.rotate, 'Drag to rotate · Tap to move · Swipe below for more');
        hideTimer = setTimeout(() => root.classList.add('is-hint-hidden'), 4500);
      }
      const card = CARDS[state];
      if (card) {
        cardInner.innerHTML = `
          ${card.spinner ? '<div class="spinner"></div>' : `<div class="hud__card-icon">${card.icon}</div>`}
          <h2 id="hud-title">${card.title}</h2>
          <p>${card.text}</p>
          ${card.retry ? `<button class="btn-primary" type="button" data-action="retry">${card.retry}</button>` : ''}
          ${card.browse ? `<button class="btn-secondary" type="button" data-action="browse">${card.browse}</button>` : ''}`;
        cardInner.querySelector('button')?.focus({ preventScroll: true });
      }
    },
  };
}
