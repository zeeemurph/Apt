import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import '../styles/profile.css'

function Navbar() {
  const { user } = useAuth()
  const navigate = useNavigate()

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-logo">
        <img className="navbar-brand-mark" src="/logo-no-text.png" alt="" width="44" height="44" />
        <span>Nittany Leasing</span>
      </Link>
      <div className="navbar-links">
        {user?.role === 'subleaser' && <Link to="/create">Post a Listing</Link>}
        <Link to="/browse">Browse</Link>
        {user && <Link to="/messages">Messages</Link>}
        <a href="/#how-it-works">How it works</a>
        {user ? (
          <Link to="/profile" className="profile-icon" aria-label="Profile" title="Profile">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
              <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-4.42 0-8 2.24-8 5v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1c0-2.76-3.58-5-8-5Z" />
            </svg>
          </Link>
        ) : (
          <button className="linkButton" onClick={() => navigate('/login')}>Sign In</button>
        )}
      </div>
    </nav>
  )
}

export default Navbar
