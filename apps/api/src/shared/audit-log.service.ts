import { Injectable } from '@nestjs/common';
import { SupabaseService } from './supabase.service';
import { ulid } from 'ulid';

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'bulk_update'
  | 'bulk_delete'
  | 'merge'
  | 'export';

export type AuditEntityType = 'provider' | 'customer';

interface AuditLogEntry {
  entity_type: AuditEntityType;
  entity_id: string;
  action: AuditAction;
  actor_id: string;
  actor_email?: string;
  changes?: Record<string, any>;
  metadata?: Record<string, any>;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly supabase: SupabaseService) {}

  async log(entry: AuditLogEntry): Promise<void> {
    try {
      const id = ulid();
      const { error } = await this.supabase.client.from('audit_logs').insert({
        id,
        entity_type: entry.entity_type,
        entity_id: entry.entity_id,
        action: entry.action,
        actor_id: entry.actor_id,
        actor_email: entry.actor_email,
        changes: entry.changes || {},
        metadata: entry.metadata || {},
        created_at: new Date().toISOString(),
      });

      if (error) {
        // Log error but don't fail the operation
        console.error('Failed to create audit log:', error.message);
      }
    } catch (err) {
      console.error('Audit logging error:', err);
    }
  }

  async getEntityLogs(
    entityType: AuditEntityType,
    entityId: string,
  ): Promise<any[]> {
    const { data, error } = await this.supabase.client
      .from('audit_logs')
      .select('*')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch audit logs: ${error.message}`);
    }

    return data || [];
  }

  async getRecentLogs(
    entityType?: AuditEntityType,
    limit: number = 100,
  ): Promise<any[]> {
    let query = this.supabase.client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (entityType) {
      query = query.eq('entity_type', entityType);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`Failed to fetch recent audit logs: ${error.message}`);
    }

    return data || [];
  }
}