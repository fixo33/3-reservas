import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseService } from '../src/supabase.service';

describe('Integration Tests', () => {
  let service: SupabaseService;

  beforeAll(async () => {
    // These tests require actual Supabase connection
    // Skip if environment variables are not set (CI/CD)
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.log('Skipping integration tests - Supabase credentials not provided');
      return;
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [SupabaseService],
    }).compile();

    service = module.get<SupabaseService>(SupabaseService);
  });

  describe('Database Schema Validation', () => {
    it('should verify all required tables exist', async () => {
      if (!service) return; // Skip if no connection

      const { data, error } = await service.client
        .from('information_schema.tables')
        .select('table_name')
        .eq('table_schema', 'public')
        .in('table_name', [
          'customers',
          'providers', 
          'reservations',
          'conversations',
          'webhook_events',
          'messages',
          'payment_proofs'
        ]);

      expect(error).toBeNull();
      expect(data).toHaveLength(7);
    });

    it('should verify ULID function works', async () => {
      if (!service) return; // Skip if no connection

      const { data, error } = await service.client
        .rpc('generate_ulid');

      expect(error).toBeNull();
      expect(data).toMatch(/^[0-9A-Z]{26}$/);
    });
  });

  describe('Basic CRUD Operations', () => {
    it('should insert and retrieve a test customer', async () => {
      if (!service) return; // Skip if no connection

      const testCustomer = {
        phone_e164: '+34600000999',
        phone_hash_sha256: `test_integration_${Date.now()}`,
        name: 'Integration Test Customer'
      };

      // Insert
      const { data: insertData, error: insertError } = await service.client
        .from('customers')
        .insert(testCustomer)
        .select()
        .single();

      expect(insertError).toBeNull();
      expect(insertData.id).toBeDefined();
      expect(insertData.name).toBe(testCustomer.name);

      // Retrieve
      const { data: selectData, error: selectError } = await service.client
        .from('customers')
        .select('*')
        .eq('id', insertData.id)
        .single();

      expect(selectError).toBeNull();
      expect(selectData.name).toBe(testCustomer.name);

      // Cleanup
      await service.client
        .from('customers')
        .delete()
        .eq('id', insertData.id);
    });
  });
});
