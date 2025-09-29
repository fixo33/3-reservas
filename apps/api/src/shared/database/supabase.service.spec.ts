import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseService } from './supabase.service';

// Mock the Supabase client for testing
const mockSupabaseClient = {
  from: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  insert: jest.fn().mockReturnThis(),
  limit: jest.fn(),
};

// Mock the createClient function
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => mockSupabaseClient),
}));

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(async () => {
    // Set environment variables for testing
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

    const module: TestingModule = await Test.createTestingModule({
      providers: [SupabaseService],
    }).compile();

    service = module.get<SupabaseService>(SupabaseService);

    // Reset mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  describe('constructor', () => {
    it('should throw error if SUPABASE_URL is missing', () => {
      delete process.env.SUPABASE_URL;
      expect(() => new SupabaseService()).toThrow(
        'Missing Supabase configuration',
      );
    });

    it('should throw error if SUPABASE_SERVICE_ROLE_KEY is missing', () => {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
      expect(() => new SupabaseService()).toThrow(
        'Missing Supabase configuration',
      );
    });
  });

  describe('client', () => {
    it('should return the supabase client', () => {
      expect(service.client).toBeDefined();
    });
  });

  describe('testConnection', () => {
    it('should return success when connection works', async () => {
      mockSupabaseClient.limit.mockResolvedValue({ data: [], error: null });

      const result = await service.testConnection();

      expect(result.success).toBe(true);
      expect(result.message).toBe('Connection successful');
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('customers');
      expect(mockSupabaseClient.select).toHaveBeenCalledWith('count');
      expect(mockSupabaseClient.limit).toHaveBeenCalledWith(1);
    });

    it('should return error when database query fails', async () => {
      const errorMessage = 'Database connection failed';
      mockSupabaseClient.limit.mockResolvedValue({
        data: null,
        error: { message: errorMessage },
      });

      const result = await service.testConnection();

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('should handle exceptions gracefully', async () => {
      const errorMessage = 'Network error';
      mockSupabaseClient.limit.mockRejectedValue(new Error(errorMessage));

      const result = await service.testConnection();

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });

  describe('testInsert', () => {
    it('should return success when insert works', async () => {
      const mockData = [{ id: 'test-id', name: 'Test Customer' }];
      mockSupabaseClient.select.mockResolvedValue({
        data: mockData,
        error: null,
      });

      const result = await service.testInsert();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockData);
      expect(result.message).toBe('Insert successful');
      expect(mockSupabaseClient.from).toHaveBeenCalledWith('customers');
      expect(mockSupabaseClient.insert).toHaveBeenCalledWith({
        phone_e164: '+34600999888',
        phone_hash_sha256: expect.stringContaining('test_nestjs_'),
        name: 'Test Customer from NestJS',
      });
    });

    it('should return error when insert fails', async () => {
      const errorMessage = 'Insert failed';
      mockSupabaseClient.select.mockResolvedValue({
        data: null,
        error: { message: errorMessage },
      });

      const result = await service.testInsert();

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });

    it('should handle exceptions gracefully', async () => {
      const errorMessage = 'Network error';
      mockSupabaseClient.select.mockRejectedValue(new Error(errorMessage));

      const result = await service.testInsert();

      expect(result.success).toBe(false);
      expect(result.message).toBe(errorMessage);
    });
  });
});
