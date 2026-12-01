// Tiny "we'll be right back" server for the storefront container.
// docker-entrypoint.sh starts it on port 8000 while `next build` runs (the
// slow part of every deploy) and stops it right before `next start`, so
// visitors get an ERT page instead of Traefik's bare "Bad Gateway".
// No dependencies: plain Node http.
const http = require("http")
const fs = require("fs")
const path = require("path")

const PORT = Number(process.env.PORT || 8000)
const page = fs.readFileSync(path.join(__dirname, "index.html"))
const publicDir = path.join(__dirname, "..", "public")

// only these static files are served; everything else gets the page
const STATIC = {
  "/favicon.ico": "image/x-icon",
  "/favicon.svg": "image/svg+xml",
  "/favicon-16x16.png": "image/png",
  "/favicon-32x32.png": "image/png",
  "/apple-touch-icon.png": "image/png",
}

const server = http.createServer((req, res) => {
  const url = (req.url || "/").split("?")[0]

  const font = url.match(/^\/fonts\/(Aspekta-\d{3}\.woff2)$/)
  if (font || STATIC[url]) {
    const file = font ? path.join(publicDir, "fonts", font[1]) : path.join(publicDir, url)
    return fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404)
        return res.end()
      }
      res.writeHead(200, {
        "Content-Type": font ? "font/woff2" : STATIC[url],
        "Cache-Control": "public, max-age=3600",
      })
      res.end(data)
    })
  }

  // 503 + Retry-After tells browsers and search engines it's temporary
  res.writeHead(503, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Retry-After": "30",
  })
  res.end(req.method === "HEAD" ? undefined : page)
})

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[maintenance] page served on :${PORT} while the storefront builds`)
})

const stop = () => {
  server.close(() => process.exit(0))
  server.closeAllConnections() // free port 8000 right away for `next start`
}
process.on("SIGTERM", stop)
process.on("SIGINT", stop)
