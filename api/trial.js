import { send, readBody, cleanPerson, getJSON, setJSON, newDownload, TRIAL_DAYS } from './_lib.js'
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
  try {
    const p = cleanPerson({ ...(await readBody(req)), needEmail: false })
    if (p.error) return send(res, 400, { error: p.error })
    const lic = (await getJSON('license:' + p.tel)) || {}
    if (!lic.trialStart) { lic.trialStart = Date.now(); lic.nome = lic.nome || p.nome; await setJSON('license:' + p.tel, lic) }
    const ends = lic.trialStart + TRIAL_DAYS * 864e5
    send(res, 200, { dl: await newDownload(p.tel, 'trial'), trialEnds: ends, paid: !!lic.paid })
  } catch (e) { console.error(e); send(res, 500, { error: 'Erro no servidor. Tente de novo.' }) }
}
