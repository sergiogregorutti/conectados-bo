import { createFileRoute, Link } from '@tanstack/react-router'
import { BarChart3, Bell, Flag, Megaphone, MessagesSquare, Receipt, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export const Route = createFileRoute('/dashboard/')({
  component: DashboardIndex,
})

// Accesos a cada sección. Las estadísticas viven en /dashboard/stats y leen
// datos precalculados (ver conectados-api/src/modules/admin/stats/CLAUDE.md).
const sections: { title: string; description: string; url: string; icon: LucideIcon }[] = [
  { title: 'Estadísticas', description: 'Altas, actividad y quiénes son', url: '/dashboard/stats', icon: BarChart3 },
  { title: 'Usuarios', description: 'Buscar cuentas, Premium y suspensiones', url: '/dashboard/users', icon: Users },
  { title: 'Reportados', description: 'Denuncias pendientes de revisar', url: '/dashboard/reports', icon: Flag },
  { title: 'Debate', description: 'Publicaciones y comentarios', url: '/dashboard/debate', icon: MessagesSquare },
  { title: 'Anuncios', description: 'Campañas, impresiones y clics', url: '/dashboard/campaigns', icon: Megaphone },
  { title: 'Notificaciones', description: 'Avisos push a la app y a la web', url: '/dashboard/notifications', icon: Bell },
  { title: 'Compras de tienda', description: 'Registrar pagos que no activaron Premium', url: '/dashboard/store-purchases', icon: Receipt },
]

function DashboardIndex() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Resumen</h1>
        <p className="mt-1 text-muted-foreground">Panel de administración de Conectados.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <Link
            key={section.url}
            to={section.url}
            className="group flex items-start gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-accent/40"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <section.icon className="h-4 w-4" />
            </span>
            <span>
              <span className="block font-semibold">{section.title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{section.description}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  )
}
