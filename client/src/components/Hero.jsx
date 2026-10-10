import { useState } from 'react'

const videoId = '3oJXmlT9k44'

export default function Hero() {
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-film" aria-hidden="true">
        <img className="hero-poster" src={`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`} alt="" />
        {playing && <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${videoId}&playsinline=1&rel=0&disablekb=1`}
          title="State College aerial background video"
          tabIndex={-1}
          allow="autoplay; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
        />}
      </div>
      <div className="hero-film-shade" />
      <div className="hero-heading">
        <p className="eyebrow">STATE COLLEGE, PENNSYLVANIA</p>
        <h1 id="hero-title">Your next chapter.<br /><span>Your next place.</span></h1>
        <p>A summer in Happy Valley. A semester closer to campus.<br />Find a sublet that fits your life.</p>
        <a className="hero-cta" href="#find-title">Find your place <span aria-hidden="true">↗</span></a>
      </div>
      <div className="hero-bottom">
        <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">State College from above · Infinite Destinations ↗</a>
        <button type="button" onClick={() => setPlaying(value => !value)} aria-label={playing ? 'Stop background video' : 'Play background video'}>
          <span aria-hidden="true">{playing ? 'Ⅱ' : '▶'}</span> {playing ? 'Stop video' : 'Play video'}
        </button>
      </div>
    </section>
  )
}
