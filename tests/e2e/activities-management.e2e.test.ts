import { test, expect } from '@playwright/test'
import { Page } from '@playwright/test'

class ActivitiesPage {
  constructor(private page: Page) {}

  async goto() {
    await this.page.goto('/activities')
  }

  async gotoConfiguration() {
    await this.page.goto('/configuration')
  }

  async gotoCreateActivity() {
    await this.page.goto('/activities/create')
  }

  async clickNewActivity() {
    await this.page.click('[data-testid="new-activity-button"]')
  }

  async fillActivityForm(data: {
    title: string
    description?: string
    basePrice: string
    capacity: string
    provider?: string
    status?: string
  }) {
    await this.page.fill('[name="title"]', data.title)

    if (data.description) {
      await this.page.fill('[name="description"]', data.description)
    }

    await this.page.fill('[name="base_price_cents"]', data.basePrice)
    await this.page.fill('[name="capacity"]', data.capacity)

    if (data.provider) {
      await this.page.click('[data-testid="provider-select"]')
      await this.page.click(`[data-value="${data.provider}"]`)
    }

    if (data.status) {
      await this.page.click('[data-testid="status-select"]')
      await this.page.click(`[data-value="${data.status}"]`)
    }
  }

  async submitForm() {
    await this.page.click('[type="submit"]')
  }

  async saveAsDraft() {
    await this.page.click('[data-testid="save-as-draft"]')
  }

  async previewActivity() {
    await this.page.click('[data-testid="preview-button"]')
  }

  async searchActivities(searchTerm: string) {
    await this.page.fill('[data-testid="search-input"]', searchTerm)
  }

  async filterByProvider(providerId: string) {
    await this.page.click('[data-testid="provider-filter"]')
    await this.page.click(`[data-value="${providerId}"]`)
  }

  async filterByStatus(status: string) {
    await this.page.click('[data-testid="status-filter"]')
    await this.page.click(`[data-value="${status}"]`)
  }

  async editActivity(activityId: string) {
    await this.page.click(`[data-testid="edit-activity-${activityId}"]`)
  }

  async deleteActivity(activityId: string) {
    await this.page.click(`[data-testid="delete-activity-${activityId}"]`)
    await this.page.click('[data-testid="confirm-delete"]')
  }

  async toggleActivityStatus(activityId: string) {
    await this.page.click(`[data-testid="toggle-status-${activityId}"]`)
  }

  async duplicateActivity(activityId: string) {
    await this.page.click(`[data-testid="duplicate-activity-${activityId}"]`)
  }

  async uploadImage(filePath: string) {
    await this.page.setInputFiles('[data-testid="file-upload"]', filePath)
  }

  async accessExternalConfig(system: string) {
    await this.page.click(`[data-testid="external-${system}"]`)
  }
}

test.describe('Activities Management E2E Tests', () => {
  let activitiesPage: ActivitiesPage

  test.beforeEach(async ({ page }) => {
    activitiesPage = new ActivitiesPage(page)

    // Mock authentication for admin user
    await page.addInitScript(() => {
      window.localStorage.setItem('supabase.auth.token', JSON.stringify({
        access_token: 'mock-admin-token',
        user: {
          id: 'admin-user-id',
          app_metadata: { role: 'admin' },
          user_metadata: { role: 'admin' }
        }
      }))
    })
  })

  test.describe('External Configuration Access', () => {
    test('should allow admin to access external systems', async ({ page }) => {
      await activitiesPage.gotoConfiguration()

      // Check page title and access controls
      await expect(page.locator('h1')).toContainText('Configuración Externa')
      await expect(page.locator('[data-testid="admin-notice"]')).toBeVisible()

      // Test Evolution API link
      const evolutionApiButton = page.locator('[data-testid="external-evolution-api"]')
      await expect(evolutionApiButton).toBeVisible()
      await expect(evolutionApiButton).toContainText('Evolution API')
    })

    test('should open external systems in new tab', async ({ page, context }) => {
      await activitiesPage.gotoConfiguration()

      // Listen for new page creation
      const pagePromise = context.waitForEvent('page')
      await activitiesPage.accessExternalConfig('evolution-api')

      const newPage = await pagePromise
      await expect(newPage.url()).toContain('evolution-api')
    })

    test('should show documentation and status indicators', async ({ page }) => {
      await activitiesPage.gotoConfiguration()

      await expect(page.locator('[data-testid="evolution-api-docs"]')).toBeVisible()
      await expect(page.locator('[data-testid="monitoring-status"]')).toBeVisible()
    })
  })

  test.describe('Activities List and Navigation', () => {
    test('should display activities list with proper structure', async ({ page }) => {
      await activitiesPage.goto()

      await expect(page.locator('h1')).toContainText('Actividades')
      await expect(page.locator('[data-testid="activities-table"]')).toBeVisible()
      await expect(page.locator('[data-testid="new-activity-button"]')).toBeVisible()
    })

    test('should filter activities by search term', async ({ page }) => {
      await activitiesPage.goto()

      await activitiesPage.searchActivities('snorkel')
      await page.waitForLoadState('networkidle')

      // Check that search results are filtered
      const rows = page.locator('[data-testid="activity-row"]')
      const count = await rows.count()

      if (count > 0) {
        await expect(rows.first()).toContainText('snorkel', { ignoreCase: true })
      }
    })

    test('should filter activities by provider', async ({ page }) => {
      await activitiesPage.goto()

      await activitiesPage.filterByProvider('1')
      await page.waitForLoadState('networkidle')

      await expect(page.locator('[data-testid="provider-filter"]')).toHaveText(/Aventuras Marinas|Test Provider/)
    })

    test('should filter activities by status', async ({ page }) => {
      await activitiesPage.goto()

      await activitiesPage.filterByStatus('active')
      await page.waitForLoadState('networkidle')

      const statusBadges = page.locator('[data-testid="status-badge"]')
      const count = await statusBadges.count()

      for (let i = 0; i < count; i++) {
        await expect(statusBadges.nth(i)).toContainText('Activo')
      }
    })

    test('should navigate through pagination', async ({ page }) => {
      await activitiesPage.goto()

      // Check if pagination is present (only if there are multiple pages)
      const pagination = page.locator('[data-testid="pagination"]')
      const isVisible = await pagination.isVisible()

      if (isVisible) {
        await page.click('[data-testid="next-page"]')
        await page.waitForLoadState('networkidle')
        await expect(page.locator('[data-testid="current-page"]')).toContainText('2')
      }
    })
  })

  test.describe('Create Activity Flow', () => {
    test('should create a new activity successfully', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      await activitiesPage.fillActivityForm({
        title: 'E2E Test Activity',
        description: 'This is a test activity created by E2E tests',
        basePrice: '75000',
        capacity: '8',
        provider: '1',
        status: 'draft'
      })

      await activitiesPage.submitForm()

      // Should redirect to activities list or detail page
      await page.waitForURL(/\/activities/)
      await expect(page.locator('[data-testid="success-message"]')).toBeVisible()
    })

    test('should validate required fields', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      // Try to submit empty form
      await activitiesPage.submitForm()

      // Should show validation errors
      await expect(page.locator('[data-testid="title-error"]')).toContainText('título es obligatorio')
      await expect(page.locator('[data-testid="price-error"]')).toContainText('precio debe ser mayor')
    })

    test('should save activity as draft', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      await activitiesPage.fillActivityForm({
        title: 'Draft Activity',
        description: 'This is a draft activity',
        basePrice: '50000',
        capacity: '6'
      })

      await activitiesPage.saveAsDraft()

      await page.waitForLoadState('networkidle')
      await expect(page.locator('[data-testid="draft-saved-message"]')).toBeVisible()
    })

    test('should preview activity before publishing', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      await activitiesPage.fillActivityForm({
        title: 'Preview Test Activity',
        description: 'Testing preview functionality',
        basePrice: '60000',
        capacity: '10'
      })

      await activitiesPage.previewActivity()

      await expect(page.locator('[data-testid="preview-mode"]')).toBeVisible()
      await expect(page.locator('[data-testid="preview-title"]')).toContainText('Preview Test Activity')
      await expect(page.locator('[data-testid="preview-price"]')).toContainText('60.000')
    })

    test('should handle file upload for activity images', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      // Create a test image file
      const testImagePath = 'tests/fixtures/test-image.jpg'

      await activitiesPage.fillActivityForm({
        title: 'Activity with Image',
        basePrice: '80000',
        capacity: '5'
      })

      // Upload image (assuming file exists in fixtures)
      if (await page.locator('[data-testid="file-upload"]').isVisible()) {
        await activitiesPage.uploadImage(testImagePath)
        await expect(page.locator('[data-testid="uploaded-image"]')).toBeVisible()
      }
    })
  })

  test.describe('Edit Activity Flow', () => {
    test('should edit existing activity', async ({ page }) => {
      await activitiesPage.goto()

      // Click edit on first activity (assuming at least one exists)
      const editButton = page.locator('[data-testid^="edit-activity-"]').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Update the title
        await page.fill('[name="title"]', 'Updated Activity Title')
        await activitiesPage.submitForm()

        await page.waitForLoadState('networkidle')
        await expect(page.locator('[data-testid="update-success"]')).toBeVisible()
      }
    })

    test('should auto-save changes in edit mode', async ({ page }) => {
      await activitiesPage.goto()

      const editButton = page.locator('[data-testid^="edit-activity-"]').first()
      if (await editButton.isVisible()) {
        await editButton.click()

        // Make a change and wait for auto-save
        await page.fill('[name="description"]', 'Auto-save test description')

        // Wait for auto-save indicator
        await page.waitForSelector('[data-testid="auto-saving"]', { timeout: 5000 })
        await page.waitForSelector('[data-testid="auto-saved"]', { timeout: 10000 })
      }
    })
  })

  test.describe('Activity Actions', () => {
    test('should toggle activity status', async ({ page }) => {
      await activitiesPage.goto()

      const toggleButton = page.locator('[data-testid^="toggle-status-"]').first()
      if (await toggleButton.isVisible()) {
        const initialStatus = await page.locator('[data-testid="status-badge"]').first().textContent()

        await toggleButton.click()
        await page.waitForLoadState('networkidle')

        const newStatus = await page.locator('[data-testid="status-badge"]').first().textContent()
        expect(newStatus).not.toBe(initialStatus)
      }
    })

    test('should duplicate activity', async ({ page }) => {
      await activitiesPage.goto()

      const duplicateButton = page.locator('[data-testid^="duplicate-activity-"]').first()
      if (await duplicateButton.isVisible()) {
        await duplicateButton.click()

        // Should navigate to create page with pre-filled data
        await page.waitForURL(/\/activities\/create/)
        await expect(page.locator('[name="title"]')).toHaveValue(/Copia/)
      }
    })

    test('should delete activity with confirmation', async ({ page }) => {
      await activitiesPage.goto()

      const deleteButton = page.locator('[data-testid^="delete-activity-"]').first()
      if (await deleteButton.isVisible()) {
        await deleteButton.click()

        // Confirm deletion
        await expect(page.locator('[data-testid="delete-confirmation"]')).toBeVisible()
        await page.click('[data-testid="confirm-delete"]')

        await page.waitForLoadState('networkidle')
        await expect(page.locator('[data-testid="delete-success"]')).toBeVisible()
      }
    })
  })

  test.describe('Activity Analytics', () => {
    test('should display activity analytics', async ({ page }) => {
      await activitiesPage.goto()

      // Click on first activity to view details
      const activityLink = page.locator('[data-testid^="activity-title-"]').first()
      if (await activityLink.isVisible()) {
        await activityLink.click()

        // Check analytics section
        await expect(page.locator('[data-testid="analytics-section"]')).toBeVisible()
        await expect(page.locator('[data-testid="total-reservations"]')).toBeVisible()
        await expect(page.locator('[data-testid="total-revenue"]')).toBeVisible()
        await expect(page.locator('[data-testid="average-rating"]')).toBeVisible()
        await expect(page.locator('[data-testid="capacity-utilization"]')).toBeVisible()
      }
    })

    test('should show insights and recommendations', async ({ page }) => {
      await activitiesPage.goto()

      const activityLink = page.locator('[data-testid^="activity-title-"]').first()
      if (await activityLink.isVisible()) {
        await activityLink.click()

        await expect(page.locator('[data-testid="insights-section"]')).toBeVisible()
        await expect(page.locator('text=Insights y Recomendaciones')).toBeVisible()
      }
    })
  })

  test.describe('Keyboard Shortcuts', () => {
    test('should handle keyboard shortcuts in create form', async ({ page }) => {
      await activitiesPage.gotoCreateActivity()

      await activitiesPage.fillActivityForm({
        title: 'Keyboard Test Activity',
        basePrice: '45000',
        capacity: '4'
      })

      // Test Ctrl+P for preview
      await page.keyboard.press('Control+p')
      await expect(page.locator('[data-testid="preview-mode"]')).toBeVisible()

      // Go back to edit
      await page.click('[data-testid="edit-button"]')

      // Test Ctrl+S for save
      await page.keyboard.press('Control+s')
      await page.waitForLoadState('networkidle')
    })

    test('should handle global keyboard shortcuts', async ({ page }) => {
      await activitiesPage.goto()

      // Test Ctrl+N for new activity
      await page.keyboard.press('Control+n')
      await page.waitForURL(/\/activities\/create/)

      // Test Ctrl+F for search focus
      await activitiesPage.goto()
      await page.keyboard.press('Control+f')
      await expect(page.locator('[data-testid="search-input"]')).toBeFocused()
    })
  })

  test.describe('Responsive Design', () => {
    test('should work on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 })
      await activitiesPage.goto()

      await expect(page.locator('[data-testid="activities-table"]')).toBeVisible()
      await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible()
    })

    test('should work on tablet viewport', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 })
      await activitiesPage.goto()

      await expect(page.locator('[data-testid="activities-table"]')).toBeVisible()
    })
  })

  test.describe('Error Handling', () => {
    test('should handle network errors gracefully', async ({ page }) => {
      // Simulate network failure
      await page.route('**/api/activities', route => route.abort())

      await activitiesPage.goto()

      await expect(page.locator('[data-testid="error-message"]')).toBeVisible()
      await expect(page.locator('[data-testid="retry-button"]')).toBeVisible()
    })

    test('should show appropriate error for unauthorized access', async ({ page }) => {
      // Clear authentication
      await page.addInitScript(() => {
        window.localStorage.removeItem('supabase.auth.token')
      })

      await activitiesPage.gotoCreateActivity()

      await expect(page.locator('[data-testid="unauthorized-error"]')).toBeVisible()
    })
  })
})