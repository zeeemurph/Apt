const features = [
  { title: 'Fast', desc: 'Built for speed from the ground up.' },
  { title: 'Simple', desc: 'No unnecessary complexity, ever.' },
  { title: 'Reliable', desc: 'Works the way you expect, every time.' },
]

function Features() {
  return (
    <section id="features" className="features">
      {features.map((f) => (
        <div className="feature-card" key={f.title}>
          <h3>{f.title}</h3>
          <p>{f.desc}</p>
        </div>
      ))}
    </section>
  )
}

export default Features