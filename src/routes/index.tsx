import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { CaptchaWidget } from '@/components/CaptchaWidget'
import { TURNSTILE_SITE_KEY } from '@/lib/captcha'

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
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = useState(0)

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

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError('Estamos verificando que no seas un robot. Esperá un segundo y probá de nuevo.')
      return
    }

    setIsLoading(true)

    const { error, isAdmin } = await signIn(email, password, captchaToken)
    // El token es de un solo uso: el próximo intento necesita otro.
    setCaptchaToken(null)
    setCaptchaResetKey((key) => key + 1)

    if (error) {
      setError(error.message)
      setIsLoading(false)
      return
    }

    if (!isAdmin) {
      await signOut()
      setError('No tienes permisos de administrador')
      setIsLoading(false)
      return
    }

    navigate({ to: '/dashboard' })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/50">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">Conectados Admin</CardTitle>
          <CardDescription>Ingresa tus credenciales para continuar</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@conectados.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>
            <CaptchaWidget resetKey={captchaResetKey} onToken={setCaptchaToken} />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Ingresando...' : 'Ingresar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
