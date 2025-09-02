import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../shared/database/supabase.service';
import { createULID } from '../shared/utils/ulid.util';
import { Customer, UpsertCustomerDto } from '../shared/types/database.types';

@Injectable()
export class CustomersService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async upsertCustomer(dto: UpsertCustomerDto): Promise<Customer> {
    const supabase = this.supabaseService.client;

    // Try to find existing customer by phone hash
    const { data: existingCustomer, error: findError } = await supabase
      .from('customers')
      .select('*')
      .eq('phone_hash_sha256', dto.phone_hash_sha256)
      .single();

    if (findError && findError.code !== 'PGRST116') {
      // PGRST116 = not found, which is ok
      throw new Error(`Error finding customer: ${findError.message}`);
    }

    if (existingCustomer) {
      // Update existing customer
      const { data: updatedCustomer, error: updateError } = await supabase
        .from('customers')
        .update({
          phone_e164: dto.phone_e164,
          name: dto.name || existingCustomer.name,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingCustomer.id)
        .select()
        .single();

      if (updateError) {
        throw new Error(`Error updating customer: ${updateError.message}`);
      }

      return updatedCustomer;
    } else {
      // Create new customer
      const customerId = createULID();
      const { data: newCustomer, error: insertError } = await supabase
        .from('customers')
        .insert({
          id: customerId,
          phone_e164: dto.phone_e164,
          phone_hash_sha256: dto.phone_hash_sha256,
          name: dto.name,
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(`Error creating customer: ${insertError.message}`);
      }

      return newCustomer;
    }
  }
}
