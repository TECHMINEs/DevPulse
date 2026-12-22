import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Local development runs at / against the real API. Builds target the GitHub Pages demo at /DevPulse/;
// set BASE_URL=/ to build for a server that hosts the app at its root.
export default defineConfig(({ command, isPreview }) => ({
  base: process.env.BASE_URL || (command === 'serve' && !isPreview ? '/' : '/DevPulse/'),
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      manifest: {
        name: 'DevPulse — Developer Intelligence',
        short_name: 'DevPulse',
        description: 'Your GitHub. Understood.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        icons: [
          {
            src: 'icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Libraries change less often than the app, so they get their own cached files.
        // They are still static imports: lazy chunks failed to load in Safari.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser)\//.test(id)) return 'react';
          if (/node_modules\/(recharts|recharts-scale|react-smooth|d3-[a-z-]+|victory-vendor|decimal\.js-light|lodash|es-toolkit|immer|@reduxjs|react-redux|redux|reselect)\//.test(id)) return 'charts';
          return 'vendor';
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
      '/auth': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
    },
  },
}));
