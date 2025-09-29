import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreateProviderDto } from './dto/create-provider.dto';
import { ulid } from 'ulid';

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

  async findAll() {
    const { data, error } = await this.supabase.client
      .from('providers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to fetch providers: ${error.message}`);
    }

    return { success: true, data };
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
}
