// workers/admin-auth.ts — Admin API access tokens for the Workers.
//
// Two ways to authenticate, per store:
//   - A legacy custom app's permanent token (`shpat_…`). Shopify stopped
//     creating these apps on 2026-01-01; existing tokens keep working.
//   - A Dev Dashboard app's client ID and secret, exchanged with the client
//     credentials grant for a token that lives 24 hours (no refresh token).
//     Only works when the app and the store are in the same Shopify
//     organization and the app is installed on the store.
// The permanent token wins when both are set. Exchanged tokens are cached in
// the isolate until 5 minutes before they expire.

export interface AdminCredentials {
  domain: string
  accessToken?: string
  clientId?: string
  clientSecret?: string
}

export function hasAdminCredentials(credentials: AdminCredentials): boolean {
  return !!credentials.domain && (!!credentials.accessToken || (!!credentials.clientId && !!credentials.clientSecret))
}

const EARLY_RENEWAL_MS = 5 * 60_000
const DEFAULT_EXPIRES_IN_SECONDS = 86_399

const cache = new Map<string, { token: string; expiresAt: number }>()

/** Tests only: forget exchanged tokens. */
export function clearAdminTokenCache(): void {
  cache.clear()
}

export async function adminAccessToken(credentials: AdminCredentials, now = Date.now()): Promise<string> {
  const { domain, accessToken, clientId, clientSecret } = credentials
  if (accessToken) return accessToken
  if (!domain || !clientId || !clientSecret) {
    throw new Error(`No Admin API credentials for ${domain || 'the store'}`)
  }

  const key = `${domain}\n${clientId}`
  const cached = cache.get(key)
  if (cached && cached.expiresAt - EARLY_RENEWAL_MS > now) return cached.token

  const response = await fetch(`https://${domain}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
  })
  if (!response.ok) {
    // Keep only Shopify's short error code (app_not_installed,
    // shop_not_permitted, …), so nothing else from the body reaches logs or mail.
    const reason = await response
      .json()
      .then((body: { error?: unknown }) =>
        typeof body.error === 'string' && /^[a-z_]{1,64}$/.test(body.error) ? `: ${body.error}` : '',
      )
      .catch(() => '')
    throw new Error(`Admin token request for ${domain} failed with status ${response.status}${reason}`)
  }

  const body = (await response.json()) as { access_token?: string; expires_in?: number }
  if (!body.access_token) throw new Error(`Admin token response for ${domain} had no access_token`)
  const expiresIn = typeof body.expires_in === 'number' && body.expires_in > 0 ? body.expires_in : DEFAULT_EXPIRES_IN_SECONDS
  cache.set(key, { token: body.access_token, expiresAt: now + expiresIn * 1000 })
  return body.access_token
}
