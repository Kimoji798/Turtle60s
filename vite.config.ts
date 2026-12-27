import { execFileSync } from 'node:child_process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

function gitDate(args: string[], fallback: string): string {
  try {
    const value = execFileSync('git', args, {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    return value.split(/\s+/)[0] || fallback
  } catch {
    return fallback
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const today = new Date().toISOString().slice(0, 10)
  const appCreatedAt = gitDate(
    ['log', '--reverse', '--format=%cs'],
    '2026-12-21',
  )
  const appUpdatedAt = gitDate(['log', '-1', '--format=%cs'], today)
  const base = process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '/Turtle60s/'

  return {
    base,
    define: {
      __APP_CREATED_AT__: JSON.stringify(appCreatedAt),
      __APP_UPDATED_AT__: JSON.stringify(appUpdatedAt),
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.png', 'icon.jpeg', 'robots.txt', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'Turtle60s · 每日早报',
          short_name: 'Turtle60s',
          description: '每天一分钟，看看今天发生了什么。',
          lang: 'zh-CN',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#FF8C00',
          background_color: '#F4EFE4',
          icons: [
            {
              src: 'icons/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'icons/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,jpeg,webmanifest}'],
          navigateFallback: `${base}index.html`,
          runtimeCaching: [
            {
              urlPattern: /\/data\/.*\.json$/,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'turtle60s-data',
                networkTimeoutSeconds: 5,
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
              },
            },
          ],
        },
      }),
    ],
    server: {
      host: '127.0.0.1',
      port: 5273,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
    },
  }
})
