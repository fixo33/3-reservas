import { Controller, Post, Body, HttpException, HttpStatus } from '@nestjs/common';
import { CustomersService } from './customers.service';
import type { UpsertCustomerDto, Customer } from '../shared/types/database.types';

@Controller('api/v1/customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post('upsert')
  async upsertCustomer(@Body() dto: UpsertCustomerDto): Promise<Customer> {
    try {
      if (!dto.phone_e164 || !dto.phone_hash_sha256 || !dto.correlation_id) {
        throw new HttpException(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Los datos proporcionados son inválidos',
              details: {
                field_errors: {
                  phone_e164: !dto.phone_e164 ? 'Required field' : undefined,
                  phone_hash_sha256: !dto.phone_hash_sha256 ? 'Required field' : undefined,
                  correlation_id: !dto.correlation_id ? 'Required field' : undefined,
                }
              },
              correlation_id: dto.correlation_id || 'unknown'
            }
          },
          HttpStatus.BAD_REQUEST
        );
      }

      const customer = await this.customersService.upsertCustomer(dto);
      return customer;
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
            correlation_id: dto.correlation_id || 'unknown'
          }
        },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
