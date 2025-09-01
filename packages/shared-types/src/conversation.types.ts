export interface Conversation {
  id: string;
  customer_id: string;
  reservation_id?: string;
  provider_id?: string;
  last_message_at?: string;
  open: boolean;
  created_at: string;
}

export interface CreateConversationRequest {
  customer_id: string;
  reservation_id?: string;
  provider_id?: string;
}

export interface UpdateConversationRequest {
  reservation_id?: string;
  provider_id?: string;
  open?: boolean;
  last_message_at?: string;
}
