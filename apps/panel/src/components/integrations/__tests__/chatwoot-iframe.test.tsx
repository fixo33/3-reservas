import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ChatwootIframe, useChatwootCommunication } from '../chatwoot-iframe'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the configuration module
vi.mock('@/lib/config/chatwoot', () => ({
  getChatwootConfig: vi.fn(() => ({
    baseUrl: 'https://test-chatwoot.example.com',
    accountId: 'test-account',
    enablePostMessage: true,
    allowedOrigins: ['https://test-chatwoot.example.com']
  }))
}))

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn()
}))

describe('ChatwootIframe', () => {
  const defaultProps = {
    url: 'https://test-chatwoot.example.com/app/accounts/123',
    title: 'Test Chatwoot'
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders iframe with correct props', () => {
    render(<ChatwootIframe {...defaultProps} />)

    const iframe = screen.getByTitle('Test Chatwoot')
    expect(iframe).toBeInTheDocument()
    expect(iframe).toHaveAttribute('src', defaultProps.url)
    expect(iframe).toHaveAttribute('sandbox', expect.stringContaining('allow-same-origin'))
  })

  it('shows loading skeleton initially', () => {
    render(<ChatwootIframe {...defaultProps} />)

    // Check for skeleton content
    expect(screen.getByTestId('iframe-skeleton') || screen.getByText(/cargando/i)).toBeTruthy()
  })

  it('calls onLoad when iframe loads', async () => {
    const onLoad = vi.fn()
    render(<ChatwootIframe {...defaultProps} onLoad={onLoad} />)

    const iframe = screen.getByTitle('Test Chatwoot')
    fireEvent.load(iframe)

    await waitFor(() => {
      expect(onLoad).toHaveBeenCalledTimes(1)
    })
  })

  it('calls onError when iframe fails to load', async () => {
    const onError = vi.fn()
    render(<ChatwootIframe {...defaultProps} onError={onError} />)

    const iframe = screen.getByTitle('Test Chatwoot')
    fireEvent.error(iframe)

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(expect.any(Error))
    })
  })

  it('shows error fallback when loading fails', async () => {
    render(<ChatwootIframe {...defaultProps} />)

    const iframe = screen.getByTitle('Test Chatwoot')
    fireEvent.error(iframe)

    await waitFor(() => {
      expect(screen.getByText(/error al cargar chatwoot/i)).toBeInTheDocument()
    })
  })

  it('provides retry functionality', async () => {
    render(<ChatwootIframe {...defaultProps} />)

    const iframe = screen.getByTitle('Test Chatwoot')
    fireEvent.error(iframe)

    await waitFor(() => {
      const retryButton = screen.getByText(/reintentar/i)
      expect(retryButton).toBeInTheDocument()
      fireEvent.click(retryButton)
    })

    // Should reload the iframe
    expect(iframe).toHaveAttribute('src', defaultProps.url)
  })

  it('applies custom className', () => {
    const customClass = 'custom-iframe-class'
    render(<ChatwootIframe {...defaultProps} className={customClass} />)

    const container = screen.getByTitle('Test Chatwoot').closest('div')
    expect(container).toHaveClass(customClass)
  })

  it('sets custom dimensions', () => {
    render(
      <ChatwootIframe
        {...defaultProps}
        width="800px"
        height="600px"
      />
    )

    const iframe = screen.getByTitle('Test Chatwoot')
    expect(iframe).toHaveAttribute('width', '800px')
    expect(iframe).toHaveAttribute('height', '600px')
  })

  it('configures sandbox permissions correctly', () => {
    const customSandbox = ['allow-scripts', 'allow-forms']
    render(
      <ChatwootIframe
        {...defaultProps}
        sandbox={customSandbox}
      />
    )

    const iframe = screen.getByTitle('Test Chatwoot')
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-forms')
  })

  it('handles timeout scenarios', async () => {
    vi.useFakeTimers()
    const onError = vi.fn()

    render(<ChatwootIframe {...defaultProps} onError={onError} />)

    // Fast-forward time to trigger timeout
    vi.advanceTimersByTime(35000)

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Timeout')
        })
      )
    })

    vi.useRealTimers()
  })
})

describe('useChatwootCommunication', () => {
  const TestComponent = ({ config }: { config: any }) => {
    const { messages, sendMessage, lastMessage } = useChatwootCommunication(config)

    return (
      <div>
        <div data-testid="message-count">{messages.length}</div>
        <div data-testid="last-message">
          {lastMessage ? JSON.stringify(lastMessage.data) : 'none'}
        </div>
        <button onClick={() => sendMessage({ test: 'data' })}>
          Send Message
        </button>
      </div>
    )
  }

  beforeEach(() => {
    // Clear any existing event listeners
    window.removeEventListener('message', vi.fn())
  })

  it('receives and stores messages when enabled', async () => {
    const config = {
      baseUrl: 'https://test.com',
      enablePostMessage: true,
      allowedOrigins: ['https://test.com']
    }

    render(<TestComponent config={config} />)

    // Simulate a postMessage event
    const messageEvent = new MessageEvent('message', {
      data: { type: 'test', payload: 'hello' },
      origin: 'https://test.com'
    })

    fireEvent(window, messageEvent)

    await waitFor(() => {
      expect(screen.getByTestId('message-count')).toHaveTextContent('1')
      expect(screen.getByTestId('last-message')).toHaveTextContent('{"type":"test","payload":"hello"}')
    })
  })

  it('ignores messages when postMessage is disabled', async () => {
    const config = {
      baseUrl: 'https://test.com',
      enablePostMessage: false,
      allowedOrigins: ['https://test.com']
    }

    render(<TestComponent config={config} />)

    const messageEvent = new MessageEvent('message', {
      data: { type: 'test' },
      origin: 'https://test.com'
    })

    fireEvent(window, messageEvent)

    await waitFor(() => {
      expect(screen.getByTestId('message-count')).toHaveTextContent('0')
    })
  })

  it('filters messages from unauthorized origins', async () => {
    const config = {
      baseUrl: 'https://test.com',
      enablePostMessage: true,
      allowedOrigins: ['https://authorized.com']
    }

    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    render(<TestComponent config={config} />)

    const messageEvent = new MessageEvent('message', {
      data: { type: 'test' },
      origin: 'https://unauthorized.com'
    })

    fireEvent(window, messageEvent)

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith(
        'Rejected message from unauthorized origin:',
        'https://unauthorized.com'
      )
      expect(screen.getByTestId('message-count')).toHaveTextContent('0')
    })

    consoleSpy.mockRestore()
  })

  it('limits stored messages to last 10', async () => {
    const config = {
      baseUrl: 'https://test.com',
      enablePostMessage: true,
      allowedOrigins: ['https://test.com']
    }

    render(<TestComponent config={config} />)

    // Send 15 messages
    for (let i = 0; i < 15; i++) {
      const messageEvent = new MessageEvent('message', {
        data: { id: i },
        origin: 'https://test.com'
      })
      fireEvent(window, messageEvent)
    }

    await waitFor(() => {
      expect(screen.getByTestId('message-count')).toHaveTextContent('10')
    })
  })
})