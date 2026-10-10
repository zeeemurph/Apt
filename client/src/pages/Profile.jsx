import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import ListingCard from '../components/ListingCard.jsx'
import { useAuth } from '../context/auth.js'
import { useApi } from '../hooks/useApi.js'
import '../styles/profile.css'
import '../styles/listings.css'

function Profile() {
  const { user, token, logout } = useAuth()
  const api = useApi()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [loggedOut, setLoggedOut] = useState(false)

  useEffect(() => {
    if (!token) return
    api('/api/profile')
      .then(setProfile)
      .catch((err) => setError(err.message))
  }, [api, token])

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
      <p className="eyebrow">YOUR ACCOUNT</p>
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
          <div className="profile-properties-header">
            <h2>My Properties</h2>
            <Link to="/create" className="btn-primary">Create Listing</Link>
          </div>
          {!profile && !error && <p>Loading…</p>}
          {profile && profile.properties.length === 0 && (
            <p className="profile-empty">You don't have any properties listed yet.</p>
          )}
          {profile && profile.properties.length > 0 && (
            <div className="listing-grid">
              {profile.properties.map((listing) => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          )}
        </div>
      )}

      {!isSubleaser && <div className="profile-discover"><h2>Find your next place.</h2><p>Explore available sublets and see what fits your semester.</p><Link to="/browse" className="btn-primary">Explore sublets ↗</Link></div>}
      <button className="btn-outline" onClick={handleLogout}>Log Out</button>
    </section>
  )
}

export default Profile
