import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '@/lib/supabase'
import type { User, Session } from '@supabase/supabase-js'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  initialize: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, _get) => ({
      user: null,
      session: null,
      loading: true,

      signIn: async (email: string, password: string) => {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          })

          if (error) {
            return { error: error.message }
          }

          set({
            user: data.user,
            session: data.session,
            loading: false
          })

          return {}
        } catch (_error) {
          return { error: 'An unexpected error occurred' }
        }
      },

      signOut: async () => {
        await supabase.auth.signOut()
        set({ user: null, session: null, loading: false })
      },

      initialize: async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession()

          set({
            user: session?.user ?? null,
            session,
            loading: false
          })

          // Listen for auth changes
          supabase.auth.onAuthStateChange((_event, session) => {
            set({
              user: session?.user ?? null,
              session,
              loading: false
            })
          })
        } catch (_error) {
          set({ loading: false })
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        session: state.session
      }),
    }
  )
)