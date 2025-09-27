import { supabase } from '@/lib/supabase'

// Session timeout configuration
const SESSION_WARNING_TIME = 5 * 60 * 1000 // 5 minutes before expiry
const SESSION_IDLE_TIMEOUT = 30 * 60 * 1000 // 30 minutes of inactivity
const SESSION_MAX_DURATION = 8 * 60 * 60 * 1000 // 8 hours maximum session

interface SessionInfo {
  userId: string
  sessionId: string
  startTime: number
  lastActivity: number
  expiresAt: number
  userAgent: string
  ipAddress?: string
}

interface SessionWarningCallback {
  onWarning: (timeLeft: number) => void
  onExpired: () => void
  onRenewed: () => void
}

export class SessionManager {
  private sessions: Map<string, SessionInfo> = new Map()
  private warningTimer: NodeJS.Timeout | null = null
  private activityTimer: NodeJS.Timeout | null = null
  private callbacks: SessionWarningCallback | null = null
  private currentSessionId: string | null = null

  /**
   * Initialize session management for current user
   */
  initialize(userId: string, sessionId: string, callbacks?: SessionWarningCallback) {
    this.currentSessionId = sessionId
    this.callbacks = callbacks || null

    const now = Date.now()
    const sessionInfo: SessionInfo = {
      userId,
      sessionId,
      startTime: now,
      lastActivity: now,
      expiresAt: now + SESSION_MAX_DURATION,
      userAgent: navigator.userAgent,
      ipAddress: undefined // Would be set by server in production
    }

    this.sessions.set(sessionId, sessionInfo)
    this.updateActivity()
    this.startSessionMonitoring()

    // Log session start
    this.logSessionEvent('session_started', sessionId, {
      userId,
      userAgent: sessionInfo.userAgent,
      severity: 'info'
    })
  }

  /**
   * Update user activity and extend session
   */
  updateActivity() {
    if (!this.currentSessionId) return

    const session = this.sessions.get(this.currentSessionId)
    if (!session) return

    const now = Date.now()
    session.lastActivity = now

    // Reset idle timeout
    this.resetActivityTimer()

    // Log activity (throttled to avoid spam)
    this.throttledActivityLog(session.sessionId, session.userId)
  }

  /**
   * Start monitoring session for timeouts and warnings
   */
  private startSessionMonitoring() {
    this.resetWarningTimer()
    this.resetActivityTimer()
  }

  /**
   * Reset warning timer for session expiry
   */
  private resetWarningTimer() {
    if (this.warningTimer) {
      clearTimeout(this.warningTimer)
    }

    if (!this.currentSessionId) return

    const session = this.sessions.get(this.currentSessionId)
    if (!session) return

    const timeUntilExpiry = session.expiresAt - Date.now()
    const timeUntilWarning = timeUntilExpiry - SESSION_WARNING_TIME

    if (timeUntilWarning > 0) {
      this.warningTimer = setTimeout(() => {
        this.showSessionWarning()
      }, timeUntilWarning)
    } else if (timeUntilExpiry > 0) {
      // Session is already in warning period
      this.showSessionWarning()
    } else {
      // Session expired
      this.handleSessionExpiry()
    }
  }

  /**
   * Reset activity timer for idle timeout
   */
  private resetActivityTimer() {
    if (this.activityTimer) {
      clearTimeout(this.activityTimer)
    }

    this.activityTimer = setTimeout(() => {
      this.handleIdleTimeout()
    }, SESSION_IDLE_TIMEOUT)
  }

  /**
   * Show session warning to user
   */
  private showSessionWarning() {
    if (!this.currentSessionId || !this.callbacks) return

    const session = this.sessions.get(this.currentSessionId)
    if (!session) return

    const timeLeft = Math.max(0, session.expiresAt - Date.now())

    if (timeLeft <= 0) {
      this.handleSessionExpiry()
      return
    }

    // Log warning
    this.logSessionEvent('session_warning_shown', session.sessionId, {
      userId: session.userId,
      timeLeft,
      severity: 'warning'
    })

    // Notify callback
    this.callbacks.onWarning(timeLeft)

    // Set timer for actual expiry
    setTimeout(() => {
      this.handleSessionExpiry()
    }, timeLeft)
  }

  /**
   * Handle session expiry
   */
  private handleSessionExpiry() {
    if (!this.currentSessionId) return

    const session = this.sessions.get(this.currentSessionId)
    if (session) {
      this.logSessionEvent('session_expired', session.sessionId, {
        userId: session.userId,
        duration: Date.now() - session.startTime,
        severity: 'warning'
      })
    }

    this.cleanup()

    if (this.callbacks) {
      this.callbacks.onExpired()
    }
  }

  /**
   * Handle idle timeout
   */
  private handleIdleTimeout() {
    if (!this.currentSessionId) return

    const session = this.sessions.get(this.currentSessionId)
    if (!session) return

    const timeSinceActivity = Date.now() - session.lastActivity

    if (timeSinceActivity >= SESSION_IDLE_TIMEOUT) {
      this.logSessionEvent('session_idle_timeout', session.sessionId, {
        userId: session.userId,
        idleDuration: timeSinceActivity,
        severity: 'info'
      })

      this.handleSessionExpiry()
    } else {
      // Reset timer for remaining time
      const remainingTime = SESSION_IDLE_TIMEOUT - timeSinceActivity
      this.activityTimer = setTimeout(() => {
        this.handleIdleTimeout()
      }, remainingTime)
    }
  }

  /**
   * Renew session (extend expiry time)
   */
  async renewSession(): Promise<boolean> {
    try {
      if (!this.currentSessionId) return false

      const session = this.sessions.get(this.currentSessionId)
      if (!session) return false

      // Refresh Supabase session
      const { data, error } = await supabase.auth.refreshSession()

      if (error || !data.session) {
        this.logSessionEvent('session_renewal_failed', session.sessionId, {
          userId: session.userId,
          error: error?.message,
          severity: 'error'
        })
        return false
      }

      // Extend session expiry
      const now = Date.now()
      session.expiresAt = now + SESSION_MAX_DURATION
      session.lastActivity = now

      this.logSessionEvent('session_renewed', session.sessionId, {
        userId: session.userId,
        newExpiry: session.expiresAt,
        severity: 'info'
      })

      // Restart monitoring with new expiry
      this.resetWarningTimer()
      this.resetActivityTimer()

      if (this.callbacks) {
        this.callbacks.onRenewed()
      }

      return true
    } catch (error) {
      console.error('Session renewal error:', error)
      return false
    }
  }

  /**
   * Get current session info
   */
  getCurrentSessionInfo(): SessionInfo | null {
    if (!this.currentSessionId) return null
    return this.sessions.get(this.currentSessionId) || null
  }

  /**
   * Check for concurrent sessions (simplified version)
   */
  async checkConcurrentSessions(userId: string): Promise<{
    hasMultipleSessions: boolean
    sessionCount: number
    otherSessions: string[]
  }> {
    // In a real implementation, this would check server-side session storage
    // For now, we'll simulate this functionality
    const userSessions = Array.from(this.sessions.values())
      .filter(session => session.userId === userId)

    const otherSessions = userSessions
      .filter(session => session.sessionId !== this.currentSessionId)
      .map(session => session.sessionId)

    return {
      hasMultipleSessions: userSessions.length > 1,
      sessionCount: userSessions.length,
      otherSessions
    }
  }

  /**
   * Terminate other sessions for security
   */
  async terminateOtherSessions(userId: string): Promise<void> {
    // Remove other sessions from local storage
    const sessionsToRemove = Array.from(this.sessions.entries())
      .filter(([sessionId, session]) =>
        session.userId === userId && sessionId !== this.currentSessionId
      )
      .map(([sessionId]) => sessionId)

    sessionsToRemove.forEach(sessionId => {
      this.sessions.delete(sessionId)
      this.logSessionEvent('session_terminated', sessionId, {
        userId,
        reason: 'security_cleanup',
        severity: 'info'
      })
    })

    // In production, would also invalidate on server-side
  }

  /**
   * Clean up session management
   */
  cleanup() {
    if (this.warningTimer) {
      clearTimeout(this.warningTimer)
      this.warningTimer = null
    }

    if (this.activityTimer) {
      clearTimeout(this.activityTimer)
      this.activityTimer = null
    }

    if (this.currentSessionId) {
      this.sessions.delete(this.currentSessionId)
      this.currentSessionId = null
    }

    this.callbacks = null
  }

  /**
   * Log session events for security monitoring
   */
  private logSessionEvent(event: string, sessionId: string, details: Record<string, unknown>) {
    const timestamp = new Date().toISOString()
    const logEntry = {
      timestamp,
      event,
      sessionId,
      details,
      severity: details.severity || 'info'
    }

    // In production, this should go to a security audit log
    console.log('[SESSION_AUDIT]', JSON.stringify(logEntry))
  }

  /**
   * Throttled activity logging to avoid spam
   */
  private lastActivityLog = 0
  private throttledActivityLog(sessionId: string, userId: string) {
    const now = Date.now()
    if (now - this.lastActivityLog > 60000) { // Log once per minute max
      this.lastActivityLog = now
      this.logSessionEvent('activity_recorded', sessionId, {
        userId,
        severity: 'debug'
      })
    }
  }
}

// Export singleton instance
export const sessionManager = new SessionManager()

// Activity monitoring setup
export function setupActivityMonitoring() {
  const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click']

  const updateActivity = () => {
    sessionManager.updateActivity()
  }

  events.forEach(event => {
    document.addEventListener(event, updateActivity, { passive: true })
  })

  // Return cleanup function
  return () => {
    events.forEach(event => {
      document.removeEventListener(event, updateActivity)
    })
  }
}