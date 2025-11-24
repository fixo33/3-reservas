import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Query,
  ValidationPipe,
  Res,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentProofsService } from './payment-proofs.service';
import { CreatePaymentProofDto } from './dto/create-payment-proof.dto';
import { UpdatePaymentProofDto } from './dto/update-payment-proof.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('payment-proofs')
@ApiBearerAuth('JWT-auth')
@Controller('payment-proofs')
export class PaymentProofsController {
  constructor(private readonly paymentProofsService: PaymentProofsService) {}

  @Roles('admin', 'agent')
  @Post()
  create(@Body(ValidationPipe) createPaymentProofDto: CreatePaymentProofDto) {
    return this.paymentProofsService.create(createPaymentProofDto);
  }

  @Roles('admin', 'agent')
  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('reservationId') reservationId?: string,
    @Query('verificationStatus') verificationStatus?: string,
    @Query('providerId') providerId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.paymentProofsService.findAll({
      page: pageNum,
      limit: limitNum,
      reservationId,
      verificationStatus,
      providerId,
    });
  }

  @Roles('admin', 'agent')
  @Get('statistics')
  getStatistics() {
    return this.paymentProofsService.getStatistics();
  }

  @Roles('admin', 'agent')
  @Get('recent')
  getRecentProofs(@Query('limit') limit?: string) {
    const limitNum = limit ? parseInt(limit, 10) : 20;
    return this.paymentProofsService.getRecentProofs(limitNum);
  }

  @Roles('admin', 'agent')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentProofsService.findOne(id);
  }

  // Public endpoint to fetch / redirect to the stored image for a payment proof
  @Get(':id/image')
  async getImage(@Param('id') id: string, @Res() res: Response) {
    const result = await this.paymentProofsService.getImagePublicUrl(id);
    if (!result.success || !result.publicUrl) {
      throw new NotFoundException(`Image for payment proof ${id} not found`);
    }
    return res.redirect(result.publicUrl);
  }

  @Roles('admin', 'agent')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updatePaymentProofDto: UpdatePaymentProofDto,
  ) {
    return this.paymentProofsService.update(id, updatePaymentProofDto);
  }
}
