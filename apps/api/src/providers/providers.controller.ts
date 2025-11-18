import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ValidationPipe,
  Res,
  Header,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { ProvidersService } from './providers.service';
import { CreateProviderDto } from './dto/create-provider.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('providers')
@ApiBearerAuth('JWT-auth')
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Roles('admin')
  @Post()
  create(@Body(ValidationPipe) createProviderDto: CreateProviderDto) {
    return this.providersService.create(createProviderDto);
  }

  @Roles('admin', 'agent')
  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('type') type?: 'accommodation' | 'activity',
    @Query('sortBy') sortBy?: 'name' | 'type' | 'created_at',
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.providersService.findAll({
      page: pageNum,
      limit: limitNum,
      search,
      type,
      sortBy: sortBy || 'name',
      sortOrder: sortOrder || 'asc',
    });
  }

  @Roles('admin', 'agent')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.providersService.findOne(id);
  }

  @Roles('admin', 'agent')
  @Get(':id/dependencies')
  checkDependencies(@Param('id') id: string) {
    return this.providersService.checkDependencies(id);
  }

  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateData: Partial<CreateProviderDto>,
  ) {
    return this.providersService.update(id, updateData);
  }

  @Roles('admin')
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.providersService.delete(id);
  }

  @Roles('admin')
  @Post('bulk-delete')
  bulkDelete(@Body() body: { ids: string[] }) {
    return this.providersService.bulkDelete(body.ids);
  }

  @Roles('admin')
  @Post('bulk-update')
  bulkUpdate(
    @Body()
    body: {
      ids: string[];
      updates: Partial<CreateProviderDto>;
    },
  ) {
    return this.providersService.bulkUpdate(body.ids, body.updates);
  }

  @Roles('admin', 'agent')
  @Get('export/csv')
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="providers.csv"')
  async exportCsv(
    @Query('type') type?: 'accommodation' | 'activity',
    @Res() res?: Response,
  ) {
    const csv = await this.providersService.exportToCsv(type);
    if (!res) {
      throw new Error('Response object is undefined');
    }
    return res.send(csv);
  }
}
