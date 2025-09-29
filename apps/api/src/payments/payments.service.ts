import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { ulid } from 'ulid';

@Injectable()
export class PaymentsService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(createPaymentDto: CreatePaymentDto) {
    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('payments')
      .insert({
        id,
        ...createPaymentDto,
        status: 'pending',
        version: 1,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create payment: ${error.message}`);
    }

    return {
      success: true,
      data,
    };
  }

  async findAll(filters: {
    page: number;
    limit: number;
    reservationId?: string;
    status?: string;
  }) {
    const { page, limit, reservationId, status } = filters;
    const offset = (page - 1) * limit;

    let query = this.supabase.client
      .from('payments')
      .select('*', { count: 'exact' });

    if (reservationId) {
      query = query.eq('reservation_id', reservationId);
    }

    if (status) {
      query = query.eq('status', status);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch payments: ${error.message}`);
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
      .from('payments')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return {
      success: true,
      data,
    };
  }

  async update(id: string, updatePaymentDto: UpdatePaymentDto) {
    const { data, error } = await this.supabase.client
      .from('payments')
      .update({
        ...updatePaymentDto,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    return {
      success: true,
      data,
    };
  }

  async uploadProof(
    id: string,
    proofData: { storagePath: string; sha256: string },
  ) {
    const proofId = ulid();

    const { data, error } = await this.supabase.client
      .from('payment_proofs')
      .insert({
        id: proofId,
        payment_id: id,
        storage_path: proofData.storagePath,
        sha256: proofData.sha256,
        expires_at: new Date(
          Date.now() + 90 * 24 * 60 * 60 * 1000,
        ).toISOString(), // 90 days
        status: 'pending',
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to upload payment proof: ${error.message}`);
    }

    // Update payment status to proof_received
    await this.supabase.client
      .from('payments')
      .update({ status: 'proof_received' })
      .eq('id', id);

    return {
      success: true,
      data,
    };
  }
}
