import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    // Esperar a que la sesión se hidrate (localStorage) antes de decidir.
    if (context.auth.isLoading) return
    // Si ya está autenticado Y es admin, redirigir al dashboard
    if (context.auth.isAuthenticated && context.auth.isAdmin) {
      throw redirect({ to: '/dashboard' })
    }
  },
  component: Login,
})

function Login() {
  const navigate = useNavigate()
  const {
    signIn,
    signOut,
    isLoading: isAuthLoading,
    isAuthenticated,
    isAdmin,
  } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Una vez que la sesión se hidrata desde localStorage, redirigir al dashboard.
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && isAdmin) {
      navigate({ to: '/dashboard' })
    }
  }, [isAuthLoading, isAuthenticated, isAdmin, navigate])

  if (isAuthLoading || (isAuthenticated && isAdmin)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">Cargando...</p>
      </div>
    )
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)

    const { error, isAdmin } = await signIn(email, password)

    if (error) {
      setError(error.message)
      setIsLoading(false)
      return
    }

    if (!isAdmin) {
      await signOut()
      setError('No tenés permisos de administrador')
      setIsLoading(false)
      return
    }

    navigate({ to: '/dashboard' })
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <div className="flex flex-col items-center justify-center gap-6 bg-accent px-8 py-10 md:flex-1 md:py-12">
        <img src="/isotipo-conectados.png" alt="" className="h-24 w-auto md:h-40" />
        <p className="max-w-sm text-center font-[family-name:var(--font-display)] text-xl font-semibold leading-snug md:text-2xl">
          El panel para cuidar y hacer crecer la comunidad.
        </p>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm space-y-6">
          <img src="/logo-conectados.png" alt="Conectados" className="h-9 w-auto" />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold">Ingresar al panel</h1>
            <p className="text-sm text-muted-foreground">Solo para administradores de Conectados.</p>
          </div>
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="admin@conectados.com"
                className="h-11 bg-card"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="h-11 bg-card"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <Button type="submit" className="h-11 w-full" disabled={isLoading}>
              {isLoading ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
