function Navbar() {
  return (
    <nav className="navbar">
      <div className="navbar-logo">YourApp</div>
      <div className="navbar-links">
        <a href="#features">Features</a>
        <a href="#footer">Contact</a>
        <button className="btn-outline">Sign In</button>
      </div>
    </nav>
  )
}

export default Navbar