'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Calendar,
  CreditCard,
  Users,
  MessageSquare,
  BarChart3,
  Settings,
  Home,
  Building2,
  Activity,
  LogOut,
  User
} from 'lucide-react'

import { useAuthStore } from '@/stores/auth'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { useNotificationIntegration } from '@/lib/hooks/use-notification-integration'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { ModeToggle } from '@/components/shared/mode-toggle'

const navigation = [
  { name: 'Dashboard', href: '/', icon: Home },
  { name: 'Reservas', href: '/reservations', icon: Calendar },
  { name: 'Pagos', href: '/payments', icon: CreditCard, subItems: [
    { name: 'Revisión de Pagos', href: '/payments/review' }
  ]},
  { name: 'Clientes', href: '/customers', icon: Users },
  { name: 'Proveedores', href: '/providers', icon: Building2 },
  { name: 'Actividades', href: '/activities', icon: Activity },
  { name: 'Conversaciones', href: '/conversations', icon: MessageSquare },
  { name: 'Reportes', href: '/reports', icon: BarChart3 },
  { name: 'Configuración', href: '/configuration', icon: Settings },
]

interface DashboardLayoutProps {
  children: React.ReactNode
}

function getBreadcrumbItems(pathname: string) {
  const segments = pathname.split('/').filter(Boolean)
  const items = [{ name: 'Dashboard', href: '/' }]

  let currentPath = ''
  segments.forEach((segment) => {
    currentPath += `/${segment}`
    const navItem = navigation.find(item => item.href === currentPath)

    if (navItem) {
      items.push({ name: navItem.name, href: currentPath })
    } else {
      // Check for sub-items in navigation
      const parentNavItem = navigation.find(item =>
        item.subItems?.some(subItem => subItem.href === currentPath)
      )

      if (parentNavItem) {
        const subItem = parentNavItem.subItems?.find(subItem => subItem.href === currentPath)
        if (subItem) {
          // Add parent if not already added
          const parentPath = `/${segments[0]}`
          if (!items.some(item => item.href === parentPath)) {
            items.push({ name: parentNavItem.name, href: parentPath })
          }
          items.push({ name: subItem.name, href: currentPath })
        }
      } else {
        // Capitalize first letter for dynamic segments
        const name = segment.charAt(0).toUpperCase() + segment.slice(1)
        items.push({ name, href: currentPath })
      }
    }
  })

  return items
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, signOut } = useAuthStore()
  const pathname = usePathname()
  const breadcrumbItems = getBreadcrumbItems(pathname)

  // Notification integration
  const {
    notifications,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleNavigateToEntity
  } = useNotificationIntegration()

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex h-16 items-center px-4">
            <div className="font-semibold text-sidebar-foreground">Reservas API</div>
          </div>
        </SidebarHeader>
        
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navegación</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navigation.map((item) => {
                  const isActive = pathname === item.href
                  return (
                    <SidebarMenuItem key={item.name}>
                      <SidebarMenuButton asChild isActive={isActive}>
                        <Link href={item.href}>
                          <item.icon className="mr-2 h-4 w-4" />
                          <span>{item.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        
        <SidebarFooter>
          {user && (
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
                  <User className="h-4 w-4" />
                  <span className="truncate">{user.email}</span>
                </div>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <button
                    onClick={signOut}
                    className="w-full flex items-center gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Cerrar Sesión</span>
                  </button>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          )}
        </SidebarFooter>
      </Sidebar>
      
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                {breadcrumbItems.map((item, index) => (
                  <React.Fragment key={item.href}>
                    <BreadcrumbItem>
                      {index === breadcrumbItems.length - 1 ? (
                        <BreadcrumbPage>{item.name}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <Link href={item.href}>{item.name}</Link>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                    {index < breadcrumbItems.length - 1 && (
                      <BreadcrumbSeparator />
                    )}
                  </React.Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          
          <div className="ml-auto px-4">
            <div className="flex items-center gap-3">
              <NotificationBell
                notifications={notifications}
                onMarkAsRead={handleMarkAsRead}
                onMarkAllAsRead={handleMarkAllAsRead}
                onNavigateToEntity={handleNavigateToEntity}
              />
              <ModeToggle />
              <div className="text-sm text-muted-foreground">
                Panel de Reservas
              </div>
            </div>
          </div>
        </header>
        
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}