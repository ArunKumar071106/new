// iPhone / iPad: hand the dish to Apple AR Quick Look, which opens the
// camera and places the model on a real surface (true ARKit AR, no app).
import { asset } from '../core/capabilities.js';
import { loadModel } from './library.js';

const generated = new Map();

async function usdzUrl(item) {
  if (item.usdz) return asset(item.usdz);
  // No USDZ supplied for this dish: convert the GLB in the browser.
  if (!generated.has(item.id)) {
    const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
    const model = await loadModel(item);
    const buffer = await new USDZExporter().parseAsync(model, { quickLookCompatible: true });
    generated.set(item.id, URL.createObjectURL(new Blob([buffer], { type: 'model/vnd.usdz+zip' })));
  }
  return generated.get(item.id);
}

export async function openQuickLook(item) {
  const url = await usdzUrl(item);
  const a = document.createElement('a');
  a.rel = 'ar';
  // Keep the dish at its real size on the table.
  a.href = `${url}#allowsContentScaling=0`;
  a.appendChild(document.createElement('img'));
  document.body.appendChild(a);
  a.click();
  a.remove();
}
