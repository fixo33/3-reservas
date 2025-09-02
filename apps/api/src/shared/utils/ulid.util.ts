import { ulid } from 'ulid';

/**
 * Generate a new ULID (Universally Unique Lexicographically Sortable Identifier)
 * ULIDs are sortable by creation time and URL-safe
 */
export function createULID(): string {
  return ulid();
}

/**
 * Generate a correlation ID with a prefix
 * Used for tracing requests across services
 */
export function createCorrelationId(): string {
  return `req_${ulid()}`;
}
