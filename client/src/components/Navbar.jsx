import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/auth.js'

function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-logo">Nittany Leasing</Link>
      <div className="navbar-links">
        <a>Manage</a>
        <a>Info</a>
        {user ? (
          <>
            <span className="navbar-user">Hi, {user.name}</span>
            <button className="linkButton" onClick={logout}>Sign Out</button>
          </>
        ) : (
          <button className="linkButton" onClick={() => navigate('/login')}>Sign In</button>
        )}
      </div>
    </nav>
  )
}

export default Navbar
