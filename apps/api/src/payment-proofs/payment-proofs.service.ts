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
        reservation_id: createPaymentProofDto.reservation_id,
        customer_id: createPaymentProofDto.customer_id,
        file_path: createPaymentProofDto.file_path,
        storage_object_id: createPaymentProofDto.storage_object_id,
        ocr_text: createPaymentProofDto.ocr_text,
        amount_detected: createPaymentProofDto.amount_detected,
        verification_notes: createPaymentProofDto.verification_notes,
        verification_status: 'pending',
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

  /**
   * Return a public URL for the image stored in Supabase storage for a given payment proof id.
   * Prefers `file_public_url` if present, otherwise builds URL using `storage_object_id` or `file_path`.
   */
  async getImagePublicUrl(id: string): Promise<{ success: boolean; publicUrl?: string }> {
    const { data: proof, error } = await this.supabase.client
      .from('payment_proofs')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !proof) {
      return { success: false };
    }

    // If an explicit public URL is stored, return it
    if (proof.file_public_url) {
      return { success: true, publicUrl: proof.file_public_url };
    }

    // If file_path already contains a full http(s) url, return it
    if (proof.file_path && typeof proof.file_path === 'string' && proof.file_path.startsWith('http')) {
      return { success: true, publicUrl: proof.file_path };
    }

    // Determine object path inside the bucket
    let objectPath: string | undefined = undefined;

    if (proof.storage_object_id) {
      objectPath = proof.storage_object_id;
    } else if (proof.file_path) {
      // If file_path was stored with bucket prefix like "payment-proofs/....", strip it
      objectPath = proof.file_path.replace(/^payment-proofs\//, '');
    }

    if (!objectPath) {
      return { success: false };
    }

    try {
      const { data } = this.supabase.client.storage.from('payment-proofs').getPublicUrl(objectPath);
      const publicUrl = data?.publicUrl || null;
      if (!publicUrl) {
        return { success: false };
      }
      return { success: true, publicUrl };
    } catch (err) {
      return { success: false };
    }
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

    // Get payment proofs
    let query = this.supabase.client
      .from('payment_proofs')
      .select('*', { count: 'exact' });

    if (reservationId) {
      query = query.eq('reservation_id', reservationId);
    }

    if (verificationStatus) {
      query = query.eq('verification_status', verificationStatus);
    }

    // Filter by provider if needed
    let reservationIds: string[] = [];
    if (providerId) {
      const { data: reservationData } = await this.supabase.client
        .from('reservations')
        .select('id')
        .eq('provider_id', providerId);

      if (reservationData && reservationData.length > 0) {
        reservationIds = reservationData.map((r) => r.id);
        query = query.in('reservation_id', reservationIds);
      } else {
        // Return empty result if no reservations for this provider
        return {
          success: true,
          data: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
        };
      }
    }

    const { data: proofs, error, count } = await query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`Failed to fetch payment proofs: ${error.message}`);
    }

    // Get reservation IDs to fetch related data
    const proofReservationIds = proofs?.map((p) => p.reservation_id) || [];
    let reservations: any[] = [];
    let customers: any[] = [];

    if (proofReservationIds.length > 0) {
      // Fetch reservations with related data
      const { data: reservationData } = await this.supabase.client
        .from('reservations')
        .select(
          `
          id,
          customer_id,
          provider_id,
          status,
          amount_cents,
          currency,
          activity_date
        `,
        )
        .in('id', proofReservationIds);

      reservations = reservationData || [];

      // Get unique customer IDs from both payment_proofs and reservations
      const customerIds = Array.from(
        new Set([
          ...proofs.map((p) => p.customer_id),
          ...reservations.map((r) => r.customer_id),
        ]),
      );

      // Fetch customers
      if (customerIds.length > 0) {
        const { data: customerData } = await this.supabase.client
          .from('customers')
          .select('id, name, phone_e164')
          .in('id', customerIds);

        customers = customerData || [];
      }
    }

    const reservationMap = new Map(reservations.map((r) => [r.id, r]));
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    // Combine proofs with their reservations and customers
    const enrichedProofs = proofs?.map((proof) => {
      const reservation = reservationMap.get(proof.reservation_id);
      const customer = customerMap.get(proof.customer_id) || null;

      return {
        ...proof,
        customer,
        reservation: reservation
          ? {
              ...reservation,
              customer: customerMap.get(reservation.customer_id) || null,
            }
          : null,
      };
    });

    return {
      success: true,
      data: enrichedProofs,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    };
  }

  async findOne(id: string) {
    const { data: proof, error } = await this.supabase.client
      .from('payment_proofs')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !proof) {
      throw new NotFoundException(
        `Payment proof with ID ${id} not found`,
      );
    }

    // Get reservation data
    const { data: reservation } = await this.supabase.client
      .from('reservations')
      .select(
        `
        id,
        customer_id,
        provider_id,
        status,
        amount_cents,
        currency,
        activity_date
      `,
      )
      .eq('id', proof.reservation_id)
      .single();

    // Get customer data for payment proof
    const { data: customer } = await this.supabase.client
      .from('customers')
      .select('id, name, phone_e164')
      .eq('id', proof.customer_id)
      .single();

    // Get customer data for reservation
    let reservationCustomer = null;
    if (reservation?.customer_id) {
      const { data: resCust } = await this.supabase.client
        .from('customers')
        .select('id, name, phone_e164')
        .eq('id', reservation.customer_id)
        .single();
      reservationCustomer = resCust;
    }

    const enrichedProof = {
      ...proof,
      customer: customer || null,
      reservation: reservation
        ? {
            ...reservation,
            customer: reservationCustomer || null,
          }
        : null,
    };

    return {
      success: true,
      data: enrichedProof,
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
        verification_status: updatePaymentProofDto.verification_status,
        verification_notes: updatePaymentProofDto.verification_notes,
        ocr_text: updatePaymentProofDto.ocr_text,
        file_path: updatePaymentProofDto.file_path,
        storage_object_id: updatePaymentProofDto.storage_object_id,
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
        `Payment proof rejected: ${updatePaymentProofDto.verification_notes || 'No reason provided'}`,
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
    // Get all payment proofs with reservation amounts
    const { data: proofs, error } = await this.supabase.client
      .from('payment_proofs')
      .select(
        `
        id,
        verification_status,
        reservation_id
      `,
      );

    if (error) {
      throw new Error(`Failed to fetch statistics: ${error.message}`);
    }

    // Get all reservations to map amounts
    const { data: reservations } = await this.supabase.client
      .from('reservations')
      .select('id, amount_cents');

    const reservationMap = new Map(
      reservations?.map((r: any) => [r.id, r.amount_cents]) || [],
    );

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
      const amount = reservationMap.get(proof.reservation_id) || 0;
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
    // Get recent payment proofs
    const { data: proofs, error } = await this.supabase.client
      .from('payment_proofs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch recent proofs: ${error.message}`);
    }

    // Get reservation IDs from proofs
    const reservationIds = proofs?.map((p) => p.reservation_id) || [];

    // Get reservations and their related data
    let reservations: any[] = [];
    let customers: any[] = [];

    if (reservationIds.length > 0) {
      const { data: reservationData } = await this.supabase.client
        .from('reservations')
        .select(
          `
          id,
          customer_id,
          provider_id,
          status,
          amount_cents,
          currency,
          activity_date
        `,
        )
        .in('id', reservationIds);

      reservations = reservationData || [];

      // Get unique customer IDs from both payment_proofs and reservations
      const customerIds = Array.from(
        new Set([
          ...proofs.map((p) => p.customer_id),
          ...reservations.map((r) => r.customer_id),
        ]),
      );

      // Fetch customers
      if (customerIds.length > 0) {
        const { data: customerData } = await this.supabase.client
          .from('customers')
          .select('id, name, phone_e164')
          .in('id', customerIds);

        customers = customerData || [];
      }
    }

    const reservationMap = new Map(reservations.map((r) => [r.id, r]));
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    // Combine proofs with their reservations and customers
    const enrichedProofs = proofs?.map((proof) => {
      const reservation = reservationMap.get(proof.reservation_id);
      const customer = customerMap.get(proof.customer_id) || null;

      return {
        ...proof,
        customer,
        reservation: reservation
          ? {
              ...reservation,
              customer: customerMap.get(reservation.customer_id) || null,
            }
          : null,
      };
    });

    return {
      success: true,
      data: enrichedProofs,
    };
  }
}
