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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';
import { Roles } from '../auth/roles.decorator';

@ApiTags('reservations')
@ApiBearerAuth('JWT-auth')
@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Roles('admin', 'agent')
  @Post()
  create(@Body(ValidationPipe) createReservationDto: CreateReservationDto) {
    return this.reservationsService.create(createReservationDto);
  }

  @Roles('admin', 'agent')
  @Get()
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('providerId') providerId?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 10;
    return this.reservationsService.findAll({
      page: pageNum,
      limit: limitNum,
      status,
      providerId,
    });
  }

  @Roles('admin', 'agent')
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.reservationsService.findOne(id);
  }

  @Roles('admin', 'agent')
  @Get(':id/details')
  @ApiOperation({ summary: 'Get detailed reservation with customer, payment, and proof info' })
  @ApiResponse({ status: 200, description: 'Detailed reservation data' })
  @ApiParam({ name: 'id', description: 'Reservation ID' })
  async getDetailedReservation(@Param('id') id: string) {
    return this.reservationsService.getDetailedReservation(id);
  }

  @Roles('admin', 'agent')
  @Get(':id/transitions')
  @ApiOperation({ summary: 'Get state transition history for a reservation' })
  @ApiResponse({ status: 200, description: 'Array of state transitions' })
  @ApiParam({ name: 'id', description: 'Reservation ID' })
  async getStateTransitions(@Param('id') id: string) {
    return this.reservationsService.getStateTransitions(id);
  }

  @Roles('admin', 'agent')
  @Get(':id/conversations')
  @ApiOperation({ summary: 'Get conversations related to a reservation' })
  @ApiResponse({ status: 200, description: 'Array of conversations' })
  @ApiParam({ name: 'id', description: 'Reservation ID' })
  async getConversations(@Param('id') id: string) {
    return this.reservationsService.getConversations(id);
  }

  @Roles('admin', 'agent')
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateReservationDto: UpdateReservationDto,
  ) {
    return this.reservationsService.update(id, updateReservationDto);
  }

  @Roles('admin')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.reservationsService.remove(id);
  }

  @Roles('admin', 'agent')
  @Post(':id/transition')
  transition(
    @Param('id') id: string,
    @Body() transitionData: { toStatus: string; reason?: string },
  ) {
    return this.reservationsService.transition(
      id,
      transitionData.toStatus,
      transitionData.reason,
    );
  }
}
