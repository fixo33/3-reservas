import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ConversationsService } from './conversations.service';
import type {
  CreateConversationDto,
  Conversation,
} from '../shared/types/database.types';
import { Roles } from '../auth/roles.decorator';

@ApiTags('conversations')
@ApiBearerAuth('JWT-auth')
@Controller('api/v1/conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Roles('admin', 'operator')
  @Post('inbound')
  async createInboundConversation(
    @Body() dto: CreateConversationDto,
  ): Promise<Conversation> {
    try {
      if (!dto.customer_id || !dto.correlation_id) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Los datos proporcionados son inválidos',
              details: {
                field_errors: {
                  customer_id: !dto.customer_id ? 'Required field' : undefined,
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

      const conversation =
        await this.conversationsService.findOrCreateConversation(dto);
      return conversation;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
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
