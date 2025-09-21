import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SharedModule } from './shared/shared.module';
import { CustomersModule } from './customers/customers.module';
import { ConversationsModule } from './conversations/conversations.module';
import { WebhookEventsModule } from './webhook-events/webhook-events.module';
import { MessagesModule } from './messages/messages.module';
import { ReservationsModule } from './reservations/reservations.module';
import { PaymentsModule } from './payments/payments.module';
import { ProvidersModule } from './providers/providers.module';
import { ActivitiesModule } from './activities/activities.module';

@Module({
  imports: [
    SharedModule,
    CustomersModule,
    ConversationsModule,
    WebhookEventsModule,
    MessagesModule,
    ReservationsModule,
    PaymentsModule,
    ProvidersModule,
    ActivitiesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
