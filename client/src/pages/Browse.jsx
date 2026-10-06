import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ListingCard from '../components/ListingCard.jsx'
import SearchBar from '../components/SearchBar.jsx'
import { useApi } from '../hooks/useApi.js'
import '../styles/listings.css'

function Browse() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const api = useApi()
  const [listings, setListings] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const path = query ? `/api/properties?q=${encodeURIComponent(query)}` : '/api/properties'
    api(path)
      .then((data) => {
        setListings(data)
        setError('')
      })
      .catch((err) => setError(err.message))
  }, [api, query])

  return (
    <section className="browse">
      <h1>{query ? `Results for "${query}"` : 'All Sublets'}</h1>
      <SearchBar key={query} initialQuery={query} />

      {error && <p className="form-error">{error}</p>}
      {!listings && !error && <p>Loading…</p>}
      {listings && listings.length === 0 && (
        <p className="browse-empty">
          {query ? 'No sublets match your search.' : 'No sublets have been posted yet.'}
        </p>
      )}
      {listings && listings.length > 0 && (
        <div className="listing-grid">
          {listings.map((listing) => (
            <ListingCard key={listing._id} listing={listing} />
          ))}
        </div>
      )}
    </section>
  )
}

export default Browse
