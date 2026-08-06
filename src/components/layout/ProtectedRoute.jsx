import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ProtectedRoute({ children, roles }) {
  const { currentUser, loading } = useAuth()

  // While the auth context is still resolving (fetching the session and profile),
  // render nothing rather than immediately redirecting to /login. Without this
  // guard a hard refresh always flashes to the login page before auth settles.
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        color: 'var(--outline)',
        fontFamily: 'var(--font-body)',
        fontSize: '0.95rem',
        gap: 12,
      }}>
        <span style={{ fontSize: '1.5rem' }}>🎓</span>
        Loading…
      </div>
    )
  }

  if (!currentUser) return <Navigate to="/login" replace />
  if (roles && !roles.includes(currentUser.role)) {
    return <Navigate to={`/${currentUser.role}`} replace />
  }

  return children
}
