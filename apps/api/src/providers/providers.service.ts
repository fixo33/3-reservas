import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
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
  constructor(private readonly supabase: SupabaseService) {}

  async create(createProviderDto: CreateProviderDto) {
    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('providers')
      .insert({ id, ...createProviderDto })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create provider: ${error.message}`);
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

  async update(id: string, updateData: Partial<CreateProviderDto>) {
    const { data, error } = await this.supabase.client
      .from('providers')
      .update({ ...updateData, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Provider with ID ${id} not found`);
    }

    return { success: true, data };
  }

  async delete(id: string) {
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

    return { success: true, message: 'Provider deleted successfully' };
  }
}
