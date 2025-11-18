import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseService } from '../shared/supabase.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { QueryActivitiesDto } from './dto/query-activities.dto';
import { ulid } from 'ulid';

@Injectable()
export class ActivitiesService {
  constructor(private readonly supabase: SupabaseService) {}

  async create(createActivityDto: CreateActivityDto) {
    const id = ulid();

    // Verificar que el proveedor existe
    const { data: provider, error: providerError } = await this.supabase.client
      .from('providers')
      .select('id')
      .eq('id', createActivityDto.provider_id)
      .single();

    if (providerError || !provider) {
      throw new BadRequestException('El proveedor especificado no existe');
    }

    const activityData = {
      id,
      ...createActivityDto,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase.client
      .from('activities')
      .insert(activityData)
      .select(
        `
        *,
        provider:providers(*)
      `,
      )
      .single();

    if (error) {
      throw new Error(`Failed to create activity: ${error.message}`);
    }

    return { success: true, data };
  }

  async findAll(queryDto: QueryActivitiesDto) {
    const { search, provider_id, status, sortBy, sortOrder, page, limit } =
      queryDto;

    let query = this.supabase.client.from('activities').select(
      `
        *,
        provider:providers(*)
      `,
      { count: 'exact' },
    );

    // Aplicar filtros
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
    }

    if (provider_id) {
      query = query.eq('provider_id', provider_id);
    }

    if (status) {
      query = query.eq('status', status);
    }

    // Aplicar ordenamiento
    const ascending = sortOrder === 'asc';
    const sortByColumn = sortBy || 'created_at';
    switch (sortByColumn) {
      case 'provider':
        query = query.order('provider.name', {
          ascending,
          referencedTable: 'providers',
        });
        break;
      default:
        query = query.order(sortByColumn, { ascending });
        break;
    }

    // Aplicar paginación
    const pageNum = page || 1;
    const limitNum = limit || 10;
    const offset = (pageNum - 1) * limitNum;
    query = query.range(offset, offset + limitNum - 1);

    const { data, error, count } = await query;

    if (error) {
      throw new Error(`Failed to fetch activities: ${error.message}`);
    }

    const totalPages = Math.ceil((count || 0) / limitNum);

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
      .from('activities')
      .select(
        `
        *,
        provider:providers(*)
      `,
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    return { success: true, data };
  }

  async update(id: string, updateActivityDto: UpdateActivityDto) {
    // Verificar que la actividad existe
    const { data: existingActivity } = await this.supabase.client
      .from('activities')
      .select('id')
      .eq('id', id)
      .single();

    if (!existingActivity) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    // Si se está cambiando el proveedor, verificar que existe
    if (updateActivityDto.provider_id) {
      const { data: provider, error: providerError } =
        await this.supabase.client
          .from('providers')
          .select('id')
          .eq('id', updateActivityDto.provider_id)
          .single();

      if (providerError || !provider) {
        throw new BadRequestException('El proveedor especificado no existe');
      }
    }

    const updateData = {
      ...updateActivityDto,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase.client
      .from('activities')
      .update(updateData)
      .eq('id', id)
      .select(
        `
        *,
        provider:providers(*)
      `,
      )
      .single();

    if (error || !data) {
      throw new NotFoundException(`Failed to update activity with ID ${id}`);
    }

    return { success: true, data };
  }

  async toggleStatus(id: string) {
    // Obtener el estado actual
    const { data: currentActivity, error: fetchError } =
      await this.supabase.client
        .from('activities')
        .select('status')
        .eq('id', id)
        .single();

    if (fetchError || !currentActivity) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    // Cambiar el estado
    const newStatus =
      currentActivity.status === 'active' ? 'inactive' : 'active';

    const { data, error } = await this.supabase.client
      .from('activities')
      .update({
        status: newStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select(
        `
        *,
        provider:providers(*)
      `,
      )
      .single();

    if (error || !data) {
      throw new NotFoundException(
        `Failed to toggle status for activity with ID ${id}`,
      );
    }

    return {
      success: true,
      data,
      message: `Activity ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`,
    };
  }

  async duplicate(id: string) {
    // Obtener la actividad original
    const { data: originalActivity, error: fetchError } =
      await this.supabase.client
        .from('activities')
        .select('*')
        .eq('id', id)
        .single();

    if (fetchError || !originalActivity) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    // Crear la copia
    const newId = ulid();
    const duplicateData = {
      id: newId,
      provider_id: originalActivity.provider_id,
      title: `${originalActivity.title} (Copia)`,
      description: originalActivity.description,
      base_price_cents: originalActivity.base_price_cents,
      currency: originalActivity.currency,
      capacity: originalActivity.capacity,
      status: 'draft', // Las copias siempre empiezan como borrador
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase.client
      .from('activities')
      .insert(duplicateData)
      .select(
        `
        *,
        provider:providers(*)
      `,
      )
      .single();

    if (error) {
      throw new Error(`Failed to duplicate activity: ${error.message}`);
    }

    return { success: true, data, message: 'Activity duplicated successfully' };
  }

  async remove(id: string) {
    // Verificar que la actividad existe
    const { data: existingActivity } = await this.supabase.client
      .from('activities')
      .select('id')
      .eq('id', id)
      .single();

    if (!existingActivity) {
      throw new NotFoundException(`Activity with ID ${id} not found`);
    }

    // Verificar que no hay reservas asociadas
    const { data: reservations, error: reservationsError } =
      await this.supabase.client
        .from('reservations')
        .select('id')
        .eq('activity_id', id)
        .limit(1);

    if (reservationsError) {
      throw new Error(
        `Failed to check reservations: ${reservationsError.message}`,
      );
    }

    if (reservations && reservations.length > 0) {
      throw new BadRequestException(
        'No se puede eliminar una actividad que tiene reservas asociadas',
      );
    }

    const { error } = await this.supabase.client
      .from('activities')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(`Failed to delete activity: ${error.message}`);
    }

    return { success: true, message: 'Activity deleted successfully' };
  }
}
