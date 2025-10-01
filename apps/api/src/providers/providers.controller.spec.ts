import { Test, TestingModule } from '@nestjs/testing';
import { ProvidersController } from './providers.controller';
import { ProvidersService } from './providers.service';
import { CreateProviderDto } from './dto/create-provider.dto';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('ProvidersController', () => {
  let controller: ProvidersController;
  let service: ProvidersService;

  const mockProvider = {
    id: '01JBRS1234567890ABCDEFGHIJ',
    name: 'Test Provider',
    type: 'activity' as const,
    contact_info: {
      phone: '+573001234567',
      email: 'test@provider.com',
      address: 'Test Address 123',
    },
    pricing_rules: {
      base_price_cents: 50000,
      currency: 'cop',
    },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const mockProvidersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    checkDependencies: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    bulkDelete: jest.fn(),
    bulkUpdate: jest.fn(),
    exportToCsv: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProvidersController],
      providers: [
        {
          provide: ProvidersService,
          useValue: mockProvidersService,
        },
      ],
    }).compile();

    controller = module.get<ProvidersController>(ProvidersController);
    service = module.get<ProvidersService>(ProvidersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new provider', async () => {
      const createDto: CreateProviderDto = {
        name: 'Test Provider',
        type: 'activity' as any,
        contact_info: {
          phone: '+573001234567',
          email: 'test@provider.com',
        },
      };

      mockProvidersService.create.mockResolvedValue({
        success: true,
        data: mockProvider,
      });

      const result = await controller.create(createDto);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockProvider);
      expect(service.create).toHaveBeenCalledWith(createDto);
    });

    it('should throw error for invalid data', async () => {
      const createDto: CreateProviderDto = {
        name: '',
        type: 'activity' as any,
        contact_info: {
          phone: 'invalid-phone',
          email: 'invalid-email',
        },
      };

      mockProvidersService.create.mockRejectedValue(
        new Error('Validation failed'),
      );

      await expect(controller.create(createDto)).rejects.toThrow();
    });
  });

  describe('findAll', () => {
    it('should return paginated list of providers', async () => {
      const mockResponse = {
        success: true,
        data: [mockProvider],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockProvidersService.findAll.mockResolvedValue(mockResponse);

      const result = await controller.findAll('1', '10');

      expect(result).toEqual(mockResponse);
      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: undefined,
        type: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
      });
    });

    it('should filter providers by type', async () => {
      const mockResponse = {
        success: true,
        data: [mockProvider],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockProvidersService.findAll.mockResolvedValue(mockResponse);

      await controller.findAll('1', '10', undefined, 'activity');

      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: undefined,
        type: 'activity',
        sortBy: 'name',
        sortOrder: 'asc',
      });
    });

    it('should search providers by name', async () => {
      const mockResponse = {
        success: true,
        data: [mockProvider],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockProvidersService.findAll.mockResolvedValue(mockResponse);

      await controller.findAll('1', '10', 'Test');

      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: 'Test',
        type: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
      });
    });

    it('should sort providers', async () => {
      const mockResponse = {
        success: true,
        data: [mockProvider],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockProvidersService.findAll.mockResolvedValue(mockResponse);

      await controller.findAll('1', '10', undefined, undefined, 'created_at', 'desc');

      expect(service.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        search: undefined,
        type: undefined,
        sortBy: 'created_at',
        sortOrder: 'desc',
      });
    });
  });

  describe('findOne', () => {
    it('should return a provider by id', async () => {
      mockProvidersService.findOne.mockResolvedValue({
        success: true,
        data: mockProvider,
      });

      const result = await controller.findOne('01JBRS1234567890ABCDEFGHIJ');

      expect(result.data).toEqual(mockProvider);
      expect(service.findOne).toHaveBeenCalledWith('01JBRS1234567890ABCDEFGHIJ');
    });

    it('should throw NotFoundException for non-existent provider', async () => {
      mockProvidersService.findOne.mockRejectedValue(
        new NotFoundException('Provider not found'),
      );

      await expect(
        controller.findOne('01JBRS0000000000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('checkDependencies', () => {
    it('should return dependencies for a provider', async () => {
      const mockDependencies = {
        success: true,
        data: {
          hasActivities: true,
          activityCount: 5,
        },
      };

      mockProvidersService.checkDependencies.mockResolvedValue(
        mockDependencies,
      );

      const result = await controller.checkDependencies(
        '01JBRS1234567890ABCDEFGHIJ',
      );

      expect(result).toEqual(mockDependencies);
      expect(service.checkDependencies).toHaveBeenCalledWith(
        '01JBRS1234567890ABCDEFGHIJ',
      );
    });

    it('should return no dependencies for provider without activities', async () => {
      const mockDependencies = {
        success: true,
        data: {
          hasActivities: false,
          activityCount: 0,
        },
      };

      mockProvidersService.checkDependencies.mockResolvedValue(
        mockDependencies,
      );

      const result = await controller.checkDependencies(
        '01JBRS1234567890ABCDEFGHIJ',
      );

      expect(result.data.hasActivities).toBe(false);
      expect(result.data.activityCount).toBe(0);
    });
  });

  describe('update', () => {
    it('should update a provider', async () => {
      const updateData = {
        name: 'Updated Provider',
      };

      const updatedProvider = {
        ...mockProvider,
        ...updateData,
      };

      mockProvidersService.update.mockResolvedValue({
        success: true,
        data: updatedProvider,
      });

      const result = await controller.update(
        '01JBRS1234567890ABCDEFGHIJ',
        updateData,
      );

      expect(result.data.name).toBe('Updated Provider');
      expect(service.update).toHaveBeenCalledWith(
        '01JBRS1234567890ABCDEFGHIJ',
        updateData,
      );
    });

    it('should throw NotFoundException for non-existent provider', async () => {
      mockProvidersService.update.mockRejectedValue(
        new NotFoundException('Provider not found'),
      );

      await expect(
        controller.update('01JBRS0000000000000000000', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should delete a provider without dependencies', async () => {
      mockProvidersService.delete.mockResolvedValue({
        success: true,
        message: 'Provider deleted successfully',
      });

      const result = await controller.delete('01JBRS1234567890ABCDEFGHIJ');

      expect(result.success).toBe(true);
      expect(service.delete).toHaveBeenCalledWith('01JBRS1234567890ABCDEFGHIJ');
    });

    it('should throw BadRequestException when provider has dependencies', async () => {
      mockProvidersService.delete.mockRejectedValue(
        new BadRequestException('Cannot delete provider with activities'),
      );

      await expect(
        controller.delete('01JBRS1234567890ABCDEFGHIJ'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException for non-existent provider', async () => {
      mockProvidersService.delete.mockRejectedValue(
        new NotFoundException('Provider not found'),
      );

      await expect(
        controller.delete('01JBRS0000000000000000000'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('bulkDelete', () => {
    it('should bulk delete providers successfully', async () => {
      const ids = ['01JBRS1111111111111111111', '01JBRS2222222222222222222'];
      const result = {
        success: true,
        message: 'Successfully deleted 2 provider(s)',
        deletedCount: 2,
      };

      mockProvidersService.bulkDelete.mockResolvedValue(result);

      const response = await controller.bulkDelete({ ids });

      expect(service.bulkDelete).toHaveBeenCalledWith(ids);
      expect(response).toEqual(result);
    });

    it('should throw BadRequestException when no IDs provided', async () => {
      mockProvidersService.bulkDelete.mockRejectedValue(
        new BadRequestException('No provider IDs provided'),
      );

      await expect(controller.bulkDelete({ ids: [] })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when providers have dependencies', async () => {
      mockProvidersService.bulkDelete.mockRejectedValue(
        new BadRequestException('Cannot delete providers with activities'),
      );

      await expect(
        controller.bulkDelete({
          ids: ['01JBRS1111111111111111111', '01JBRS2222222222222222222'],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('bulkUpdate', () => {
    it('should bulk update providers successfully', async () => {
      const ids = ['01JBRS1111111111111111111', '01JBRS2222222222222222222'];
      const updates = { type: 'accommodation' as const };
      const result = {
        success: true,
        message: 'Successfully updated 2 provider(s)',
        updatedCount: 2,
        data: [mockProvider, mockProvider],
      };

      mockProvidersService.bulkUpdate.mockResolvedValue(result);

      const response = await controller.bulkUpdate({ ids, updates });

      expect(service.bulkUpdate).toHaveBeenCalledWith(ids, updates);
      expect(response).toEqual(result);
    });

    it('should throw BadRequestException when no IDs provided', async () => {
      mockProvidersService.bulkUpdate.mockRejectedValue(
        new BadRequestException('No provider IDs provided'),
      );

      await expect(
        controller.bulkUpdate({ ids: [], updates: {} }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when no updates provided', async () => {
      mockProvidersService.bulkUpdate.mockRejectedValue(
        new BadRequestException('No update data provided'),
      );

      await expect(
        controller.bulkUpdate({
          ids: ['01JBRS1111111111111111111'],
          updates: {},
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('exportCsv', () => {
    it('should export providers to CSV', async () => {
      const csvData = 'id,name,type,contact_email,contact_phone,created_at\n';
      mockProvidersService.exportToCsv.mockResolvedValue(csvData);

      const mockResponse = {
        send: jest.fn(),
      };

      await controller.exportCsv(undefined, mockResponse as any);

      expect(service.exportToCsv).toHaveBeenCalledWith(undefined);
      expect(mockResponse.send).toHaveBeenCalledWith(csvData);
    });

    it('should export filtered providers to CSV', async () => {
      const csvData = 'id,name,type,contact_email,contact_phone,created_at\n';
      mockProvidersService.exportToCsv.mockResolvedValue(csvData);

      const mockResponse = {
        send: jest.fn(),
      };

      await controller.exportCsv('activity', mockResponse as any);

      expect(service.exportToCsv).toHaveBeenCalledWith('activity');
      expect(mockResponse.send).toHaveBeenCalledWith(csvData);
    });
  });
});