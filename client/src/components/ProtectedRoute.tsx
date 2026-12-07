import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../app/App'

export function ProtectedRoute() {
  const { token } = useAuth()
  return token ? <Outlet /> : <Navigate to="/login" replace />
}
