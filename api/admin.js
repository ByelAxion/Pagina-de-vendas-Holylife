// Ferramenta do dono (suporte). Precisa da variável ADMIN_KEY na Vercel.
// POST { key, tel, acao }  acao: 'ver' | 'liberar' (licença paga) | 'trocar-computador' (zera os computadores) | 'novo-teste'
import { send, readBody, onlyDigits, getJSON, setJSON } from './_lib.js'
import crypto from 'node:crypto'
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  const b = await readBody(req)
  const key = process.env.ADMIN_KEY || ''
  const given = String(b.key || '')
  const okKey = key.length >= 12 && given.length === key.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(key))
  if (!okKey) return send(res, 401, { error: 'chave errada' })
  const tel = onlyDigits(b.tel).slice(-11)
  if (tel.length < 10) return send(res, 400, { error: 'telefone inválido' })
  const lic = (await getJSON('license:' + tel)) || {}
  if (b.acao === 'liberar') { lic.paid = true; lic.paidAt = lic.paidAt || Date.now(); lic.manual = true; if (b.nome) lic.nome = String(b.nome).slice(0, 120); await setJSON('license:' + tel, lic) }
  else if (b.acao === 'trocar-computador') { lic.devices = []; await setJSON('license:' + tel, lic) }
  else if (b.acao === 'novo-teste') { lic.trialStart = Date.now(); await setJSON('license:' + tel, lic) }
  send(res, 200, { tel, licenca: lic })
}
