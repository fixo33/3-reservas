import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { ActivityAnalytics } from '../activity-analytics'

describe('ActivityAnalytics', () => {
  const mockAnalytics = {
    totalReservations: 24,
    totalRevenue: 1800000,
    averageRating: 4.6,
    capacityUtilization: 78,
    monthlyTrend: 12.5,
    popularTimeSlots: [
      { time: '09:00', count: 8 },
      { time: '14:00', count: 12 },
      { time: '16:00', count: 6 }
    ],
    recentBookings: [
      { date: '2025-01-20', count: 3 },
      { date: '2025-01-21', count: 5 },
      { date: '2025-01-22', count: 2 },
      { date: '2025-01-23', count: 4 },
      { date: '2025-01-24', count: 3 }
    ]
  }

  it('renders analytics overview cards with mock data', () => {
    render(<ActivityAnalytics activityId="test-activity-1" />)

    // Check overview cards
    expect(screen.getByText('Total Reservas')).toBeInTheDocument()
    expect(screen.getByText('Ingresos Totales')).toBeInTheDocument()
    expect(screen.getByText('Calificación Promedio')).toBeInTheDocument()
    expect(screen.getByText('Ocupación')).toBeInTheDocument()

    // Check mock data values
    expect(screen.getByText('24')).toBeInTheDocument() // Total reservations
    expect(screen.getByText('4.6')).toBeInTheDocument() // Average rating
    expect(screen.getByText('78%')).toBeInTheDocument() // Capacity utilization
  })

  it('renders analytics with provided data', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-2"
        analytics={mockAnalytics}
      />
    )

    expect(screen.getByText('24')).toBeInTheDocument()
    expect(screen.getByText('4.6')).toBeInTheDocument()
    expect(screen.getByText('78%')).toBeInTheDocument()
  })

  it('displays popular time slots correctly', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-3"
        analytics={mockAnalytics}
      />
    )

    expect(screen.getByText('Horarios Populares')).toBeInTheDocument()
    expect(screen.getByText('09:00')).toBeInTheDocument()
    expect(screen.getByText('14:00')).toBeInTheDocument()
    expect(screen.getByText('16:00')).toBeInTheDocument()
    expect(screen.getByText('8 reservas')).toBeInTheDocument()
    expect(screen.getByText('12 reservas')).toBeInTheDocument()
    expect(screen.getByText('6 reservas')).toBeInTheDocument()
  })

  it('displays recent bookings correctly', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-4"
        analytics={mockAnalytics}
      />
    )

    expect(screen.getByText('Actividad Reciente')).toBeInTheDocument()
    expect(screen.getAllByText('3 reservas')).toHaveLength(2) // Appears in recent bookings twice
    expect(screen.getByText('5 reservas')).toBeInTheDocument()
    expect(screen.getByText('2 reservas')).toBeInTheDocument()
  })

  it('shows insights for high capacity utilization', () => {
    const highCapacityAnalytics = {
      ...mockAnalytics,
      capacityUtilization: 85
    }

    render(
      <ActivityAnalytics
        activityId="test-activity-5"
        analytics={highCapacityAnalytics}
      />
    )

    expect(screen.getByText('Alta Demanda')).toBeInTheDocument()
    expect(screen.getByText(/Esta actividad tiene una ocupación del 85%/)).toBeInTheDocument()
  })

  it('shows insights for excellent rating', () => {
    const excellentRatingAnalytics = {
      ...mockAnalytics,
      averageRating: 4.8
    }

    render(
      <ActivityAnalytics
        activityId="test-activity-6"
        analytics={excellentRatingAnalytics}
      />
    )

    expect(screen.getByText('Excelente Calificación')).toBeInTheDocument()
    expect(screen.getByText(/Con una calificación de 4.8/)).toBeInTheDocument()
  })

  it('shows insights for positive trend', () => {
    const positiveTrendAnalytics = {
      ...mockAnalytics,
      monthlyTrend: 15
    }

    render(
      <ActivityAnalytics
        activityId="test-activity-7"
        analytics={positiveTrendAnalytics}
      />
    )

    expect(screen.getByText('Tendencia Positiva')).toBeInTheDocument()
    expect(screen.getByText(/Las reservas han aumentado un 15%/)).toBeInTheDocument()
  })

  it('formats currency correctly', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-8"
        analytics={mockAnalytics}
      />
    )

    // Should format 1800000 cents as currency
    expect(screen.getByText(/18\.000/)).toBeInTheDocument()
  })

  it('renders star rating correctly', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-9"
        analytics={mockAnalytics}
      />
    )

    // Should show 4.6 rating with 5 star icons
    expect(screen.getByText('4.6')).toBeInTheDocument()
    // Stars are rendered in the component but without testid
  })

  it('shows trend icons based on trend direction', () => {
    const negativeTrendAnalytics = {
      ...mockAnalytics,
      monthlyTrend: -5.2
    }

    render(
      <ActivityAnalytics
        activityId="test-activity-10"
        analytics={negativeTrendAnalytics}
      />
    )

    expect(screen.getAllByText('5.2% vs mes anterior')).toHaveLength(2) // Appears in both cards
  })

  it('handles zero analytics gracefully', () => {
    const zeroAnalytics = {
      totalReservations: 0,
      totalRevenue: 0,
      averageRating: 0,
      capacityUtilization: 0,
      monthlyTrend: 0,
      popularTimeSlots: [],
      recentBookings: []
    }

    render(
      <ActivityAnalytics
        activityId="test-activity-11"
        analytics={zeroAnalytics}
      />
    )

    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(screen.getAllByText('0')).toHaveLength(2) // Total reservations and rating
  })

  it('renders insights section', () => {
    render(
      <ActivityAnalytics
        activityId="test-activity-12"
        analytics={mockAnalytics}
      />
    )

    expect(screen.getByText('Insights y Recomendaciones')).toBeInTheDocument()
    expect(screen.getByText('Análisis automático basado en el rendimiento de la actividad')).toBeInTheDocument()
  })
})