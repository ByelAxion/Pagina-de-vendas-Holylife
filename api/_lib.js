// Funções compartilhadas do servidor do Holylife (Vercel Functions, Node 18+).
// Variáveis de ambiente (configure na Vercel, nunca no código):
//   MP_ACCESS_TOKEN            Access Token do Mercado Pago (secreto)
//   MP_PUBLIC_KEY              Public Key do Mercado Pago (opcional, a página já tem uma)
//   MP_WEBHOOK_SECRET          Assinatura secreta dos webhooks (opcional, recomendado)
//   UPSTASH_REDIS_REST_URL     Banco de dados (Upstash Redis) — ou KV_REST_API_URL
//   UPSTASH_REDIS_REST_TOKEN   Token do banco — ou KV_REST_API_TOKEN
//   DOWNLOAD_URL               Link do instalador do Holylife para Windows
import crypto from 'node:crypto'

export const PRICE = '29.90'
export const PRICE_NUM = 29.9
export const MAX_INSTALLMENTS = 3
export const TRIAL_DAYS = 7

export function send(res, status, data) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(data))
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') { try { return JSON.parse(req.body) } catch { return {} } }
  const chunks = []
  for await (const c of req) chunks.push(c)
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') } catch { return {} }
}

export const onlyDigits = v => String(v || '').replace(/\D/g, '')
export function cleanPerson(b) {
  const nome = String(b.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120)
  const tel = onlyDigits(b.tel).slice(-11)
  const email = String(b.email || '').trim().toLowerCase().slice(0, 160)
  const errs = []
  if (nome.split(' ').length < 2) errs.push('Escreva o nome completo.')
  if (tel.length < 10) errs.push('Escreva o telefone com DDD.')
  if (b.needEmail !== false && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('Escreva um e-mail válido.')
  return { nome, tel, email, error: errs[0] || '' }
}

// ---------- Mercado Pago ----------
export async function mp(path, { method = 'GET', body } = {}) {
  const token = process.env.MP_ACCESS_TOKEN
  if (!token) throw new Error('MP_ACCESS_TOKEN não configurado')
  const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' }
  if (body) { headers['Content-Type'] = 'application/json'; headers['X-Idempotency-Key'] = crypto.randomUUID() }
  const r = await fetch('https://api.mercadopago.com' + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  let data = {}; try { data = JSON.parse(text) } catch { data = { raw: text } }
  return { ok: r.ok, status: r.status, data }
}

export function isPaid(order) {
  if (!order) return false
  if (order.status === 'processed') return true
  const p = order.transactions?.payments?.[0]
  return p?.status === 'processed' && (p.status_detail === 'accredited' || !p.status_detail)
}

// ---------- Banco (Upstash Redis via REST) ----------
function dbConf() {
  return {
    url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
  }
}
export async function db(...cmd) {
  const { url, token } = dbConf()
  if (!url || !token) throw new Error('Banco de dados não configurado')
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) })
  const j = await r.json()
  if (j.error) throw new Error(j.error)
  return j.result
}
export async function getJSON(key) { const v = await db('GET', key); return v ? JSON.parse(v) : null }
export async function setJSON(key, val, exSeconds) {
  return exSeconds ? db('SET', key, JSON.stringify(val), 'EX', String(exSeconds)) : db('SET', key, JSON.stringify(val))
}
export function configured() {
  const { url, token } = dbConf()
  return !!(process.env.MP_ACCESS_TOKEN && url && token)
}

// ---------- Licença e download ----------
export async function newDownload(tel, kind) {
  const t = crypto.randomBytes(18).toString('base64url')
  await setJSON('dl:' + t, { tel, kind, at: Date.now() }, 60 * 60 * 24 * 7)
  return t
}

// Marca a compra como paga e cria a licença ligada ao telefone. Pode ser chamada várias vezes.
export async function finalize(ref, order) {
  const p = await getJSON('purchase:' + ref)
  if (!p) return null
  if (p.status === 'paid' && p.dl) return p
  const lic = (await getJSON('license:' + p.tel)) || {}
  await setJSON('license:' + p.tel, {
    ...lic, nome: p.nome, email: p.email, paid: true, paidAt: Date.now(),
    orders: [...new Set([...(lic.orders || []), order?.id || p.orderId].filter(Boolean))],
  })
  p.status = 'paid'; p.paidAt = Date.now(); p.dl = await newDownload(p.tel, 'buy')
  await setJSON('purchase:' + ref, p)
  return p
}

export function verifyWebhook(req, dataId) {
  const secret = process.env.MP_WEBHOOK_SECRET
  if (!secret) return true
  const sig = String(req.headers['x-signature'] || '')
  const reqId = String(req.headers['x-request-id'] || '')
  const parts = Object.fromEntries(sig.split(',').map(s => s.trim().split('=')))
  if (!parts.ts || !parts.v1) return false
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${reqId};ts:${parts.ts};`
  const h = crypto.createHmac('sha256', secret).update(manifest).digest('hex')
  try { return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(parts.v1)) } catch { return false }
}

export function friendlyCardError(detail) {
  const m = {
    cc_rejected_insufficient_amount: 'O cartão não tem limite suficiente.',
    insufficient_amount: 'O cartão não tem limite suficiente.',
    cc_rejected_bad_filled_security_code: 'O código de segurança (CVC) está errado.',
    bad_filled_security_code: 'O código de segurança (CVC) está errado.',
    cc_rejected_bad_filled_date: 'A validade do cartão está errada.',
    bad_filled_date: 'A validade do cartão está errada.',
    cc_rejected_call_for_authorize: 'O banco pediu autorização. Ligue para o banco e tente de novo.',
    call_for_authorize: 'O banco pediu autorização. Ligue para o banco e tente de novo.',
  }
  return m[detail] || 'O pagamento foi recusado. Confira os dados ou tente outro cartão.'
}
