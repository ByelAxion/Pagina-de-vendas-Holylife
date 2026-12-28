import { getJSON } from './_lib.js'
export default async function handler(req, res) {
  const t = new URL(req.url, 'http://x').searchParams.get('t') || ''
  const ok = /^[A-Za-z0-9_-]{20,40}$/.test(t) && (await getJSON('dl:' + t).catch(() => null))
  const url = process.env.DOWNLOAD_URL
  if (!ok || !url) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end('Link de download inválido ou vencido. Fale com o suporte.') }
  res.statusCode = 302; res.setHeader('Location', url); res.setHeader('Cache-Control', 'no-store'); res.end()
}
