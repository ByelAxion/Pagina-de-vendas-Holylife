import { send, configured, PRICE, MAX_INSTALLMENTS } from './_lib.js'
export default function handler(req, res) {
  send(res, 200, { live: configured(), publicKey: process.env.MP_PUBLIC_KEY || '', price: PRICE, maxInstallments: MAX_INSTALLMENTS })
}
