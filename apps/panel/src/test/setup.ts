import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock environment variables first
Object.defineProperty(process, 'env', {
  value: {
    NODE_ENV: 'test',
    NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
    NEXT_PUBLIC_CHATWOOT_URL: 'https://test-chatwoot.example.com',
    NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID: 'test-account',
    CHATWOOT_ACCESS_TOKEN: 'test-token',
    NEXT_PUBLIC_CHATWOOT_ENABLE_POSTMESSAGE: 'true',
    CHATWOOT_AUTH_METHOD: 'basic',
    CHATWOOT_TIMEOUT: '30000',
  },
})

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/test-path',
  useSearchParams: () => new URLSearchParams(),
}))

// Mock Supabase client
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
  })),
}))

// Mock shared types
vi.mock('@reservas/shared-types', () => ({
  ROLE_PERMISSIONS: {
    admin: [
      { resource: 'reservations', action: 'create' },
      { resource: 'reservations', action: 'read' },
      { resource: 'reservations', action: 'update' },
      { resource: 'reservations', action: 'delete' },
      { resource: 'customers', action: 'create' },
      { resource: 'customers', action: 'read' },
      { resource: 'customers', action: 'update' },
      { resource: 'customers', action: 'delete' },
      { resource: 'users', action: 'read' },
      { resource: 'reports', action: 'read' },
      { resource: 'settings', action: 'update' },
    ],
    agent: [
      { resource: 'reservations', action: 'create' },
      { resource: 'reservations', action: 'read' },
      { resource: 'reservations', action: 'update' },
      { resource: 'customers', action: 'read' },
      { resource: 'customers', action: 'update' },
    ],
  },
}))