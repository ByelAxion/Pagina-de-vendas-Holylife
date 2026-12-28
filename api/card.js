import crypto from 'node:crypto'
import { send, readBody, cleanPerson, mp, setJSON, isPaid, finalize, friendlyCardError, PRICE, MAX_INSTALLMENTS } from './_lib.js'
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const b = await readBody(req)
    if (!b.aceite) return send(res, 400, { error: 'Aceite o contrato antes de pagar.' })
    const p = cleanPerson(b); if (p.error) return send(res, 400, { error: p.error })
    const f = b.card || {}
    const type = f.paymentTypeId === 'debit_card' ? 'debit_card' : 'credit_card'
    const installments = type === 'debit_card' ? 1 : Math.min(Math.max(parseInt(f.installments, 10) || 1, 1), MAX_INSTALLMENTS)
    if (!f.token || !f.payment_method_id) return send(res, 400, { error: 'Dados do cartão incompletos.' })
    const ref = crypto.randomUUID()
    await setJSON('purchase:' + ref, { ref, ...p, method: type, installments, status: 'pending', aceiteEm: Date.now(), created: Date.now() })
    const payer = { email: f.payer?.email || p.email }
    if (f.payer?.identification?.number) payer.identification = { type: f.payer.identification.type || 'CPF', number: String(f.payer.identification.number) }
    const r = await mp('/v1/orders', { method: 'POST', body: {
      type: 'online', processing_mode: 'automatic', total_amount: PRICE, external_reference: ref,
      description: 'Holylife - licença de uso',
      transactions: { payments: [{ amount: PRICE, payment_method: { id: f.payment_method_id, type, token: f.token, installments } }] },
      payer,
    } })
    const order = r.data
    const detail = order?.transactions?.payments?.[0]?.status_detail || order?.status_detail || order?.errors?.[0]?.code
    if (r.ok && isPaid(order)) {
      const done = await finalize(ref, order)
      return send(res, 200, { paid: true, ref, dl: done?.dl })
    }
    if (r.ok && order?.id) await setJSON('purchase:' + ref, { ref, ...p, method: type, installments, status: 'pending', orderId: order.id, created: Date.now() })
    if (r.ok && order?.status === 'processing') return send(res, 200, { paid: false, pending: true, ref })
    console.error('card', r.status, JSON.stringify(order))
    send(res, 402, { paid: false, error: friendlyCardError(detail) })
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro no servidor. Tente de novo.' }) }
}
