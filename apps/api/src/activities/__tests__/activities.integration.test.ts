import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { ActivitiesModule } from '../activities.module';
import { ActivitiesService } from '../activities.service';
import { CreateActivityDto } from '../dto/create-activity.dto';
import { UpdateActivityDto } from '../dto/update-activity.dto';
import { QueryActivitiesDto } from '../dto/query-activities.dto';

describe('Activities Integration Tests', () => {
  let app: INestApplication;
  let activitiesService: ActivitiesService;
  let authToken: string;
  let adminToken: string;
  let agentToken: string;

  const mockActivity = {
    id: '1',
    provider_id: '1',
    title: 'Test Activity',
    description: 'A test activity for integration testing',
    base_price_cents: 50000,
    currency: 'cop',
    capacity: 8,
    status: 'active',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    provider: {
      id: '1',
      name: 'Test Provider',
      contact_email: 'provider@test.com',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };

  const mockActivitiesService = {
    create: jest.fn().mockResolvedValue(mockActivity),
    findAll: jest.fn().mockResolvedValue({
      data: [mockActivity],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    }),
    findOne: jest.fn().mockResolvedValue(mockActivity),
    update: jest
      .fn()
      .mockResolvedValue({ ...mockActivity, title: 'Updated Activity' }),
    remove: jest
      .fn()
      .mockResolvedValue({ message: 'Activity deleted successfully' }),
    toggleStatus: jest
      .fn()
      .mockResolvedValue({ ...mockActivity, status: 'inactive' }),
    duplicate: jest.fn().mockResolvedValue({
      ...mockActivity,
      id: '2',
      title: 'Test Activity (Copia)',
    }),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [ActivitiesModule],
    })
      .overrideProvider(ActivitiesService)
      .useValue(mockActivitiesService)
      .compile();

    app = moduleFixture.createNestApplication();
    activitiesService = moduleFixture.get<ActivitiesService>(ActivitiesService);

    await app.init();

    // Mock JWT tokens for testing
    adminToken = 'Bearer mock-admin-jwt-token';
    agentToken = 'Bearer mock-agent-jwt-token';
    authToken = adminToken; // Default to admin for most tests
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /activities', () => {
    const createActivityDto: CreateActivityDto = {
      provider_id: '1',
      title: 'New Activity',
      description: 'A new activity for testing',
      base_price_cents: 75000,
      currency: 'cop',
      capacity: 10,
      status: 'draft',
    };

    it('should create a new activity with admin role', async () => {
      const response = await request(app.getHttpServer())
        .post('/activities')
        .set('Authorization', adminToken)
        .send(createActivityDto)
        .expect(201);

      expect(response.body).toEqual(mockActivity);
      expect(activitiesService.create).toHaveBeenCalledWith(createActivityDto);
    });

    it('should return 403 for agent role trying to create activity', async () => {
      await request(app.getHttpServer())
        .post('/activities')
        .set('Authorization', agentToken)
        .send(createActivityDto)
        .expect(403);

      expect(activitiesService.create).not.toHaveBeenCalled();
    });

    it('should return 401 for unauthenticated request', async () => {
      await request(app.getHttpServer())
        .post('/activities')
        .send(createActivityDto)
        .expect(401);

      expect(activitiesService.create).not.toHaveBeenCalled();
    });

    it('should validate required fields', async () => {
      const invalidDto = { ...createActivityDto };
      delete invalidDto.title;

      await request(app.getHttpServer())
        .post('/activities')
        .set('Authorization', adminToken)
        .send(invalidDto)
        .expect(400);

      expect(activitiesService.create).not.toHaveBeenCalled();
    });

    it('should validate price constraints', async () => {
      const invalidDto = { ...createActivityDto, base_price_cents: -1000 };

      await request(app.getHttpServer())
        .post('/activities')
        .set('Authorization', adminToken)
        .send(invalidDto)
        .expect(400);

      expect(activitiesService.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /activities', () => {
    it('should return paginated activities list', async () => {
      const response = await request(app.getHttpServer())
        .get('/activities')
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body).toEqual({
        data: [mockActivity],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
      expect(activitiesService.findAll).toHaveBeenCalledWith({});
    });

    it('should handle search query parameter', async () => {
      const queryDto: QueryActivitiesDto = { search: 'test' };

      await request(app.getHttpServer())
        .get('/activities?search=test')
        .set('Authorization', authToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalledWith(queryDto);
    });

    it('should handle provider filter', async () => {
      const queryDto: QueryActivitiesDto = { provider_id: '1' };

      await request(app.getHttpServer())
        .get('/activities?provider_id=1')
        .set('Authorization', authToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalledWith(queryDto);
    });

    it('should handle status filter', async () => {
      const queryDto: QueryActivitiesDto = { status: 'active' };

      await request(app.getHttpServer())
        .get('/activities?status=active')
        .set('Authorization', authToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalledWith(queryDto);
    });

    it('should handle pagination parameters', async () => {
      const queryDto: QueryActivitiesDto = { page: 2, limit: 5 };

      await request(app.getHttpServer())
        .get('/activities?page=2&limit=5')
        .set('Authorization', authToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalledWith(queryDto);
    });

    it('should handle sorting parameters', async () => {
      const queryDto: QueryActivitiesDto = {
        sortBy: 'title',
        sortOrder: 'desc',
      };

      await request(app.getHttpServer())
        .get('/activities?sortBy=title&sortOrder=desc')
        .set('Authorization', authToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalledWith(queryDto);
    });

    it('should work for agent role (read access)', async () => {
      await request(app.getHttpServer())
        .get('/activities')
        .set('Authorization', agentToken)
        .expect(200);

      expect(activitiesService.findAll).toHaveBeenCalled();
    });
  });

  describe('GET /activities/:id', () => {
    it('should return specific activity', async () => {
      const response = await request(app.getHttpServer())
        .get('/activities/1')
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body).toEqual(mockActivity);
      expect(activitiesService.findOne).toHaveBeenCalledWith('1');
    });

    it('should return 404 for non-existent activity', async () => {
      mockActivitiesService.findOne.mockRejectedValueOnce(
        new Error('Activity not found'),
      );

      await request(app.getHttpServer())
        .get('/activities/999')
        .set('Authorization', authToken)
        .expect(404);
    });

    it('should work for agent role', async () => {
      await request(app.getHttpServer())
        .get('/activities/1')
        .set('Authorization', agentToken)
        .expect(200);

      expect(activitiesService.findOne).toHaveBeenCalledWith('1');
    });
  });

  describe('PUT /activities/:id', () => {
    const updateActivityDto: UpdateActivityDto = {
      title: 'Updated Activity',
      description: 'Updated description',
      base_price_cents: 60000,
    };

    it('should update activity with admin role', async () => {
      const response = await request(app.getHttpServer())
        .put('/activities/1')
        .set('Authorization', adminToken)
        .send(updateActivityDto)
        .expect(200);

      expect(response.body).toEqual({
        ...mockActivity,
        title: 'Updated Activity',
      });
      expect(activitiesService.update).toHaveBeenCalledWith(
        '1',
        updateActivityDto,
      );
    });

    it('should return 403 for agent role', async () => {
      await request(app.getHttpServer())
        .put('/activities/1')
        .set('Authorization', agentToken)
        .send(updateActivityDto)
        .expect(403);

      expect(activitiesService.update).not.toHaveBeenCalled();
    });

    it('should validate update data', async () => {
      const invalidDto = { base_price_cents: -500 };

      await request(app.getHttpServer())
        .put('/activities/1')
        .set('Authorization', adminToken)
        .send(invalidDto)
        .expect(400);

      expect(activitiesService.update).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /activities/:id', () => {
    it('should delete activity with admin role', async () => {
      const response = await request(app.getHttpServer())
        .delete('/activities/1')
        .set('Authorization', adminToken)
        .expect(200);

      expect(response.body).toEqual({
        message: 'Activity deleted successfully',
      });
      expect(activitiesService.remove).toHaveBeenCalledWith('1');
    });

    it('should return 403 for agent role', async () => {
      await request(app.getHttpServer())
        .delete('/activities/1')
        .set('Authorization', agentToken)
        .expect(403);

      expect(activitiesService.remove).not.toHaveBeenCalled();
    });

    it('should return 404 for non-existent activity', async () => {
      mockActivitiesService.remove.mockRejectedValueOnce(
        new Error('Activity not found'),
      );

      await request(app.getHttpServer())
        .delete('/activities/999')
        .set('Authorization', adminToken)
        .expect(404);
    });
  });

  describe('PATCH /activities/:id/toggle-status', () => {
    it('should toggle activity status with admin role', async () => {
      const response = await request(app.getHttpServer())
        .patch('/activities/1/toggle-status')
        .set('Authorization', adminToken)
        .expect(200);

      expect(response.body).toEqual({ ...mockActivity, status: 'inactive' });
      expect(activitiesService.toggleStatus).toHaveBeenCalledWith('1');
    });

    it('should return 403 for agent role', async () => {
      await request(app.getHttpServer())
        .patch('/activities/1/toggle-status')
        .set('Authorization', agentToken)
        .expect(403);

      expect(activitiesService.toggleStatus).not.toHaveBeenCalled();
    });
  });

  describe('POST /activities/:id/duplicate', () => {
    it('should duplicate activity with admin role', async () => {
      const response = await request(app.getHttpServer())
        .post('/activities/1/duplicate')
        .set('Authorization', adminToken)
        .expect(201);

      expect(response.body).toEqual({
        ...mockActivity,
        id: '2',
        title: 'Test Activity (Copia)',
      });
      expect(activitiesService.duplicate).toHaveBeenCalledWith('1');
    });

    it('should return 403 for agent role', async () => {
      await request(app.getHttpServer())
        .post('/activities/1/duplicate')
        .set('Authorization', agentToken)
        .expect(403);

      expect(activitiesService.duplicate).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle service errors gracefully', async () => {
      mockActivitiesService.findAll.mockRejectedValueOnce(
        new Error('Database connection error'),
      );

      await request(app.getHttpServer())
        .get('/activities')
        .set('Authorization', authToken)
        .expect(500);
    });

    it('should return proper error format', async () => {
      mockActivitiesService.findOne.mockRejectedValueOnce(
        new Error('Activity not found'),
      );

      const response = await request(app.getHttpServer())
        .get('/activities/999')
        .set('Authorization', authToken)
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('Idempotency', () => {
    it('should handle idempotency key for create operations', async () => {
      const createActivityDto: CreateActivityDto = {
        provider_id: '1',
        title: 'Idempotent Activity',
        description: 'Testing idempotency',
        base_price_cents: 75000,
        currency: 'cop',
        capacity: 10,
        status: 'draft',
      };

      const idempotencyKey = 'test-key-123';

      await request(app.getHttpServer())
        .post('/activities')
        .set('Authorization', adminToken)
        .set('Idempotency-Key', idempotencyKey)
        .send(createActivityDto)
        .expect(201);

      expect(activitiesService.create).toHaveBeenCalledWith(createActivityDto);
    });
  });
});
