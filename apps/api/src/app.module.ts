import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseService } from './shared/database/supabase.service';
import { CustomersModule } from './customers/customers.module';
import { ConversationsModule } from './conversations/conversations.module';
import { WebhookEventsModule } from './webhook-events/webhook-events.module';
import { MessagesModule } from './messages/messages.module';

@Module({
  imports: [
    CustomersModule,
    ConversationsModule,
    WebhookEventsModule,
    MessagesModule,
  ],
  controllers: [AppController],
  providers: [AppService, SupabaseService],
})
export class AppModule {}
