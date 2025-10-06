import type { User } from '@supabase/supabase-js'
import type { UserRole } from '@reservas/shared-types'

// Valid roles that can be assigned
const VALID_ROLES: UserRole[] = ['admin', 'agent']

// Admin users - in production this should come from database
const ADMIN_EMAILS = [
  'admin@reservas.com',
  'owner@reservas.com',
  'fabson2033@gmail.com',
  // Add other admin emails as needed
]

/**
 * Security interface for role validation and audit logging
 */
interface RoleValidationResult {
  role: UserRole | null
  isValid: boolean
  source: 'user_metadata' | 'app_metadata' | 'email_whitelist' | 'none'
  auditLog: string
  error?: string
}

/**
 * Securely validate and assign user role with explicit validation and audit trail
 */
export function validateUserRole(user: User): RoleValidationResult {
  const userId = user.id
  const userEmail = user.email

  // Security validation: ensure user has required properties
  if (!userId || !userEmail) {
    return {
      role: null,
      isValid: false,
      source: 'none',
      auditLog: `Role validation failed: Missing required user properties (id: ${!!userId}, email: ${!!userEmail})`,
      error: 'Invalid user data'
    }
  }

  // Check user_metadata first (primary source)
  const userMetadataRole = user.user_metadata?.role as string
  if (userMetadataRole && VALID_ROLES.includes(userMetadataRole as UserRole)) {
    return {
      role: userMetadataRole as UserRole,
      isValid: true,
      source: 'user_metadata',
      auditLog: `Role assigned from user_metadata: ${userMetadataRole} for user ${userId} (${userEmail})`
    }
  }

  // Check app_metadata as backup (admin-controlled)
  const appMetadataRole = user.app_metadata?.role as string
  if (appMetadataRole && VALID_ROLES.includes(appMetadataRole as UserRole)) {
    return {
      role: appMetadataRole as UserRole,
      isValid: true,
      source: 'app_metadata',
      auditLog: `Role assigned from app_metadata: ${appMetadataRole} for user ${userId} (${userEmail})`
    }
  }

  // Check admin email whitelist
  if (ADMIN_EMAILS.includes(userEmail.toLowerCase())) {
    return {
      role: 'admin',
      isValid: true,
      source: 'email_whitelist',
      auditLog: `Admin role assigned via email whitelist for user ${userId} (${userEmail})`
    }
  }

  // No valid role found - this is a security issue
  return {
    role: null,
    isValid: false,
    source: 'none',
    auditLog: `SECURITY WARNING: No valid role found for user ${userId} (${userEmail}). user_metadata.role: ${userMetadataRole}, app_metadata.role: ${appMetadataRole}`,
    error: 'No valid role assignment found'
  }
}

/**
 * Validate if a role transition is allowed
 */
export function validateRoleTransition(fromRole: UserRole | null, toRole: UserRole, adminUserId?: string): {
  isAllowed: boolean
  reason: string
  auditLog: string
} {
  // Only admins can change roles
  if (!adminUserId) {
    return {
      isAllowed: false,
      reason: 'Role changes require admin authorization',
      auditLog: `Role change rejected: No admin authorization for transition from ${fromRole} to ${toRole}`
    }
  }

  // Validate target role
  if (!VALID_ROLES.includes(toRole)) {
    return {
      isAllowed: false,
      reason: `Invalid target role: ${toRole}`,
      auditLog: `Role change rejected: Invalid target role ${toRole} by admin ${adminUserId}`
    }
  }

  return {
    isAllowed: true,
    reason: 'Role transition approved',
    auditLog: `Role change approved: ${fromRole} → ${toRole} by admin ${adminUserId}`
  }
}

/**
 * Create audit log entry for role-related security events
 */
export function logRoleSecurityEvent(event: string, userId: string, details: Record<string, unknown>) {
  const timestamp = new Date().toISOString()
  const logEntry = {
    timestamp,
    event,
    userId,
    details,
    severity: details.severity || 'info'
  }

  // In production, this should go to a security audit log
  console.log('[ROLE_SECURITY_AUDIT]', JSON.stringify(logEntry))

  return logEntry
}

/**
 * Check if user has permission to access admin features
 */
export function hasAdminAccess(role: UserRole | null): boolean {
  return role === 'admin'
}

/**
 * Get default permissions for a role (fallback when role assignment fails)
 */
export function getMinimalPermissions() {
  // Return empty permissions array - no access granted by default
  return []
}