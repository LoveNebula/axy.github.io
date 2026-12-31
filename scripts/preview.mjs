import { stream } from './replay.mjs'
// 本地预览生产构建：把 dist/spa 挂在 GitHub Pages 的真实子路径 /axy.github.io/ 下，
// 用来验证 publicPath 与 hash 路由在部署环境是否一致。零依赖，仅用 Node 内置模块。
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'

const ROOT = resolve('dist/spa')
const BASE = '/axy.github.io/'
const PORT = Number(process.env.PORT || 9101)
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === BASE + 'replay.events') return stream(req, res)
    if (!url.pathname.startsWith(BASE)) {
      res.writeHead(302, { location: BASE }); return res.end()
    }
    let rel = decodeURIComponent(url.pathname.slice(BASE.length)) || 'index.html'
    let file = join(ROOT, normalize(rel))
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
    const s = await stat(file).catch(() => null)
    if (!s || s.isDirectory()) file = join(ROOT, 'index.html')
    const buf = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
    res.end(buf)
  } catch (e) {
    res.writeHead(500); res.end(String(e))
  }
}).listen(PORT, () => console.log(`preview: http://localhost:${PORT}${BASE}`))
