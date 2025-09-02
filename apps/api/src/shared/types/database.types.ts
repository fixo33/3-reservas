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
