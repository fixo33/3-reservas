import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WebhookEventsService } from './webhook-events.service';
import type {
  CreateWebhookEventDto,
  WebhookEvent,
} from '../shared/types/database.types';
import { Public } from '../auth/public.decorator';

@ApiTags('webhook-events')
@Controller('api/v1/webhook-events')
export class WebhookEventsController {
  constructor(private readonly webhookEventsService: WebhookEventsService) {}

  @Public()
  @Post()
  async createWebhookEvent(
    @Body() dto: CreateWebhookEventDto,
  ): Promise<WebhookEvent> {
    try {
      if (
        !dto.external_event_id ||
        !dto.source ||
        !dto.payload ||
        !dto.correlation_id
      ) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Los datos proporcionados son inválidos',
              details: {
                field_errors: {
                  external_event_id: !dto.external_event_id
                    ? 'Required field'
                    : undefined,
                  source: !dto.source ? 'Required field' : undefined,
                  payload: !dto.payload ? 'Required field' : undefined,
                  correlation_id: !dto.correlation_id
                    ? 'Required field'
                    : undefined,
                },
              },
              correlation_id: dto.correlation_id || 'unknown',
            },
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      const webhookEvent =
        await this.webhookEventsService.createWebhookEvent(dto);
      return webhookEvent;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      if (error.message === 'DUPLICATE_EVENT') {
        throw new HttpException(
          {
            error: {
              code: 'DUPLICATE_EVENT',
              message: 'Evento duplicado (ya procesado)',
              details: { external_event_id: dto.external_event_id },
              correlation_id: dto.correlation_id || 'unknown',
            },
          },
          HttpStatus.CONFLICT,
        );
      }

      throw new HttpException(
        {
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Error interno del servidor',
            details: { error: error.message },
            correlation_id: dto.correlation_id || 'unknown',
          },
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
