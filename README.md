# Creamy Bites – AR Food Menu

A mobile-first **website** (no app) for Creamy Bites Cafe. Guests scan the table QR code, the menu opens in the browser, the camera starts, and they swipe through dishes to see each one as a real-size 3D model sitting on their table.

```
QR scan → website opens → AR camera → swipe the menu → 3D dish on the table → name, price, description
```

## How AR works on each device

| Device / browser | What the guest gets |
| --- | --- |
| Android phone, Chrome (ARCore) | **In-browser WebXR AR**: live camera, table detection, tap to place, drag to rotate, swipe the menu without leaving the camera |
| iPhone / iPad (Safari or Chrome) | 3D menu in the page; **View on your table** opens Apple AR Quick Look (real ARKit AR) for that dish |
| Desktop or unsupported phone | Interactive 3D viewer (drag to rotate) with a short note explaining how to get AR |

The site never shows a camera feed that only pretends to be AR. When real AR is not possible, it says so and offers the 3D view.

Browsers only allow the camera to start after a tap, so the first screen has a single **Open AR Menu** button. If camera access is blocked, the guest sees instructions, **Try again** and **Browse in 3D instead**.

## Editing the menu

Everything lives in **`src/data/menu.js`** (name, category, price, description, currency). To add a dish:

1. Add `public/models/<id>.glb`, real-world scale in metres. Optionally add `<id>.usdz` for iPhone; if it is missing, the site converts the GLB in the browser.
2. Add `public/thumbs/<id>.webp` (square photo or render).
3. Add an `item(...)` line in `menu.js`.

For the most realistic results, use photogrammetry scans of the real dishes (exported as GLB, about 300 KB or less).

### The included models

The 12 starter dishes are procedurally modelled in `tools/model-factory/` and exported to GLB (meshopt-compressed, 70–340 KB each), USDZ and thumbnails:

```bash
npm run assets            # rebuild all models + thumbnails (uses headless Chromium via Playwright)
npm run assets -- pizza   # only ids containing "pizza"
```

(The first time on a new machine you may need `npx playwright install chromium`.)

## Development

```bash
npm install
npm run dev          # http://localhost:5173
npm run dev:https    # HTTPS on your Wi-Fi network, so you can test the camera/AR on a phone
npm run build        # production build in dist/
```

## Deploying (HTTPS is required for the camera)

Any static HTTPS host works (GitHub Pages, Netlify, Vercel, Cloudflare Pages). Upload the `dist/` folder. The site uses relative paths, so it also works from a sub-folder.

This repo includes `.github/workflows/deploy.yml` for **GitHub Pages**. Enable it under *Settings → Pages → Source: GitHub Actions*. It deploys on every push to `main`.

## Printing the QR code

```bash
npm run qr -- https://your-live-site-url/
```

This creates `qr/creamy-bites-menu-qr.svg` and `.png`, ready to print. Google Lens and the normal camera app open the link directly.

## Project structure

```
index.html               page shell (also the WebXR DOM overlay)
src/data/menu.js         menu data – the only file to edit for menu changes
src/main.js              app flow: start → AR / 3D viewer, wiring
src/components/          chips, swipeable details card, carousel, menu sheet, AR status HUD
src/three/stage.js       renderer, lighting, animated dish display with soft shadows
src/three/viewer.js      3D viewer (orbit, auto-framing)
src/three/ar.js          WebXR session, hit-test, reticle, tap-to-place, drag-to-rotate
src/three/quicklook.js   iOS AR Quick Look launcher
tools/                   model factory, asset build, QR generator
```
