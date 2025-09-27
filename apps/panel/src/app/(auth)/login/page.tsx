import { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Iniciar Sesión | Panel de Reservas',
  description: 'Accede al panel de administración de reservas',
}

export default function LoginPage() {
  return <LoginForm />
}