import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { ulid } from 'ulid';

@Injectable()
export class ActivitiesService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(createActivityDto: CreateActivityDto) {
    const id = ulid();

    const { data, error } = await this.supabase.client
      .from('activities')
      .insert({ id, ...createActivityDto })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create activity: ${error.message}`);
    }

    return { success: true, data };
  }

  async findAll(providerId?: string) {
    let query = this.supabase.client
      .from('activities')
      .select('*');

    if (providerId) {
      query = query.eq('provider_id', providerId);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch activities: ${error.message}`);
    }

    return { success: true, data };
  }

  async findOne(id: string) {
    const { data, error } = await this.supabase.client
      .from('activities')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    return { success: true, data };
  }

  async update(id: string, updateData: Partial<CreateActivityDto>) {
    const { data, error } = await this.supabase.client
      .from('activities')
      .update({ ...updateData, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    return { success: true, data };
  }
}