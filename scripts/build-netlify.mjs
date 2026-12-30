// Copia só os arquivos públicos do site para _site (a pasta api/ fica de fora, ela vira a função do servidor).
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs'
rmSync('_site', { recursive: true, force: true }); mkdirSync('_site')
for (const f of ['index.html', 'privacidade.html', 'img', 'js', 'video']) if (existsSync(f)) cpSync(f, '_site/' + f, { recursive: true })
console.log('Site pronto em _site')
