import { Link } from 'react-router-dom'

export default function Footer() {
  return <footer className="site-footer"><img src="/logo-with-text.png" alt="Nittany Leasing" width="130" height="130" /><p>Your next place, closer to campus.<span>Sublets for the Penn State & State College community.</span></p><Link to="/help">Help ↗</Link></footer>
}
