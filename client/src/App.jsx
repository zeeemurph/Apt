import { useState } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Features from './components/Features'
import './App.css'

function App() {
  return (
    <div>
      <Navbar />
      <Hero />
      <Features />
    </div>
  )
}

export default App