import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { SupabaseService } from './shared/supabase.service';

describe('AppController', () => {
  let appController: AppController;
  let mockSupabaseService: Partial<SupabaseService>;

  beforeEach(async () => {
    // Mock SupabaseService for testing
    mockSupabaseService = {
      testConnection: jest.fn().mockResolvedValue({
        success: true,
        message: 'Mock connection successful',
      }),
      testInsert: jest.fn().mockResolvedValue({
        success: true,
        data: { id: 'test' },
        message: 'Mock insert successful',
      }),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: AppService,
          useValue: {
            getHello: () => 'Hello World!',
          },
        },
        { provide: SupabaseService, useValue: mockSupabaseService },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('should return health status', () => {
      const result = appController.getHealth();
      expect(result.status).toBe('ok');
      expect(result.service).toBe('reservas-api');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('test-supabase', () => {
    it('should test supabase connection', async () => {
      const result = await appController.testSupabase();
      expect(result.success).toBe(true);
      expect(mockSupabaseService.testConnection).toHaveBeenCalled();
    });
  });

  describe('test-insert', () => {
    it('should test supabase insert', async () => {
      const result = await appController.testInsert();
      expect(result.success).toBe(true);
      expect(mockSupabaseService.testInsert).toHaveBeenCalled();
    });
  });
});
