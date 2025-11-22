import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SharedModule } from './shared/shared.module';
import { AuthModule } from './auth/auth.module';
import { CustomersModule } from './customers/customers.module';
import { ConversationsModule } from './conversations/conversations.module';
import { WebhookEventsModule } from './webhook-events/webhook-events.module';
import { MessagesModule } from './messages/messages.module';
import { ReservationsModule } from './reservations/reservations.module';
import { PaymentProofsModule } from './payment-proofs/payment-proofs.module';
import { ProvidersModule } from './providers/providers.module';
import { ActivitiesModule } from './activities/activities.module';

@Module({
  imports: [
    // Rate limiting
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000, // 1 second
        limit: 3, // 3 requests per second
      },
      {
        name: 'medium',
        ttl: 10000, // 10 seconds
        limit: 20, // 20 requests per 10 seconds
      },
      {
        name: 'long',
        ttl: 60000, // 1 minute
        limit: 100, // 100 requests per minute
      },
    ]),
    SharedModule,
    AuthModule,
    CustomersModule,
    ConversationsModule,
    WebhookEventsModule,
    MessagesModule,
    ReservationsModule,
    PaymentProofsModule,
    ProvidersModule,
    ActivitiesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
