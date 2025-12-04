import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { AuditLogService } from '../shared/audit-log.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { ulid } from 'ulid';
import * as crypto from 'crypto';

@Injectable()
export class CustomersService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly auditLog: AuditLogService,
  ) {}

  async create(createCustomerDto: CreateCustomerDto, actorId?: string) {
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

    // Audit log (without PII)
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'customer',
        entity_id: id,
        action: 'create',
        actor_id: actorId,
        changes: { name: createCustomerDto.name },
      });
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

  async update(
    id: string,
    updateCustomerDto: UpdateCustomerDto,
    actorId?: string,
  ) {
    const updates: any = {
      updated_at: new Date().toISOString(),
    };

    // Transform camelCase to snake_case for database
    if (updateCustomerDto.name !== undefined) {
      updates.name = updateCustomerDto.name;
    }

    if (updateCustomerDto.phoneE164 !== undefined) {
      updates.phone_e164 = updateCustomerDto.phoneE164;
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

    // Audit log (without PII)
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'customer',
        entity_id: id,
        action: 'update',
        actor_id: actorId,
        changes: { name: updateCustomerDto.name },
      });
    }

    return {
      success: true,
      data,
    };
  }

  async getWithReservations(id: string) {
    const { data: customer, error: customerError } = await this.supabase.client
      .from('customers')
      .select('*')
      .eq('id', id)
      .single();

    if (customerError || !customer) {
      throw new NotFoundException(`Customer with ID ${id} not found`);
    }

    const { data: reservations, error: reservationsError } =
      await this.supabase.client
        .from('reservations')
        .select(
          `
          id,
          date,
          status,
          total_amount_cents,
          currency,
          activities!inner(title)
        `,
        )
        .eq('customer_id', id)
        .order('date', { ascending: false });

    if (reservationsError) {
      throw new Error(
        `Failed to fetch reservations: ${reservationsError.message}`,
      );
    }

    return {
      success: true,
      data: {
        ...customer,
        reservations: (reservations || []).map((r: any) => ({
          id: r.id,
          activity_title: r.activities?.title || 'Unknown',
          date: r.date,
          status: r.status,
          total_amount_cents: r.total_amount_cents,
          currency: r.currency,
        })),
      },
    };
  }

  async mergeCustomers(
    primaryId: string,
    duplicateId: string,
    actorId?: string,
  ) {
    // Get both customers
    const { data: primary } = await this.findOne(primaryId);
    const { data: duplicate } = await this.findOne(duplicateId);

    if (!primary.data || !duplicate.data) {
      throw new NotFoundException('One or both customers not found');
    }

    // Transfer all reservations from duplicate to primary
    const { error: updateError } = await this.supabase.client
      .from('reservations')
      .update({ customer_id: primaryId })
      .eq('customer_id', duplicateId);

    if (updateError) {
      throw new Error(
        `Failed to transfer reservations: ${updateError.message}`,
      );
    }

    // Delete the duplicate customer
    const { error: deleteError } = await this.supabase.client
      .from('customers')
      .delete()
      .eq('id', duplicateId);

    if (deleteError) {
      throw new Error(`Failed to delete duplicate: ${deleteError.message}`);
    }

    // Audit log
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'customer',
        entity_id: primaryId,
        action: 'merge',
        actor_id: actorId,
        metadata: {
          merged_customer_id: duplicateId,
          operation: 'customer_merge',
        },
      });
    }

    return {
      success: true,
      data: primary.data,
      message: 'Customers merged successfully',
    };
  }

  async generatePhoneHash(phoneE164: string): Promise<string> {
    return crypto.createHash('sha256').update(phoneE164).digest('hex');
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

  async bulkDelete(ids: string[], actorId?: string) {
    if (!ids || ids.length === 0) {
      throw new Error('No customer IDs provided');
    }

    // Check for reservations for all customers
    const { data: reservations, error: reservationsError } =
      await this.supabase.client
        .from('reservations')
        .select('id, customer_id')
        .in('customer_id', ids);

    if (reservationsError) {
      throw new Error(
        `Failed to check reservations: ${reservationsError.message}`,
      );
    }

    if (reservations && reservations.length > 0) {
      const customersWithReservations = [
        ...new Set(reservations.map((r) => r.customer_id)),
      ];
      throw new Error(
        `Cannot delete ${customersWithReservations.length} customer(s) with existing reservations`,
      );
    }

    const { error } = await this.supabase.client
      .from('customers')
      .delete()
      .in('id', ids);

    if (error) {
      throw new Error(`Failed to bulk delete customers: ${error.message}`);
    }

    // Audit log
    if (actorId) {
      for (const id of ids) {
        await this.auditLog.log({
          entity_type: 'customer',
          entity_id: id,
          action: 'bulk_delete',
          actor_id: actorId,
          metadata: { bulk_operation: true, total_deleted: ids.length },
        });
      }
    }

    return {
      success: true,
      message: `Successfully deleted ${ids.length} customer(s)`,
      deletedCount: ids.length,
    };
  }

  async bulkUpdate(
    ids: string[],
    updates: Partial<UpdateCustomerDto>,
    actorId?: string,
  ) {
    if (!ids || ids.length === 0) {
      throw new Error('No customer IDs provided');
    }

    if (!updates || Object.keys(updates).length === 0) {
      throw new Error('No update data provided');
    }

    const updateData: any = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    // If phone is being updated, recalculate hash
    if (updates.phoneE164) {
      updateData.phone_hash_sha256 = crypto
        .createHash('sha256')
        .update(updates.phoneE164)
        .digest('hex');
    }

    const { data, error } = await this.supabase.client
      .from('customers')
      .update(updateData)
      .in('id', ids)
      .select();

    if (error) {
      throw new Error(`Failed to bulk update customers: ${error.message}`);
    }

    // Audit log (without PII)
    if (actorId && data) {
      for (const customer of data) {
        await this.auditLog.log({
          entity_type: 'customer',
          entity_id: customer.id,
          action: 'bulk_update',
          actor_id: actorId,
          changes: { name: updates.name },
          metadata: { bulk_operation: true, total_updated: data.length },
        });
      }
    }

    return {
      success: true,
      message: `Successfully updated ${data?.length || 0} customer(s)`,
      updatedCount: data?.length || 0,
      data,
    };
  }

  async exportToCsv(): Promise<string> {
    const { data, error } = await this.supabase.client
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch customers for export: ${error.message}`);
    }

    if (!data || data.length === 0) {
      return 'id,name,phone_masked,created_at\n';
    }

    // CSV header - Note: phone is masked for PII compliance
    const header = 'id,name,phone_masked,created_at\n';

    // CSV rows with masked phone numbers (PII compliance)
    const rows = data
      .map((customer) => {
        const phoneMasked = this.maskPhone(customer.phone_e164);
        const name = customer.name || 'N/A';
        return `${customer.id},"${name}","${phoneMasked}",${customer.created_at}`;
      })
      .join('\n');

    return header + rows;
  }

  private maskPhone(phoneE164: string): string {
    if (!phoneE164 || phoneE164.length < 4) {
      return 'XXX XXX XXXX';
    }
    // Mask all but last 3 digits
    const lastThree = phoneE164.slice(-3);
    const masked = 'X'.repeat(phoneE164.length - 3);
    return masked + lastThree;
  }
}
