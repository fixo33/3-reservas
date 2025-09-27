import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SessionWarning, ConcurrentSessionWarning } from '../session-warning'

describe('SessionWarning', () => {
  const defaultProps = {
    timeLeft: 300000, // 5 minutes in milliseconds
    onRenew: vi.fn().mockResolvedValue(true),
    onLogout: vi.fn(),
    isVisible: true,
    onClose: vi.fn()
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should render when visible', () => {
    render(<SessionWarning {...defaultProps} />)

    expect(screen.getByText('Session Expiring Soon')).toBeInTheDocument()
    expect(screen.getByText(/Your session will expire in/)).toBeInTheDocument()
    expect(screen.getByText('Extend Session')).toBeInTheDocument()
    expect(screen.getByText('Log Out')).toBeInTheDocument()
  })

  it('should not render when not visible', () => {
    render(<SessionWarning {...defaultProps} isVisible={false} />)

    expect(screen.queryByText('Session Expiring Soon')).not.toBeInTheDocument()
  })

  it('should display formatted countdown time', () => {
    render(<SessionWarning {...defaultProps} timeLeft={125000} />)

    // 125000ms = 2 minutes 5 seconds = "2:05"
    expect(screen.getByText(/2:05/)).toBeInTheDocument()
  })

  it('should update countdown every second', () => {
    render(<SessionWarning {...defaultProps} timeLeft={65000} />)

    // Initially shows 1:05
    expect(screen.getByText(/1:05/)).toBeInTheDocument()

    // Advance 1 second
    vi.advanceTimersByTime(1000)

    // Should now show 1:04
    expect(screen.getByText(/1:04/)).toBeInTheDocument()
  })

  it('should call onLogout when countdown reaches zero', () => {
    render(<SessionWarning {...defaultProps} timeLeft={2000} />)

    // Advance past the countdown
    vi.advanceTimersByTime(3000)

    expect(defaultProps.onLogout).toHaveBeenCalled()
  })

  it('should handle successful session renewal', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<SessionWarning {...defaultProps} />)

    const extendButton = screen.getByText('Extend Session')
    await user.click(extendButton)

    await waitFor(() => {
      expect(defaultProps.onRenew).toHaveBeenCalled()
      expect(defaultProps.onClose).toHaveBeenCalled()
    })
  })

  it('should handle failed session renewal', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const failingOnRenew = vi.fn().mockResolvedValue(false)

    render(<SessionWarning {...defaultProps} onRenew={failingOnRenew} />)

    const extendButton = screen.getByText('Extend Session')
    await user.click(extendButton)

    await waitFor(() => {
      expect(screen.getByText(/Failed to renew session/)).toBeInTheDocument()
    })

    expect(defaultProps.onClose).not.toHaveBeenCalled()
  })

  it('should handle renewal error', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const errorOnRenew = vi.fn().mockRejectedValue(new Error('Network error'))

    render(<SessionWarning {...defaultProps} onRenew={errorOnRenew} />)

    const extendButton = screen.getByText('Extend Session')
    await user.click(extendButton)

    await waitFor(() => {
      expect(screen.getByText(/An error occurred while renewing/)).toBeInTheDocument()
    })
  })

  it('should show loading state during renewal', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const slowOnRenew = vi.fn(() => new Promise(resolve => setTimeout(() => resolve(true), 1000)))

    render(<SessionWarning {...defaultProps} onRenew={slowOnRenew} />)

    const extendButton = screen.getByText('Extend Session')
    await user.click(extendButton)

    expect(screen.getByText('Extending...')).toBeInTheDocument()
    expect(extendButton).toBeDisabled()
  })

  it('should call onLogout when logout button is clicked', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<SessionWarning {...defaultProps} />)

    const logoutButton = screen.getByText('Log Out')
    await user.click(logoutButton)

    expect(defaultProps.onLogout).toHaveBeenCalled()
  })

  it('should disable buttons during renewal', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const slowOnRenew = vi.fn(() => new Promise(resolve => setTimeout(() => resolve(true), 1000)))

    render(<SessionWarning {...defaultProps} onRenew={slowOnRenew} />)

    const extendButton = screen.getByText('Extend Session')
    const logoutButton = screen.getByText('Log Out')

    await user.click(extendButton)

    expect(extendButton).toBeDisabled()
    expect(logoutButton).toBeDisabled()
  })
})

describe('ConcurrentSessionWarning', () => {
  const defaultProps = {
    sessionCount: 3,
    onTerminateOthers: vi.fn(),
    onContinue: vi.fn(),
    isVisible: true
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render when visible', () => {
    render(<ConcurrentSessionWarning {...defaultProps} />)

    expect(screen.getByText('Multiple Sessions Detected')).toBeInTheDocument()
    expect(screen.getByText(/You have 3 active sessions/)).toBeInTheDocument()
    expect(screen.getByText('Terminate Other Sessions')).toBeInTheDocument()
    expect(screen.getByText('Continue')).toBeInTheDocument()
  })

  it('should not render when not visible', () => {
    render(<ConcurrentSessionWarning {...defaultProps} isVisible={false} />)

    expect(screen.queryByText('Multiple Sessions Detected')).not.toBeInTheDocument()
  })

  it('should display correct session count', () => {
    render(<ConcurrentSessionWarning {...defaultProps} sessionCount={5} />)

    expect(screen.getByText(/You have 5 active sessions/)).toBeInTheDocument()
  })

  it('should call onTerminateOthers when terminate button is clicked', async () => {
    const user = userEvent.setup()
    render(<ConcurrentSessionWarning {...defaultProps} />)

    const terminateButton = screen.getByText('Terminate Other Sessions')
    await user.click(terminateButton)

    expect(defaultProps.onTerminateOthers).toHaveBeenCalled()
  })

  it('should call onContinue when continue button is clicked', async () => {
    const user = userEvent.setup()
    render(<ConcurrentSessionWarning {...defaultProps} />)

    const continueButton = screen.getByText('Continue')
    await user.click(continueButton)

    expect(defaultProps.onContinue).toHaveBeenCalled()
  })

  it('should have correct button styling', () => {
    render(<ConcurrentSessionWarning {...defaultProps} />)

    const terminateButton = screen.getByText('Terminate Other Sessions')
    const continueButton = screen.getByText('Continue')

    // Check that terminate button has destructive variant (red styling)
    expect(terminateButton).toHaveClass('bg-destructive')

    // Check that continue button has outline variant
    expect(continueButton).toHaveClass('border-input')
  })

  it('should show security explanation', () => {
    render(<ConcurrentSessionWarning {...defaultProps} />)

    expect(screen.getByText(/For security reasons, we recommend terminating/)).toBeInTheDocument()
    expect(screen.getByText(/This helps protect your account/)).toBeInTheDocument()
  })
})