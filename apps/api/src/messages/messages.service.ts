import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../shared/database/supabase.service';
import { createULID } from '../shared/utils/ulid.util';
import type { Message, CreateMessageDto } from '../shared/types/database.types';

@Injectable()
export class MessagesService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async createMessage(dto: CreateMessageDto): Promise<Message> {
    const supabase = this.supabaseService.client;

    try {
      const messageId = createULID();
      const { data: newMessage, error: insertError } = await supabase
        .from('messages')
        .insert({
          id: messageId,
          conversation_id: dto.conversation_id,
          role: dto.role,
          direction: dto.direction,
          content: dto.content,
          raw_payload: dto.raw_payload,
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(`Error creating message: ${insertError.message}`);
      }

      return newMessage;
    } catch (error) {
      throw new Error(`Database error: ${error.message}`);
    }
  }
}
