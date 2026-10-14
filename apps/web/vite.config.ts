import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const nm = (pkgs: string) => new RegExp(`[\\\\/]node_modules[\\\\/](${pkgs})[\\\\/]`)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        // Vendor groups keep the entry small and cache well across deploys.
        // Groups only bundle modules that are actually imported, and a group used
        // only by a lazy page is itself loaded lazily (e.g. charts).
        codeSplitting: {
          groups: [
            { name: 'react', test: nm('react|react-dom|scheduler|react-router|@remix-run'), priority: 30 },
            { name: 'supabase', test: nm('@supabase|tslib|iceberg-js'), priority: 25 },
            { name: 'motion', test: nm('motion|framer-motion|motion-dom|motion-utils'), priority: 25 },
            { name: 'charts', test: nm('recharts|d3-[^\\\\/]+|victory-vendor|internmap|decimal\\.js-light|es-toolkit|eventemitter3|immer|reselect|@reduxjs|redux|react-redux|use-sync-external-store'), priority: 20 },
            { name: 'radix', test: nm('radix-ui|@radix-ui|@floating-ui|cmdk|vaul|react-remove-scroll|react-remove-scroll-bar|react-style-singleton|use-callback-ref|use-sidecar|aria-hidden|get-nonce|detect-node-es'), priority: 20 },
            { name: 'forms', test: nm('react-hook-form|@hookform|zod'), priority: 15 },
            { name: 'phone', test: nm('libphonenumber-js'), priority: 15 },
            { name: 'date', test: nm('date-fns|react-day-picker|@date-fns'), priority: 15 },
            { name: 'vendor', test: nm('.+?'), priority: 1, minSize: 20_000 },
          ],
        },
      },
    },
  },
})
