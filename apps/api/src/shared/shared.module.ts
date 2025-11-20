import { Module } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { AuditLogService } from './audit-log.service';

@Module({
  providers: [SupabaseService, AuditLogService],
  exports: [SupabaseService, AuditLogService],
})
export class SharedModule {}
