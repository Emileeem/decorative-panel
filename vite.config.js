import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const appVersion = process.env.PAINELE_BUILD_ID || process.env.GITHUB_SHA || new Date().toISOString()

// Bundle PDF.js auxiliary resources locally, in development and production.
function pdfResources() {
  const root = path.resolve('node_modules/pdfjs-dist')
  const folders = ['cmaps', 'standard_fonts', 'wasm']
  return {
    name: 'local-pdf-resources',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const pathname = decodeURIComponent((request.url || '').split('?')[0])
        const relative = pathname.split('/pdfjs/')[1]
        if (!relative) return next()
        const target = path.resolve(root, relative)
        if (!folders.some((folder) => target.startsWith(path.join(root, folder) + path.sep))) return next()
        try {
          response.setHeader('Content-Type', target.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream')
          response.end(readFileSync(target))
        } catch { next() }
      })
    },
    generateBundle() {
      for (const folder of folders) for (const name of readdirSync(path.join(root, folder))) {
        if (/\.(bcmap|pfb|ttf|wasm|js)$/i.test(name)) this.emitFile({ type: 'asset', fileName: `pdfjs/${folder}/${name}`, source: readFileSync(path.join(root, folder, name)) })
      }
    },
  }
}
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  define: { __PAINELE_VERSION__: JSON.stringify(appVersion) },
  plugins: [react(), pdfResources(), {
    name: 'application-version',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'application-version', content: appVersion }, injectTo: 'head' }],
  }, VitePWA({
    strategies: 'injectManifest', srcDir: 'src', filename: 'sw.js', injectRegister: false,
    registerType: 'prompt',
    includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png'],
    manifest: {
      name: 'Painelê — Estúdio de painéis', short_name: 'Painelê', lang: 'pt-BR',
      description: 'Crie e imprima painéis decorativos, folha por folha, no seu dispositivo.',
      theme_color: '#8260ad', background_color: '#f8f7fa', display: 'standalone',
      start_url: './', scope: './',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
    },
    injectManifest: {
      globPatterns: ['**/*.{js,mjs,css,html,svg,png,webmanifest,wasm,bcmap,pfb,ttf}'],
      maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
    },
  })],
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'pdf-engine', test: /node_modules[\\/](pdf-lib|@pdf-lib)/ },
    { name: 'pdf-import', test: /node_modules[\\/]pdfjs-dist/ },
    { name: 'canvas-editor', test: /node_modules[\\/](konva|react-konva)/ },
    { name: 'ui', test: /node_modules[\\/](@mui|@emotion)[\\/]/ },
    { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
  ] } } } },
})
