import { send, getJSON, mp, isPaid, finalize } from './_lib.js'
export default async function handler(req, res) {
  try {
    const ref = String(req.query?.ref || new URL(req.url, 'http://x').searchParams.get('ref') || '')
    if (!/^[0-9a-f-]{36}$/.test(ref)) return send(res, 400, { error: 'ref inválida' })
    const p = await getJSON('purchase:' + ref)
    if (!p) return send(res, 404, { error: 'Compra não encontrada' })
    if (p.status === 'paid') return send(res, 200, { paid: true, dl: p.dl })
    if (!p.orderId) return send(res, 200, { paid: false })
    const r = await mp('/v1/orders/' + encodeURIComponent(p.orderId))
    if (r.ok && isPaid(r.data)) { const done = await finalize(ref, r.data); return send(res, 200, { paid: true, dl: done?.dl }) }
    const st = r.data?.status
    send(res, 200, { paid: false, expired: st === 'expired' || st === 'canceled' || st === 'cancelled' })
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro no servidor' }) }
}
