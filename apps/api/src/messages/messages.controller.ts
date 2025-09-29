import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import type { CreateMessageDto, Message } from '../shared/types/database.types';
import { Public } from '../auth/public.decorator';

@ApiTags('messages')
@Controller('api/v1/messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Public()
  @Post()
  async createMessage(@Body() dto: CreateMessageDto): Promise<Message> {
    try {
      if (
        !dto.conversation_id ||
        !dto.role ||
        !dto.direction ||
        !dto.content ||
        !dto.correlation_id
      ) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Los datos proporcionados son inválidos',
              details: {
                field_errors: {
                  conversation_id: !dto.conversation_id
                    ? 'Required field'
                    : undefined,
                  role: !dto.role ? 'Required field' : undefined,
                  direction: !dto.direction ? 'Required field' : undefined,
                  content: !dto.content ? 'Required field' : undefined,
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

      // Validate enum values
      if (!['user', 'assistant', 'system', 'provider'].includes(dto.role)) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Role inválido',
              details: {
                role: 'Must be one of: user, assistant, system, provider',
              },
              correlation_id: dto.correlation_id,
            },
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      if (!['inbound', 'outbound'].includes(dto.direction)) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Direction inválida',
              details: { direction: 'Must be one of: inbound, outbound' },
              correlation_id: dto.correlation_id,
            },
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      const message = await this.messagesService.createMessage(dto);
      return message;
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
