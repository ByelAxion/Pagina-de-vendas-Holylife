// Usado pelo programa Holylife para saber se o telefone tem licença ou teste ativo.
import { send, getJSON, onlyDigits, TRIAL_DAYS } from './_lib.js'
export default async function handler(req, res) {
  try {
    const tel = onlyDigits(new URL(req.url, 'http://x').searchParams.get('tel')).slice(-11)
    if (tel.length < 10) return send(res, 400, { error: 'telefone inválido' })
    const lic = await getJSON('license:' + tel)
    if (!lic) return send(res, 200, { active: false })
    if (lic.paid) return send(res, 200, { active: true, kind: 'licenca' })
    const ends = (lic.trialStart || 0) + TRIAL_DAYS * 864e5
    send(res, 200, { active: Date.now() < ends, kind: 'teste', trialEnds: ends })
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro no servidor' }) }
}
