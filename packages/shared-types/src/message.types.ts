export type MessageRole = 'user' | 'assistant' | 'system' | 'provider';
export type MessageDirection = 'inbound' | 'outbound';

export interface Message {
  id: string;
  conversation_id: string;
  role: MessageRole;
  direction: MessageDirection;
  content: string;
  raw_payload?: Record<string, any>;
  created_at: string;
}

export interface CreateMessageRequest {
  conversation_id: string;
  role: MessageRole;
  direction: MessageDirection;
  content: string;
  raw_payload?: Record<string, any>;
}

export interface WhatsAppInboundMessage {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        metadata: {
          display_phone_number: string;
          phone_number_id: string;
        };
        contacts?: Array<{
          profile: {
            name: string;
          };
          wa_id: string;
        }>;
        messages?: Array<{
          from: string;
          id: string;
          timestamp: string;
          text: {
            body: string;
          };
          type: string;
        }>;
      };
      field: string;
    }>;
  }>;
}
