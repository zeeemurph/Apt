import { useState } from 'react'

export default function Hero() {
  const [playing] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-film" aria-hidden="true">
        <img className="hero-poster" src="/hero-poster.jpg" alt="" />
        {playing && <video
          src="/hero-state-college.mp4"
          poster="/hero-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          tabIndex={-1}
        />}
      </div>
      <div className="hero-film-shade" />
      <div className="hero-heading">
        <h1 id="hero-title">Your next chapter.<br /><span>Your next place.</span></h1>
        <p>A summer in Happy Valley. A semester closer to campus.<br />Find a sublet that fits your life.</p>
        <a className="hero-cta" href="#find-title">Find your place <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  )
}
