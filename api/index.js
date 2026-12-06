// Vercel serverless entry. vercel.json rewrites /api/<path> to
// /api?__api_path=<path>; restore the original URL before Express routes it.
import app from '../server/app.js'

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const routedPath = url.searchParams.get('__api_path')

  if (routedPath !== null) {
    url.searchParams.delete('__api_path')
    req.url = `/api/${routedPath.replace(/^\/+/, '')}${url.search}`
  }
  return app(req, res)
}
