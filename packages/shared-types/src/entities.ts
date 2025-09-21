import type {
  ID,
  ReservationStatus,
  PaymentStatus,
  PaymentProofStatus,
  MessageRole,
  Direction,
  MemoryKind,
  ActorType,
  Currency,
  WebhookSource
} from './enums';

// Core domain entities
export interface Provider {
  id: ID;
  name: string;
  contactEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  id: ID;
  providerId: ID;
  title: string;
  description?: string;
  basePriceCents: number;
  currency: Currency;
  capacity?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: ID;
  phoneE164: string;
  phoneHashSha256: string;
  name?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Reservation {
  id: ID;
  activityId: ID;
  providerId: ID;
  customerId: ID;
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  partySize: number;
  status: ReservationStatus;
  totalPriceCents: number;
  currency: Currency;
  expiresAt?: string; // ISO datetime string
  notes?: string;
  version: number;
  createdAt: string; // ISO datetime string
  updatedAt: string; // ISO datetime string
}

export interface ReservationStateTransition {
  id: number;
  reservationId: ID;
  fromStatus?: ReservationStatus;
  toStatus: ReservationStatus;
  actorType?: ActorType;
  actorId?: string;
  reason?: string;
  metadata?: Record<string, any>;
  createdAt: string; // ISO datetime string
}

export interface Payment {
  id: ID;
  reservationId: ID;
  amountCents: number;
  currency: Currency;
  status: PaymentStatus;
  externalReference?: string;
  version: number;
  createdAt: string; // ISO datetime string
  updatedAt: string; // ISO datetime string
}

export interface PaymentProof {
  id: ID;
  paymentId: ID;
  storagePath: string;
  sha256: string;
  phash?: string;
  expiresAt: string; // ISO datetime string
  ocrText?: string;
  status: PaymentProofStatus;
  createdAt: string; // ISO datetime string
}

// Conversation entities
export interface Conversation {
  id: ID;
  customerId: ID;
  reservationId?: ID;
  providerId?: ID;
  lastMessageAt?: string; // ISO datetime string
  open: boolean;
  createdAt: string; // ISO datetime string
}

export interface Message {
  id: ID;
  conversationId: ID;
  role: MessageRole;
  direction: Direction;
  content: string;
  rawPayload?: Record<string, any>;
  createdAt: string; // ISO datetime string
}

// Webhook and events
export interface WebhookEvent {
  id: number;
  externalEventId: string;
  source: WebhookSource;
  payload: Record<string, any>;
  processed: boolean;
  createdAt: string; // ISO datetime string
}

// Vector/RAG entities
export interface MemoryEmbedding {
  id: ID;
  conversationId: ID;
  kind: MemoryKind;
  embedding: number[];
  tokenCount?: number;
  metadata?: Record<string, any>;
  createdAt: string; // ISO datetime string
}

export interface IntentEmbedding {
  id: ID;
  label: string;
  embedding: number[];
  createdAt: string; // ISO datetime string
}

// Audit
export interface AuditLog {
  id: number;
  entityType: string;
  entityId: string;
  action: string;
  actorType?: ActorType;
  actorId?: string;
  diff?: Record<string, any>;
  createdAt: string; // ISO datetime string
}