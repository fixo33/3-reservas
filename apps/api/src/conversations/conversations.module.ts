import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { SupabaseService } from '../shared/database/supabase.service';

@Module({
  controllers: [ConversationsController],
  providers: [ConversationsService, SupabaseService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
