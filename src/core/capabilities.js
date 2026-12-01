// What kind of AR can this browser do?
//  - 'webxr'     : in-browser AR with the live camera (Chrome on ARCore Android phones)
//  - 'quicklook' : Apple AR Quick Look (Safari / Chrome on iPhone & iPad)
//  - 'none'      : 3D viewer only (desktop, unsupported phones)

export async function detectAR() {
  try {
    if (window.isSecureContext && navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'))) {
      return 'webxr';
    }
  } catch {
    /* fall through */
  }
  const a = document.createElement('a');
  if (a.relList && a.relList.supports && a.relList.supports('ar')) return 'quicklook';
  return 'none';
}

export const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
export const isAndroid = () => /Android/i.test(navigator.userAgent);

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Resolve a path from menu.js against the deployed site root. */
export const asset = (path) => new URL(path, document.baseURI).href;
