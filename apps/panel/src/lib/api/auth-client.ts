import { createClient } from '@/lib/supabase'

/**
 * Get authentication headers for API requests
 * Retrieves the JWT token from the current Supabase session
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (typeof window === 'undefined') {
    return {}
  }

  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    
    return session?.access_token 
      ? { Authorization: `Bearer ${session.access_token}` } 
      : {}
  } catch (error) {
    console.error('Error getting auth token:', error)
    return {}
  }
}

/**
 * Get authentication token for API requests
 * Returns only the access token string or null
 */
export async function getAuthToken(): Promise<string | null> {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    return session?.access_token || null
  } catch (error) {
    console.error('Error getting auth token:', error)
    return null
  }
}
