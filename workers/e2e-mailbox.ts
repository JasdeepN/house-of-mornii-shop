// workers/e2e-mailbox.ts — Mailbox for the end-to-end test Customer (dev only).
//
// Cloudflare Email Routing delivers mail for the test Customer's address
// (hom-e2e@notify.houseofmornii.com) to this Worker. It keeps only the 6-digit sign-in
// code from Shopify's email, in KV for 10 minutes, so `npm run e2e:session` can
// read it and refresh the saved Customer session without anyone opening an inbox.
// Nothing else from the message is stored; mail for any other address is refused.
//
// The code belongs to a test Customer on the dev store, which holds no real
// shopper data. Never route a real person's address here.

import PostalMime from 'postal-mime'

/** The subset of Email Workers' ForwardableEmailMessage this Worker uses. */
export interface InboundEmail {
  readonly from: string
  readonly to: string
  readonly raw: ReadableStream<Uint8Array> | string
  setReject(reason: string): void
}

interface CodeStore {
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
}

export interface MailboxEnv {
  CODES: CodeStore
  /** The only address this Worker accepts, e.g. hom-e2e@notify.houseofmornii.com */
  MAILBOX_ADDRESS: string
}

export const CODE_KEY = 'latest-code'
/** Matches the customer-session Worker's 10-minute sign-in window. */
export const CODE_TTL_SECONDS = 600

export interface StoredCode {
  code: string
  receivedAt: string
  from: string
}

const SIX_DIGITS = /(?<![\d#&])\d{6}(?!\d)/

/** The sign-in code: the subject first, then the text body, then the HTML with tags and styles removed. */
export function findCode(email: { subject?: string; text?: string; html?: string }): string | null {
  const html = (email.html ?? '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
  for (const source of [email.subject, email.text, html]) {
    const match = source?.match(SIX_DIGITS)
    if (match) return match[0]
  }
  return null
}

export default {
  async email(message: InboundEmail, env: MailboxEnv): Promise<void> {
    if (message.to.toLowerCase() !== env.MAILBOX_ADDRESS.toLowerCase()) {
      message.setReject('Unknown recipient')
      return
    }

    const email = await PostalMime.parse(message.raw)
    const code = findCode(email)
    if (!code) {
      console.log(JSON.stringify({ level: 'warn', event: 'e2e_mailbox.no_code', from: message.from }))
      return
    }

    const stored: StoredCode = { code, receivedAt: new Date().toISOString(), from: message.from }
    await env.CODES.put(CODE_KEY, JSON.stringify(stored), { expirationTtl: CODE_TTL_SECONDS })
    console.log(JSON.stringify({ level: 'info', event: 'e2e_mailbox.code_stored', from: message.from }))
  },
}
