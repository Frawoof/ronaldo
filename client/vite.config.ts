import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'


// Backend ASP.NET chạy ở cổng này khi dev (xem launchSettings.json)
const backendUrl = 'http://localhost:5080'

// Các đường dẫn do backend xử lý: Vite chuyển tiếp sang backend.
// Giữ nguyên Host (localhost:5173) để Google redirect về đúng trang dev.
const backendPaths = ['/api', '/login', '/signin-google', '/health']

const proxy = Object.fromEntries(
  backendPaths.map((path) => [path, { target: backendUrl, changeOrigin: false }]),
)


export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),

    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',

      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],

      manifest: {
        name: 'Ronaldo – Deadline',
        short_name: 'Ronaldo',
        description: 'Quản lý deadline cá nhân',
        lang: 'vi',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0f14',
        theme_color: '#0b0f14',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      workbox: {
        // Không bao giờ để service worker trả index.html thay cho các đường dẫn của backend
        navigateFallbackDenylist: [/^\/api/, /^\/login/, /^\/signin-google/, /^\/health/],

        // Video góc app có thể nặng: không tải sẵn khi cài app
        globIgnores: ['**/media/**'],
      },
    }),
  ],

  server: {
    proxy,
  },

  build: {
    // Build thẳng vào wwwroot để ASP.NET phục vụ
    outDir: '../server/Ronaldo.Api/wwwroot',
    emptyOutDir: true,
  },
})
