import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { AuthContextType, UserRole } from '@/types/auth'

const AuthContext = createContext<AuthContextType | null>(null)

function getRoleFromToken(session: Session | null): UserRole | null {
  if (!session?.access_token) return null
  try {
    const payload = JSON.parse(atob(session.access_token.split('.')[1]))
    const role = payload.app_metadata?.role
    if (role === 'admin') return 'ADMIN'
    return null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [role, setRole] = useState<UserRole | null>(null)

  useEffect(() => {
    // Obtener sesión inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setRole(getRoleFromToken(session))
      setIsLoading(false)
    })

    // Escuchar cambios de autenticación
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setRole(getRoleFromToken(session))
      setIsLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email: string, password: string, captchaToken?: string | null) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
      // Obligatorio con el CAPTCHA de Supabase Auth prendido (ver CaptchaWidget).
      ...(captchaToken ? { options: { captchaToken } } : {}),
    })
    const tokenRole = getRoleFromToken(data.session)
    return { error: error as Error | null, isAdmin: tokenRole === 'ADMIN' }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  const value: AuthContextType = {
    user,
    session,
    isLoading,
    isAuthenticated: !!session,
    role,
    isAdmin: role === 'ADMIN',
    signIn,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
