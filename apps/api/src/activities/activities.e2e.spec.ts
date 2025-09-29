import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { ActivitiesModule } from './activities.module';
import { SupabaseService } from '../shared/supabase.service';

describe('Activities (e2e)', () => {
  let app: INestApplication;
  let supabaseService: SupabaseService;

  const mockSupabaseClient = {
    from: jest.fn(() => ({
      insert: jest.fn(() => ({
        select: jest.fn(() => ({
          single: jest.fn(),
        })),
      })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(),
        })),
        order: jest.fn(() => ({
          range: jest.fn(),
        })),
        range: jest.fn(),
      })),
      update: jest.fn(() => ({
        eq: jest.fn(() => ({
          select: jest.fn(() => ({
            single: jest.fn(),
          })),
        })),
      })),
      delete: jest.fn(() => ({
        eq: jest.fn(),
      })),
    })),
  };

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [ActivitiesModule],
    })
      .overrideProvider(SupabaseService)
      .useValue({
        client: mockSupabaseClient,
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());

    supabaseService = moduleFixture.get<SupabaseService>(SupabaseService);

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('/activities (POST)', () => {
    it('should create a new activity', async () => {
      const createActivityDto = {
        provider_id: '01JBRS1234567890ABCDEFGHIK',
        title: 'Nueva Actividad de Prueba',
        description: 'Descripción de la actividad de prueba',
        base_price_cents: 5000000,
        currency: 'COP',
        capacity: 10,
        status: 'draft',
      };

      const mockActivity = {
        id: '01JBRS1234567890ABCDEFGHIJ',
        ...createActivityDto,
        created_at: '2025-01-15T10:00:00Z',
        updated_at: '2025-01-15T10:00:00Z',
        provider: {
          id: '01JBRS1234567890ABCDEFGHIK',
          name: 'Proveedor de Prueba',
          contact_email: 'test@provider.com',
          created_at: '2025-01-01T00:00:00Z',
          updated_at: '2025-01-01T00:00:00Z',
        },
      };

      // Mock provider check
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: { id: '01JBRS1234567890ABCDEFGHIK' },
              error: null,
            }),
          })),
        })),
      });

      // Mock activity creation
      mockSupabaseClient.from.mockReturnValueOnce({
        insert: jest.fn(() => ({
          select: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: mockActivity,
              error: null,
            }),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .post('/activities')
        .send(createActivityDto)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(createActivityDto.title);
    });

    it('should validate required fields', async () => {
      const invalidDto = {
        provider_id: '01JBRS1234567890ABCDEFGHIK',
        // title missing
        base_price_cents: 0, // invalid (must be > 0)
        capacity: 0, // invalid (must be >= 1)
      };

      await request(app.getHttpServer())
        .post('/activities')
        .send(invalidDto)
        .expect(400);
    });
  });

  describe('/activities (GET)', () => {
    it('should return paginated list of activities', async () => {
      const mockActivities = [
        {
          id: '01JBRS1234567890ABCDEFGHIJ',
          provider_id: '01JBRS1234567890ABCDEFGHIK',
          title: 'Actividad 1',
          base_price_cents: 5000000,
          capacity: 10,
          status: 'active',
          provider: {
            id: '01JBRS1234567890ABCDEFGHIK',
            name: 'Proveedor 1',
          },
        },
      ];

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          or: jest.fn(() => ({
            eq: jest.fn(() => ({
              order: jest.fn(() => ({
                range: jest.fn().mockResolvedValue({
                  data: mockActivities,
                  error: null,
                  count: 1,
                }),
              })),
            })),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .get('/activities')
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.total).toBe(1);
    });

    it('should apply search filter', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          or: jest.fn(() => ({
            order: jest.fn(() => ({
              range: jest.fn().mockResolvedValue({
                data: [],
                error: null,
                count: 0,
              }),
            })),
          })),
        })),
      });

      await request(app.getHttpServer())
        .get('/activities')
        .query({ search: 'snorkel', page: 1, limit: 10 })
        .expect(200);

      expect(mockSupabaseClient.from().select().or).toHaveBeenCalledWith(
        'title.ilike.%snorkel%,description.ilike.%snorkel%',
      );
    });
  });

  describe('/activities/:id (GET)', () => {
    it('should return a single activity', async () => {
      const mockActivity = {
        id: '01JBRS1234567890ABCDEFGHIJ',
        title: 'Actividad de Prueba',
        provider: {
          id: '01JBRS1234567890ABCDEFGHIK',
          name: 'Proveedor de Prueba',
        },
      };

      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: mockActivity,
              error: null,
            }),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .get('/activities/01JBRS1234567890ABCDEFGHIJ')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('01JBRS1234567890ABCDEFGHIJ');
    });

    it('should return 404 for non-existent activity', async () => {
      mockSupabaseClient.from.mockReturnValue({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: null,
              error: { message: 'No rows returned' },
            }),
          })),
        })),
      });

      await request(app.getHttpServer())
        .get('/activities/non-existent-id')
        .expect(404);
    });
  });

  describe('/activities/:id (PATCH)', () => {
    it('should update an activity', async () => {
      const updateDto = {
        title: 'Título Actualizado',
        base_price_cents: 6000000,
      };

      const existingActivity = { id: '01JBRS1234567890ABCDEFGHIJ' };
      const updatedActivity = { ...existingActivity, ...updateDto };

      // Mock existence check
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: existingActivity,
              error: null,
            }),
          })),
        })),
      });

      // Mock update operation
      mockSupabaseClient.from.mockReturnValueOnce({
        update: jest.fn(() => ({
          eq: jest.fn(() => ({
            select: jest.fn(() => ({
              single: jest.fn().mockResolvedValue({
                data: updatedActivity,
                error: null,
              }),
            })),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .patch('/activities/01JBRS1234567890ABCDEFGHIJ')
        .send(updateDto)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(updateDto.title);
    });
  });

  describe('/activities/:id/toggle-status (PATCH)', () => {
    it('should toggle activity status', async () => {
      const currentActivity = {
        id: '01JBRS1234567890ABCDEFGHIJ',
        status: 'active',
      };

      const toggledActivity = {
        ...currentActivity,
        status: 'inactive',
      };

      // Mock current status fetch
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: currentActivity,
              error: null,
            }),
          })),
        })),
      });

      // Mock status update
      mockSupabaseClient.from.mockReturnValueOnce({
        update: jest.fn(() => ({
          eq: jest.fn(() => ({
            select: jest.fn(() => ({
              single: jest.fn().mockResolvedValue({
                data: toggledActivity,
                error: null,
              }),
            })),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .patch('/activities/01JBRS1234567890ABCDEFGHIJ/toggle-status')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('inactive');
      expect(response.body.message).toContain('deactivated');
    });
  });

  describe('/activities/:id/duplicate (POST)', () => {
    it('should duplicate an activity', async () => {
      const originalActivity = {
        id: '01JBRS1234567890ABCDEFGHIJ',
        provider_id: '01JBRS1234567890ABCDEFGHIK',
        title: 'Actividad Original',
        description: 'Descripción original',
        base_price_cents: 5000000,
        currency: 'COP',
        capacity: 10,
        status: 'active',
      };

      const duplicatedActivity = {
        id: '01JBRS1234567890ABCDEFGHIL',
        ...originalActivity,
        title: 'Actividad Original (Copia)',
        status: 'draft',
      };

      // Mock original activity fetch
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: originalActivity,
              error: null,
            }),
          })),
        })),
      });

      // Mock duplicate creation
      mockSupabaseClient.from.mockReturnValueOnce({
        insert: jest.fn(() => ({
          select: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: duplicatedActivity,
              error: null,
            }),
          })),
        })),
      });

      const response = await request(app.getHttpServer())
        .post('/activities/01JBRS1234567890ABCDEFGHIJ/duplicate')
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe('Actividad Original (Copia)');
      expect(response.body.data.status).toBe('draft');
    });
  });

  describe('/activities/:id (DELETE)', () => {
    it('should delete an activity', async () => {
      const existingActivity = { id: '01JBRS1234567890ABCDEFGHIJ' };

      // Mock existence check
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: existingActivity,
              error: null,
            }),
          })),
        })),
      });

      // Mock reservations check
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            limit: jest.fn().mockResolvedValue({
              data: [],
              error: null,
            }),
          })),
        })),
      });

      // Mock deletion
      mockSupabaseClient.from.mockReturnValueOnce({
        delete: jest.fn(() => ({
          eq: jest.fn().mockResolvedValue({
            error: null,
          }),
        })),
      });

      await request(app.getHttpServer())
        .delete('/activities/01JBRS1234567890ABCDEFGHIJ')
        .expect(204);
    });

    it('should prevent deletion if activity has reservations', async () => {
      const existingActivity = { id: '01JBRS1234567890ABCDEFGHIJ' };
      const existingReservations = [{ id: 'reservation-1' }];

      // Mock existence check
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: existingActivity,
              error: null,
            }),
          })),
        })),
      });

      // Mock reservations check (has reservations)
      mockSupabaseClient.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            limit: jest.fn().mockResolvedValue({
              data: existingReservations,
              error: null,
            }),
          })),
        })),
      });

      await request(app.getHttpServer())
        .delete('/activities/01JBRS1234567890ABCDEFGHIJ')
        .expect(400);
    });
  });
});
