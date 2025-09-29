import { Injectable } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      throw new Error('Missing Supabase configuration');
    }

    this.supabase = createClient(supabaseUrl, supabaseKey);
  }

  get client(): SupabaseClient {
    return this.supabase;
  }

  // Test method for connectivity
  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .select('count')
        .limit(1);

      if (error) {
        return { success: false, message: error.message };
      }

      return { success: true, message: 'Connection successful' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }

  // Test insert method
  async testInsert(): Promise<{
    success: boolean;
    data?: any;
    message: string;
  }> {
    try {
      const { data, error } = await this.supabase
        .from('customers')
        .insert({
          phone_e164: '+34600999888',
          phone_hash_sha256: 'test_nestjs_' + Date.now(),
          name: 'Test Customer from NestJS',
        })
        .select();

      if (error) {
        return { success: false, message: error.message };
      }

      return { success: true, data, message: 'Insert successful' };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }
}
