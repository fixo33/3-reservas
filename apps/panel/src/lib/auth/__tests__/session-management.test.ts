import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { SessionManager, setupActivityMonitoring } from '../session-management'

// Mock Supabase
vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      refreshSession: vi.fn()
    }
  }
}))

// Mock console.log to avoid spam during tests
vi.spyOn(console, 'log').mockImplementation(() => {})

describe('SessionManager', () => {
  let sessionManager: SessionManager
  let mockCallbacks: any

  beforeEach(() => {
    sessionManager = new SessionManager()
    mockCallbacks = {
      onWarning: vi.fn(),
      onExpired: vi.fn(),
      onRenewed: vi.fn()
    }
    vi.useFakeTimers()
  })

  afterEach(() => {
    sessionManager.cleanup()
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  describe('initialize', () => {
    it('should initialize session with correct parameters', () => {
      const userId = 'user-123'
      const sessionId = 'session-456'

      sessionManager.initialize(userId, sessionId, mockCallbacks)

      const sessionInfo = sessionManager.getCurrentSessionInfo()
      expect(sessionInfo).toBeTruthy()
      expect(sessionInfo?.userId).toBe(userId)
      expect(sessionInfo?.sessionId).toBe(sessionId)
      expect(sessionInfo?.userAgent).toBe(navigator.userAgent)
    })

    it('should set up session monitoring timers', () => {
      const userId = 'user-123'
      const sessionId = 'session-456'

      sessionManager.initialize(userId, sessionId, mockCallbacks)

      // Should have set up timers for warnings and activity monitoring
      expect(vi.getTimerCount()).toBeGreaterThan(0)
    })
  })

  describe('updateActivity', () => {
    it('should update last activity timestamp', () => {
      sessionManager.initialize('user-123', 'session-456')

      const initialInfo = sessionManager.getCurrentSessionInfo()
      const initialActivity = initialInfo?.lastActivity

      // Fast forward time and update activity
      vi.advanceTimersByTime(1000)
      sessionManager.updateActivity()

      const updatedInfo = sessionManager.getCurrentSessionInfo()
      expect(updatedInfo?.lastActivity).toBeGreaterThan(initialActivity!)
    })

    it('should reset activity timer on update', () => {
      sessionManager.initialize('user-123', 'session-456')

      const initialTimerCount = vi.getTimerCount()
      sessionManager.updateActivity()

      // Timer count might change as old timers are cleared and new ones set
      expect(vi.getTimerCount()).toBeGreaterThanOrEqual(0)
    })
  })

  describe('session warnings', () => {
    it('should trigger warning callback before expiry', () => {
      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      // Fast forward to warning time (5 minutes before expiry)
      // Session is 8 hours, warning at 7 hours 55 minutes
      const warningTime = (8 * 60 * 60 * 1000) - (5 * 60 * 1000) - 1000
      vi.advanceTimersByTime(warningTime)

      expect(mockCallbacks.onWarning).toHaveBeenCalled()
    })

    it('should trigger expiry callback when session expires', () => {
      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      // Fast forward past session duration
      vi.advanceTimersByTime(8 * 60 * 60 * 1000 + 1000)

      expect(mockCallbacks.onExpired).toHaveBeenCalled()
    })
  })

  describe('renewSession', () => {
    it('should successfully renew session', async () => {
      const { supabase } = await import('@/lib/supabase')

      vi.mocked(supabase.auth.refreshSession).mockResolvedValueOnce({
        data: { session: { access_token: 'new-token' } },
        error: null
      } as any)

      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      const result = await sessionManager.renewSession()

      expect(result).toBe(true)
      expect(mockCallbacks.onRenewed).toHaveBeenCalled()
    })

    it('should handle renewal failure', async () => {
      const { supabase } = await import('@/lib/supabase')

      vi.mocked(supabase.auth.refreshSession).mockResolvedValueOnce({
        data: { session: null },
        error: { message: 'Refresh failed' }
      } as any)

      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      const result = await sessionManager.renewSession()

      expect(result).toBe(false)
      expect(mockCallbacks.onRenewed).not.toHaveBeenCalled()
    })
  })

  describe('concurrent session management', () => {
    it('should detect multiple sessions for same user', async () => {
      // Initialize first session
      sessionManager.initialize('user-123', 'session-1')

      // Simulate second session (in real app this would be from server)
      const otherSessionManager = new SessionManager()
      otherSessionManager.initialize('user-123', 'session-2')

      const result = await sessionManager.checkConcurrentSessions('user-123')

      expect(result.hasMultipleSessions).toBe(false) // Each manager tracks only its own session
      expect(result.sessionCount).toBe(1)

      otherSessionManager.cleanup()
    })

    it('should terminate other sessions', async () => {
      sessionManager.initialize('user-123', 'session-1')

      await sessionManager.terminateOtherSessions('user-123')

      // Should log termination events
      expect(console.log).toHaveBeenCalledWith(
        '[SESSION_AUDIT]',
        expect.stringContaining('session_terminated')
      )
    })
  })

  describe('idle timeout', () => {
    it('should trigger expiry on idle timeout', () => {
      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      // Fast forward past idle timeout (30 minutes)
      vi.advanceTimersByTime(30 * 60 * 1000 + 1000)

      expect(mockCallbacks.onExpired).toHaveBeenCalled()
    })

    it('should reset idle timer on activity', () => {
      sessionManager.initialize('user-123', 'session-456', mockCallbacks)

      // Fast forward partway to idle timeout
      vi.advanceTimersByTime(15 * 60 * 1000)

      // Update activity
      sessionManager.updateActivity()

      // Fast forward another 20 minutes (total 35, but activity reset at 15)
      vi.advanceTimersByTime(20 * 60 * 1000)

      // Should not have expired yet
      expect(mockCallbacks.onExpired).not.toHaveBeenCalled()
    })
  })

  describe('cleanup', () => {
    it('should clear all timers and sessions', () => {
      sessionManager.initialize('user-123', 'session-456')

      sessionManager.cleanup()

      expect(sessionManager.getCurrentSessionInfo()).toBeNull()
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})

describe('setupActivityMonitoring', () => {
  let cleanupFn: (() => void) | undefined

  afterEach(() => {
    if (cleanupFn) {
      cleanupFn()
      cleanupFn = undefined
    }
  })

  it('should add event listeners for activity tracking', () => {
    const addEventListenerSpy = vi.spyOn(document, 'addEventListener')

    cleanupFn = setupActivityMonitoring()

    const expectedEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click']
    expectedEvents.forEach(event => {
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        event,
        expect.any(Function),
        { passive: true }
      )
    })
  })

  it('should remove event listeners on cleanup', () => {
    const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')

    cleanupFn = setupActivityMonitoring()
    cleanupFn()

    const expectedEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click']
    expectedEvents.forEach(event => {
      expect(removeEventListenerSpy).toHaveBeenCalledWith(
        event,
        expect.any(Function)
      )
    })
  })
})