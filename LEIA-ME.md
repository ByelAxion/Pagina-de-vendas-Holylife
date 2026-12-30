# Site de vendas do Holylife

Página de venda com pagamento pelo Mercado Pago (Pix automático, crédito em até 3x e débito),
contrato antes do pagamento, licença ligada ao telefone e download do programa.

## Como colocar no ar (Netlify — plano grátis permite vender)

1. Crie uma conta grátis em netlify.com (pode entrar com o GitHub).
2. **Add new project → Import an existing project → GitHub** e escolha o repositório deste site.
   A Netlify lê o `netlify.toml` sozinha (build `node scripts/build-netlify.mjs`, pasta `_site`). Não mude nada.
3. Em **Project configuration → Environment variables**, crie as mesmas variáveis que estavam na Vercel:
   `MP_ACCESS_TOKEN`, `KV_REST_API_URL`, `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`),
   `GITHUB_TOKEN`, `GITHUB_REPO`, `ADMIN_KEY` e, se tiver, `MP_WEBHOOK_SECRET`. Copie os valores da Vercel
   (Settings → Environment Variables → olho para ver o valor). Nunca mande esses valores para ninguém.
4. **Deploys → Trigger deploy**.
5. **Domain management → Add a domain** para ligar o seu domínio.
6. No Mercado Pago, troque a URL do webhook para `https://SEU-DOMINIO/api/webhook`.

As rotas `/api/*` passam por `netlify/functions/api.mjs`, que chama os mesmos arquivos da pasta `api/`.

## Como colocar no ar (Vercel — antigo)

1. Na Vercel, crie um projeto novo a partir do repositório e, em **Root Directory**, escolha a pasta `site`.
2. Em **Storage**, adicione um banco **Upstash Redis** (tem plano grátis) e ligue ao projeto.
   Ele cria sozinho as variáveis `KV_REST_API_URL` e `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`).
3. Em **Settings → Environment Variables**, adicione:
   - `MP_ACCESS_TOKEN`: o Access Token do Mercado Pago (secreto, nunca coloque no código nem mande para ninguém).
   - `GITHUB_REPO`: `ByelAxion/Holylife-Download` (repositório **privado** com a Release do instalador `Holylife-Setup.exe`).
   - `GITHUB_TOKEN`: token do GitHub só de leitura desse repositório (secreto). O site gera um link de download que vale poucos minutos.
   - `DOWNLOAD_URL` (opcional): link público, usado só se não houver `GITHUB_TOKEN`.
   - `ADMIN_KEY` (opcional, secreto): chave do dono para a rota `/api/admin` (liberar licença, trocar computador).
   - `MP_WEBHOOK_SECRET` (opcional, recomendado): a assinatura secreta que o Mercado Pago mostra na tela de Webhooks.
4. Faça o deploy de novo.
5. No Mercado Pago (Suas integrações → Holylife → Configuração de webhooks), coloque a URL
   `https://SEU-SITE/api/webhook` e marque o evento **Order (Mercado Pago)**.

Sem `MP_ACCESS_TOKEN` e o banco configurados, a página funciona em **modo demonstração**.

## Rotas do servidor (pasta `api/`)

| Rota | O que faz |
|---|---|
| `GET /api/config` | Diz se o pagamento está ligado |
| `POST /api/pix` | Gera um Pix novo (R$ 29,90, vale 30 min) |
| `POST /api/card` | Paga com o cartão (token do formulário do Mercado Pago) |
| `GET /api/status?ref=` | Confere se a compra foi paga |
| `POST /api/webhook` | Aviso do Mercado Pago (confere a compra direto no Mercado Pago) |
| `POST /api/trial` | Registra o teste grátis de 7 dias |
| `GET /api/download?t=` | Leva ao download (link vale 7 dias) |
| `GET /api/license?tel=` | Licença ou teste ativo? |
| `POST /api/activate` | Usado pelo programa: ativa pelo telefone (teste de 7 dias por computador, licença em até 2 computadores) |
| `POST /api/admin` | Suporte do dono: ver, liberar, trocar computador, novo teste |

O valor e o limite de 3 parcelas são conferidos no servidor. Os dados do cartão são digitados no
formulário do Mercado Pago e nunca passam pelo servidor do Holylife.

## Parcelas sem juros

Para o cliente pagar 3x sem juros, ative o parcelamento sem acréscimo na sua conta do Mercado Pago
(menu **Taxas e parcelas**). O custo das parcelas fica com o vendedor.
