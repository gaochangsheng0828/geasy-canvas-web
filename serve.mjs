// Tiny local preview server. No dependencies. The deployed GitHub Pages site
// is fully static and does not need this file.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const port = Number(process.env.PORT || process.argv[2] || 4173)
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    let relative = decodeURIComponent(url.pathname)
    if (relative.endsWith('/')) relative += 'index.html'
    relative = relative.replaceAll('/', sep)
    const file = normalize(join(root, relative))
    if (!file.startsWith(root)) {
      response.writeHead(403)
      response.end('Forbidden')
      return
    }
    const info = await stat(file)
    if (!info.isFile()) throw new Error('not a file')
    response.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    })
    response.end(await readFile(file))
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    response.end('Not found')
  }
})
server.listen(port, '127.0.0.1', () => {
  console.log(`Geasy canvas web preview: http://127.0.0.1:${port}/`)
})
