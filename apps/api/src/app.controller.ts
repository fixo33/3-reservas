import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { SupabaseService } from './shared/supabase.service';
import { Public } from './auth/public.decorator';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'reservas-api',
    };
  }

  @Public()
  @Get('test-supabase')
  async testSupabase() {
    return await this.supabaseService.testConnection();
  }

  @Public()
  @Get('test-insert')
  async testInsert() {
    return await this.supabaseService.testInsert();
  }
}
