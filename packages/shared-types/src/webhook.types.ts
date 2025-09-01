export interface WebhookEvent {
  id: number;
  external_event_id: string;
  source: string;
  payload: Record<string, any>;
  processed: boolean;
  created_at: string;
}

export interface CreateWebhookEventRequest {
  external_event_id: string;
  source: string;
  payload: Record<string, any>;
}
