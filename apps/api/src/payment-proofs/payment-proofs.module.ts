import { Module } from '@nestjs/common';
import { PaymentProofsService } from './payment-proofs.service';
import { PaymentProofsController } from './payment-proofs.controller';
import { SharedModule } from '../shared/shared.module';
import { ReservationsModule } from '../reservations/reservations.module';

@Module({
  imports: [SharedModule, ReservationsModule],
  controllers: [PaymentProofsController],
  providers: [PaymentProofsService],
  exports: [PaymentProofsService],
})
export class PaymentProofsModule {}
