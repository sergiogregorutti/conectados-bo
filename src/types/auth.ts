import type { User, Session } from '@supabase/supabase-js'

export type UserRole = 'ADMIN' | 'USER'

export interface AuthState {
  user: User | null
  session: Session | null
  isLoading: boolean
  isAuthenticated: boolean
  role: UserRole | null
  isAdmin: boolean
}

export interface AuthContextType extends AuthState {
  signIn: (
    email: string,
    password: string,
    captchaToken?: string | null,
  ) => Promise<{ error: Error | null; isAdmin: boolean }>
  signOut: () => Promise<void>
}
