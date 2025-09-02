import { Test, TestingModule } from '@nestjs/testing';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { SupabaseService } from '../shared/database/supabase.service';

describe('CustomersController', () => {
  let controller: CustomersController;
  let service: CustomersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        {
          provide: CustomersService,
          useValue: {
            upsertCustomer: jest.fn(),
          },
        },
        {
          provide: SupabaseService,
          useValue: {
            client: {},
          },
        },
      ],
    }).compile();

    controller = module.get<CustomersController>(CustomersController);
    service = module.get<CustomersService>(CustomersService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('upsertCustomer', () => {
    it('should create a new customer', async () => {
      const mockCustomer = {
        id: '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        phone_e164: '+34600123456',
        phone_hash_sha256: 'abc123',
        created_at: '2025-09-01T00:00:00Z',
        updated_at: '2025-09-01T00:00:00Z',
      };

      const dto = {
        phone_e164: '+34600123456',
        phone_hash_sha256: 'abc123',
        correlation_id: 'req_test123',
      };

      jest.spyOn(service, 'upsertCustomer').mockResolvedValue(mockCustomer);

      const result = await controller.upsertCustomer(dto);

      expect(result).toEqual(mockCustomer);
      expect(service.upsertCustomer).toHaveBeenCalledWith(dto);
    });

    it('should throw validation error for missing fields', async () => {
      const dto = {
        phone_e164: '',
        phone_hash_sha256: 'abc123',
        correlation_id: 'req_test123',
      };

      await expect(controller.upsertCustomer(dto)).rejects.toThrow();
    });
  });
});
