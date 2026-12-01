// Creamy Bites – menu admin panel
// Sign in → manage dishes (upload .glb, details, picture), categories, currency,
// and copy a link / QR code for any dish.
import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/plus-jakarta-sans';
import './admin.css';
import QRCode from 'qrcode';
import { api, assetUrl, dishLink, siteRoot } from './api.js';
import { logoMark } from '../components/icons.js';

const root = document.getElementById('admin');
const toastBox = document.querySelector('.a-toasts');
let menu = null;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slug = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'item';
const uniqueId = (base, taken) => {
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
};
const money = (p) => `${menu.cafe.currency}${p}`;
const copyOf = () => structuredClone(menu);
const QR_OPTS = { width: 640, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#4A2B21', light: '#FFFFFF' } };

function toast(message, type = 'ok') {
  const el = document.createElement('div');
  el.className = `a-toast a-toast--${type}`;
  el.textContent = message;
  toastBox.append(el);
  setTimeout(() => el.classList.add('is-leaving'), 3200);
  setTimeout(() => el.remove(), 3600);
}

async function save(next, message = 'Saved') {
  try {
    const res = await api.saveMenu(next);
    menu = res.menu;
    render();
    toast(message);
    return true;
  } catch (err) {
    if (err.status === 401) return showLogin('Your session expired. Please sign in again.'), false;
    if (err.status === 409 && err.data?.menu) {
      menu = err.data.menu;
      render();
    }
    toast(err.message, 'error');
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Sign in                                                             */
/* ------------------------------------------------------------------ */

function showLogin(error = '') {
  closeLayers();
  root.innerHTML = `
    <main class="a-login">
      <form class="a-login__card">
        ${logoMark(60)}
        <h1>Menu Admin</h1>
        <p>Creamy Bites staff only</p>
        <label class="a-field">
          <span>Password</span>
          <input type="password" name="password" autocomplete="current-password" required autofocus>
        </label>
        <p class="a-error" role="alert">${esc(error)}</p>
        <button class="a-btn a-btn--primary a-btn--block" type="submit">Sign in</button>
      </form>
    </main>`;
  const form = root.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    try {
      await api.login(form.password.value);
      await showApp();
    } catch (err) {
      showLogin(err.message);
    }
  });
}

async function showApp() {
  try {
    menu = await api.getMenu();
  } catch (err) {
    root.innerHTML = `<p class="a-error a-pad">Couldn’t load the menu: ${esc(err.message)}</p>`;
    return;
  }
  render();
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

function dishRow(it, k, count) {
  return `
    <div class="a-row" data-id="${esc(it.id)}">
      <img class="a-row__img" src="${esc(assetUrl(it.thumbnail))}" alt="" loading="lazy" width="56" height="56">
      <button class="a-row__main" type="button" data-act="edit" data-id="${esc(it.id)}">
        <b>${esc(it.name)}</b>
        <span>${esc(it.description)}</span>
      </button>
      <span class="a-row__price">${esc(money(it.price))}</span>
      <div class="a-row__actions">
        <button class="a-icon" type="button" data-act="up" data-id="${esc(it.id)}" aria-label="Move ${esc(it.name)} up" ${k === 0 ? 'disabled' : ''}>↑</button>
        <button class="a-icon" type="button" data-act="down" data-id="${esc(it.id)}" aria-label="Move ${esc(it.name)} down" ${k === count - 1 ? 'disabled' : ''}>↓</button>
        <button class="a-btn a-btn--small" type="button" data-act="link" data-id="${esc(it.id)}">Link</button>
        <button class="a-btn a-btn--small a-btn--soft" type="button" data-act="edit" data-id="${esc(it.id)}">Edit</button>
      </div>
    </div>`;
}

function render() {
  const counts = Object.fromEntries(menu.categories.map((c) => [c.id, menu.items.filter((i) => i.category === c.id).length]));
  root.innerHTML = `
    <header class="a-top">
      <div class="a-brand">${logoMark(36)}<div><b>${esc(menu.cafe.name)}</b><small>Menu admin</small></div></div>
      <nav class="a-top__actions">
        <a class="a-btn a-btn--ghost" href="${esc(siteRoot.href)}" target="_blank" rel="noopener">View live menu ↗</a>
        <button class="a-btn a-btn--ghost" type="button" data-act="logout">Log out</button>
      </nav>
    </header>
    <main class="a-main">
      <section class="a-dishes" aria-labelledby="dishes-title">
        <div class="a-section-head">
          <div>
            <h1 id="dishes-title">Dishes</h1>
            <p>${menu.items.length} dishes · changes go live as soon as you save</p>
          </div>
          <button class="a-btn a-btn--primary" type="button" data-act="add">+ Add dish</button>
        </div>
        ${menu.categories
          .map((c) => {
            const items = menu.items.filter((i) => i.category === c.id);
            return `
            <div class="a-cat">
              <h2>${esc(c.name)} <span>${items.length}</span></h2>
              ${
                items.length
                  ? items.map((it, k) => dishRow(it, k, items.length)).join('')
                  : `<div class="a-empty">No dishes yet · hidden from guests. <button type="button" data-act="add" data-cat="${esc(c.id)}">Add a dish</button></div>`
              }
            </div>`;
          })
          .join('')}
      </section>

      <aside class="a-side">
        <section class="a-card">
          <h2>Categories</h2>
          <p class="a-hint">Rename by typing. Empty categories are hidden from guests.</p>
          <ul class="a-cats">
            ${menu.categories
              .map(
                (c, i) => `
              <li data-cat="${esc(c.id)}">
                <input value="${esc(c.name)}" maxlength="40" aria-label="Category name" data-act="rename-cat">
                <span class="a-cats__count">${counts[c.id]}</span>
                <button class="a-icon" type="button" data-act="cat-up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button class="a-icon" type="button" data-act="cat-down" aria-label="Move down" ${i === menu.categories.length - 1 ? 'disabled' : ''}>↓</button>
                <button class="a-icon a-icon--danger" type="button" data-act="cat-del" aria-label="Delete category"
                  ${counts[c.id] ? 'disabled title="Move or delete its dishes first"' : ''}>✕</button>
              </li>`
              )
              .join('')}
          </ul>
          <form class="a-inline" data-form="add-cat">
            <input name="catName" placeholder="New category" maxlength="40" required aria-label="New category name">
            <button class="a-btn a-btn--soft" type="submit">Add</button>
          </form>
        </section>

        <section class="a-card">
          <h2>Settings</h2>
          <form class="a-inline" data-form="settings">
            <label class="a-field a-field--grow"><span>Currency symbol</span>
              <input name="currency" value="${esc(menu.cafe.currency)}" maxlength="4" required>
            </label>
            <button class="a-btn a-btn--soft" type="submit">Save</button>
          </form>
        </section>

        <section class="a-card a-card--qr">
          <h2>Table QR code</h2>
          <p class="a-hint">Print this for the tables. It opens the AR menu.</p>
          <img class="a-qr" alt="QR code for the menu" width="200" height="200">
          <a class="a-btn a-btn--soft a-btn--block" data-qr-download download="creamy-bites-menu-qr.png">Download QR (PNG)</a>
          <p class="a-url">${esc(siteRoot.href)}</p>
        </section>
      </aside>
    </main>`;

  QRCode.toDataURL(siteRoot.href, QR_OPTS).then((src) => {
    const img = root.querySelector('.a-qr');
    if (!img) return;
    img.src = src;
    root.querySelector('[data-qr-download]').href = src;
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard actions                                                   */
/* ------------------------------------------------------------------ */

function moveItem(id, delta) {
  const next = copyOf();
  const items = next.items;
  const i = items.findIndex((x) => x.id === id);
  const cat = items[i].category;
  let j = i + delta;
  while (j >= 0 && j < items.length && items[j].category !== cat) j += delta;
  if (j < 0 || j >= items.length) return;
  [items[i], items[j]] = [items[j], items[i]];
  save(next, 'Order updated');
}

function moveCategory(id, delta) {
  const next = copyOf();
  const i = next.categories.findIndex((c) => c.id === id);
  const j = i + delta;
  if (j < 0 || j >= next.categories.length) return;
  [next.categories[i], next.categories[j]] = [next.categories[j], next.categories[i]];
  save(next, 'Order updated');
}

root.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.tagName === 'INPUT') return;
  const id = btn.dataset.id;
  const catId = btn.closest('[data-cat]')?.dataset.cat;
  switch (btn.dataset.act) {
    case 'logout':
      await api.logout().catch(() => {});
      showLogin();
      break;
    case 'add':
      openEditor(null, btn.dataset.cat);
      break;
    case 'edit':
      openEditor(menu.items.find((x) => x.id === id));
      break;
    case 'link':
      openLink(menu.items.find((x) => x.id === id));
      break;
    case 'up':
      moveItem(id, -1);
      break;
    case 'down':
      moveItem(id, 1);
      break;
    case 'cat-up':
      moveCategory(catId, -1);
      break;
    case 'cat-down':
      moveCategory(catId, 1);
      break;
    case 'cat-del': {
      const c = menu.categories.find((x) => x.id === catId);
      if (!confirm(`Delete the category “${c.name}”?`)) return;
      const next = copyOf();
      next.categories = next.categories.filter((x) => x.id !== catId);
      save(next, 'Category deleted');
      break;
    }
  }
});

root.addEventListener('change', (e) => {
  if (e.target.dataset.act !== 'rename-cat') return;
  const catId = e.target.closest('[data-cat]').dataset.cat;
  const name = e.target.value.trim();
  if (!name) return render();
  const next = copyOf();
  next.categories.find((c) => c.id === catId).name = name;
  save(next, 'Category renamed');
});

root.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const next = copyOf();
  if (form.dataset.form === 'add-cat') {
    const name = form.catName.value.trim();
    if (!name) return;
    next.categories.push({ id: uniqueId(slug(name), new Set(next.categories.map((c) => c.id))), name });
    save(next, 'Category added');
  }
  if (form.dataset.form === 'settings') {
    next.cafe.currency = form.currency.value.trim();
    save(next, 'Settings saved');
  }
});

/* ------------------------------------------------------------------ */
/* Link & QR for a dish                                                */
/* ------------------------------------------------------------------ */

let layer = null;
function closeLayers() {
  layer?.close();
  layer = null;
}

function openLayer(html, onClose) {
  closeLayers();
  const el = document.createElement('div');
  el.className = 'a-layer';
  el.innerHTML = html;
  document.body.append(el);
  const prevFocus = document.activeElement;
  const onKey = (e) => e.key === 'Escape' && closeLayers();
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('[data-x]')) closeLayers();
  });
  layer = {
    el,
    close() {
      document.removeEventListener('keydown', onKey);
      onClose?.();
      el.remove();
      prevFocus?.focus?.();
    },
  };
  requestAnimationFrame(() => el.classList.add('is-open'));
  return el;
}

async function openLink(item) {
  const link = dishLink(item.id);
  const qr = await QRCode.toDataURL(link, QR_OPTS);
  const el = openLayer(`
    <div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="link-title">
      <h2 id="link-title">Link for ${esc(item.name)}</h2>
      <p class="a-hint">Opens the AR menu straight on this dish. Share it, or print the QR code.</p>
      <div class="a-copy">
        <input readonly value="${esc(link)}" aria-label="Dish link">
        <button class="a-btn a-btn--primary" type="button" data-copy>Copy link</button>
      </div>
      <img class="a-qr a-qr--big" src="${qr}" alt="QR code for ${esc(item.name)}" width="240" height="240">
      <div class="a-modal__actions">
        <a class="a-btn a-btn--soft" href="${qr}" download="${esc(item.id)}-qr.png">Download QR</a>
        <a class="a-btn a-btn--ghost" href="${esc(link)}" target="_blank" rel="noopener">Open ↗</a>
        <button class="a-btn a-btn--ghost" type="button" data-x>Close</button>
      </div>
    </div>`);
  const input = el.querySelector('input');
  el.querySelector('[data-copy]').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      input.select();
      document.execCommand('copy');
    }
    e.target.textContent = 'Copied ✓';
    toast('Link copied');
  });
  el.querySelector('[data-copy]').focus();
}

/* ------------------------------------------------------------------ */
/* Dish editor                                                         */
/* ------------------------------------------------------------------ */

const MAX_MB = 60;

async function openEditor(item, presetCat) {
  const tools = await import('./model-tools.js');
  const st = {
    file: null,
    group: null,
    scale: item?.scale ?? 1,
    scaleChanged: false,
    thumbMode: item ? 'keep' : 'auto',
    photo: null,
    autoThumbUrl: null,
    photoUrl: null,
    busy: false,
  };
  let preview = null;

  const catOptions = menu.categories
    .map((c) => `<option value="${esc(c.id)}" ${(item?.category ?? presetCat) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`)
    .join('');

  const el = openLayer(
    `
    <aside class="a-drawer" role="dialog" aria-modal="true" aria-labelledby="ed-title">
      <header class="a-drawer__head">
        <h2 id="ed-title">${item ? `Edit ${esc(item.name)}` : 'Add a dish'}</h2>
        <button class="a-icon" type="button" data-x aria-label="Close">✕</button>
      </header>
      <form class="a-drawer__body" novalidate>
        <section class="a-step">
          <h3><span>1</span> 3D model</h3>
          <div class="a-preview">
            <canvas></canvas>
            <div class="a-preview__empty">Your 3D dish will appear here</div>
            <div class="a-preview__busy" hidden><div class="a-spinner"></div></div>
          </div>
          <label class="a-drop">
            <input type="file" accept=".glb,model/gltf-binary" data-model hidden>
            <strong>${item ? 'Replace the .glb file' : 'Choose a .glb file'}</strong>
            <span>or drag it here · max ${MAX_MB} MB</span>
            <em class="a-drop__file">${item ? `Current: ${esc(item.model.split('/').pop())}` : ''}</em>
          </label>
          <div class="a-size" hidden>
            <p class="a-size__text"></p>
            <label class="a-field a-field--unit"><span>Real width on the table</span>
              <input type="number" name="width" min="1" max="300" step="0.5"><em>cm</em>
            </label>
            <p class="a-hint">Dishes appear at their real size in AR. If the size looks wrong, type the true width.</p>
          </div>
        </section>

        <section class="a-step">
          <h3><span>2</span> Details</h3>
          <label class="a-field"><span>Dish name</span>
            <input name="dishName" maxlength="80" required value="${esc(item?.name ?? '')}" placeholder="e.g. Classic Cheese Burger">
          </label>
          <div class="a-grid2">
            <label class="a-field"><span>Category</span>
              <select name="category" required>${catOptions}</select>
            </label>
            <label class="a-field a-field--unit a-field--prefix"><span>Price</span>
              <b>${esc(menu.cafe.currency)}</b><input name="price" type="number" min="0" step="1" required value="${item?.price ?? ''}" placeholder="0">
            </label>
          </div>
          <label class="a-field"><span>Short description <small class="a-count"></small></span>
            <textarea name="description" maxlength="200" rows="3" placeholder="One or two tasty sentences">${esc(item?.description ?? '')}</textarea>
          </label>
        </section>

        <section class="a-step">
          <h3><span>3</span> Menu picture</h3>
          <div class="a-seg" role="radiogroup" aria-label="Picture source">
            ${item ? '<label><input type="radio" name="thumb" value="keep"><span>Keep current</span></label>' : ''}
            <label><input type="radio" name="thumb" value="auto"><span>From 3D model</span></label>
            <label><input type="radio" name="thumb" value="photo"><span>Upload photo</span></label>
          </div>
          <div class="a-thumb">
            <img class="a-thumb__img" alt="Menu picture preview" width="120" height="120">
            <div>
              <input type="file" accept="image/png,image/jpeg,image/webp" data-photo hidden>
              <button class="a-btn a-btn--soft" type="button" data-pick-photo hidden>Choose photo</button>
              <p class="a-hint a-thumb__hint"></p>
            </div>
          </div>
        </section>
      </form>
      <footer class="a-drawer__foot">
        ${item ? '<button class="a-btn a-btn--danger" type="button" data-delete>Delete</button>' : ''}
        <span class="a-progress" aria-live="polite"></span>
        <button class="a-btn a-btn--ghost" type="button" data-x>Cancel</button>
        <button class="a-btn a-btn--primary" type="button" data-save>${item ? 'Save changes' : 'Add to menu'}</button>
      </footer>
    </aside>`,
    () => {
      preview?.dispose();
      for (const u of [st.autoThumbUrl, st.photoUrl]) if (u) URL.revokeObjectURL(u);
    }
  );

  const $ = (s) => el.querySelector(s);
  const form = $('form');
  const busy = $('.a-preview__busy');
  const progress = (t) => ($('.a-progress').textContent = t);
  preview = new tools.Preview($('canvas'));

  // ---- description counter
  const desc = form.description;
  const count = () => ($('.a-count').textContent = `${desc.value.length}/200`);
  desc.addEventListener('input', count);
  count();

  // ---- size
  function showSize() {
    const box = $('.a-size');
    if (!st.group) return (box.hidden = true);
    box.hidden = false;
    const { x, y, z } = st.group.userData.size;
    const w = Math.max(x, z) * st.scale * 100;
    const h = y * st.scale * 100;
    const fmt = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(1));
    const tri = st.group.userData.triangles;
    let warn = '';
    if (w < 3 || w > 120) warn = ' · ⚠ check the size';
    if (tri > 300000 || (st.file && st.file.size > 15e6)) warn += ' · ⚠ large model, may load slowly on phones';
    $('.a-size__text').innerHTML = `Shows <b>${fmt(w)} cm wide × ${fmt(h)} cm tall</b> · ${tri.toLocaleString()} triangles${warn}`;
    if (document.activeElement !== form.width) form.width.value = (Math.round(w * 2) / 2).toString();
  }
  form.width.addEventListener('input', () => {
    const v = Number(form.width.value);
    if (!st.group || !(v > 0)) return;
    const { x, z } = st.group.userData.size;
    st.scale = v / 100 / Math.max(x, z);
    st.scaleChanged = true;
    showSize();
  });

  // ---- picture
  async function refreshThumb() {
    const img = $('.a-thumb__img');
    const hint = $('.a-thumb__hint');
    el.querySelectorAll('input[name=thumb]').forEach((r) => (r.checked = r.value === st.thumbMode));
    $('[data-pick-photo]').hidden = st.thumbMode !== 'photo';
    if (st.thumbMode === 'keep') {
      img.src = assetUrl(item.thumbnail);
      hint.textContent = 'The current menu picture stays as it is.';
    } else if (st.thumbMode === 'auto') {
      hint.textContent = st.group ? 'Rendered from your 3D model with a soft shadow.' : 'Choose a 3D model first.';
      if (st.group) {
        if (!st.autoThumbUrl) st.autoThumbUrl = URL.createObjectURL(await preview.thumbnail());
        img.src = st.autoThumbUrl;
      } else img.removeAttribute('src');
    } else {
      hint.textContent = st.photo ? 'Cropped to a square for the menu.' : 'Square photos look best (JPG, PNG or WebP).';
      if (st.photoUrl) img.src = st.photoUrl;
      else img.removeAttribute('src');
    }
  }
  el.querySelector('.a-seg').addEventListener('change', (e) => {
    st.thumbMode = e.target.value;
    refreshThumb();
  });
  $('[data-pick-photo]').addEventListener('click', () => $('[data-photo]').click());
  $('[data-photo]').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      st.photo = await tools.photoToThumb(f);
      if (st.photoUrl) URL.revokeObjectURL(st.photoUrl);
      st.photoUrl = URL.createObjectURL(st.photo);
      refreshThumb();
    } catch {
      toast('Couldn’t read that image.', 'error');
    }
  });

  // ---- model
  async function useModel(source, file) {
    busy.hidden = false;
    try {
      const group = await tools.loadGlb(source);
      st.group = group;
      if (file) {
        st.file = file;
        st.scale = tools.guessScale(group.userData.size);
        st.scaleChanged = true;
        if (st.thumbMode === 'keep') st.thumbMode = 'auto';
        $('.a-drop__file').textContent = `Selected: ${file.name} (${(file.size / 1e6).toFixed(1)} MB)`;
      }
      if (st.autoThumbUrl) URL.revokeObjectURL(st.autoThumbUrl);
      st.autoThumbUrl = null;
      preview.setModel(group);
      $('.a-preview__empty').hidden = true;
      showSize();
      refreshThumb();
    } catch (err) {
      console.error(err);
      toast(file ? 'Couldn’t read this .glb file. Please export it again as GLB (glTF binary).' : 'Couldn’t load the current model.', 'error');
    } finally {
      busy.hidden = true;
    }
  }

  async function pickFile(file) {
    if (!file) return;
    if (!/\.glb$/i.test(file.name)) return toast('Please choose a .glb file.', 'error');
    if (file.size > MAX_MB * 1e6) return toast(`That file is over ${MAX_MB} MB. Please compress it first.`, 'error');
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    if (String.fromCharCode(...head) !== 'glTF') return toast('This isn’t a valid GLB file.', 'error');
    useModel(file, file);
  }
  $('[data-model]').addEventListener('change', (e) => pickFile(e.target.files[0]));
  const drop = $('.a-drop');
  drop.addEventListener('dragover', (e) => {
    e.preventDefault();
    drop.classList.add('is-over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('is-over');
    pickFile(e.dataTransfer.files[0]);
  });

  if (item) useModel(assetUrl(item.model));
  refreshThumb();
  setTimeout(() => form.dishName.focus({ preventScroll: true }), 60);

  // ---- delete
  $('[data-delete]')?.addEventListener('click', async () => {
    if (!confirm(`Delete “${item.name}” from the menu?`)) return;
    const next = copyOf();
    next.items = next.items.filter((x) => x.id !== item.id);
    if (await save(next, 'Dish deleted')) closeLayers();
  });

  // ---- save
  $('[data-save]').addEventListener('click', async () => {
    if (st.busy) return;
    const name = form.dishName.value.trim();
    const price = Number(form.price.value);
    const problems = [];
    if (!item && !st.file) problems.push('choose a 3D model (.glb)');
    if (!name) problems.push('enter the dish name');
    if (!form.category.value) problems.push('pick a category');
    if (form.price.value === '' || !(price >= 0)) problems.push('enter a price');
    if (st.thumbMode === 'photo' && !st.photo) problems.push('choose a photo');
    if (st.thumbMode === 'auto' && !st.group) problems.push('wait for the 3D model to load');
    if (problems.length) return toast(`Please ${problems.join(', ')}.`, 'error');

    st.busy = true;
    el.querySelectorAll('button, input, select, textarea').forEach((b) => (b.disabled = true));
    const id = item?.id ?? uniqueId(slug(name), new Set(menu.items.map((x) => x.id)));
    const tag = Date.now().toString(36);
    let { model, usdz, thumbnail } = item ?? {};
    const pct = (label) => (p) => progress(`${label} ${Math.round(p * 100)}%`);
    try {
      if (st.file) {
        progress('Uploading 3D model…');
        model = await api.upload('models', `${id}-${tag}.glb`, st.file, pct('Uploading 3D model…'));
      }
      if (st.file || st.scaleChanged) {
        progress('Preparing iPhone AR…');
        try {
          usdz = await api.upload('models', `${id}-${tag}.usdz`, await tools.exportUsdz(st.group, st.scale), pct('Uploading iPhone AR…'));
        } catch (err) {
          // Not fatal: the menu converts the GLB on the iPhone when no USDZ exists.
          console.warn('USDZ export failed', err);
          usdz = undefined;
        }
      }
      if (st.thumbMode === 'auto') {
        progress('Saving picture…');
        thumbnail = await api.upload('thumbs', `${id}-${tag}.webp`, await preview.thumbnail());
      } else if (st.thumbMode === 'photo') {
        progress('Uploading photo…');
        thumbnail = await api.upload('thumbs', `${id}-${tag}.webp`, st.photo, pct('Uploading photo…'));
      }
      const dish = {
        id,
        category: form.category.value,
        name,
        price,
        description: form.description.value.trim(),
        model,
        thumbnail,
      };
      if (usdz) dish.usdz = usdz;
      if (Math.abs(st.scale - 1) > 1e-9) dish.scale = Number(st.scale.toPrecision(6));

      const next = copyOf();
      const i = next.items.findIndex((x) => x.id === id);
      if (i >= 0) next.items[i] = dish;
      else next.items.push(dish);
      progress('Saving menu…');
      if (await save(next, item ? 'Dish updated' : 'Dish added to the menu')) closeLayers();
    } catch (err) {
      if (err.status === 401) return showLogin('Your session expired. Please sign in again.');
      toast(err.message, 'error');
    } finally {
      if (layer?.el === el) {
        st.busy = false;
        progress('');
        el.querySelectorAll('button, input, select, textarea').forEach((b) => (b.disabled = false));
      }
    }
  });
}

/* ------------------------------------------------------------------ */

api
  .session()
  .then((s) => (s.authenticated ? showApp() : showLogin()))
  .catch(() => showLogin('Can’t reach the server. Is it running?'));
