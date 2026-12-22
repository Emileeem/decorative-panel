// An edge cache may briefly serve the previous HTML during a deployment. Do not
// activate that combination of an old entry document and a new asset manifest.
export async function verifyUpdateDocument(precache, version, cacheStorage = caches) {
  const response = await precache.matchPrecache('index.html')
  const html = response ? await response.text() : ''
  const actual = html.match(/<meta\b(?=[^>]*\bname=["']application-version["'])[^>]*\bcontent=["']([^"']+)["'][^>]*>/i)?.[1]
  if (actual === version) return
  const key = precache.getCacheKeyForURL('index.html')
  // Delete only the rejected candidate revision, keeping the active HTML offline.
  if (key) await (await cacheStorage.open(precache.strategy.cacheName)).delete(key)
  throw new Error('O documento e os arquivos da atualização ainda não pertencem à mesma versão.')
}
