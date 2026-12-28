// Leva ao download do instalador. Só funciona com um link gerado depois do cadastro do teste ou do pagamento.
// Com GITHUB_TOKEN + GITHUB_REPO (repositório privado), gera um link do GitHub que vale poucos minutos.
// Sem eles, usa DOWNLOAD_URL (link público).
import { getJSON } from './_lib.js'

const ASSET = process.env.DOWNLOAD_ASSET || 'Holylife-Setup.exe'

async function privateLink() {
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO
  if (!token || !repo) return ''
  const h = { Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'holylife-site' }
  const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { ...h, Accept: 'application/vnd.github+json' } })
  if (!r.ok) { console.error('github release', r.status); return '' }
  const rel = await r.json()
  const a = (rel.assets || []).find(x => x.name === ASSET) || (rel.assets || [])[0]
  if (!a) return ''
  const d = await fetch(`https://api.github.com/repos/${repo}/releases/assets/${a.id}`, { headers: { ...h, Accept: 'application/octet-stream' }, redirect: 'manual' })
  return d.headers.get('location') || ''
}

export default async function handler(req, res) {
  const t = new URL(req.url, 'http://x').searchParams.get('t') || ''
  const ok = /^[A-Za-z0-9_-]{20,40}$/.test(t) && (await getJSON('dl:' + t).catch(() => null))
  let url = ''
  if (ok) { try { url = (await privateLink()) || process.env.DOWNLOAD_URL || '' } catch (e) { console.error(e); url = process.env.DOWNLOAD_URL || '' } }
  if (!ok || !url) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); return res.end('Link de download inválido ou vencido. Fale com o suporte.') }
  res.statusCode = 302; res.setHeader('Location', url); res.setHeader('Cache-Control', 'no-store'); res.end()
}
