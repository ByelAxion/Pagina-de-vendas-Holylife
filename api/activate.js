// Usado pelo programa Holylife (Windows) para ativar e conferir a licença pelo telefone.
// POST { nome, tel, device }  →  { ok, kind: 'licenca' | 'teste', trialEnds?, reason?, msg? }
import { send, readBody, onlyDigits, getJSON, setJSON, TRIAL_DAYS } from './_lib.js'

export const MAX_DEVICES = 2 // computadores por licença paga

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const b = await readBody(req)
    const tel = onlyDigits(b.tel).slice(-11)
    const nome = String(b.nome || '').trim().replace(/\s+/g, ' ').slice(0, 120)
    const device = String(b.device || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 64)
    if (tel.length < 10) return send(res, 400, { ok: false, reason: 'tel', msg: 'Escreva o telefone com DDD.' })
    if (device.length < 16) return send(res, 400, { ok: false, reason: 'device', msg: 'Não foi possível identificar este computador.' })

    const lic = (await getJSON('license:' + tel)) || {}

    // licença paga: libera, limitada a MAX_DEVICES computadores
    if (lic.paid) {
      const devs = lic.devices || []
      if (!devs.includes(device)) {
        if (devs.length >= MAX_DEVICES) return send(res, 200, { ok: false, reason: 'devices', msg: `Esta licença já está em ${MAX_DEVICES} computadores. Fale com o suporte para trocar de computador.` })
        lic.devices = [...devs, device]
        await setJSON('license:' + tel, lic)
      }
      return send(res, 200, { ok: true, kind: 'licenca', nome: lic.nome || nome })
    }

    // teste grátis: 7 dias contados pelo telefone e também pelo computador
    // (assim trocar de telefone no mesmo computador não reinicia o teste)
    const dev = await getJSON('trialdev:' + device)
    if (!lic.trialStart) {
      if (nome.split(' ').length < 2 && !dev) return send(res, 200, { ok: false, reason: 'nome', msg: 'Escreva o nome completo para começar o teste.' })
      lic.trialStart = dev?.start || Date.now()
      lic.nome = lic.nome || nome
      await setJSON('license:' + tel, lic)
    }
    const start = Math.min(lic.trialStart, dev?.start || Infinity)
    if (!dev) await setJSON('trialdev:' + device, { start, tel })
    const trialEnds = start + TRIAL_DAYS * 864e5
    if (Date.now() < trialEnds) return send(res, 200, { ok: true, kind: 'teste', trialEnds, nome: lic.nome || nome })
    send(res, 200, { ok: false, reason: 'expired', trialEnds, msg: 'Seu teste grátis de 7 dias terminou.' })
  } catch (e) { console.error(e); send(res, 500, { ok: false, reason: 'server', msg: 'Erro no servidor. Tente de novo.' }) }
}
