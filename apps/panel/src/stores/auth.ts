import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createClient } from '@/lib/supabase/client'
import type { User, Session } from '@supabase/supabase-js'
import type { UserProfile, UserRole, Permission } from '@reservas/shared-types'
import { ROLE_PERMISSIONS } from '@reservas/shared-types'
import { validateUserRole, logRoleSecurityEvent, getMinimalPermissions } from '@/lib/auth/role-validation'
import { sessionManager, setupActivityMonitoring } from '@/lib/auth/session-management'

// Helper function to create user profile from Supabase user with secure role validation
function createUserProfile(user: User): UserProfile | null {
  try {
    // Secure role validation with audit trail
    const roleValidation = validateUserRole(user)

    // Log the role validation result for security audit
    logRoleSecurityEvent('role_validation', user.id, {
      email: user.email,
      result: roleValidation,
      severity: roleValidation.isValid ? 'info' : 'warning'
    })

    // If role validation fails, return null to prevent access
    if (!roleValidation.isValid || !roleValidation.role) {
      console.error('Role validation failed:', roleValidation.auditLog)

      // Log security event for failed role validation
      logRoleSecurityEvent('role_validation_failed', user.id, {
        email: user.email,
        error: roleValidation.error,
        auditLog: roleValidation.auditLog,
        severity: 'error'
      })

      return null
    }

    return {
      id: user.id,
      email: user.email!,
      role: roleValidation.role,
      firstName: user.user_metadata?.first_name,
      lastName: user.user_metadata?.last_name,
      avatar: user.user_metadata?.avatar_url,
      createdAt: user.created_at,
      updatedAt: user.updated_at || user.created_at,
      lastLoginAt: user.last_sign_in_at || undefined,
    }
  } catch (error) {
    // Log unexpected errors in role creation
    logRoleSecurityEvent('role_creation_error', user.id, {
      email: user.email,
      error: error instanceof Error ? error.message : 'Unknown error',
      severity: 'error'
    })

    console.error('Error creating user profile:', error)
    return null
  }
}

interface AuthState {
  user: User | null
  userProfile: UserProfile | null
  session: Session | null
  loading: boolean
  permissions: Permission[]
  // Session management state
  sessionWarningVisible: boolean
  concurrentSessionWarningVisible: boolean
  sessionTimeLeft: number
  concurrentSessionCount: number
  // Core auth methods
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  initialize: () => Promise<void>
  hasPermission: (resource: string, action: Permission['action']) => boolean
  getUserRole: () => UserRole | null
  // Session management methods
  renewSession: () => Promise<boolean>
  hideSessionWarning: () => void
  hideConcurrentSessionWarning: () => void
  terminateOtherSessions: () => Promise<void>
  checkConcurrentSessions: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      userProfile: null,
      session: null,
      loading: true,
      permissions: [],
      // Session management state
      sessionWarningVisible: false,
      concurrentSessionWarningVisible: false,
      sessionTimeLeft: 0,
      concurrentSessionCount: 1,

      signIn: async (email: string, password: string) => {
        try {
          const supabase = createClient()
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          })

          if (error) {
            return { error: error.message }
          }

          // Secure role validation - createUserProfile now returns null if role validation fails
          const userProfile = createUserProfile(data.user)

          if (!userProfile) {
            // Role validation failed - sign out the user and return error
            await supabase.auth.signOut()

            logRoleSecurityEvent('signin_blocked_invalid_role', data.user.id, {
              email: data.user.email,
              severity: 'critical'
            })

            return { error: 'Access denied: Invalid role assignment. Please contact administrator.' }
          }

          // Get permissions for validated role
          const permissions = ROLE_PERMISSIONS[userProfile.role] || getMinimalPermissions()

          set({
            user: data.user,
            userProfile,
            session: data.session,
            permissions,
            loading: false
          })

          // Initialize session management
          sessionManager.initialize(userProfile.id, data.session?.access_token || '', {
            onWarning: (timeLeft) => {
              set({ sessionWarningVisible: true, sessionTimeLeft: timeLeft })
            },
            onExpired: () => {
              get().signOut()
            },
            onRenewed: () => {
              set({ sessionWarningVisible: false, sessionTimeLeft: 0 })
            }
          })

          // Setup activity monitoring
          if (typeof window !== 'undefined') {
            setupActivityMonitoring()
          }

          // Check for concurrent sessions
          setTimeout(() => {
            get().checkConcurrentSessions()
          }, 2000)

          // Log successful signin with role
          logRoleSecurityEvent('signin_success', data.user.id, {
            email: data.user.email,
            role: userProfile.role,
            severity: 'info'
          })

          return {}
        } catch (_error) {
          return { error: 'An unexpected error occurred' }
        }
      },

      signOut: async () => {
        // Cleanup session management
        sessionManager.cleanup()

        const supabase = createClient()
        await supabase.auth.signOut()
        set({
          user: null,
          userProfile: null,
          session: null,
          permissions: [],
          loading: false,
          // Reset session management state
          sessionWarningVisible: false,
          concurrentSessionWarningVisible: false,
          sessionTimeLeft: 0,
          concurrentSessionCount: 1,
        })
      },

      initialize: async () => {
        try {
          const supabase = createClient()
          const { data: { session } } = await supabase.auth.getSession()

          // Secure role validation during initialization
          const userProfile = session?.user ? createUserProfile(session.user) : null

          // If user exists but role validation failed, clear the session
          if (session?.user && !userProfile) {
            await supabase.auth.signOut()

            logRoleSecurityEvent('initialize_blocked_invalid_role', session.user.id, {
              email: session.user.email,
              severity: 'critical'
            })

            set({
              user: null,
              userProfile: null,
              session: null,
              permissions: getMinimalPermissions(),
              loading: false
            })
            return
          }

          const permissions = userProfile ? (ROLE_PERMISSIONS[userProfile.role] || getMinimalPermissions()) : []

          set({
            user: session?.user ?? null,
            userProfile,
            session,
            permissions,
            loading: false
          })

          // Listen for auth changes with secure role validation
          supabase.auth.onAuthStateChange(async (event: any, session: any) => {
            const userProfile = session?.user ? createUserProfile(session.user) : null

            // If user exists but role validation failed, sign them out
            if (session?.user && !userProfile) {
              await supabase.auth.signOut()

              logRoleSecurityEvent('auth_change_blocked_invalid_role', session.user.id, {
                email: session.user.email,
                event,
                severity: 'critical'
              })

              set({
                user: null,
                userProfile: null,
                session: null,
                permissions: getMinimalPermissions(),
                loading: false
              })
              return
            }

            const permissions = userProfile ? (ROLE_PERMISSIONS[userProfile.role] || getMinimalPermissions()) : []

            set({
              user: session?.user ?? null,
              userProfile,
              session,
              permissions,
              loading: false
            })
          })
        } catch (_error) {
          set({ loading: false })
        }
      },

      hasPermission: (resource: string, action: Permission['action']) => {
        const { permissions } = get()
        return permissions.some(
          (permission) => permission.resource === resource && permission.action === action
        )
      },

      getUserRole: () => {
        const { userProfile } = get()
        return userProfile?.role || null
      },

      // Session management methods
      renewSession: async () => {
        try {
          const success = await sessionManager.renewSession()
          if (success) {
            set({ sessionWarningVisible: false, sessionTimeLeft: 0 })
          }
          return success
        } catch (error) {
          console.error('Session renewal failed:', error)
          return false
        }
      },

      hideSessionWarning: () => {
        set({ sessionWarningVisible: false, sessionTimeLeft: 0 })
      },

      hideConcurrentSessionWarning: () => {
        set({ concurrentSessionWarningVisible: false })
      },

      terminateOtherSessions: async () => {
        const { userProfile } = get()
        if (userProfile) {
          await sessionManager.terminateOtherSessions(userProfile.id)
          set({ concurrentSessionWarningVisible: false, concurrentSessionCount: 1 })
        }
      },

      checkConcurrentSessions: async () => {
        const { userProfile } = get()
        if (userProfile) {
          const result = await sessionManager.checkConcurrentSessions(userProfile.id)
          if (result.hasMultipleSessions) {
            set({
              concurrentSessionWarningVisible: true,
              concurrentSessionCount: result.sessionCount
            })
          }
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        userProfile: state.userProfile,
        session: state.session,
        permissions: state.permissions
      }),
    }
  )
)