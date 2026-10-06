import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'

// Shows the page only to signed-in users, and only to subleasers when role="subleaser"
function RequireAuth({ role, children }) {
  const { user } = useAuth()

  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/" replace />
  return children
}

export default RequireAuth
