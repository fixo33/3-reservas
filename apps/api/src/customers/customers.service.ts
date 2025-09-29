import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { ulid } from 'ulid';
import * as crypto from 'crypto';

@Injectable()
export class CustomersService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(createCustomerDto: CreateCustomerDto) {
    const id = ulid();
    const phoneHashSha256 = crypto
      .createHash('sha256')
      .update(createCustomerDto.phoneE164)
      .digest('hex');

    const { data, error } = await this.supabase.client
      .from('customers')
      .insert({
        id,
        phone_e164: createCustomerDto.phoneE164,
        phone_hash_sha256: phoneHashSha256,
        name: createCustomerDto.name,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create customer: ${error.message}`);
    }

    return {
      success: true,
      data,
    };
  }

  async findAll(filters: { page: number; limit: number; search?: string }) {
    const { page, limit, search } = filters;
    const offset = (page - 1) * limit;

    let query = this.supabase.client
      .from('customers')
      .select('*', { count: 'exact' });

    if (search) {
      query = query.ilike('name', `%${search}%`);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch customers: ${error.message}`);
    }

    return {
      success: true,
      data,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    };
  }

  async findOne(id: string) {
    const { data, error } = await this.supabase.client
      .from('customers')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Customer with ID ${id} not found`);
    }

    return {
      success: true,
      data,
    };
  }

  async findByPhoneHash(phoneHash: string) {
    const { data, error } = await this.supabase.client
      .from('customers')
      .select('*')
      .eq('phone_hash_sha256', phoneHash)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Customer with phone hash not found`);
    }

    return {
      success: true,
      data,
    };
  }

  async update(id: string, updateCustomerDto: UpdateCustomerDto) {
    const updates: any = {
      ...updateCustomerDto,
      updated_at: new Date().toISOString(),
    };

    if (updateCustomerDto.phoneE164) {
      updates.phone_hash_sha256 = crypto
        .createHash('sha256')
        .update(updateCustomerDto.phoneE164)
        .digest('hex');
    }

    const { data, error } = await this.supabase.client
      .from('customers')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Customer with ID ${id} not found`);
    }

    return {
      success: true,
      data,
    };
  }

  // Legacy method for compatibility
  async upsertCustomer(dto: {
    phone_e164: string;
    phone_hash_sha256: string;
    name?: string;
  }) {
    const { data: existingCustomer } = await this.supabase.client
      .from('customers')
      .select('*')
      .eq('phone_hash_sha256', dto.phone_hash_sha256)
      .single();

    if (existingCustomer) {
      return this.update(existingCustomer.id, { name: dto.name });
    } else {
      return this.create({ phoneE164: dto.phone_e164, name: dto.name });
    }
  }
}
