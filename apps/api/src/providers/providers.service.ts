import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { AuditLogService } from '../shared/audit-log.service';
import { CreateProviderDto } from './dto/create-provider.dto';
import { ulid } from 'ulid';

interface FindAllQuery {
  page: number;
  limit: number;
  search?: string;
  type?: 'accommodation' | 'activity';
  sortBy: 'name' | 'type' | 'created_at';
  sortOrder: 'asc' | 'desc';
}

@Injectable()
export class ProvidersService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly auditLog: AuditLogService,
  ) {}

  async create(createProviderDto: CreateProviderDto, actorId?: string) {
    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('providers')
      .insert({ id, ...createProviderDto })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create provider: ${error.message}`);
    }

    // Audit log
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'provider',
        entity_id: id,
        action: 'create',
        actor_id: actorId,
        changes: createProviderDto,
      });
    }

    return { success: true, data };
  }

  async findAll(query: FindAllQuery) {
    const { page, limit, search, type, sortBy, sortOrder } = query;
    const offset = (page - 1) * limit;

    let queryBuilder = this.supabase.client.from('providers').select('*', { count: 'exact' });

    // Apply search filter
    if (search) {
      queryBuilder = queryBuilder.or(
        `name.ilike.%${search}%,contact_info->>email.ilike.%${search}%`,
      );
    }

    // Apply type filter
    if (type) {
      queryBuilder = queryBuilder.eq('type', type);
    }

    // Apply sorting
    queryBuilder = queryBuilder.order(sortBy, {
      ascending: sortOrder === 'asc',
    });

    // Apply pagination
    queryBuilder = queryBuilder.range(offset, offset + limit - 1);

    const { data, error, count } = await queryBuilder;

    if (error) {
      throw new Error(`Failed to fetch providers: ${error.message}`);
    }

    const totalPages = Math.ceil((count || 0) / limit);

    return {
      success: true,
      data: data || [],
      total: count || 0,
      page,
      limit,
      totalPages,
    };
  }

  async findOne(id: string) {
    const { data, error } = await this.supabase.client
      .from('providers')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Provider with ID ${id} not found`);
    }

    return { success: true, data };
  }

  async checkDependencies(id: string) {
    // Check if provider has activities
    const { data: activities, error } = await this.supabase.client
      .from('activities')
      .select('id')
      .eq('provider_id', id);

    if (error) {
      throw new Error(`Failed to check dependencies: ${error.message}`);
    }

    const activityCount = activities?.length || 0;

    return {
      success: true,
      data: {
        hasActivities: activityCount > 0,
        activityCount,
      },
    };
  }

  async update(
    id: string,
    updateData: Partial<CreateProviderDto>,
    actorId?: string,
  ) {
    const { data, error } = await this.supabase.client
      .from('providers')
      .update({ ...updateData, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Provider with ID ${id} not found`);
    }

    // Audit log
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'provider',
        entity_id: id,
        action: 'update',
        actor_id: actorId,
        changes: updateData,
      });
    }

    return { success: true, data };
  }

  async delete(id: string, actorId?: string) {
    // Check dependencies before deleting
    const deps = await this.checkDependencies(id);

    if (deps.data.hasActivities) {
      throw new BadRequestException(
        `Cannot delete provider. It has ${deps.data.activityCount} associated activities.`,
      );
    }

    const { error } = await this.supabase.client
      .from('providers')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete provider: ${error.message}`);
    }

    // Audit log
    if (actorId) {
      await this.auditLog.log({
        entity_type: 'provider',
        entity_id: id,
        action: 'delete',
        actor_id: actorId,
      });
    }

    return { success: true, message: 'Provider deleted successfully' };
  }

  async bulkDelete(ids: string[], actorId?: string) {
    if (!ids || ids.length === 0) {
      throw new BadRequestException('No provider IDs provided');
    }

    // Check dependencies for all providers
    const dependencyChecks = await Promise.all(
      ids.map((id) => this.checkDependencies(id)),
    );

    const providersWithActivities = dependencyChecks
      .map((check, index) => ({
        id: ids[index],
        hasActivities: check.data.hasActivities,
        activityCount: check.data.activityCount,
      }))
      .filter((p) => p.hasActivities);

    if (providersWithActivities.length > 0) {
      throw new BadRequestException(
        `Cannot delete ${providersWithActivities.length} provider(s) with associated activities`,
      );
    }

    const { error } = await this.supabase.client
      .from('providers')
      .delete()
      .in('id', ids);

    if (error) {
      throw new Error(`Failed to bulk delete providers: ${error.message}`);
    }

    // Audit log
    if (actorId) {
      for (const id of ids) {
        await this.auditLog.log({
          entity_type: 'provider',
          entity_id: id,
          action: 'bulk_delete',
          actor_id: actorId,
          metadata: { bulk_operation: true, total_deleted: ids.length },
        });
      }
    }

    return {
      success: true,
      message: `Successfully deleted ${ids.length} provider(s)`,
      deletedCount: ids.length,
    };
  }

  async bulkUpdate(
    ids: string[],
    updates: Partial<CreateProviderDto>,
    actorId?: string,
  ) {
    if (!ids || ids.length === 0) {
      throw new BadRequestException('No provider IDs provided');
    }

    if (!updates || Object.keys(updates).length === 0) {
      throw new BadRequestException('No update data provided');
    }

    const { data, error } = await this.supabase.client
      .from('providers')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .in('id', ids)
      .select();

    if (error) {
      throw new Error(`Failed to bulk update providers: ${error.message}`);
    }

    // Audit log
    if (actorId && data) {
      for (const provider of data) {
        await this.auditLog.log({
          entity_type: 'provider',
          entity_id: provider.id,
          action: 'bulk_update',
          actor_id: actorId,
          changes: updates,
          metadata: { bulk_operation: true, total_updated: data.length },
        });
      }
    }

    return {
      success: true,
      message: `Successfully updated ${data?.length || 0} provider(s)`,
      updatedCount: data?.length || 0,
      data,
    };
  }

  async exportToCsv(type?: 'accommodation' | 'activity'): Promise<string> {
    let query = this.supabase.client.from('providers').select('*');

    if (type) {
      query = query.eq('type', type);
    }

    const { data, error } = await query.order('name', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch providers for export: ${error.message}`);
    }

    if (!data || data.length === 0) {
      return 'id,name,type,contact_email,contact_phone,created_at\n';
    }

    // CSV header
    const header = 'id,name,type,contact_email,contact_phone,created_at\n';

    // CSV rows
    const rows = data
      .map((provider) => {
        const contactEmail =
          provider.contact_info?.email || 'N/A';
        const contactPhone =
          provider.contact_info?.phone || 'N/A';
        return `${provider.id},"${provider.name}",${provider.type},"${contactEmail}","${contactPhone}",${provider.created_at}`;
      })
      .join('\n');

    return header + rows;
  }
}
