import { Test, TestingModule } from '@nestjs/testing';
import { CustomersController } from './customers.controller';
import { CustomersService } from './customers.service';
import { SupabaseService } from '../shared/database/supabase.service';
import { NotFoundException } from '@nestjs/common';

describe('CustomersController', () => {
  let controller: CustomersController;
  let service: CustomersService;

  const mockCustomer = {
    id: '01HZ8K9XMWQT7R2F4YKGB3N5S7',
    phone_e164: '+573001234567',
    phone_hash_sha256:
      'abc123def456abc123def456abc123def456abc123def456abc123def456abc1',
    name: 'Test Customer',
    created_at: '2025-09-01T00:00:00Z',
    updated_at: '2025-09-01T00:00:00Z',
  };

  const mockCustomersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByPhoneHash: jest.fn(),
    update: jest.fn(),
    getWithReservations: jest.fn(),
    mergeCustomers: jest.fn(),
    generatePhoneHash: jest.fn(),
    upsertCustomer: jest.fn(),
    bulkDelete: jest.fn(),
    bulkUpdate: jest.fn(),
    exportToCsv: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        {
          provide: CustomersService,
          useValue: mockCustomersService,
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

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a new customer', async () => {
      const createDto = {
        phoneE164: '+573001234567',
        name: 'Test Customer',
      };

      mockCustomersService.create.mockResolvedValue({
        success: true,
        data: mockCustomer,
      });

      const result = await controller.create(createDto);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockCustomer);
      expect(service.create).toHaveBeenCalledWith(createDto);
    });

    it('should validate E.164 phone format', async () => {
      const createDto = {
        phoneE164: '123456789', // Invalid format
        name: 'Test Customer',
      };

      mockCustomersService.create.mockRejectedValue(
        new Error('Phone must be in E.164 format'),
      );

      await expect(controller.create(createDto)).rejects.toThrow();
    });
  });

  describe('findAll', () => {
    it('should return paginated list of customers', async () => {
      const mockResponse = {
        success: true,
        data: [mockCustomer],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      };

      mockCustomersService.findAll.mockResolvedValue(mockResponse);

      const result = await controller.findAll('1', '10');

      expect(result).toEqual(mockResponse);
      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: undefined,
      });
    });

    it('should search customers by name', async () => {
      const mockResponse = {
        success: true,
        data: [mockCustomer],
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      };

      mockCustomersService.findAll.mockResolvedValue(mockResponse);

      await controller.findAll('1', '10', 'Test');

      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: 'Test',
      });
    });
  });

  describe('findOne', () => {
    it('should return a customer by id', async () => {
      mockCustomersService.findOne.mockResolvedValue({
        success: true,
        data: mockCustomer,
      });

      const result = await controller.findOne('01HZ8K9XMWQT7R2F4YKGB3N5S7');

      expect(result.data).toEqual(mockCustomer);
      expect(service.findOne).toHaveBeenCalledWith(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
      );
    });

    it('should throw NotFoundException for non-existent customer', async () => {
      mockCustomersService.findOne.mockRejectedValue(
        new NotFoundException('Customer not found'),
      );

      await expect(
        controller.findOne('01HZ8K0000000000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByPhoneHash', () => {
    it('should find customer by phone hash', async () => {
      const phoneHash =
        'abc123def456abc123def456abc123def456abc123def456abc123def456abc1';

      mockCustomersService.findByPhoneHash.mockResolvedValue({
        success: true,
        data: mockCustomer,
      });

      const result = await controller.findByPhoneHash(phoneHash);

      expect(result.data).toEqual(mockCustomer);
      expect(service.findByPhoneHash).toHaveBeenCalledWith(phoneHash);
    });

    it('should throw NotFoundException for non-existent phone hash', async () => {
      mockCustomersService.findByPhoneHash.mockRejectedValue(
        new NotFoundException('Customer with phone hash not found'),
      );

      await expect(controller.findByPhoneHash('invalidhash')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update a customer', async () => {
      const updateDto = {
        name: 'Updated Name',
      };

      const updatedCustomer = {
        ...mockCustomer,
        ...updateDto,
      };

      mockCustomersService.update.mockResolvedValue({
        success: true,
        data: updatedCustomer,
      });

      const result = await controller.update(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        updateDto,
      );

      expect(result.data.name).toBe('Updated Name');
      expect(service.update).toHaveBeenCalledWith(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        updateDto,
      );
    });

    it('should update phone and regenerate hash', async () => {
      const updateDto = {
        phoneE164: '+573009876543',
      };

      mockCustomersService.update.mockResolvedValue({
        success: true,
        data: {
          ...mockCustomer,
          phone_e164: '+573009876543',
          phone_hash_sha256: 'newhash123',
        },
      });

      const result = await controller.update(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        updateDto,
      );

      expect(result.data.phone_e164).toBe('+573009876543');
      expect(service.update).toHaveBeenCalledWith(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        updateDto,
      );
    });
  });

  describe('getWithReservations', () => {
    it('should return customer with reservations', async () => {
      const mockCustomerWithReservations = {
        ...mockCustomer,
        reservations: [
          {
            id: '01JBRS1234567890ABCDEFGHIJ',
            activity_title: 'Test Activity',
            date: '2025-10-01',
            status: 'confirmed',
            total_amount_cents: 50000,
            currency: 'cop',
          },
        ],
      };

      mockCustomersService.getWithReservations.mockResolvedValue({
        success: true,
        data: mockCustomerWithReservations,
      });

      const result = await controller.getWithReservations(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
      );

      expect(result.data.reservations).toHaveLength(1);
      expect(service.getWithReservations).toHaveBeenCalledWith(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
      );
    });
  });

  describe('mergeCustomers', () => {
    it('should merge duplicate customers', async () => {
      mockCustomersService.mergeCustomers.mockResolvedValue({
        success: true,
        data: mockCustomer,
        message: 'Customers merged successfully',
      });

      const result = await controller.mergeCustomers(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        { duplicate_customer_id: '01HZ8K0000000000000000001' },
      );

      expect(result.success).toBe(true);
      expect(result.message).toBe('Customers merged successfully');
      expect(service.mergeCustomers).toHaveBeenCalledWith(
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        '01HZ8K0000000000000000001',
      );
    });

    it('should throw error if customer not found', async () => {
      mockCustomersService.mergeCustomers.mockRejectedValue(
        new NotFoundException('One or both customers not found'),
      );

      await expect(
        controller.mergeCustomers('01HZ8K9XMWQT7R2F4YKGB3N5S7', {
          duplicate_customer_id: '01HZ8K0000000000000000001',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('generatePhoneHash', () => {
    it('should generate SHA256 hash for phone number', async () => {
      const phoneHash =
        'abc123def456abc123def456abc123def456abc123def456abc123def456abc1';

      mockCustomersService.generatePhoneHash.mockResolvedValue(phoneHash);

      const result = await controller.generatePhoneHash({
        phone_e164: '+573001234567',
      });

      expect(result.success).toBe(true);
      expect(result.phone_hash).toBe(phoneHash);
      expect(service.generatePhoneHash).toHaveBeenCalledWith('+573001234567');
    });

    it('should validate E.164 format before generating hash', async () => {
      mockCustomersService.generatePhoneHash.mockRejectedValue(
        new Error('Invalid phone format'),
      );

      await expect(
        controller.generatePhoneHash({ phone_e164: 'invalid' }),
      ).rejects.toThrow();
    });
  });

  describe('upsertCustomer', () => {
    it('should create a new customer if not exists', async () => {
      const dto = {
        phone_e164: '+573001234567',
        phone_hash_sha256:
          'abc123def456abc123def456abc123def456abc123def456abc123def456abc1',
        name: 'New Customer',
      };

      mockCustomersService.upsertCustomer.mockResolvedValue({
        success: true,
        data: mockCustomer,
      });

      const result = await controller.upsertCustomer(dto);

      expect(result.success).toBe(true);
      expect(service.upsertCustomer).toHaveBeenCalledWith(dto);
    });

    it('should update existing customer if found', async () => {
      const dto = {
        phone_e164: '+573001234567',
        phone_hash_sha256:
          'abc123def456abc123def456abc123def456abc123def456abc123def456abc1',
        name: 'Updated Name',
      };

      const updatedCustomer = {
        ...mockCustomer,
        name: 'Updated Name',
      };

      mockCustomersService.upsertCustomer.mockResolvedValue({
        success: true,
        data: updatedCustomer,
      });

      const result = await controller.upsertCustomer(dto);

      expect(result.data.name).toBe('Updated Name');
      expect(service.upsertCustomer).toHaveBeenCalledWith(dto);
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete customers successfully', async () => {
      const ids = [
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        '01HZ8K9XMWQT7R2F4YKGB3N5S8',
      ];
      const result = {
        success: true,
        message: 'Successfully deleted 2 customer(s)',
        deletedCount: 2,
      };

      mockCustomersService.bulkDelete.mockResolvedValue(result);

      const response = await controller.bulkDelete({ ids });

      expect(service.bulkDelete).toHaveBeenCalledWith(ids);
      expect(response).toEqual(result);
    });

    it('should throw error when no IDs provided', async () => {
      mockCustomersService.bulkDelete.mockRejectedValue(
        new Error('No customer IDs provided'),
      );

      await expect(controller.bulkDelete({ ids: [] })).rejects.toThrow(
        'No customer IDs provided',
      );
    });

    it('should throw error when customers have reservations', async () => {
      mockCustomersService.bulkDelete.mockRejectedValue(
        new Error('Cannot delete customers with existing reservations'),
      );

      await expect(
        controller.bulkDelete({
          ids: ['01HZ8K9XMWQT7R2F4YKGB3N5S7', '01HZ8K9XMWQT7R2F4YKGB3N5S8'],
        }),
      ).rejects.toThrow('Cannot delete customers with existing reservations');
    });
  });

  describe('bulkUpdate', () => {
    it('should bulk update customers successfully', async () => {
      const ids = [
        '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        '01HZ8K9XMWQT7R2F4YKGB3N5S8',
      ];
      const updates = { name: 'Updated Name' };
      const result = {
        success: true,
        message: 'Successfully updated 2 customer(s)',
        updatedCount: 2,
        data: [mockCustomer, mockCustomer],
      };

      mockCustomersService.bulkUpdate.mockResolvedValue(result);

      const response = await controller.bulkUpdate({ ids, updates });

      expect(service.bulkUpdate).toHaveBeenCalledWith(ids, updates);
      expect(response).toEqual(result);
    });

    it('should throw error when no IDs provided', async () => {
      mockCustomersService.bulkUpdate.mockRejectedValue(
        new Error('No customer IDs provided'),
      );

      await expect(
        controller.bulkUpdate({ ids: [], updates: {} }),
      ).rejects.toThrow('No customer IDs provided');
    });

    it('should throw error when no updates provided', async () => {
      mockCustomersService.bulkUpdate.mockRejectedValue(
        new Error('No update data provided'),
      );

      await expect(
        controller.bulkUpdate({
          ids: ['01HZ8K9XMWQT7R2F4YKGB3N5S7'],
          updates: {},
        }),
      ).rejects.toThrow('No update data provided');
    });
  });

  describe('exportCsv', () => {
    it('should export customers to CSV with masked phone numbers', async () => {
      const csvData =
        'id,name,phone_masked,created_at\n01HZ8K9XMWQT7R2F4YKGB3N5S7,"Test Customer","XXXXXXXXX567",2025-09-01T00:00:00Z\n';
      mockCustomersService.exportToCsv.mockResolvedValue(csvData);

      const mockResponse = {
        send: jest.fn(),
      };

      await controller.exportCsv(mockResponse as any);

      expect(service.exportToCsv).toHaveBeenCalled();
      expect(mockResponse.send).toHaveBeenCalledWith(csvData);
    });

    it('should export empty CSV when no customers exist', async () => {
      const csvData = 'id,name,phone_masked,created_at\n';
      mockCustomersService.exportToCsv.mockResolvedValue(csvData);

      const mockResponse = {
        send: jest.fn(),
      };

      await controller.exportCsv(mockResponse as any);

      expect(service.exportToCsv).toHaveBeenCalled();
      expect(mockResponse.send).toHaveBeenCalledWith(csvData);
    });
  });
});
