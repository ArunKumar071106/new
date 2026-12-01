import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Two pages: the guest AR menu (/) and the staff admin panel (/admin/).
// In development Vite runs inside the Node server (server/index.js), so use `npm run dev`.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        menu: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
      },
    },
  },
});
