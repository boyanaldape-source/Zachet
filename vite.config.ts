import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: './',
        name: 'Зачёт — тренажёр тестов',
        short_name: 'Зачёт',
        description: 'Подготовка к университетским тестам без интернета',
        lang: 'ru',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#10141e',
        theme_color: '#10141e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ['**/*.{html,js,mjs,css,png,webmanifest,bcmap,pfb,ttf,otf,wasm}']
      }
    })
  ]
});
