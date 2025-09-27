import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import type { User, Session } from '@supabase/supabase-js'
import type { UserProfile, UserRole, Permission } from '@reservas/shared-types'
import { ROLE_PERMISSIONS } from '@reservas/shared-types'

// Helper function to create user profile from Supabase user
function createUserProfile(user: User): UserProfile {
  // For now, we'll default to 'agent' role if not specified in user metadata
  // In production, this should come from user metadata or a separate profiles table
  const role = (user.user_metadata?.role as UserRole) || 'agent'

  return {
    id: user.id,
    email: user.email!,
    role,
    firstName: user.user_metadata?.first_name,
    lastName: user.user_metadata?.last_name,
    avatar: user.user_metadata?.avatar_url,
    createdAt: user.created_at,
    updatedAt: user.updated_at || user.created_at,
    lastLoginAt: user.last_sign_in_at || undefined,
  }
}

interface AuthState {
  user: User | null
  userProfile: UserProfile | null
  session: Session | null
  loading: boolean
  permissions: Permission[]
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  initialize: () => Promise<void>
  hasPermission: (resource: string, action: Permission['action']) => boolean
  getUserRole: () => UserRole | null
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      userProfile: null,
      session: null,
      loading: true,
      permissions: [],

      signIn: async (email: string, password: string) => {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          })

          if (error) {
            return { error: error.message }
          }

          const userProfile = createUserProfile(data.user)
          const permissions = ROLE_PERMISSIONS[userProfile.role]

          set({
            user: data.user,
            userProfile,
            session: data.session,
            permissions,
            loading: false
          })

          return {}
        } catch (_error) {
          return { error: 'An unexpected error occurred' }
        }
      },

      signOut: async () => {
        await supabase.auth.signOut()
        set({
          user: null,
          userProfile: null,
          session: null,
          permissions: [],
          loading: false
        })
      },

      initialize: async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession()

          const userProfile = session?.user ? createUserProfile(session.user) : null
          const permissions = userProfile ? ROLE_PERMISSIONS[userProfile.role] : []

          set({
            user: session?.user ?? null,
            userProfile,
            session,
            permissions,
            loading: false
          })

          // Listen for auth changes
          supabase.auth.onAuthStateChange((_event, session) => {
            const userProfile = session?.user ? createUserProfile(session.user) : null
            const permissions = userProfile ? ROLE_PERMISSIONS[userProfile.role] : []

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