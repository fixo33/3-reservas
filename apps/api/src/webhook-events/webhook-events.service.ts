import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../shared/database/supabase.service';
import type {
  WebhookEvent,
  CreateWebhookEventDto,
} from '../shared/types/database.types';

@Injectable()
export class WebhookEventsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async createWebhookEvent(dto: CreateWebhookEventDto): Promise<WebhookEvent> {
    const supabase = this.supabaseService.client;

    try {
      const { data: newEvent, error: insertError } = await supabase
        .from('webhook_events')
        .insert({
          external_event_id: dto.external_event_id,
          source: dto.source,
          payload: dto.payload,
          processed: true, // Mark as processed immediately since we're handling it
        })
        .select()
        .single();

      if (insertError) {
        // Check if it's a duplicate key error (unique constraint violation)
        if (insertError.code === '23505') {
          throw new Error('DUPLICATE_EVENT');
        }
        throw new Error(`Error creating webhook event: ${insertError.message}`);
      }

      return newEvent;
    } catch (error) {
      if (error.message === 'DUPLICATE_EVENT') {
        throw error;
      }
      throw new Error(`Database error: ${error.message}`);
    }
  }
}
