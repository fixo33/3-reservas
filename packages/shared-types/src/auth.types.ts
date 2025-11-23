// Authentication and Authorization Types

export type UserRole = 'admin' | 'agent';

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  firstName?: string;
  lastName?: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface Permission {
  resource: string;
  action: 'create' | 'read' | 'update' | 'delete' | 'review';
}

export interface RolePermissions {
  role: UserRole;
  permissions: Permission[];
}

// Pre-defined role permissions
export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    // Full CRUD access to all resources
    { resource: 'reservations', action: 'create' },
    { resource: 'reservations', action: 'read' },
    { resource: 'reservations', action: 'update' },
    { resource: 'reservations', action: 'delete' },
    { resource: 'customers', action: 'create' },
    { resource: 'customers', action: 'read' },
    { resource: 'customers', action: 'update' },
    { resource: 'customers', action: 'delete' },
    { resource: 'users', action: 'create' },
    { resource: 'users', action: 'read' },
    { resource: 'users', action: 'update' },
    { resource: 'users', action: 'delete' },
    { resource: 'reports', action: 'read' },
    { resource: 'settings', action: 'read' },
    { resource: 'settings', action: 'update' },
    { resource: 'payments', action: 'read' },
    { resource: 'payments', action: 'review' },
    { resource: 'payments', action: 'update' },
  ],
  agent: [
    // Limited access for operational tasks
    { resource: 'reservations', action: 'read' },
    { resource: 'reservations', action: 'update' },
    { resource: 'customers', action: 'read' },
    { resource: 'customers', action: 'update' },
    { resource: 'reports', action: 'read' },
    { resource: 'payments', action: 'read' },
    { resource: 'payments', action: 'review' },
  ],
};

export interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  permissions: Permission[];
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: UserProfile;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  expiresAt: string;
}

// Type guards
export function isAdmin(user: UserProfile | null): user is UserProfile & { role: 'admin' } {
  return user?.role === 'admin';
}

export function isAgent(user: UserProfile | null): user is UserProfile & { role: 'agent' } {
  return user?.role === 'agent';
}

export function hasPermission(
  userPermissions: Permission[],
  resource: string,
  action: Permission['action']
): boolean {
  return userPermissions.some(
    (permission) => permission.resource === resource && permission.action === action
  );
}