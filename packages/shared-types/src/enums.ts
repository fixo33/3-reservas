// Type ID as string (ULID)
export type ID = string;

// Reservation status enum
export type ReservationStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'payment_submitted'
  | 'payment_verifying'
  | 'confirmed'
  | 'cancelled'
  | 'expired';

// Payment status enum
export type PaymentStatus =
  | 'pending'
  | 'proof_received'
  | 'verifying'
  | 'confirmed'
  | 'rejected';

// Message role enum
export type MessageRole = 'user' | 'assistant' | 'system' | 'provider';

// Direction enum
export type Direction = 'inbound' | 'outbound';

// Memory kind enum
export type MemoryKind = 'memory' | 'summary';

// Payment proof status enum
export type PaymentProofStatus = 'pending' | 'verified' | 'rejected';

// Actor type enum
export type ActorType = 'system' | 'user' | 'provider';

// Currency enum
export type Currency = 'EUR' | 'USD';

// Webhook source enum
export type WebhookSource = 'whatsapp' | 'email' | 'api';