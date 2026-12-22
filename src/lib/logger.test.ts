import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import logger, { type LogContext } from './logger'

describe('logger', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>
  let consoleLogSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  describe('logger.error', () => {
    it('calls console.error with formatted output', () => {
      logger.error('Test error message')

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1)
      const output = consoleErrorSpy.mock.calls[0][0] as string
      expect(output).toContain('Test error message')
      expect(output).toContain('[ERROR]')
    })

    it('includes context in the output', () => {
      const context: LogContext = { component: 'TestComponent', action: 'testAction' }
      logger.error('Error with context', context)

      const output = consoleErrorSpy.mock.calls[0][0] as string
      expect(output).toContain('component')
      expect(output).toContain('TestComponent')
      expect(output).toContain('action')
      expect(output).toContain('testAction')
    })

    it('includes metadata in the output', () => {
      logger.error('Error with metadata', undefined, { userId: '123' })

      const output = consoleErrorSpy.mock.calls[0][0] as string
      expect(output).toContain('userId')
    })

    it('logs one line of JSON with no stack trace in production', async () => {
      vi.stubEnv('DEV', false)
      vi.stubEnv('PROD', true)
      vi.resetModules()
      const { logger: prodLogger } = await import('./logger')

      prodLogger.error('Checkout failed', { component: 'CartPage' })

      const output = consoleErrorSpy.mock.calls[0][0] as string
      const entry = JSON.parse(output)
      expect(entry).toEqual({
        timestamp: expect.any(String),
        level: 'error',
        message: 'Checkout failed',
        context: { component: 'CartPage' },
      })
      expect(output).not.toContain('Stack trace')
    })
  })

  describe('logger.warn', () => {
    it('calls console.warn with formatted output', () => {
      logger.warn('Test warning message')

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1)
      const output = consoleWarnSpy.mock.calls[0][0] as string
      expect(output).toContain('Test warning message')
      expect(output).toContain('[WARN]')
    })
  })

  describe('logger.info', () => {
    it('calls console.log with formatted output', () => {
      logger.info('Test info message')

      expect(consoleLogSpy).toHaveBeenCalledTimes(1)
      const output = consoleLogSpy.mock.calls[0][0] as string
      expect(output).toContain('Test info message')
      expect(output).toContain('[INFO]')
    })
  })

  describe('logger.child', () => {
    it('child.error calls logger.error with parent context', () => {
      const child = logger.child({ component: 'ChildComponent' })
      child.error('Child error')

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1)
      const output = consoleErrorSpy.mock.calls[0][0] as string
      expect(output).toContain('ChildComponent')
      expect(output).toContain('Child error')
    })
  })
})
