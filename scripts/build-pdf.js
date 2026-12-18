#!/usr/bin/env node
/**
 * Renders resume/index.html to resume/Arun-Kumar-T-Resume.pdf with headless
 * Chromium and checks that the content fits on exactly one A4 page.
 *
 *   npm run pdf                      (builds resume/)
 *   node scripts/build-pdf.js <folder> <file.pdf>
 */
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
// Usage: node scripts/build-pdf.js [folder] [pdf-file-name]
const folder = path.resolve(root, process.argv[2] || 'resume');
const htmlPath = path.join(folder, 'index.html');
const pdfPath = path.join(folder, process.argv[3] || 'Arun-Kumar-T-Resume.pdf');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.emulateMedia({ media: 'print' });
  await page.goto('file://' + htmlPath, { waitUntil: 'load' });
  // Load every bundled face and wait until all report "loaded", so the fit
  // check measures the real font rather than a fallback.
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load().catch(() => {}))));
  await page.waitForFunction(() => [...document.fonts].every(f => f.status === 'loaded'), null, { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);

  // Fit check: the content inside the fixed-height A4 box must not overflow.
  const fit = await page.evaluate(() => {
    const el = document.getElementById('resume');
    const style = getComputedStyle(el);
    const padBottom = parseFloat(style.paddingBottom);
    const last = el.lastElementChild.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      pageHeightPx: box.height,
      contentBottomPx: last.bottom - box.top,
      usableBottomPx: box.height - padBottom,
      fontsLoaded: [...document.fonts].map(f => `${f.family} ${f.style} ${f.weight}: ${f.status}`),
    };
  });
  const spareMm = ((fit.usableBottomPx - fit.contentBottomPx) / 96) * 25.4;
  console.log('Fonts loaded:', fit.fontsLoaded.join(', ') || 'none');
  console.log(`Space left above bottom margin: ${spareMm.toFixed(1)} mm`);
  if (spareMm < 0) {
    console.error('ERROR: content overflows the A4 page by ' + (-spareMm).toFixed(1) + ' mm');
    process.exitCode = 1;
  }

  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await browser.close();
  console.log('Wrote', path.relative(root, pdfPath));
})();
