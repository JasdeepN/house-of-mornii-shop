import { describe, it, expect, vi } from 'vitest'
import mailbox, { findCode, CODE_KEY, CODE_TTL_SECONDS, type InboundEmail } from './e2e-mailbox'

const ADDRESS = 'hom-e2e@notify.houseofmornii.com'

function rawEmail({ subject, body, html }: { subject: string; body?: string; html?: string }): string {
  const headers = `From: Shop <mailer@shopify.com>\r\nTo: ${ADDRESS}\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\n`
  if (html) {
    return (
      headers +
      'Content-Type: text/html; charset=utf-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n' +
      html
    )
  }
  return headers + 'Content-Type: text/plain; charset=utf-8\r\n\r\n' + (body ?? '')
}

function message(to: string, raw: string) {
  const setReject = vi.fn<(reason: string) => void>()
  const m: InboundEmail = { from: 'mailer@shopify.com', to, raw, setReject }
  return Object.assign(m, { setReject })
}

function env() {
  const put = vi.fn().mockResolvedValue(undefined)
  return { put, env: { CODES: { put }, MAILBOX_ADDRESS: ADDRESS } }
}

describe('findCode', () => {
  it('prefers the subject', () => {
    expect(findCode({ subject: '482913 is your verification code', text: 'Code: 111111' })).toBe('482913')
  })

  it('falls back to the text body', () => {
    expect(findCode({ subject: 'Your sign-in code', text: 'Enter this code:\n\n  305718\n\nIt expires soon.' })).toBe('305718')
  })

  it('ignores colours and longer numbers in HTML', () => {
    const html = '<style>p{color:#123456}</style><p style="color:#654321">Order 12345678</p><p>Code 902211</p>'
    expect(findCode({ subject: 'Sign in', html })).toBe('902211')
  })

  it('returns null when there is no code', () => {
    expect(findCode({ subject: 'Welcome', text: 'Thanks for joining' })).toBeNull()
  })
})

describe('email() handler', () => {
  it('stores the code from a quoted-printable HTML email for 10 minutes', async () => {
    const { put, env: e } = env()
    const raw = rawEmail({ subject: 'Your code', html: '<p style=3D"font-size:20px">Your code is <b>741852</b></p>' })

    await mailbox.email(message(ADDRESS, raw), e)

    expect(put).toHaveBeenCalledWith(CODE_KEY, expect.any(String), { expirationTtl: CODE_TTL_SECONDS })
    const stored = JSON.parse(put.mock.calls[0][1])
    expect(stored).toMatchObject({ code: '741852', from: 'mailer@shopify.com' })
    expect(Date.parse(stored.receivedAt)).not.toBeNaN()
  })

  it('refuses mail for any other address and stores nothing', async () => {
    const { put, env: e } = env()
    const m = message('someone-else@houseofmornii.com', rawEmail({ subject: '123456 code' }))

    await mailbox.email(m, e)

    expect(m.setReject).toHaveBeenCalledWith('Unknown recipient')
    expect(put).not.toHaveBeenCalled()
  })

  it('stores nothing when the email has no code', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { put, env: e } = env()

    await mailbox.email(message(ADDRESS, rawEmail({ subject: 'Welcome', body: 'Hello' })), e)

    expect(put).not.toHaveBeenCalled()
  })
})
