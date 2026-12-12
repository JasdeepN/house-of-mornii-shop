// workers/mail.ts — raw RFC 5322 plain-text messages for the Email Workers
// `send_email` binding (enquiries, backup alerts). The binding only accepts a
// whole message, so the headers and the base64 body are built here.
//
// Sending works only from an address on a Cloudflare Email Routing domain
// (notify.houseofmornii.com) and, until a sending domain is onboarded, only to
// a verified Email Routing destination address.

export function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

const PRINTABLE_ASCII = /^[\u0020-\u007e]*$/

/** RFC 2047 encoded-word for header text that has non-ASCII characters. */
export function headerText(value: string): string {
  return PRINTABLE_ASCII.test(value) ? value : `=?UTF-8?B?${base64Utf8(value)}?=`
}

export function mailbox(name: string, address: string): string {
  if (PRINTABLE_ASCII.test(name)) return `"${name.replace(/(["\\])/g, '\\$1')}" <${address}>`
  return `${headerText(name)} <${address}>`
}

export interface PlainTextEmail {
  from: { name: string; address: string }
  to: string
  replyTo?: { name: string; address: string }
  subject: string
  /** Lines of the body, joined with CRLF. */
  lines: string[]
  now?: Date
}

export function plainTextEmail({ from, to, replyTo, subject, lines, now = new Date() }: PlainTextEmail): string {
  const body = base64Utf8(lines.join('\r\n')).replace(/(.{76})/g, '$1\r\n')
  return [
    `From: ${mailbox(from.name, from.address)}`,
    `To: <${to}>`,
    ...(replyTo ? [`Reply-To: ${mailbox(replyTo.name, replyTo.address)}`] : []),
    `Subject: ${headerText(subject)}`,
    `Date: ${now.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@notify.houseofmornii.com>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
    '',
  ].join('\r\n')
}
