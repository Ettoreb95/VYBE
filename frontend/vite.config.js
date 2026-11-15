import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'url'
import { visualizer } from 'rollup-plugin-visualizer'
import { createPwaOptions } from './pwa.config'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const traePreviewBridgeNoop = {
    name: 'trae-preview-bridge-noop',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || ''
        const isTraeBridge =
          url.startsWith('/api/webviewClick') ||
          url.startsWith('/api/setIsSelect') ||
          url.startsWith('/api/visualEditorElementSelected') ||
          url.startsWith('/api/selectedElement')

        if (!isTraeBridge) return next()

        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ ok: true }))
      })
    }
  }

  const plugins = [
    react(),
    traePreviewBridgeNoop,
    VitePWA(createPwaOptions())
  ]

  if (process.env.ANALYZE === 'true') {
    plugins.push(
      visualizer({
        open: false,
        filename: 'stats.html',
        gzipSize: true,
        brotliSize: true,
        template: 'treemap'
      })
    )
  }

  // Target del proxy API. Overridabile per far girare due istanze E2E con
  // backend diversi (profilo Playwright `security` → :5002). Default invariato.
  const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'http://localhost:5001'

  return {
    plugins,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        'libsodium-wrappers': fileURLToPath(
          new URL('./node_modules/libsodium-wrappers/dist/modules/libsodium-wrappers.js', import.meta.url)
        )
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react-router-dom') || id.includes('/react/') || id.includes('/react-dom/')) return 'react-vendor'
              if (id.includes('react-redux') || id.includes('@reduxjs/toolkit')) return 'redux-vendor'
              if (id.includes('react-helmet-async') || id.includes('lucide-react')) return 'ui-vendor'
            }
          }
        }
      }
    },
    server: {
      host: true,
      port: 5173,
      strictPort: false,
      proxy: {
        '/api/v1': {
          target: apiProxyTarget,
          changeOrigin: true
          ,
          configure(proxy) {
            proxy.on('error', (err, req, res) => {
              if (!res || res.headersSent) return
              const url = req?.url || ''
              const isAuthMe = url.includes('/api/v1/auth/me')
              res.setHeader('Content-Type', 'application/json')
              res.statusCode = isAuthMe ? 401 : 503
              res.end(
                JSON.stringify({
                  success: false,
                  message: isAuthMe ? 'Unauthorized' : 'Backend unavailable',
                  data: null
                })
              )
            })
          }
        },
        '/socket.io': {
          target: apiProxyTarget,
          ws: true,
          changeOrigin: true
        },
      }
    }
  }
})
