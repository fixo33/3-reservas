import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { QueryActivitiesDto } from './dto/query-activities.dto';

describe('ActivitiesController', () => {
  let controller: ActivitiesController;
  let service: ActivitiesService;

  const mockActivitiesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    toggleStatus: jest.fn(),
    duplicate: jest.fn(),
    remove: jest.fn(),
  };

  const mockActivity = {
    id: '01JBRS1234567890ABCDEFGHIJ',
    provider_id: '01JBRS1234567890ABCDEFGHIK',
    title: 'Tour de Snorkel en Arrecife',
    description: 'Experiencia submarina única',
    base_price_cents: 7500000,
    currency: 'COP',
    capacity: 8,
    status: 'active',
    created_at: '2025-01-15T10:00:00Z',
    updated_at: '2025-01-15T10:00:00Z',
    provider: {
      id: '01JBRS1234567890ABCDEFGHIK',
      name: 'Aventuras Marinas',
      contact_email: 'info@aventurasmarinas.com',
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivitiesController],
      providers: [
        {
          provide: ActivitiesService,
          useValue: mockActivitiesService,
        },
      ],
    }).compile();

    controller = module.get<ActivitiesController>(ActivitiesController);
    service = module.get<ActivitiesService>(ActivitiesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a new activity', async () => {
      const createActivityDto: CreateActivityDto = {
        provider_id: '01JBRS1234567890ABCDEFGHIK',
        title: 'Nueva Actividad',
        description: 'Descripción de la actividad',
        base_price_cents: 5000000,
        currency: 'COP',
        capacity: 10,
        status: 'draft',
      };

      const expectedResult = { success: true, data: mockActivity };
      mockActivitiesService.create.mockResolvedValue(expectedResult);

      const result = await controller.create(createActivityDto);

      expect(service.create).toHaveBeenCalledWith(createActivityDto);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('findAll', () => {
    it('should return paginated list of activities', async () => {
      const queryDto: QueryActivitiesDto = {
        page: 1,
        limit: 10,
        sortBy: 'title',
        sortOrder: 'asc',
      };

      const expectedResult = {
        success: true,
        data: [mockActivity],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      mockActivitiesService.findAll.mockResolvedValue(expectedResult);

      const result = await controller.findAll(queryDto);

      expect(service.findAll).toHaveBeenCalledWith(queryDto);
      expect(result).toEqual(expectedResult);
    });

    it('should apply search filter', async () => {
      const queryDto: QueryActivitiesDto = {
        search: 'snorkel',
        page: 1,
        limit: 10,
      };

      mockActivitiesService.findAll.mockResolvedValue({
        success: true,
        data: [mockActivity],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });

      await controller.findAll(queryDto);

      expect(service.findAll).toHaveBeenCalledWith(queryDto);
    });
  });

  describe('findOne', () => {
    it('should return a single activity', async () => {
      const activityId = '01JBRS1234567890ABCDEFGHIJ';
      const expectedResult = { success: true, data: mockActivity };

      mockActivitiesService.findOne.mockResolvedValue(expectedResult);

      const result = await controller.findOne(activityId);

      expect(service.findOne).toHaveBeenCalledWith(activityId);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('update', () => {
    it('should update an activity', async () => {
      const activityId = '01JBRS1234567890ABCDEFGHIJ';
      const updateDto: UpdateActivityDto = {
        title: 'Título Actualizado',
        base_price_cents: 8000000,
      };

      const updatedActivity = { ...mockActivity, ...updateDto };
      const expectedResult = { success: true, data: updatedActivity };

      mockActivitiesService.update.mockResolvedValue(expectedResult);

      const result = await controller.update(activityId, updateDto);

      expect(service.update).toHaveBeenCalledWith(activityId, updateDto);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('toggleStatus', () => {
    it('should toggle activity status', async () => {
      const activityId = '01JBRS1234567890ABCDEFGHIJ';
      const toggledActivity = { ...mockActivity, status: 'inactive' };
      const expectedResult = {
        success: true,
        data: toggledActivity,
        message: 'Activity deactivated successfully',
      };

      mockActivitiesService.toggleStatus.mockResolvedValue(expectedResult);

      const result = await controller.toggleStatus(activityId);

      expect(service.toggleStatus).toHaveBeenCalledWith(activityId);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('duplicate', () => {
    it('should duplicate an activity', async () => {
      const activityId = '01JBRS1234567890ABCDEFGHIJ';
      const duplicatedActivity = {
        ...mockActivity,
        id: '01JBRS1234567890ABCDEFGHIL',
        title: 'Tour de Snorkel en Arrecife (Copia)',
        status: 'draft',
      };
      const expectedResult = {
        success: true,
        data: duplicatedActivity,
        message: 'Activity duplicated successfully',
      };

      mockActivitiesService.duplicate.mockResolvedValue(expectedResult);

      const result = await controller.duplicate(activityId);

      expect(service.duplicate).toHaveBeenCalledWith(activityId);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('remove', () => {
    it('should remove an activity', async () => {
      const activityId = '01JBRS1234567890ABCDEFGHIJ';
      const expectedResult = {
        success: true,
        message: 'Activity deleted successfully',
      };

      mockActivitiesService.remove.mockResolvedValue(expectedResult);

      const result = await controller.remove(activityId);

      expect(service.remove).toHaveBeenCalledWith(activityId);
      expect(result).toEqual(expectedResult);
    });
  });
});
