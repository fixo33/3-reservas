import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';

describe('ConversationsController', () => {
  let controller: ConversationsController;
  let service: ConversationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsController],
      providers: [
        {
          provide: ConversationsService,
          useValue: {
            findOrCreateConversation: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ConversationsController>(ConversationsController);
    service = module.get<ConversationsService>(ConversationsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createInboundConversation', () => {
    it('should create a new conversation', async () => {
      const mockConversation = {
        id: '01HZ8K9XMWQT7R2F4YKGB3N5S7',
        customer_id: '01HZ8K9XMWQT7R2F4YKGB3N5S6',
        open: true,
        created_at: '2025-09-01T00:00:00Z',
      };

      const dto = {
        customer_id: '01HZ8K9XMWQT7R2F4YKGB3N5S6',
        correlation_id: 'req_test123',
      };

      jest
        .spyOn(service, 'findOrCreateConversation')
        .mockResolvedValue(mockConversation);

      const result = await controller.createInboundConversation(dto);

      expect(result).toEqual(mockConversation);
      expect(service.findOrCreateConversation).toHaveBeenCalledWith(dto);
    });
  });
});
