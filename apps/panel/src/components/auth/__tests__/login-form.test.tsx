import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginForm } from '../login-form'
import { renderWithAuth, mockAuthStoreInitial, createMockAuthError } from '@/test/auth-utils'

// Mock next/navigation
const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders login form correctly', () => {
    renderWithAuth(<LoginForm />)

    expect(screen.getByRole('heading', { name: /iniciar sesión/i })).toBeInTheDocument()
    expect(screen.getByText(/accede al panel de administración/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument()
  })

  it('has proper accessibility attributes', () => {
    renderWithAuth(<LoginForm />)

    const form = screen.getByLabelText(/formulario de inicio de sesión/i)
    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)

    expect(form).toBeInTheDocument()
    expect(emailInput).toHaveAttribute('type', 'email')
    expect(emailInput).toHaveAttribute('autoComplete', 'email')
    expect(passwordInput).toHaveAttribute('type', 'password')
    expect(passwordInput).toHaveAttribute('autoComplete', 'current-password')
  })

  it('validates email format', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    const emailInput = screen.getByLabelText(/email/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'invalid-email')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/email inválido/i)).toBeInTheDocument()
    })
  })

  it('validates password length', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, '123')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/la contraseña debe tener al menos 6 caracteres/i)).toBeInTheDocument()
    })
  })

  it('calls signIn with correct credentials on valid submission', async () => {
    const user = userEvent.setup()
    const mockSignIn = vi.fn().mockResolvedValue({})
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'password123')
    await user.click(submitButton)

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith('test@example.com', 'password123')
    })
  })

  it('redirects to dashboard on successful login', async () => {
    const user = userEvent.setup()
    const mockSignIn = vi.fn().mockResolvedValue({})
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'password123')
    await user.click(submitButton)

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/')
    })
  })

  it('displays error message on authentication failure', async () => {
    const user = userEvent.setup()
    const mockSignIn = vi.fn().mockResolvedValue({ error: 'Invalid credentials' })
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'wrongpassword')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument()
    })

    expect(mockPush).not.toHaveBeenCalled()
  })

  it('shows loading state during authentication', async () => {
    const user = userEvent.setup()
    let resolveSignIn: (value: any) => void
    const signInPromise = new Promise(resolve => {
      resolveSignIn = resolve
    })
    const mockSignIn = vi.fn().mockReturnValue(signInPromise)
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'password123')
    await user.click(submitButton)

    expect(screen.getByText(/iniciando sesión.../i)).toBeInTheDocument()
    expect(submitButton).toBeDisabled()

    resolveSignIn!({})

    await waitFor(() => {
      expect(screen.getByText(/iniciar sesión/i)).toBeInTheDocument()
      expect(submitButton).not.toBeDisabled()
    })
  })

  it('handles unexpected errors gracefully', async () => {
    const user = userEvent.setup()
    const mockSignIn = vi.fn().mockRejectedValue(new Error('Network error'))
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'password123')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText(/error inesperado al iniciar sesión/i)).toBeInTheDocument()
    })
  })

  it('supports keyboard navigation', async () => {
    const user = userEvent.setup()
    renderWithAuth(<LoginForm />)

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    // Tab through form elements
    await user.tab()
    expect(emailInput).toHaveFocus()

    await user.tab()
    expect(passwordInput).toHaveFocus()

    await user.tab()
    expect(submitButton).toHaveFocus()
  })

  it('clears error when user starts typing', async () => {
    const user = userEvent.setup()
    const mockSignIn = vi.fn().mockResolvedValue({ error: 'Invalid credentials' })
    const authState = {
      ...mockAuthStoreInitial,
      signIn: mockSignIn,
    }

    renderWithAuth(<LoginForm />, { authState })

    const emailInput = screen.getByLabelText(/email/i)
    const passwordInput = screen.getByLabelText(/contraseña/i)
    const submitButton = screen.getByRole('button', { name: /iniciar sesión/i })

    // Trigger error
    await user.type(emailInput, 'test@example.com')
    await user.type(passwordInput, 'wrongpassword')
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument()
    })

    // Clear error by submitting again
    await user.clear(passwordInput)
    await user.type(passwordInput, 'newpassword')

    mockSignIn.mockResolvedValueOnce({})
    await user.click(submitButton)

    await waitFor(() => {
      expect(screen.queryByText('Invalid credentials')).not.toBeInTheDocument()
    })
  })
})