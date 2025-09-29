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
      .from('reservations')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    return {
      success: true,
      data,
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
}
