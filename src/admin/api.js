// Talks to the Creamy Bites server (see server/index.js).

/** Root of the public site (the admin lives at <root>/admin/). */
export const siteRoot = new URL('../', location.href);
const url = (p) => new URL(p, siteRoot);
const HEADERS = { 'X-CB-Admin': '1' };

async function json(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  session: () => fetch(url('api/session'), { cache: 'no-store' }).then(json),

  login: (password) =>
    fetch(url('api/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).then(json),

  logout: () => fetch(url('api/logout'), { method: 'POST' }).then(json),

  getMenu: () => fetch(url('menu.json'), { cache: 'no-store' }).then(json),

  saveMenu: (menu) =>
    fetch(url('api/menu'), {
      method: 'PUT',
      headers: { ...HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ menu, baseVersion: menu.version }),
    }).then(json),

  /** Upload a Blob; resolves to the stored path, e.g. "uploads/models/burger-lx3k.glb". */
  upload(kind, name, blob, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url(`api/upload/${kind}/${name}`));
      xhr.setRequestHeader('X-CB-Admin', '1');
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) resolve(data.path);
        else {
          const err = new Error(data.error || `Upload failed (${xhr.status})`);
          err.status = xhr.status;
          reject(err);
        }
      };
      xhr.onerror = () => reject(new Error('Network error while uploading.'));
      xhr.send(blob);
    });
  },
};

export const assetUrl = (p) => url(p).href;
export const dishLink = (id) => `${siteRoot.href}?dish=${encodeURIComponent(id)}`;
