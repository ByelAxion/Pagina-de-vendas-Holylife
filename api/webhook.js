// Configure no Mercado Pago: Webhooks → URL https://SEU-SITE/api/webhook, evento "Order (Mercado Pago)".
import { send, readBody, mp, isPaid, finalize, verifyWebhook } from './_lib.js'
export default async function handler(req, res) {
  try {
    const b = req.method === 'POST' ? await readBody(req) : {}
    const q = new URL(req.url, 'http://x').searchParams
    const id = b?.data?.id || q.get('data.id') || q.get('id')
    if (!id) return send(res, 200, { ok: true })
    if (!verifyWebhook(req, id)) return send(res, 401, { error: 'assinatura inválida' })
    // Nunca confia no corpo do aviso: busca a order direto no Mercado Pago.
    const r = await mp('/v1/orders/' + encodeURIComponent(id))
    if (r.ok && isPaid(r.data) && r.data.external_reference) await finalize(r.data.external_reference, r.data)
    send(res, 200, { ok: true })
  } catch (e) { console.error(e); send(res, 200, { ok: true }) }
}
