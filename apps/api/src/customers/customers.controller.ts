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
  Header,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('customers')
@ApiBearerAuth('JWT-auth')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Roles('admin', 'operator')
  @Post()
  create(@Body(ValidationPipe) createCustomerDto: CreateCustomerDto) {
    return this.customersService.create(createCustomerDto);
  }

  @Roles('admin', 'operator', 'viewer')
  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.customersService.findAll({
      page: pageNum,
      limit: limitNum,
      search,
    });
  }

  @Roles('admin', 'operator', 'viewer')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Roles('admin', 'operator', 'viewer')
  @Get('phone/:phoneHash')
  findByPhoneHash(@Param('phoneHash') phoneHash: string) {
    return this.customersService.findByPhoneHash(phoneHash);
  }

  @Roles('admin', 'operator')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateCustomerDto: UpdateCustomerDto,
  ) {
    return this.customersService.update(id, updateCustomerDto);
  }

  @Roles('admin', 'operator', 'viewer')
  @Get(':id/reservations')
  getWithReservations(@Param('id') id: string) {
    return this.customersService.getWithReservations(id);
  }

  @Roles('admin', 'operator')
  @Post(':id/merge')
  mergeCustomers(
    @Param('id') primaryId: string,
    @Body() body: { duplicate_customer_id: string },
  ) {
    return this.customersService.mergeCustomers(
      primaryId,
      body.duplicate_customer_id,
    );
  }

  @Roles('admin', 'operator')
  @Post('phone-hash')
  async generatePhoneHash(@Body() body: { phone_e164: string }) {
    const hash = await this.customersService.generatePhoneHash(
      body.phone_e164,
    );
    return { success: true, phone_hash: hash };
  }

  @Roles('admin', 'operator')
  @Post('upsert')
  upsertCustomer(
    @Body()
    dto: {
      phone_e164: string;
      phone_hash_sha256: string;
      name?: string;
    },
  ) {
    return this.customersService.upsertCustomer(dto);
  }

  @Roles('admin')
  @Post('bulk-delete')
  bulkDelete(@Body() body: { ids: string[] }) {
    return this.customersService.bulkDelete(body.ids);
  }

  @Roles('admin', 'operator')
  @Post('bulk-update')
  bulkUpdate(
    @Body()
    body: {
      ids: string[];
      updates: Partial<UpdateCustomerDto>;
    },
  ) {
    return this.customersService.bulkUpdate(body.ids, body.updates);
  }

  @Roles('admin', 'operator')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="customers.csv"')
  async exportCsv(@Res() res?: Response) {
    const csv = await this.customersService.exportToCsv();
    return res.send(csv);
  }
}
