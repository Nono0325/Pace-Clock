import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const REPO_BASE = '/Pace-Clock/';

export default defineConfig(({ mode }) => {
  const base = mode === 'production' ? REPO_BASE : '/';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'SwimPace Pro — 游泳計時鐘',
          short_name: 'Pace Clock',
          description:
            '專業泳池數位配速計時鐘：LED 超大數位鐘、包乾課表、配速換算與分段碼表，支援離線與防誤觸鎖定。',
          theme_color: '#09090b',
          background_color: '#09090b',
          display: 'fullscreen',
          orientation: 'any',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        },
      }),
    ],
  };
});
