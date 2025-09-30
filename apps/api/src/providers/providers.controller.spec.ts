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
});