// Customer types
export interface Customer {
  id: string;
  phone_e164: string;
  phone_hash_sha256: string;
  name?: string;
  created_at: string;
  updated_at: string;
}

export interface UpsertCustomerDto {
  phone_e164: string;
  phone_hash_sha256: string;
  correlation_id: string;
  name?: string;
}

// Conversation types
export interface Conversation {
  id: string;
  customer_id: string;
  reservation_id?: string;
  provider_id?: string;
  last_message_at?: string;
  open: boolean;
  created_at: string;
}

export interface CreateConversationDto {
  customer_id: string;
  correlation_id: string;
  reservation_id?: string;
  provider_id?: string;
}

// Message types
export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'provider';
  direction: 'inbound' | 'outbound';
  content: string;
  raw_payload?: any;
  created_at: string;
}

export interface CreateMessageDto {
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'provider';
  direction: 'inbound' | 'outbound';
  content: string;
  raw_payload?: any;
  correlation_id: string;
}

// Webhook Event types
export interface WebhookEvent {
  id: number;
  external_event_id: string;
  source: string;
  payload: any;
  processed: boolean;
  created_at: string;
}

export interface CreateWebhookEventDto {
  external_event_id: string;
  source: string;
  payload: any;
  correlation_id: string;
}

// Reservation types
export interface Reservation {
  id: string;
  customer_id: string;
  provider_id: string;
  status:
    | 'pending'
    | 'awaiting_payment'
    | 'payment_submitted'
    | 'payment_verifying'
    | 'confirmed'
    | 'cancelled'
    | 'expired';
  activity_date: string;
  amount_cents: number;
  currency: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  customer?: Customer; // Optional populated field
  payment?: Payment; // Optional populated field
}

export interface CreateReservationDto {
  customer_id: string;
  provider_id: string;
  activity_date: string;
  amount_cents: number;
  currency: string;
  notes?: string;
  correlation_id: string;
}

export interface UpdateReservationDto {
  status?:
    | 'pending'
    | 'awaiting_payment'
    | 'payment_submitted'
    | 'payment_verifying'
    | 'confirmed'
    | 'cancelled'
    | 'expired';
  activity_date?: string;
  amount_cents?: number;
  currency?: string;
  notes?: string;
  correlation_id: string;
}

// Payment types
export interface Payment {
  id: string;
  reservation_id: string;
  amount_cents: number;
  currency: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  external_reference?: string;
  payment_method?: string;
  created_at: string;
  updated_at: string;
  proofs?: PaymentProof[]; // Optional populated field
}

export interface CreatePaymentDto {
  reservation_id: string;
  amount_cents: number;
  currency: string;
  external_reference?: string;
  payment_method?: string;
  correlation_id: string;
}

// Payment Proof types
export interface PaymentProof {
  id: string;
  payment_id: string;
  storage_path: string;
  sha256: string;
  ocr_text?: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  verification_reason?: string;
  verified_by?: string;
  verified_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePaymentProofDto {
  payment_id: string;
  storage_path: string;
  sha256: string;
  ocr_text?: string;
  correlation_id: string;
}

export interface UpdatePaymentProofDto {
  verification_status: 'verified' | 'rejected';
  verification_reason?: string;
  verified_by: string;
  correlation_id: string;
}

// Reservation State Transition types for audit trail
export interface ReservationStateTransition {
  id: string;
  reservation_id: string;
  from_status: string;
  to_status: string;
  actor: string;
  reason?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface CreateReservationStateTransitionDto {
  reservation_id: string;
  from_status: string;
  to_status: string;
  actor: string;
  reason?: string;
  metadata?: Record<string, any>;
  correlation_id: string;
}

// API Pagination and Filter types
export interface PaginationParams {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface ReservationFilters {
  status?: string[];
  provider_id?: string;
  customer_search?: string; // For searching by phone hash
  date_from?: string;
  date_to?: string;
  payment_status?: string[];
}

export interface SortParams {
  field: 'created_at' | 'activity_date' | 'amount_cents' | 'status';
  direction: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
    nextCursor?: string;
    prevCursor?: string;
  };
}
