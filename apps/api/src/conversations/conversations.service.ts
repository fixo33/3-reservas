import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../shared/database/supabase.service';
import { createULID } from '../shared/utils/ulid.util';
import type {
  Conversation,
  CreateConversationDto,
} from '../shared/types/database.types';

@Injectable()
export class ConversationsService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async findOrCreateConversation(
    dto: CreateConversationDto,
  ): Promise<Conversation> {
    const supabase = this.supabaseService.client;

    // First, try to find an open conversation for this customer
    const { data: existingConversation, error: findError } = await supabase
      .from('conversations')
      .select('*')
      .eq('customer_id', dto.customer_id)
      .eq('open', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (findError && findError.code !== 'PGRST116') {
      // PGRST116 = not found, which is ok
      throw new Error(`Error finding conversation: ${findError.message}`);
    }

    if (existingConversation) {
      // Update last_message_at timestamp
      const { data: updatedConversation, error: updateError } = await supabase
        .from('conversations')
        .update({
          last_message_at: new Date().toISOString(),
        })
        .eq('id', existingConversation.id)
        .select()
        .single();

      if (updateError) {
        throw new Error(`Error updating conversation: ${updateError.message}`);
      }

      return updatedConversation;
    } else {
      // Create new conversation
      const conversationId = createULID();
      const { data: newConversation, error: insertError } = await supabase
        .from('conversations')
        .insert({
          id: conversationId,
          customer_id: dto.customer_id,
          reservation_id: dto.reservation_id,
          provider_id: dto.provider_id,
          last_message_at: new Date().toISOString(),
          open: true,
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(`Error creating conversation: ${insertError.message}`);
      }

      return newConversation;
    }
  }
}
