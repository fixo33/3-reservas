import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  ValidationPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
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

  @Roles('admin', 'operator', 'viewer')
  @Get()
  findAll() {
    return this.providersService.findAll();
  }

  @Roles('admin', 'operator', 'viewer')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.providersService.findOne(id);
  }

  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateData: Partial<CreateProviderDto>,
  ) {
    return this.providersService.update(id, updateData);
  }
}
