import crypto from 'node:crypto'
import { send, readBody, cleanPerson, mp, setJSON, PRICE } from './_lib.js'
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const b = await readBody(req)
    if (!b.aceite) return send(res, 400, { error: 'Aceite o contrato antes de pagar.' })
    const p = cleanPerson(b); if (p.error) return send(res, 400, { error: p.error })
    const ref = crypto.randomUUID()
    await setJSON('purchase:' + ref, { ref, ...p, method: 'pix', status: 'pending', aceiteEm: Date.now(), created: Date.now() })
    const r = await mp('/v1/orders', { method: 'POST', body: {
      type: 'online', processing_mode: 'automatic', total_amount: PRICE, external_reference: ref,
      description: 'Holylife - licença de uso',
      transactions: { payments: [{ amount: PRICE, payment_method: { id: 'pix', type: 'bank_transfer' }, expiration_time: 'PT30M' }] },
      payer: { email: p.email, first_name: p.nome.split(' ')[0] },
    } })
    if (!r.ok) { console.error('pix', r.status, JSON.stringify(r.data)); return send(res, 502, { error: 'Não foi possível gerar o Pix agora. Tente de novo em instantes.' }) }
    const pm = r.data.transactions?.payments?.[0]?.payment_method || {}
    await setJSON('purchase:' + ref, { ref, ...p, method: 'pix', status: 'pending', orderId: r.data.id, aceiteEm: Date.now(), created: Date.now() })
    send(res, 200, { ref, qr_code: pm.qr_code, qr_code_base64: pm.qr_code_base64, ticket_url: pm.ticket_url })
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro no servidor. Tente de novo.' }) }
}
