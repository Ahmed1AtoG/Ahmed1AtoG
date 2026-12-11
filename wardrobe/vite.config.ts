import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app from /<repo>/; the deploy workflow sets BASE_PATH. Locally it's /.
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // The ML runtime (15–29 MB) and models (4.6 and 47 MB) are cached on first use, not precached.
        // The runtime's small .mjs loaders are precached, or background removal fails offline.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,webmanifest}'],
        globIgnores: ['**/*.wasm', '**/*.onnx'],
        runtimeCaching: [
          {
            urlPattern: /\.(?:wasm|onnx)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'ml-models', expiration: { maxEntries: 6 } },
          },
        ],
      },
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Wardrobe',
        short_name: 'Wardrobe',
        description: 'Your virtual closet and outfit builder.',
        theme_color: '#f2f2f7',
        background_color: '#f2f2f7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  worker: { format: 'es' },
  assetsInclude: ['**/*.onnx'],
  test: {
    environment: 'node',
    // Browser tests live in e2e/ and run with Playwright
    include: ['src/**/*.test.ts'],
  },
})
