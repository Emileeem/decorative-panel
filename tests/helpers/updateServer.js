import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const execute = promisify(execFile)
const workspace = fileURLToPath(new URL('../../', import.meta.url))
const prefix = '/painel-test/'
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' }

export async function createUpdateServer() {
  const root = await mkdtemp(path.join(tmpdir(), 'painele-pwa-'))
  // Vite empties only these owned, verified temporary build targets.
  const tempRoot = path.resolve(tmpdir()) + path.sep
  if (!path.resolve(root).startsWith(tempRoot) || !path.basename(root).startsWith('painele-pwa-')) throw new Error('Diretório de teste inválido.')
  for (const version of ['v1', 'v2']) {
    const outDir = path.join(root, version)
    if (!path.resolve(outDir).startsWith(path.resolve(root) + path.sep)) throw new Error('Destino de build inválido.')
    await execute(process.execPath, [path.join(workspace, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', outDir, '--emptyOutDir'], {
      cwd: workspace, windowsHide: true, maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, VITE_BASE_PATH: prefix, PAINELE_BUILD_ID: `pwa-test-${version}` },
    })
  }
  const state = { version: 'v1', broken: false, failedRequests: 0, staleHtml: false }
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    if (!url.pathname.startsWith(prefix)) { response.writeHead(404).end(); return }
    const relative = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html'
    const directory = path.join(root, state.version), target = path.resolve(directory, relative)
    if (!target.startsWith(path.resolve(directory) + path.sep)) { response.writeHead(403).end(); return }
    if (state.broken && /^assets\/index-.*\.js$/.test(relative)) {
      state.failedRequests++; response.writeHead(503).end('Publicação incompleta simulada'); return
    }
    try {
      const bytes = await readFile(state.staleHtml && relative === 'index.html' ? path.join(root, 'v1', 'index.html') : target)
      response.setHeader('Content-Type', mimeTypes[path.extname(target)] || 'application/octet-stream')
      response.setHeader('Cache-Control', relative === 'sw.js' || relative === 'index.html' ? 'no-store' : 'public, max-age=31536000, immutable')
      response.end(bytes)
    } catch { response.writeHead(404).end() }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    state, url: `http://127.0.0.1:${server.address().port}${prefix}`,
    async close() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      // root was created by this helper and verified to be inside the temporary directory above.
      await rm(root, { recursive: true, force: true })
    },
  }
}
