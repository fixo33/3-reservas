import { Module } from '@nestjs/common';
import { WebhookEventsController } from './webhook-events.controller';
import { WebhookEventsService } from './webhook-events.service';
import { SupabaseService } from '../shared/database/supabase.service';

@Module({
  controllers: [WebhookEventsController],
  providers: [WebhookEventsService, SupabaseService],
  exports: [WebhookEventsService],
})
export class WebhookEventsModule {}
