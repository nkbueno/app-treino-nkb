import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localImagesDir = path.resolve(__dirname, 'assets/images');

const rawBase = process.env.VITE_BASE_PATH || '/';
const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

function localWorkoutAssetsPlugin(): Plugin {
  return {
    name: 'local-workout-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0];
        const marker = '/assets/images/';
        const idx = cleanUrl.indexOf(marker);
        if (idx === -1) {
          next();
          return;
        }
        const fileName = decodeURIComponent(cleanUrl.slice(idx + marker.length));
        if (!fileName || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
          next();
          return;
        }
        const filePath = path.join(localImagesDir, fileName);
        if (!fs.existsSync(filePath)) {
          next();
          return;
        }
        const ext = path.extname(fileName).toLowerCase();
        const mime =
          ext === '.png'
            ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : ext === '.webp'
                ? 'image/webp'
                : 'application/octet-stream';
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    generateBundle() {
      if (!fs.existsSync(localImagesDir)) return;
      for (const file of fs.readdirSync(localImagesDir)) {
        const fullPath = path.join(localImagesDir, file);
        if (!fs.statSync(fullPath).isFile()) continue;
        this.emitFile({
          type: 'asset',
          fileName: `assets/images/${file}`,
          source: fs.readFileSync(fullPath),
        });
      }
    },
  };
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    localWorkoutAssetsPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        name: 'SwimLift Pratique — Treino para Natação',
        short_name: 'SwimLift',
        description:
          'Companion de musculação na Pratique para natação: checklist de séries, cargas, timer, vídeos e Plano B.',
        theme_color: '#0284C7',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'pt-BR',
        start_url: basePath,
        scope: basePath,
        icons: [
          {
            src: `${basePath}pwa-192.png`,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: `${basePath}pwa-512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,svg,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
