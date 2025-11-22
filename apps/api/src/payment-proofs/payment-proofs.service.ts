import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { ReservationsService } from '../reservations/reservations.service';
import { CreatePaymentProofDto } from './dto/create-payment-proof.dto';
import { UpdatePaymentProofDto } from './dto/update-payment-proof.dto';
import { ulid } from 'ulid';

@Injectable()
export class PaymentProofsService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly reservationsService: ReservationsService,
  ) {}

  async create(createPaymentProofDto: CreatePaymentProofDto) {
    // Validate reservation exists
    const reservation = await this.reservationsService.findOne(
      createPaymentProofDto.reservation_id,
    );
    if (!reservation.success) {
      throw new BadRequestException(
        `Reservation ${createPaymentProofDto.reservation_id} not found`,
      );
    }

    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('payment_proofs')
      .insert({
        id,
        ...createPaymentProofDto,
        verification_status: 'pending',
        expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 days
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create payment proof: ${error.message}`);
    }

    // Update reservation status to payment_submitted
    await this.reservationsService.transition(
      createPaymentProofDto.reservation_id,
      'payment_submitted',
      'Payment proof uploaded',
    );

    return {
      success: true,
      data,
    };
  }

  async findAll(filters: {
    page: number;
    limit: number;
    reservationId?: string;
    verificationStatus?: string;
    providerId?: string;
  }) {
    const { page, limit, reservationId, verificationStatus, providerId } =
      filters;
    const offset = (page - 1) * limit;

    let query = this.supabase.client
      .from('payment_proofs')
      .select(
        `
        *,
        reservations:reservation_id (
          id,
          customer_id,
          provider_id,
          status,
          amount_cents,
          currency,
          activity_date,
          customers:customer_id (id, name, phone_e164)
        )
      `,
        { count: 'exact' },
      );

    if (reservationId) {
      query = query.eq('reservation_id', reservationId);
    }

    if (verificationStatus) {
      query = query.eq('verification_status', verificationStatus);
    }

    if (providerId) {
      // Filter by provider through reservations
      const { data: reservationIds } = await this.supabase.client
        .from('reservations')
        .select('id')
        .eq('provider_id', providerId);

      if (reservationIds && reservationIds.length > 0) {
        const ids = reservationIds.map((r) => r.id);
        query = query.in('reservation_id', ids);
      }
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch payment proofs: ${error.message}`);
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
      .from('payment_proofs')
      .select(
        `
        *,
        reservations:reservation_id (
          id,
          customer_id,
          provider_id,
          status,
          amount_cents,
          currency,
          activity_date,
          customers:customer_id (id, name, phone_e164)
        )
      `,
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(
        `Payment proof with ID ${id} not found`,
      );
    }

    return {
      success: true,
      data,
    };
  }

  async update(id: string, updatePaymentProofDto: UpdatePaymentProofDto) {
    // Get current proof to find reservation
    const current = await this.findOne(id);
    const proof = current.data;
    const reservation = proof.reservations;

    const { data, error } = await this.supabase.client
      .from('payment_proofs')
      .update({
        ...updatePaymentProofDto,
        verified_at:
          updatePaymentProofDto.verification_status === 'verified'
            ? new Date().toISOString()
            : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(
        `Payment proof with ID ${id} not found`,
      );
    }

    // Update reservation status based on verification result
    if (updatePaymentProofDto.verification_status === 'verified') {
      await this.reservationsService.transition(
        reservation.id,
        'confirmed',
        'Payment proof verified',
      );
    } else if (updatePaymentProofDto.verification_status === 'rejected') {
      await this.reservationsService.transition(
        reservation.id,
        'awaiting_payment',
        `Payment proof rejected: ${updatePaymentProofDto.verification_reason || 'No reason provided'}`,
      );
    } else if (updatePaymentProofDto.verification_status === 'manual_review') {
      await this.reservationsService.transition(
        reservation.id,
        'payment_verifying',
        'Payment proof pending manual review',
      );
    }

    return {
      success: true,
      data,
    };
  }

  async getStatistics() {
    const { data: proofs, error } = await this.supabase.client
      .from('payment_proofs')
      .select(
        `
        verification_status,
        reservations:reservation_id (amount_cents)
      `,
      );

    if (error) {
      throw new Error(`Failed to fetch statistics: ${error.message}`);
    }

    const stats = {
      total: proofs?.length || 0,
      pending: 0,
      verified: 0,
      rejected: 0,
      manualReview: 0,
      totalAmount: 0,
      pendingAmount: 0,
      verifiedAmount: 0,
      pendingProofsCount: 0,
    };

    proofs?.forEach((proof: any) => {
      const amount = proof.reservations?.amount_cents || 0;
      stats.totalAmount += amount;

      switch (proof.verification_status) {
        case 'pending':
          stats.pending++;
          stats.pendingProofsCount++;
          stats.pendingAmount += amount;
          break;
        case 'verified':
          stats.verified++;
          stats.verifiedAmount += amount;
          break;
        case 'rejected':
          stats.rejected++;
          break;
        case 'manual_review':
          stats.manualReview++;
          stats.pendingProofsCount++;
          stats.pendingAmount += amount;
          break;
      }
    });

    return {
      success: true,
      data: stats,
    };
  }

  async getRecentProofs(limit: number = 20) {
    const { data, error } = await this.supabase.client
      .from('payment_proofs')
      .select(
        `
        *,
        reservations:reservation_id (
          id,
          customer_id,
          provider_id,
          status,
          amount_cents,
          currency,
          activity_date,
          customers:customer_id (id, name, phone_e164)
        )
      `,
      )
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch recent proofs: ${error.message}`);
    }

    return {
      success: true,
      data,
    };
  }
}
