import { Link, useRouterState } from '@tanstack/react-router'
import { LayoutDashboard, Megaphone, Users, MessagesSquare, Bell, Flag, Receipt, LogOut, BarChart3 } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAuth } from '@/lib/auth'

const navigation = [
  {
    label: 'General',
    items: [
      { title: 'Resumen', url: '/dashboard', icon: LayoutDashboard },
      { title: 'Estadísticas', url: '/dashboard/stats', icon: BarChart3 },
    ],
  },
  {
    label: 'Comunidad',
    items: [
      { title: 'Usuarios', url: '/dashboard/users', icon: Users },
      { title: 'Reportados', url: '/dashboard/reports', icon: Flag },
    ],
  },
  {
    label: 'Contenido',
    items: [
      { title: 'Debate', url: '/dashboard/debate', icon: MessagesSquare },
      { title: 'Anuncios', url: '/dashboard/campaigns', icon: Megaphone },
      { title: 'Notificaciones', url: '/dashboard/notifications', icon: Bell },
    ],
  },
  {
    label: 'Ingresos',
    items: [
      { title: 'Compras de tienda', url: '/dashboard/store-purchases', icon: Receipt },
    ],
  },
]

// La sección queda marcada también en sus pantallas internas (detalle, nuevo,
// editar). "Resumen" es la raíz, así que solo coincide exacto.
function isActivePath(currentPath: string, url: string) {
  if (url === '/dashboard') return currentPath === url || currentPath === `${url}/`
  return currentPath === url || currentPath.startsWith(`${url}/`)
}

export function AppSidebar() {
  const { user, signOut } = useAuth()
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname
  const { isMobile, setOpenMobile } = useSidebar()

  const onNavigate = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <Sidebar>
      <SidebarHeader className="px-5 pt-5 pb-2">
        <Link to="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5">
          <img src="/logo-conectados.png" alt="Conectados" className="h-8 w-auto" />
          <span className="rounded-md border px-1.5 py-0.5 text-[11px] font-bold tracking-widest text-muted-foreground">
            ADMIN
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-1">
        {navigation.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="text-[11px] font-bold tracking-wider uppercase">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActivePath(currentPath, item.url)}
                      className="h-10 rounded-lg data-[active=true]:font-semibold"
                    >
                      <Link to={item.url} onClick={onNavigate}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5">
          <div className="flex min-w-0 flex-col">
            <span className="text-xs text-muted-foreground">Sesión activa</span>
            <span className="truncate text-sm font-medium">{user?.email}</span>
          </div>
          <button
            onClick={signOut}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
