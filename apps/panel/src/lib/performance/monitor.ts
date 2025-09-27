import { useEffect, useRef } from 'react'

// Performance monitoring utility for reservation management
export class PerformanceMonitor {
  private static instance: PerformanceMonitor
  private metrics: Map<string, number[]> = new Map()
  private observers: PerformanceObserver[] = []

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor()
    }
    return PerformanceMonitor.instance
  }

  private constructor() {
    this.initializeObservers()
  }

  private initializeObservers() {
    if (typeof window === 'undefined') return

    // Core Web Vitals monitoring
    try {
      // Largest Contentful Paint (LCP)
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries()
        const lastEntry = entries[entries.length - 1]
        this.recordMetric('lcp', lastEntry.startTime)
      })
      lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true })
      this.observers.push(lcpObserver)

      // First Input Delay (FID)
      const fidObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.recordMetric('fid', entry.processingStart - entry.startTime)
        }
      })
      fidObserver.observe({ type: 'first-input', buffered: true })
      this.observers.push(fidObserver)

      // Cumulative Layout Shift (CLS)
      const clsObserver = new PerformanceObserver((list) => {
        let cls = 0
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            cls += entry.value
          }
        }
        this.recordMetric('cls', cls)
      })
      clsObserver.observe({ type: 'layout-shift', buffered: true })
      this.observers.push(clsObserver)

      // Navigation timing
      const navigationObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const navEntry = entry as PerformanceNavigationTiming
          this.recordMetric('navigation_duration', navEntry.loadEventEnd - navEntry.navigationStart)
          this.recordMetric('dom_content_loaded', navEntry.domContentLoadedEventEnd - navEntry.navigationStart)
          this.recordMetric('ttfb', navEntry.responseStart - navEntry.requestStart)
        }
      })
      navigationObserver.observe({ type: 'navigation', buffered: true })
      this.observers.push(navigationObserver)

    } catch (error) {
      console.warn('Performance monitoring not supported:', error)
    }
  }

  recordMetric(name: string, value: number) {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, [])
    }
    this.metrics.get(name)!.push(value)

    // Log significant performance issues
    this.checkPerformanceThresholds(name, value)
  }

  private checkPerformanceThresholds(name: string, value: number) {
    const thresholds = {
      lcp: 2500, // 2.5s
      fid: 100,  // 100ms
      cls: 0.1,  // 0.1
      api_call: 500, // 500ms for list operations
      api_detail: 300, // 300ms for detail operations
    }

    const threshold = thresholds[name as keyof typeof thresholds]
    if (threshold && value > threshold) {
      console.warn(`Performance threshold exceeded for ${name}: ${value}ms (threshold: ${threshold}ms)`)

      // Send to analytics if available
      if (typeof window !== 'undefined' && (window as any).analytics) {
        (window as any).analytics.track('performance_threshold_exceeded', {
          metric: name,
          value,
          threshold,
          timestamp: Date.now()
        })
      }
    }
  }

  getMetrics(): Record<string, { avg: number; p95: number; count: number }> {
    const result: Record<string, { avg: number; p95: number; count: number }> = {}

    for (const [name, values] of this.metrics.entries()) {
      const sorted = [...values].sort((a, b) => a - b)
      const p95Index = Math.floor(sorted.length * 0.95)

      result[name] = {
        avg: values.reduce((sum, val) => sum + val, 0) / values.length,
        p95: sorted[p95Index] || 0,
        count: values.length
      }
    }

    return result
  }

  // API call timing decorator
  async measureApiCall<T>(
    operation: string,
    apiCall: () => Promise<T>
  ): Promise<T> {
    const startTime = performance.now()

    try {
      const result = await apiCall()
      const endTime = performance.now()
      const duration = endTime - startTime

      this.recordMetric(`api_${operation}`, duration)

      return result
    } catch (error) {
      const endTime = performance.now()
      const duration = endTime - startTime

      this.recordMetric(`api_${operation}_error`, duration)
      throw error
    }
  }

  // Component render timing
  measureComponentRender(componentName: string, renderTime: number) {
    this.recordMetric(`component_${componentName}`, renderTime)
  }

  // Memory usage tracking
  trackMemoryUsage(label: string) {
    if (typeof window !== 'undefined' && 'memory' in performance) {
      const memory = (performance as any).memory
      this.recordMetric(`memory_${label}_used`, memory.usedJSHeapSize / 1024 / 1024) // MB
      this.recordMetric(`memory_${label}_total`, memory.totalJSHeapSize / 1024 / 1024) // MB
    }
  }

  // Export metrics for reporting
  exportMetrics() {
    return {
      timestamp: Date.now(),
      metrics: this.getMetrics(),
      userAgent: typeof window !== 'undefined' ? navigator.userAgent : 'unknown',
      url: typeof window !== 'undefined' ? window.location.href : 'unknown'
    }
  }

  // Reset metrics
  reset() {
    this.metrics.clear()
  }

  // Cleanup observers
  cleanup() {
    this.observers.forEach(observer => observer.disconnect())
    this.observers = []
  }
}

// React hook for component performance monitoring
export function useComponentPerformance(componentName: string) {
  const renderStart = useRef<number>(0)
  const monitor = PerformanceMonitor.getInstance()

  useEffect(() => {
    renderStart.current = performance.now()
  })

  useEffect(() => {
    const renderTime = performance.now() - renderStart.current
    monitor.measureComponentRender(componentName, renderTime)
  })

  return {
    trackAction: (actionName: string, action: () => void) => {
      const start = performance.now()
      action()
      const duration = performance.now() - start
      monitor.recordMetric(`action_${componentName}_${actionName}`, duration)
    },
    trackAsyncAction: async <T>(actionName: string, action: () => Promise<T>): Promise<T> => {
      const start = performance.now()
      try {
        const result = await action()
        const duration = performance.now() - start
        monitor.recordMetric(`async_action_${componentName}_${actionName}`, duration)
        return result
      } catch (error) {
        const duration = performance.now() - start
        monitor.recordMetric(`async_action_${componentName}_${actionName}_error`, duration)
        throw error
      }
    }
  }
}

// Performance optimization utilities
export const PerformanceUtils = {
  // Debounce function for search inputs
  debounce<T extends (...args: any[]) => any>(
    func: T,
    wait: number
  ): (...args: Parameters<T>) => void {
    let timeout: NodeJS.Timeout
    return (...args: Parameters<T>) => {
      clearTimeout(timeout)
      timeout = setTimeout(() => func(...args), wait)
    }
  },

  // Throttle function for scroll events
  throttle<T extends (...args: any[]) => any>(
    func: T,
    limit: number
  ): (...args: Parameters<T>) => void {
    let inThrottle: boolean
    return (...args: Parameters<T>) => {
      if (!inThrottle) {
        func(...args)
        inThrottle = true
        setTimeout(() => inThrottle = false, limit)
      }
    }
  },

  // Intersection observer for lazy loading
  createIntersectionObserver(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit
  ): IntersectionObserver | null {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return null
    }

    return new IntersectionObserver(callback, {
      rootMargin: '10px',
      threshold: 0.1,
      ...options
    })
  }
}