// Reservation types
export interface Reservation {
  id: string;
  customer_id: string;
  provider_id: string;
  status: 'pending' | 'awaiting_payment' | 'payment_submitted' | 'payment_verifying' | 'confirmed' | 'cancelled' | 'expired';
  activity_date: string;
  amount_cents: number;
  currency: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  customer?: Customer; // Optional populated field
  payment?: Payment; // Optional populated field
}

export interface Customer {
  id: string;
  phone_e164: string;
  phone_hash_sha256: string;
  name?: string;
  created_at: string;
  updated_at: string;
}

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

export interface UpdateReservationDto {
  status?: 'pending' | 'awaiting_payment' | 'payment_submitted' | 'payment_verifying' | 'confirmed' | 'cancelled' | 'expired';
  activity_date?: string;
  amount_cents?: number;
  currency?: string;
  notes?: string;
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

// Enhanced types for detail view
export interface Conversation {
  id: string;
  customer_id: string;
  reservation_id?: string;
  provider_id?: string;
  last_message_at?: string;
  open: boolean;
  created_at: string;
  messages?: Message[];
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'provider';
  direction: 'inbound' | 'outbound';
  content: string;
  raw_payload?: any;
  created_at: string;
}

export interface ReservationStateTransition {
  id: string;
  reservation_id: string;
  from_status: string;
  to_status: string;
  actor_type?: 'system' | 'admin' | 'user' | 'provider';
  actor_id?: string;
  actor?: string; // Deprecated - mantener para compatibilidad
  reason?: string;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at?: string;
}

// Detailed reservation interface for full page view
export interface DetailedReservation extends Reservation {
  customer: Customer;
  payment?: Payment;
  conversations?: Conversation[];
  state_transitions?: ReservationStateTransition[];
  notes?: string;
}

// Real-time update types
export interface ReservationUpdate {
  type: 'status_change' | 'payment_update' | 'new_message' | 'state_transition';
  reservation_id: string;
  data: any;
  timestamp: string;
}

// Payment proof with reservation context for review queue
export interface PaymentProofWithReservation extends PaymentProof {
  payment: Payment;
  reservation: {
    id: string;
    customer_id: string;
    provider_id: string;
    status: string;
    amount_cents: number;
    currency: string;
    activity_date: string;
    customer?: Customer;
  };
}

// Payment review queue filters
export interface PaymentProofFilters {
  provider_id?: string;
  created_after?: string;
  created_before?: string;
  amount_min?: number;
  amount_max?: number;
  verification_status?: 'pending' | 'verified' | 'rejected';
}

// Bulk update operations
export interface BulkPaymentProofUpdate {
  proofId: string;
  status: 'verified' | 'rejected';
  reason?: string;
}

// Notification types for admin alerts
export interface AdminNotification {
  id: string;
  type: 'urgent_payment_review' | 'payment_deadline' | 'suspicious_activity';
  title: string;
  message: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  created_at: string;
  read: boolean;
  related_entity_type: 'reservation' | 'payment' | 'payment_proof';
  related_entity_id: string;
}