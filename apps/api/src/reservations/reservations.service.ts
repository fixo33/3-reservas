import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationDto } from './dto/update-reservation.dto';
import { ulid } from 'ulid';

@Injectable()
export class ReservationsService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(createReservationDto: CreateReservationDto) {
    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('reservations')
      .insert({
        id,
        ...createReservationDto,
        status: 'pending',
        version: 1,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create reservation: ${error.message}`);
    }

    return {
      success: true,
      data,
    };
  }

  async findAll(filters: {
    page: number;
    limit: number;
    status?: string;
    providerId?: string;
  }) {
    const { page, limit, status, providerId } = filters;
    const offset = (page - 1) * limit;

    let query = this.supabase.client
      .from('reservations')
      .select('*', { count: 'exact' });

    if (status) {
      query = query.eq('status', status);
    }

    if (providerId) {
      query = query.eq('provider_id', providerId);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch reservations: ${error.message}`);
    }

    // Map database field names to frontend expectations
    const mappedData = data?.map((reservation) => ({
      ...reservation,
      amount_cents: reservation.total_amount_cents || reservation.amount_cents,
      currency: reservation.currency || 'EUR',
    })) || [];

    return {
      success: true,
      data: mappedData,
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
      .from('reservations')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    // Map database field names to frontend expectations
    const mappedData = {
      ...data,
      amount_cents: data.total_amount_cents || data.amount_cents,
      currency: data.currency || 'EUR',
    };

    return {
      success: true,
      data: mappedData,
    };
  }

  async update(
    id: string,
    updateReservationDto: UpdateReservationDto,
    expectedVersion?: number,
  ) {
    // Get current version for optimistic locking
    if (expectedVersion) {
      const { data: current } = await this.supabase.client
        .from('reservations')
        .select('version')
        .eq('id', id)
        .single();

      if (!current || current.version !== expectedVersion) {
        throw new Error(
          `Reservation has been modified by another user. Expected version ${expectedVersion}, but found ${current?.version || 'not found'}`,
        );
      }
    }

    const updateData: any = {
      ...updateReservationDto,
      updated_at: new Date().toISOString(),
    };

    // Increment version for optimistic locking
    if (expectedVersion) {
      updateData.version = expectedVersion + 1;
    }

    const { data, error } = await this.supabase.client
      .from('reservations')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    return {
      success: true,
      data,
    };
  }

  async remove(id: string) {
    const { error } = await this.supabase.client
      .from('reservations')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete reservation: ${error.message}`);
    }

    return {
      success: true,
      message: 'Reservation deleted successfully',
    };
  }

  async transition(id: string, toStatus: string, reason?: string) {
    // Get current reservation
    const { data: currentReservation, error: fetchError } =
      await this.supabase.client
        .from('reservations')
        .select('*')
        .eq('id', id)
        .single();

    if (fetchError || !currentReservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    // Update reservation status
    const { data, error: updateError } = await this.supabase.client
      .from('reservations')
      .update({
        status: toStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      throw new Error(
        `Failed to update reservation status: ${updateError.message}`,
      );
    }

    // Record state transition
    await this.supabase.client.from('reservation_state_transitions').insert({
      reservation_id: id,
      from_status: currentReservation.status,
      to_status: toStatus,
      actor_type: 'system',
      reason,
      created_at: new Date().toISOString(),
    });

    return {
      success: true,
      data,
    };
  }

  async getStateTransitions(id: string) {
    // Verify reservation exists
    const { data: reservation, error: checkError } = await this.supabase.client
      .from('reservations')
      .select('id')
      .eq('id', id)
      .single();

    if (checkError || !reservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    // Get state transitions
    const { data, error } = await this.supabase.client
      .from('reservation_state_transitions')
      .select('*')
      .eq('reservation_id', id)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch state transitions: ${error.message}`);
    }

    return data || [];
  }

  async getConversations(id: string) {
    // Get reservation to find customer_id
    const { data: reservation, error: resError } = await this.supabase.client
      .from('reservations')
      .select('customer_id')
      .eq('id', id)
      .single();

    if (resError || !reservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    // Get conversations for this reservation and customer
    const { data, error } = await this.supabase.client
      .from('conversations')
      .select('*')
      .eq('customer_id', reservation.customer_id)
      .eq('reservation_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch conversations: ${error.message}`);
    }

    return data || [];
  }

  async getDetailedReservation(id: string) {
    // Get base reservation data
    const { data: reservation, error: resError } = await this.supabase.client
      .from('reservations')
      .select('*')
      .eq('id', id)
      .single();

    if (resError || !reservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    // Get customer info
    const { data: customer } = await this.supabase.client
      .from('customers')
      .select('*')
      .eq('id', reservation.customer_id)
      .single();

    // Get payment info
    const { data: payment } = await this.supabase.client
      .from('payments')
      .select('*')
      .eq('reservation_id', id)
      .single();

    // Get payment proofs if payment exists
    const paymentProofs = payment
      ? await (async () => {
          const { data: proofs } = await this.supabase.client
            .from('payment_proofs')
            .select('*')
            .eq('payment_id', payment.id);
          return proofs || [];
        })()
      : [];

    // Map database field names to frontend expectations
    const mappedReservation = {
      ...reservation,
      // Map total_amount_cents to amount_cents for frontend compatibility
      amount_cents: reservation.total_amount_cents || reservation.amount_cents,
      // Ensure currency is provided with a default
      currency: reservation.currency || 'EUR',
      customer,
      payment: payment
        ? {
            ...payment,
            proofs: paymentProofs,
          }
        : null,
    };

    return mappedReservation;
  }
}
