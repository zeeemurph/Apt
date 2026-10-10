import { Link } from 'react-router-dom'
import Hero from '../components/Hero.jsx'
import SearchBar from '../components/SearchBar.jsx'
import { useAuth } from '../context/auth.js'

export default function Landing() {
  const { user } = useAuth()
  return <main className="landing">
    <Hero />
    <section className="landing-search" aria-labelledby="find-title">
      <div><p className="eyebrow">MAKE YOURSELF AT HOME</p><h2 id="find-title">Find your place in State College.</h2><p>Explore sublets around Penn State, all in one place.</p></div>
      <SearchBar placeholder="Search an address or neighborhood" />
    </section>
    <section className="landing-guide" id="how-it-works" aria-labelledby="guide-title">
      <div className="section-heading"><p className="eyebrow">FROM SEARCH TO SHORTLIST</p><h2 id="guide-title">A little less searching. A little more living.</h2></div>
      <div className="guide-grid">
        <article><span>01 / EXPLORE</span><h3>Start with your priorities.</h3><p>Filter by rent, dates, and the details that make a place work for you.</p></article>
        <article><span>02 / COMPARE</span><h3>See the bigger picture.</h3><p>Explore listings alongside a map and compare their distance from campus.</p></article>
        <article><span>03 / TAKE A CLOSER LOOK</span><h3>Get to know the place.</h3><p>Review photos, amenities, and lease details before deciding on your next step.</p></article>
      </div>
    </section>
    {(!user || user.role === 'subleaser') && <section className="landing-post"><div><p className="eyebrow">HEADING SOMEWHERE NEW?</p><h2>Your place could be someone’s perfect fit.</h2><p>Create a listing with the details a future subletter needs.</p></div><Link className="btn-primary" to={user ? '/create' : '/login'}>List your place ↗</Link></section>}
  </main>
}
