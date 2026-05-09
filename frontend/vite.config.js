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

        res.statusCode = 204
        res.end()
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

  return {
    plugins,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'redux-vendor': ['react-redux', '@reduxjs/toolkit'],
            'ui-vendor': ['react-helmet-async', 'lucide-react']
          }
        }
      }
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api/v1': {
          target: 'http://localhost:5001',
          changeOrigin: true
        },
        '/socket.io': {
          target: 'http://localhost:5001',
          ws: true,
          changeOrigin: true
        },
      }
    }
  }
})
