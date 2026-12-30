import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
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


/** Chép bộ giải mã ảnh của pdf.js vào /pdfjs (thư viện tự tải theo tên cố định, nên không qua bước đổi tên của Vite). */
function copyPdfDecoders(): Plugin {
  const folder = 'node_modules/pdfjs-dist/wasm'
  const neededFile = /^(jbig2|openjpeg|qcms)/

  return {
    name: 'copy-pdf-decoders',
    apply: 'build',

    generateBundle() {
      for (const fileName of readdirSync(folder).filter((name) => neededFile.test(name))) {
        this.emitFile({ type: 'asset', fileName: `pdfjs/${fileName}`, source: readFileSync(`${folder}/${fileName}`) })
      }
    },
  }
}


export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    copyPdfDecoders(),

    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',

      // Tự viết service worker (src/sw.ts) để xử lý thông báo đẩy
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',

      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'badge-96.png'],

      manifest: {
        name: 'Ronaldo – Deadline',
        short_name: 'Ronaldo',
        description: 'Quản lý deadline cá nhân',
        lang: 'vi',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0f14',
        theme_color: '#0b0f14',
        // Hiện "Ronaldo" trong bảng Chia sẻ của điện thoại (Android, app đã cài)
        share_target: {
          action: '/share',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },

        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      injectManifest: {
        // Video góc app có thể nặng: không tải sẵn khi cài app
        // Trình xem PDF / Word / Excel chỉ tải khi mở file
        globIgnores: ['**/media/**', 'pdfjs/**', '**/assets/{pdf,Pdf,Word,docx,Excel,jszip}*'],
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
