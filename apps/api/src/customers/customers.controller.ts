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
import type { Response } from 'express';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('customers')
@ApiBearerAuth('JWT-auth')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Roles('admin', 'agent')
  @Post()
  create(@Body(ValidationPipe) createCustomerDto: CreateCustomerDto) {
    return this.customersService.create(createCustomerDto);
  }

  @Roles('admin', 'agent')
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

  @Roles('admin', 'agent')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Roles('admin', 'agent')
  @Get('phone/:phoneHash')
  findByPhoneHash(@Param('phoneHash') phoneHash: string) {
    return this.customersService.findByPhoneHash(phoneHash);
  }

  @Roles('admin', 'agent')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateCustomerDto: UpdateCustomerDto,
  ) {
    return this.customersService.update(id, updateCustomerDto);
  }

  @Roles('admin', 'agent')
  @Get(':id/reservations')
  getWithReservations(@Param('id') id: string) {
    return this.customersService.getWithReservations(id);
  }

  @Roles('admin', 'agent')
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

  @Roles('admin', 'agent')
  @Post('phone-hash')
  async generatePhoneHash(@Body() body: { phone_e164: string }) {
    const hash = await this.customersService.generatePhoneHash(
      body.phone_e164,
    );
    return { success: true, phone_hash: hash };
  }

  @Roles('admin', 'agent')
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

  @Roles('admin', 'agent')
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

  @Roles('admin', 'agent')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="customers.csv"')
  async exportCsv(@Res() res?: Response) {
    const csv = await this.customersService.exportToCsv();
    if (!res) {
      throw new Error('Response object is undefined');
    }
    return res.send(csv);
  }
}
