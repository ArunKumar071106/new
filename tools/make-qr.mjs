// Creates the printable QR code for the tables.
//   npm run qr -- https://your-domain.com/
// Writes qr/creamy-bites-menu-qr.svg and .png (high error correction, print-ready).
import fs from 'node:fs/promises';
import QRCode from 'qrcode';

const url = process.argv[2];
if (!url || !/^https:\/\//.test(url)) {
  console.error('Usage: npm run qr -- https://your-site-url/   (must be https – camera & AR need it)');
  process.exit(1);
}
const opts = { errorCorrectionLevel: 'H', margin: 4, color: { dark: '#4A2B21', light: '#FFFFFF' } };
await fs.mkdir('qr', { recursive: true });
await fs.writeFile('qr/creamy-bites-menu-qr.svg', await QRCode.toString(url, { ...opts, type: 'svg' }));
await QRCode.toFile('qr/creamy-bites-menu-qr.png', url, { ...opts, width: 1200 });
console.log(`QR code for ${url} saved to qr/creamy-bites-menu-qr.svg and .png`);
