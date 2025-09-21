import { Controller, Get, Post, Body, Patch, Param, Query, ValidationPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ActivitiesService } from './activities.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('activities')
@ApiBearerAuth('JWT-auth')
@Controller('activities')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Roles('admin')
  @Post()
  create(@Body(ValidationPipe) createActivityDto: CreateActivityDto) {
    return this.activitiesService.create(createActivityDto);
  }

  @Roles('admin', 'operator', 'viewer')
  @Get()
  findAll(@Query('providerId') providerId?: string) {
    return this.activitiesService.findAll(providerId);
  }

  @Roles('admin', 'operator', 'viewer')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.activitiesService.findOne(id);
  }

  @Roles('admin')
  @Patch(':id')
  update(@Param('id') id: string, @Body(ValidationPipe) updateData: Partial<CreateActivityDto>) {
    return this.activitiesService.update(id, updateData);
  }
}