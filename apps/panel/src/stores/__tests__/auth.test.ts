import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { mockUser, mockAgentUser, mockSession, createMockAuthError } from '@/test/auth-utils'

// Mock functions need to be declared at the top level
const mockSignInWithPassword = vi.fn()
const mockSignOut = vi.fn()
const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()

// Mock Supabase - moved to setup.ts for consistency

// Import after mocks are set up
const { useAuthStore } = await import('../auth')

describe('Auth Store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null,
      userProfile: null,
      session: null,
      loading: true,
      permissions: [],
    })
  })

  describe('signIn', () => {
    it('successfully signs in and updates state', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        const response = await result.current.signIn('test@example.com', 'password123')
        expect(response).toEqual({})
      })

      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      })

      expect(result.current.user).toEqual(mockUser)
      expect(result.current.session).toEqual(mockSession)
      expect(result.current.userProfile).toMatchObject({
        id: mockUser.id,
        email: mockUser.email,
        role: 'admin',
        firstName: 'Test',
        lastName: 'User',
      })
      expect(result.current.loading).toBe(false)
      expect(result.current.permissions).toHaveLength(5) // Admin permissions
    })

    it('returns error on authentication failure', async () => {
      const errorMessage = 'Invalid login credentials'
      mockSignInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: errorMessage },
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        const response = await result.current.signIn('test@example.com', 'wrongpassword')
        expect(response).toEqual({ error: errorMessage })
      })

      expect(result.current.user).toBeNull()
      expect(result.current.session).toBeNull()
      expect(result.current.userProfile).toBeNull()
      expect(result.current.permissions).toHaveLength(0)
    })

    it('handles unexpected errors', async () => {
      mockSignInWithPassword.mockRejectedValue(new Error('Network error'))

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        const response = await result.current.signIn('test@example.com', 'password123')
        expect(response).toEqual({ error: 'An unexpected error occurred' })
      })

      expect(result.current.user).toBeNull()
      expect(result.current.session).toBeNull()
    })

    it('creates correct user profile for agent role', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockAgentUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('agent@example.com', 'password123')
      })

      expect(result.current.userProfile?.role).toBe('agent')
      expect(result.current.permissions).toHaveLength(3) // Agent permissions
    })

    it('defaults to agent role when no role in metadata', async () => {
      const userWithoutRole = {
        ...mockUser,
        user_metadata: {
          first_name: 'Test',
          last_name: 'User',
        },
      }

      mockSignInWithPassword.mockResolvedValue({
        data: { user: userWithoutRole, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('test@example.com', 'password123')
      })

      expect(result.current.userProfile?.role).toBe('agent')
    })
  })

  describe('signOut', () => {
    it('clears state on sign out', async () => {
      // First sign in
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('test@example.com', 'password123')
      })

      expect(result.current.user).not.toBeNull()

      // Then sign out
      mockSignOut.mockResolvedValue({})

      await act(async () => {
        await result.current.signOut()
      })

      expect(mockSignOut).toHaveBeenCalled()
      expect(result.current.user).toBeNull()
      expect(result.current.userProfile).toBeNull()
      expect(result.current.session).toBeNull()
      expect(result.current.permissions).toHaveLength(0)
      expect(result.current.loading).toBe(false)
    })
  })

  describe('initialize', () => {
    it('initializes with existing session', async () => {
      mockGetSession.mockResolvedValue({
        data: { session: mockSession },
        error: null,
      })
      mockOnAuthStateChange.mockReturnValue(() => {})

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.initialize()
      })

      expect(mockGetSession).toHaveBeenCalled()
      expect(mockOnAuthStateChange).toHaveBeenCalled()
      expect(result.current.user).toEqual(mockUser)
      expect(result.current.session).toEqual(mockSession)
      expect(result.current.loading).toBe(false)
    })

    it('initializes with no session', async () => {
      mockGetSession.mockResolvedValue({
        data: { session: null },
        error: null,
      })
      mockOnAuthStateChange.mockReturnValue(() => {})

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.initialize()
      })

      expect(result.current.user).toBeNull()
      expect(result.current.userProfile).toBeNull()
      expect(result.current.session).toBeNull()
      expect(result.current.permissions).toHaveLength(0)
      expect(result.current.loading).toBe(false)
    })

    it('handles initialization errors', async () => {
      mockGetSession.mockRejectedValue(new Error('Initialization failed'))

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.initialize()
      })

      expect(result.current.loading).toBe(false)
      expect(result.current.user).toBeNull()
    })

    it('sets up auth state change listener', async () => {
      const mockUnsubscribe = vi.fn()
      mockGetSession.mockResolvedValue({ data: { session: null }, error: null })
      mockOnAuthStateChange.mockReturnValue(mockUnsubscribe)

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.initialize()
      })

      expect(mockOnAuthStateChange).toHaveBeenCalledWith(expect.any(Function))

      // Test the callback function
      const authStateChangeCallback = mockOnAuthStateChange.mock.calls[0][0]

      act(() => {
        authStateChangeCallback('SIGNED_IN', mockSession)
      })

      expect(result.current.user).toEqual(mockUser)
      expect(result.current.session).toEqual(mockSession)
    })
  })

  describe('hasPermission', () => {
    it('returns true when user has permission', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('test@example.com', 'password123')
      })

      const hasPermission = result.current.hasPermission('reservations', 'create')
      expect(hasPermission).toBe(true)
    })

    it('returns false when user lacks permission', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockAgentUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('agent@example.com', 'password123')
      })

      const hasPermission = result.current.hasPermission('users', 'read')
      expect(hasPermission).toBe(false)
    })

    it('returns false when not authenticated', () => {
      const { result } = renderHook(() => useAuthStore())

      const hasPermission = result.current.hasPermission('reservations', 'read')
      expect(hasPermission).toBe(false)
    })
  })

  describe('getUserRole', () => {
    it('returns user role when authenticated', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('test@example.com', 'password123')
      })

      expect(result.current.getUserRole()).toBe('admin')
    })

    it('returns null when not authenticated', () => {
      const { result } = renderHook(() => useAuthStore())

      expect(result.current.getUserRole()).toBeNull()
    })
  })

  describe('persistence', () => {
    it('persists auth state to localStorage', async () => {
      mockSignInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null,
      })

      const { result } = renderHook(() => useAuthStore())

      await act(async () => {
        await result.current.signIn('test@example.com', 'password123')
      })

      // Check if localStorage contains the auth state
      const storedState = localStorage.getItem('auth-storage')
      expect(storedState).toBeTruthy()

      if (storedState) {
        const parsedState = JSON.parse(storedState)
        expect(parsedState.state.user).toEqual(mockUser)
        expect(parsedState.state.session).toEqual(mockSession)
      }
    })
  })
})