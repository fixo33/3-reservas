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
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { ActivitiesService } from './activities.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { QueryActivitiesDto } from './dto/query-activities.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('activities')
@ApiBearerAuth('JWT-auth')
@Controller('activities')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @ApiOperation({ summary: 'Crear una nueva actividad' })
  @ApiResponse({ status: 201, description: 'Actividad creada exitosamente' })
  @ApiResponse({ status: 400, description: 'Datos de entrada inválidos' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  @Roles('admin')
  @Post()
  create(@Body(ValidationPipe) createActivityDto: CreateActivityDto) {
    return this.activitiesService.create(createActivityDto);
  }

  @ApiOperation({
    summary: 'Obtener lista de actividades con filtros y paginación',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de actividades obtenida exitosamente',
  })
  @Roles('admin', 'agent')
  @Get()
  findAll(@Query(ValidationPipe) queryDto: QueryActivitiesDto) {
    return this.activitiesService.findAll(queryDto);
  }

  @ApiOperation({ summary: 'Obtener una actividad específica por ID' })
  @ApiResponse({ status: 200, description: 'Actividad encontrada' })
  @ApiResponse({ status: 404, description: 'Actividad no encontrada' })
  @Roles('admin', 'agent')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.activitiesService.findOne(id);
  }

  @ApiOperation({ summary: 'Actualizar una actividad existente' })
  @ApiResponse({
    status: 200,
    description: 'Actividad actualizada exitosamente',
  })
  @ApiResponse({ status: 404, description: 'Actividad no encontrada' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateActivityDto: UpdateActivityDto,
  ) {
    return this.activitiesService.update(id, updateActivityDto);
  }

  @ApiOperation({
    summary: 'Cambiar el estado de una actividad (activar/desactivar)',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado de actividad cambiado exitosamente',
  })
  @ApiResponse({ status: 404, description: 'Actividad no encontrada' })
  @Roles('admin')
  @Patch(':id/toggle-status')
  toggleStatus(@Param('id') id: string) {
    return this.activitiesService.toggleStatus(id);
  }

  @ApiOperation({ summary: 'Duplicar una actividad existente' })
  @ApiResponse({ status: 201, description: 'Actividad duplicada exitosamente' })
  @ApiResponse({ status: 404, description: 'Actividad original no encontrada' })
  @Roles('admin')
  @Post(':id/duplicate')
  duplicate(@Param('id') id: string) {
    return this.activitiesService.duplicate(id);
  }

  @ApiOperation({ summary: 'Eliminar una actividad' })
  @ApiResponse({ status: 204, description: 'Actividad eliminada exitosamente' })
  @ApiResponse({ status: 404, description: 'Actividad no encontrada' })
  @ApiResponse({ status: 403, description: 'Acceso denegado' })
  @Roles('admin')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.activitiesService.remove(id);
  }
}
