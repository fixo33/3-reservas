import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ActivityForm } from '../activity-form'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the activities API
vi.mock('@/lib/api/activities', () => ({
  useCreateActivity: vi.fn(),
  useUpdateActivity: vi.fn()
}))

import { useCreateActivity, useUpdateActivity } from '@/lib/api/activities'

const mockActivity = {
  id: '1',
  provider_id: '1',
  title: 'Tour de Snorkel en Arrecife',
  description: 'Experiencia submarina única en los arrecifes más hermosos',
  base_price_cents: 7500000,
  currency: 'cop',
  capacity: 8,
  status: 'active' as const,
  created_at: '2025-01-15T10:00:00Z',
  updated_at: '2025-01-15T10:00:00Z',
  provider: {
    id: '1',
    name: 'Aventuras Marinas',
    contact_email: 'info@aventurasmarinas.com',
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z'
  }
}

const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
})

const renderWithQueryClient = (ui: React.ReactElement) => {
  const queryClient = createQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  )
}

describe('ActivityForm', () => {
  const mockCreateMutateAsync = vi.fn()
  const mockUpdateMutateAsync = vi.fn()
  const mockOnSuccess = vi.fn()
  const mockOnCancel = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useCreateActivity).mockReturnValue({
      mutateAsync: mockCreateMutateAsync,
      isPending: false,
      error: null
    } as any)

    vi.mocked(useUpdateActivity).mockReturnValue({
      mutateAsync: mockUpdateMutateAsync,
      isPending: false,
      error: null
    } as any)
  })

  describe('Create Mode', () => {
    it('renders create form correctly', () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByText('Nueva Actividad')).toBeInTheDocument()
      expect(screen.getByText('Completa la información para crear una nueva actividad')).toBeInTheDocument()
      expect(screen.getByText('Crear Actividad')).toBeInTheDocument()
    })

    it('has all required form fields', () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByLabelText(/título de la actividad/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/descripción/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/precio base/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/capacidad máxima/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/proveedor/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/estado/i)).toBeInTheDocument()
    })

    it('shows validation errors for required fields', async () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const submitButton = screen.getByText('Crear Actividad')
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/el título es obligatorio/i)).toBeInTheDocument()
      })
    })

    it('calls onCancel when cancel button is clicked', () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const cancelButton = screen.getByText('Cancelar')
      fireEvent.click(cancelButton)

      expect(mockOnCancel).toHaveBeenCalledTimes(1)
    })

    it('submits form with correct data', async () => {
      mockCreateMutateAsync.mockResolvedValue(mockActivity)

      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill form
      fireEvent.change(screen.getByLabelText(/título de la actividad/i), {
        target: { value: 'Nueva Actividad' }
      })
      fireEvent.change(screen.getByLabelText(/precio base/i), {
        target: { value: '50000' }
      })
      fireEvent.change(screen.getByLabelText(/capacidad máxima/i), {
        target: { value: '10' }
      })

      // Submit form
      const submitButton = screen.getByText('Crear Actividad')
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockCreateMutateAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Nueva Actividad',
            base_price_cents: 5000000, // 50000 * 100
            capacity: 10
          })
        )
      })

      expect(mockOnSuccess).toHaveBeenCalledWith(mockActivity)
    })
  })

  describe('Edit Mode', () => {
    it('renders edit form with existing data', () => {
      renderWithQueryClient(
        <ActivityForm
          activity={mockActivity}
          mode="edit"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByText('Editar Actividad')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Tour de Snorkel en Arrecife')).toBeInTheDocument()
      expect(screen.getByDisplayValue('75000')).toBeInTheDocument() // Price in pesos
      expect(screen.getByDisplayValue('8')).toBeInTheDocument() // Capacity
    })

    it('submits update with correct data', async () => {
      mockUpdateMutateAsync.mockResolvedValue({
        ...mockActivity,
        title: 'Título Actualizado'
      })

      renderWithQueryClient(
        <ActivityForm
          activity={mockActivity}
          mode="edit"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Update title
      const titleInput = screen.getByDisplayValue('Tour de Snorkel en Arrecife')
      fireEvent.change(titleInput, { target: { value: 'Título Actualizado' } })

      // Submit form
      const submitButton = screen.getByText('Actualizar Actividad')
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(mockUpdateMutateAsync).toHaveBeenCalledWith({
          id: '1',
          data: expect.objectContaining({
            title: 'Título Actualizado'
          })
        })
      })
    })
  })

  describe('Duplicate Mode', () => {
    it('renders duplicate form with modified title', () => {
      renderWithQueryClient(
        <ActivityForm
          activity={mockActivity}
          mode="duplicate"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByText('Duplicar Actividad')).toBeInTheDocument()
      expect(screen.getByDisplayValue('Tour de Snorkel en Arrecife (Copia)')).toBeInTheDocument()
    })
  })

  describe('Preview Mode', () => {
    it('shows preview when preview button is clicked', async () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill form first
      fireEvent.change(screen.getByLabelText(/título de la actividad/i), {
        target: { value: 'Test Activity' }
      })

      // Click preview button
      const previewButton = screen.getByText('Vista Previa')
      fireEvent.click(previewButton)

      await waitFor(() => {
        expect(screen.getByText('Vista Previa')).toBeInTheDocument()
        expect(screen.getByText('Test Activity')).toBeInTheDocument()
        expect(screen.getByText('Editar')).toBeInTheDocument()
        expect(screen.getByText('Publicar')).toBeInTheDocument()
      })
    })

    it('returns to edit mode from preview', async () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Go to preview
      fireEvent.click(screen.getByText('Vista Previa'))

      await waitFor(() => {
        expect(screen.getByText('Vista Previa')).toBeInTheDocument()
      })

      // Return to edit
      fireEvent.click(screen.getByText('Editar'))

      await waitFor(() => {
        expect(screen.getByText('Nueva Actividad')).toBeInTheDocument()
      })
    })
  })

  describe('Draft Functionality', () => {
    it('saves as draft when draft button is clicked', async () => {
      mockCreateMutateAsync.mockResolvedValue({ ...mockActivity, status: 'draft' })

      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      // Fill required fields
      fireEvent.change(screen.getByLabelText(/título de la actividad/i), {
        target: { value: 'Draft Activity' }
      })

      // Click save as draft
      const draftButton = screen.getByText('Guardar como Borrador')
      fireEvent.click(draftButton)

      await waitFor(() => {
        expect(mockCreateMutateAsync).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Draft Activity',
            status: 'draft'
          })
        )
      })
    })
  })

  describe('Error Handling', () => {
    it('displays error message when submission fails', () => {
      vi.mocked(useCreateActivity).mockReturnValue({
        mutateAsync: mockCreateMutateAsync,
        isPending: false,
        error: new Error('Failed to create activity')
      } as any)

      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      expect(screen.getByText(/error al guardar la actividad/i)).toBeInTheDocument()
      expect(screen.getByText(/failed to create activity/i)).toBeInTheDocument()
    })
  })

  describe('Form Validation', () => {
    it('validates price is greater than 0', async () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const priceInput = screen.getByLabelText(/precio base/i)
      fireEvent.change(priceInput, { target: { value: '0' } })

      const submitButton = screen.getByText('Crear Actividad')
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/el precio debe ser mayor a 0/i)).toBeInTheDocument()
      })
    })

    it('validates capacity is at least 1', async () => {
      renderWithQueryClient(
        <ActivityForm
          mode="create"
          onSuccess={mockOnSuccess}
          onCancel={mockOnCancel}
        />
      )

      const capacityInput = screen.getByLabelText(/capacidad máxima/i)
      fireEvent.change(capacityInput, { target: { value: '0' } })

      const submitButton = screen.getByText('Crear Actividad')
      fireEvent.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText(/la capacidad debe ser al menos 1/i)).toBeInTheDocument()
      })
    })
  })
})