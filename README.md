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

## Admin panel (`/admin`)

Staff sign in at **`https://your-site/admin/`** with the admin password. Guests never see a login; it only exists for staff.

- **Add a dish:** upload the **.glb** file (drag & drop or choose a file), then enter the name, category, price and description. The admin page:
  - shows a 3D preview you can rotate
  - shows the size the dish will appear on the table, with a **Real width (cm)** box to fix models that weren't made in metres
  - makes the menu picture from the 3D model (or you can upload a photo)
  - makes the iPhone AR file (USDZ) automatically
- **Edit or delete** any dish, change the order with ↑ ↓, and replace its 3D model at any time.
- **Link:** each dish has a link (`/?dish=<id>`) that opens the menu straight on that dish, with a QR code to download.
- **Categories:** add, rename, reorder or delete them. Empty categories are hidden from guests.
- **Settings:** currency symbol. There is also a download for the table QR code for the whole menu.

Changes go live as soon as you save. If two people edit at once, the second save is refused and the latest menu is reloaded, so nobody overwrites anyone else's changes.

Data is stored in `DATA_DIR` (default `./data`):
- `menu.json` holds the menu.
- `uploads/models` holds uploaded models.
- `uploads/thumbs` holds pictures.

On first start, `menu.json` is copied from `public/menu.json` (the 12 starter dishes). Old uploads that no menu item uses any more are cleaned up automatically.

**Tips for GLB files:** keep them under about 5 MB for fast loading on phones. Model the dish at real size if you can (glTF uses metres). If you can't, set the real width in the admin.

### The included models

The 12 starter dishes are procedurally modelled in `tools/model-factory/` and exported to GLB (meshopt-compressed, 70–340 KB each), USDZ and thumbnails:

```bash
npm run assets            # rebuild all models + thumbnails (uses headless Chromium via Playwright)
npm run assets -- pizza   # only ids containing "pizza"
```

(The first time on a new machine you may need `npx playwright install chromium`.)

## Running it

```bash
npm install
npm run dev          # http://localhost:3000  (admin password in dev: creamybites)
npm run dev:https    # same over HTTPS on your Wi-Fi network, to test the camera/AR on a phone
```

Production:

```bash
npm run build
ADMIN_PASSWORD='choose-a-strong-one' npm start
```

| Variable | Meaning |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` (**required** in production) |
| `PORT` | Port to listen on (default 3000) |
| `DATA_DIR` | Folder for the menu and uploads (default `./data`). **Must be on persistent storage.** |
| `TRUST_PROXY=1` | Set this when the server runs behind an HTTPS proxy or load balancer (most hosts), so login cookies are marked secure |

## Deploying (HTTPS is required for the camera)

The admin panel needs a small Node.js server, so use a host that runs Node or Docker and provides a **persistent disk** for `DATA_DIR`. Examples: Railway or Fly.io with a volume, Render with a disk, or any VPS behind Caddy/Nginx for HTTPS.

```bash
docker build -t creamy-bites .
docker run -p 3000:3000 -e ADMIN_PASSWORD=change-me -e TRUST_PROXY=1 -v creamy-data:/data creamy-bites
```

If the disk isn't persistent, uploaded dishes disappear when the server restarts.

## Printing the QR code

```bash
npm run qr -- https://your-live-site-url/
```

This creates `qr/creamy-bites-menu-qr.svg` and `.png`, ready to print. Google Lens and the normal camera app open the link directly.

## Project structure

```
index.html               page shell (also the WebXR DOM overlay)
public/menu.json         starter menu (copied to DATA_DIR on first run)
server/                  Node server: website, admin API, uploads, validation
admin/ + src/admin/      admin panel (dish editor, 3D preview, thumbnails, USDZ export, links & QR)
src/data/menu.js         loads menu.json for the guest site
src/main.js              app flow: start → AR / 3D viewer, wiring
src/components/          chips, swipeable details card, carousel, menu sheet, AR status HUD
src/three/stage.js       renderer, lighting, animated dish display with soft shadows
src/three/viewer.js      3D viewer (orbit, auto-framing)
src/three/ar.js          WebXR session, hit-test, reticle, tap-to-place, drag-to-rotate
src/three/quicklook.js   iOS AR Quick Look launcher
tools/                   model factory, asset build, QR generator
```
