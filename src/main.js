// Creamy Bites – AR menu
//  QR scan → website → AR camera → swipe the menu → 3D dish on the table → details
import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/main.css';

import { menu, loadMenu } from './data/menu.js';
import { store } from './core/store.js';
import { detectAR, isMobile, isAndroid } from './core/capabilities.js';
import { icons, logoMark } from './components/icons.js';
import { mountChips } from './components/chips.js';
import { mountDetails } from './components/details.js';
import { mountCarousel } from './components/carousel.js';
import { mountSheet } from './components/sheet.js';
import { mountHud } from './components/hud.js';
import { createRenderer } from './three/stage.js';
import { Viewer } from './three/viewer.js';
import { ARSession } from './three/ar.js';
import { preload } from './three/library.js';

const $ = (s) => document.querySelector(s);
const overlay = $('#overlay');
const canvas = $('#scene');

/* ---------- static decoration ---------- */
document.querySelectorAll('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icons[el.dataset.icon]));
$('[data-logo]').innerHTML = logoMark(38);

/* ---------- menu data (edited from /admin) ---------- */
try {
  await loadMenu();
  if (!menu.length) throw new Error('The menu is empty');
} catch (err) {
  console.error(err);
  $('.start__title').textContent = 'Our menu is being updated';
  $('.start__lead').textContent = 'Please refresh in a moment, or ask our staff for help.';
  $('.start__primary').remove();
  $('.start__note').remove();
  throw err;
}

// Deep link from the admin panel: ?dish=<id> opens straight on that dish.
{
  const wanted = new URLSearchParams(location.search).get('dish');
  const i = menu.findIndex((m) => m.id === wanted);
  if (i > 0) store.index = i;
}

/* ---------- UI components ---------- */
mountChips($('.chips'), store);
mountDetails($('.details'), store);
mountCarousel($('.carousel'), store);
const sheet = mountSheet({ overlay, sheet: $('.sheet'), backdrop: $('.sheet-backdrop'), opener: $('.menu-btn') }, store);
const hud = mountHud($('.hud'), {
  onRetry: () => startAR(),
  onBrowse: () => {
    hud.set('idle');
    store.setMode('viewer');
  },
});
const announcer = $('#announcer');

/* ---------- 3D ---------- */
const renderer = createRenderer(canvas);
const viewer = new Viewer(renderer, canvas);
const loader = $('.model-loader');
const loaderText = $('.model-loader__text');
let loaderTimer = 0;
const setLoading = (on) => {
  clearTimeout(loaderTimer);
  if (on) loaderTimer = setTimeout(() => loader.classList.add('is-visible'), 250);
  else loader.classList.remove('is-visible');
};
viewer.display.onLoading = (on) => store.mode !== 'ar' && setLoading(on);

const ar = new ARSession(renderer, overlay, {
  onStatus: (s) => hud.set(s, { name: store.item.name }),
  onLoading: setLoading,
  onEnd: () => {
    hud.set('idle');
    store.setMode('viewer');
    showInViewer(0);
  },
});

function showInViewer(direction) {
  loader.classList.remove('is-error');
  loaderText.textContent = 'Preparing your dish…';
  viewer.show(store.item, direction).then(
    () => canvas.classList.remove('is-loading'),
    () => {
      setLoading(false);
      loader.classList.add('is-visible', 'is-error');
      loaderText.textContent = 'Couldn’t load this dish. Tap to retry.';
    }
  );
}
loader.addEventListener('click', () => loader.classList.contains('is-error') && showInViewer(0));

let last = performance.now();
renderer.setAnimationLoop((time, frame) => {
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (ar.active) {
    ar.update(dt, frame);
  } else {
    viewer.update(dt);
    viewer.render();
  }
});

/* ---------- layout: keep the dish centred in the space between the UI ---------- */
function layout() {
  const top = $('.topbar').getBoundingClientRect().bottom;
  const bottomEl = store.mode === 'start' ? $('.start') : $('.panel');
  let bottom = window.innerHeight - bottomEl.getBoundingClientRect().top;
  if (store.mode === 'viewer') bottom += 70; // room for the "View on your table" button
  viewer.setInsets(top + 8, bottom + 8);
}
window.addEventListener('resize', layout);
new ResizeObserver(layout).observe(overlay);

/* ---------- selection ---------- */
store.on((type, s) => {
  if (type === 'item') {
    showInViewer(s.direction);
    if (ar.active) ar.setItem(s.item, s.direction);
    preload(menu[(s.index + 1) % menu.length]);
    preload(menu[(s.index - 1 + menu.length) % menu.length]);
    announcer.textContent = `${s.item.name}, ${s.item.price}`;
  }
  if (type === 'mode') {
    overlay.dataset.mode = s.mode;
    requestAnimationFrame(layout);
  }
});

document.addEventListener('keydown', (e) => {
  if (store.mode === 'start' || sheet.isOpen() || e.target.closest?.('.carousel__track')) return;
  if (e.key === 'ArrowRight') store.step(1);
  if (e.key === 'ArrowLeft') store.step(-1);
});

/* ---------- AR ---------- */
let arMode = 'none';

function classify(err) {
  const name = err?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotSupportedError') return 'unsupported';
  return 'error';
}

function startAR() {
  if (ar.active) return;
  sheet.close();
  hud.set('starting');
  // requestSession() runs synchronously inside this tap handler (needed for WebXR).
  ar.start(store.item).then(
    () => {
      store.setMode('ar');
      hud.set(ar.status === 'idle' ? 'scanning' : ar.status, { name: store.item.name });
    },
    (err) => {
      console.warn('AR failed to start:', err);
      hud.set(classify(err));
    }
  );
}

async function openNativeAR() {
  const { openQuickLook } = await import('./three/quicklook.js');
  try {
    await openQuickLook(store.item);
  } catch (err) {
    console.warn('Quick Look failed:', err);
    hud.set('error');
  }
}

const startPrimary = $('.start__primary');
const startSecondary = $('.start__secondary');
const startNote = $('.start__note');
const arCta = $('.ar-cta');
const arNote = $('.ar-note');

function configureForDevice(mode) {
  arMode = mode;
  if (mode === 'webxr') {
    startPrimary.innerHTML = `${icons.camera}Open AR Menu`;
    startSecondary.hidden = false;
    startNote.textContent = 'Uses your camera · No app needed';
    arCta.hidden = false;
  } else if (mode === 'quicklook') {
    startPrimary.innerHTML = `${icons.cube}Explore the Menu`;
    startNote.textContent = 'Tap “View on your table” on any dish · No app needed';
    arCta.hidden = false;
  } else {
    startPrimary.innerHTML = `${icons.cube}Explore the Menu in 3D`;
    if (!isMobile()) {
      startNote.textContent = 'Scan the table QR code with your phone to see dishes in AR';
      arNote.textContent = 'Open this page on your phone to see dishes on your table.';
    } else if (isAndroid()) {
      startNote.textContent = 'For AR on your table, open this page in Chrome';
      arNote.textContent = 'To place dishes on your table, open this page in Chrome with Google Play Services for AR.';
    } else {
      startNote.textContent = 'AR isn’t supported in this browser – enjoy the 3D menu';
      arNote.textContent = 'AR isn’t supported in this browser.';
    }
    arNote.hidden = false;
  }
  startPrimary.disabled = false;
  requestAnimationFrame(layout);
}

startPrimary.disabled = true;
startPrimary.innerHTML = `${icons.cube}Loading menu…`;
startPrimary.addEventListener('click', () => (arMode === 'webxr' ? startAR() : store.setMode('viewer')));
startSecondary.addEventListener('click', () => store.setMode('viewer'));
arCta.addEventListener('click', () => (arMode === 'webxr' ? startAR() : openNativeAR()));
$('.close-ar').addEventListener('click', () => ar.end());

detectAR().then(configureForDevice);

/* ---------- go ---------- */
layout();
showInViewer(0);
preload(menu[(store.index + 1) % menu.length]);
