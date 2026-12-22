import { describe, it, expect } from 'vitest'
import { getRequiredModeForFields, hasTokenGatedFields } from './token-requirements'

describe('token-requirements', () => {
  describe('getRequiredModeForFields', () => {
    it('returns "tokenless" when no fields are token-gated', () => {
      expect(getRequiredModeForFields(['id', 'title', 'handle'])).toBe('tokenless')
    })

    it('returns "token" when a token-gated field is present', () => {
      expect(getRequiredModeForFields(['id', 'tags'])).toBe('token')
    })

    it('returns "token" when metafields is present', () => {
      expect(getRequiredModeForFields(['metafields'])).toBe('token')
    })

    it('returns "token" when customer is present', () => {
      expect(getRequiredModeForFields(['customer'])).toBe('token')
    })

    it('returns "token" when customerAccessToken is present', () => {
      expect(getRequiredModeForFields(['customerAccessToken'])).toBe('token')
    })
  })

  describe('hasTokenGatedFields', () => {
    it('returns false for a query without token-gated fields', () => {
      const query = 'query { products { id title handle } }'
      expect(hasTokenGatedFields(query)).toBe(false)
    })

    it.each([
      ['tags', 'query { products { id tags } }'],
      ['metafields', 'query { products { id metafields { namespace key value } } }'],
      ['customerAccessToken', 'mutation { customerAccessTokenCreate { customerAccessToken { accessToken } } }'],
    ])('returns true when "%s" is in the query', (_pattern, query) => {
      expect(hasTokenGatedFields(query)).toBe(true)
    })
  })
})
