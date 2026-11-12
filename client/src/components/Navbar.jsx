import { Link, useNavigate } from 'react-router-dom'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import SearchIcon from './SearchIcon.jsx'
import { useAuth } from '../context/auth.js'
import '../styles/profile.css'

function Navbar() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const navbarRef = useRef(null)
  const menuButtonRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const closeOutside = (event) => {
      if (!navbarRef.current.contains(event.target)) setMenuOpen(false)
    }
    const escape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current.focus()
      }
    }
    const desktop = window.matchMedia('(min-width: 701px)')
    const close = () => setMenuOpen(false)
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', escape)
    desktop.addEventListener('change', close)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', escape)
      desktop.removeEventListener('change', close)
    }
  }, [menuOpen])

  useLayoutEffect(() => {
    const navbar = navbarRef.current
    const root = document.documentElement
    const updateHeight = () => {
      root.style.setProperty('--site-header-height', `${navbar.getBoundingClientRect().height}px`)
    }
    updateHeight()
    const observer = new ResizeObserver(updateHeight)
    observer.observe(navbar)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--site-header-height')
    }
  }, [])

  return (
    <nav className="navbar" ref={navbarRef}>
      <Link to="/" className="navbar-logo" onClick={() => setMenuOpen(false)}>
        <img className="navbar-brand-mark" src="/logo-no-text.png" alt="" width="44" height="44" />
        <span>Nittany Leasing</span>
      </Link>
      <button ref={menuButtonRef} type="button" className="navbar-menu-toggle" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={() => setMenuOpen(!menuOpen)}><SearchIcon name={menuOpen ? 'close' : 'menu'} size={24} /></button>
      <div id="site-navigation" className={`navbar-links${menuOpen ? ' navbar-links-open' : ''}`} onClick={(event) => { if (event.target.closest('a, button')) setMenuOpen(false) }}>
        {user?.role === 'subleaser' && <Link to="/create">Post a Listing</Link>}
        <Link to="/browse">Browse</Link>
        {user && <Link to="/messages">Messages</Link>}
        <Link to="/help">Help</Link>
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
