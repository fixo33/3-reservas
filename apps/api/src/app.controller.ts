import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { SupabaseService } from './shared/database/supabase.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'reservas-api'
    };
  }

  @Get('test-supabase')
  async testSupabase() {
    return await this.supabaseService.testConnection();
  }

  @Get('test-insert')
  async testInsert() {
    return await this.supabaseService.testInsert();
  }
}
