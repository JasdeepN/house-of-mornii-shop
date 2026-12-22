import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { withRetry } from './retry'

describe('withRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the result immediately on first success', async () => {
    const fn = vi.fn().mockResolvedValue('success')

    const result = await withRetry(fn)

    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on TypeError and eventually succeeds', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Network error'))
      .mockResolvedValueOnce('recovered')

    const promise = withRetry(fn, { initialDelayMs: 10 })
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('recovered')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('throws after maxAttempts exhausted', async () => {
    const fn = vi.fn().mockRejectedValue(new TypeError('Network error'))

    const assertion = expect(withRetry(fn, { maxAttempts: 3, initialDelayMs: 10 })).rejects.toThrow('Network error')
    await vi.runAllTimersAsync()
    await assertion
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('does not retry on non-retryable Error', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('Bad request'))

    await expect(withRetry(fn, { initialDelayMs: 10 })).rejects.toThrow('Bad request')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it.each([400, 401, 404])('does not retry on non-retryable HTTP status %i', async (status) => {
    const nonRetryableError = new Error(`Status ${status}`) as Error & { statusCode: number }
    nonRetryableError.statusCode = status

    const fn = vi.fn().mockRejectedValue(nonRetryableError)

    await expect(withRetry(fn, { initialDelayMs: 10 })).rejects.toThrow(`Status ${status}`)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('respects custom retryableStatuses', async () => {
    const error = new Error('Forbidden') as Error & { statusCode: number }
    error.statusCode = 403

    const fn = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce('ok')

    const promise = withRetry(fn, { initialDelayMs: 10, retryableStatuses: [403] })
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('uses exponential backoff with multiplier', async () => {
    const fn = vi.fn().mockRejectedValue(new TypeError('Network error'))

    // Delays: 100ms, then 100 * 3 = 300ms. A flat or fixed-x2 delay retries earlier.
    const promise = withRetry(fn, { maxAttempts: 3, initialDelayMs: 100, multiplier: 3 })
    const assertion = expect(promise).rejects.toThrow('Network error')

    await vi.advanceTimersByTimeAsync(99)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fn).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(299)
    expect(fn).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(fn).toHaveBeenCalledTimes(3)

    await assertion
  })

  it('caps delay at maxDelayMs', async () => {
    const fn = vi.fn().mockRejectedValue(new TypeError('Network error'))

    const promise = withRetry(fn, {
      maxAttempts: 4,
      initialDelayMs: 1000,
      multiplier: 2,
      maxDelayMs: 1500,
    })
    const assertion = expect(promise).rejects.toThrow('Network error')

    // First attempt fails, wait 1000ms
    await vi.advanceTimersByTimeAsync(1000)
    // Second attempt fails, wait 2000 -> capped at 1500ms
    await vi.advanceTimersByTimeAsync(1500)
    // Third attempt fails, wait 3000 -> capped at 1500ms
    await vi.advanceTimersByTimeAsync(1500)

    await assertion
    expect(fn).toHaveBeenCalledTimes(4)
  })

  it('merges partial config with defaults', async () => {
    const fn = vi.fn().mockRejectedValue(new TypeError('Network error'))

    // Only maxAttempts is given; the default initial delay (500ms) still applies.
    const promise = withRetry(fn, { maxAttempts: 2 })
    const assertion = expect(promise).rejects.toThrow('Network error')

    await vi.advanceTimersByTimeAsync(499)
    expect(fn).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fn).toHaveBeenCalledTimes(2)

    await assertion
    await vi.advanceTimersByTimeAsync(10_000)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('retries on 408 status code', async () => {
    const error = new Error('Request timeout') as Error & { statusCode: number }
    error.statusCode = 408

    const fn = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce('ok')

    const promise = withRetry(fn, { initialDelayMs: 10 })
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('retries on 429 status code', async () => {
    const error = new Error('Too many requests') as Error & { statusCode: number }
    error.statusCode = 429

    const fn = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce('ok')

    const promise = withRetry(fn, { initialDelayMs: 10 })
    await vi.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('retries on 500, 502, 503, 504 status codes', async () => {
    for (const status of [500, 502, 503, 504]) {
      const error = new Error(`Status ${status}`) as Error & { statusCode: number }
      error.statusCode = status

      const fn = vi
        .fn()
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce('ok')

      const promise = withRetry(fn, { initialDelayMs: 10 })
    await vi.runAllTimersAsync()
    const result = await promise

      expect(result).toBe('ok')
      expect(fn).toHaveBeenCalledTimes(2)
    }
  })

  it('handles non-Error throwables', async () => {
    const fn = vi.fn().mockRejectedValue('string error')

    await expect(withRetry(fn, { initialDelayMs: 10 })).rejects.toBe('string error')
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
