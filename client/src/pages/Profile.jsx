import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import '../styles/profile.css'

function Profile() {
  const { user, token, logout } = useAuth()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [loggedOut, setLoggedOut] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (!token) return

    fetch('/api/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        const data = await res.json()
        if (res.status === 401) {
          logout()
          navigate('/login')
          return
        }
        if (!res.ok) {
          setError(data.error || 'Could not load your profile')
          return
        }
        setProfile(data)
      })
      .catch(() => setError('Could not reach the server. Is it running?'))
  }, [token, logout, navigate])

  if (!user) {
    return <Navigate to={loggedOut ? '/' : '/login'} replace />
  }

  function handleLogout() {
    setLoggedOut(true)
    logout()
  }

  const isSubleaser = user.role === 'subleaser'

  return (
    <section className="profile">
      <div className="profile-header">
        <div className="profile-avatar" aria-hidden="true">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h1>{user.name}</h1>
          <p className="profile-meta">
            @{user.userName} · {isSubleaser ? 'Subleaser' : 'Sublessee'}
          </p>
        </div>
      </div>

      {error && <p className="profile-error">{error}</p>}

      {isSubleaser && (
        <div className="profile-properties">
          <h2>My Properties</h2>
          {!profile && !error && <p>Loading…</p>}
          {profile && profile.properties.length === 0 && (
            <p className="profile-empty">You don't have any properties listed yet.</p>
          )}
          {profile && profile.properties.length > 0 && (
            <ul className="property-list">
              {profile.properties.map((property) => (
                <li key={property._id} className="property-card">
                  {property.address || property.title || 'Untitled property'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <button className="btn-primary" onClick={handleLogout}>Log Out</button>
    </section>
  )
}

export default Profile
