import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

function SearchBar({ placeholder = 'Search by address, building, or neighborhood' }) {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  function handleSubmit(e) {
    e.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/browse?q=${encodeURIComponent(trimmed)}` : '/browse')
  }

  return (
    <form className="search-bar" role="search" onSubmit={handleSubmit}>
      <input
        type="search"
        className="search-bar-input"
        aria-label="Search sublets"
        placeholder={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button type="submit" className="btn-primary search-bar-button">
        Search
      </button>
    </form>
  )
}

export default SearchBar
