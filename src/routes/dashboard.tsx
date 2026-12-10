import { createFileRoute, redirect, Outlet, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/lib/auth'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: ({ context }) => {
    // Si aún está cargando, no redirigir - dejar que el componente maneje el loading
    if (context.auth.isLoading) {
      return
    }
    // Debe estar autenticado Y ser admin
    if (!context.auth.isAuthenticated || !context.auth.isAdmin) {
      throw redirect({ to: '/' })
    }
  },
  component: DashboardLayout,
})

function DashboardLayout() {
  const { isLoading, isAuthenticated, isAdmin } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !isAdmin)) {
      navigate({ to: '/' })
    }
  }, [isLoading, isAuthenticated, isAdmin, navigate])

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-muted-foreground">Cargando...</div>
      </div>
    )
  }

  if (!isAuthenticated || !isAdmin) {
    return null
  }

  return (
    // En tablet el menú arranca cerrado para dejarle el ancho al contenido.
    <SidebarProvider defaultOpen={window.innerWidth >= 1024}>
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" aria-label="Abrir o cerrar el menú" />
          <Separator orientation="vertical" className="h-4" />
          <img src="/logo-conectados.png" alt="Conectados" className="h-6 w-auto md:hidden" />
          <span className="hidden text-sm text-muted-foreground md:inline">Panel de administración</span>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-[1200px]">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
