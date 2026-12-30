// Netlify Functions: recebe todas as rotas /api/* e chama os mesmos arquivos da pasta api/
// (eles foram escritos no formato da Vercel: handler(req, res)). Assim o código do servidor é um só.
import cfg from '../../api/config.js'
import pix from '../../api/pix.js'
import card from '../../api/card.js'
import status from '../../api/status.js'
import webhook from '../../api/webhook.js'
import trial from '../../api/trial.js'
import download from '../../api/download.js'
import license from '../../api/license.js'
import activate from '../../api/activate.js'
import admin from '../../api/admin.js'

const ROUTES = { config: cfg, pix, card, status, webhook, trial, download, license, activate, admin }

export default async (request) => {
  const url = new URL(request.url)
  const name = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '')
  const handler = ROUTES[name]
  if (!handler) return new Response(JSON.stringify({ error: 'Rota não encontrada' }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

  const raw = request.method === 'GET' || request.method === 'HEAD' ? '' : await request.text()
  let body
  try { body = raw ? JSON.parse(raw) : {} } catch { body = raw }
  const headers = {}
  request.headers.forEach((v, k) => { headers[k.toLowerCase()] = v })
  const req = {
    method: request.method,
    url: url.pathname + url.search,
    headers,
    query: Object.fromEntries(url.searchParams),
    body,
    rawBody: raw,
    async *[Symbol.asyncIterator]() { if (raw) yield Buffer.from(raw) },
  }

  return await new Promise((resolve) => {
    const outHeaders = new Headers()
    const res = {
      statusCode: 200,
      setHeader(k, v) { outHeaders.set(k, String(v)); return res },
      getHeader(k) { return outHeaders.get(k) },
      status(c) { res.statusCode = c; return res },
      end(data) { resolve(new Response(data ?? null, { status: res.statusCode, headers: outHeaders })) },
      json(obj) { outHeaders.set('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)) },
    }
    Promise.resolve(handler(req, res)).catch((e) => {
      console.error(e)
      resolve(new Response(JSON.stringify({ error: 'Erro no servidor' }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } }))
    })
  })
}

export const config = { path: '/api/*' }
