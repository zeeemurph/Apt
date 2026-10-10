import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SearchResultCard from '../components/SearchResultCard.jsx'
import SearchFilters from '../components/SearchFilters.jsx'
import SearchIcon from '../components/SearchIcon.jsx'
import ListingsMap from '../components/ListingsMap.jsx'
import { emptyFilters } from '../utils/searchResults.js'
import '../styles/search-results.css'

const emptyItems = []
export default function SearchResults({ loadSearch, preview = false }) {
  const [params, setParams] = useSearchParams()
  const queryKey = params.toString()
  const [response, setResponse] = useState(null)
  const [failure, setFailure] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState(null)
  const [mobileView, setMobileView] = useState('list')
  const requestKey = `${queryKey}:${attempt}`
  const current = response?.key === requestKey ? response.data : null
  const error = failure?.key === requestKey ? failure.message : null
  const loading = !current && !error
  const items = current?.results.items ?? emptyItems
  const selectedId = selection?.key === queryKey && items.some((item) => item._id === selection.id) ? selection.id : null

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Find a sublet · Nittany Leasing'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadSearch(new URLSearchParams(queryKey), { signal: controller.signal })
      .then((data) => setResponse({ key: requestKey, data }))
      .catch((error) => { if (error.name !== 'AbortError') setFailure({ key: requestKey, message: error.message }) })
    return () => controller.abort()
  }, [queryKey, requestKey, loadSearch])

  function changeFilter(key, value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value === '') next.delete(key)
      else next.set(key, value)
      if (key !== 'page') next.delete('page')
      return next
    }, { replace: key !== 'page' })
  }
  function clearFilters() {
    const next = new URLSearchParams()
    for (const key of ['q', 'sort', 'previewState']) if (params.has(key)) next.set(key, params.get(key))
    setParams(next)
  }
  const selectListing = useCallback((id, source = 'card') => {
    setSelection({ key: queryKey, id })
    if (source === 'map') {
      setMobileView('list')
      requestAnimationFrame(() => {
        const card = document.getElementById(`listing-${id}`)
        card?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        card?.querySelector('button')?.focus({ preventScroll: true })
      })
    } else setMobileView('map')
  }, [queryKey])
  function retry() {
    if (params.get('previewState') === 'error') changeFilter('previewState', '')
    else setAttempt((value) => value + 1)
  }

  return (
    <main className="search-results">
      {preview && <div className="sr-preview-banner"><span><strong>Design preview</strong> Sample listings, photos and map locations.</span><label>Preview state<select aria-label="Preview state" value={params.get('previewState') ?? ''} onChange={(e) => changeFilter('previewState', e.target.value)}><option value="">Normal</option><option value="loading">Loading</option><option value="empty">No results</option><option value="error">Error</option></select></label></div>}
      <header className="sr-page-header"><div><p className="sr-eyebrow">STATE COLLEGE, PA</p><h1>A place for your next chapter.</h1><p>Find a sublet that fits your semester.</p></div><span className="sr-area-label"><SearchIcon name="pin" size={18} />Near Penn State</span></header>
      <section className="sr-search-tools" aria-label="Search and filter listings">
        <form className="sr-search-form" key={params.get('q') ?? ''} onSubmit={(e) => { e.preventDefault(); changeFilter('q', new FormData(e.currentTarget).get('q').trim()) }}><SearchIcon name="search" /><input type="search" name="q" aria-label="Search by location or property name" placeholder="Search by location or property name" defaultValue={params.get('q') ?? ''} /><button type="submit">Search</button></form>
        <SearchFilters params={params} filters={current?.filters ?? emptyFilters} onChange={changeFilter} onClear={clearFilters} />
      </section>
      <div className="sr-results-toolbar"><p role="status" aria-live="polite">{loading ? 'Finding your place…' : error ? 'Listings unavailable' : <><strong>{current.results.total} {current.results.total === 1 ? 'place' : 'places'}</strong> to make your own{params.get('q') && <span> for “{params.get('q')}”</span>}</>}</p><label>Sort by<select aria-label="Sort listings" value={params.get('sort') ?? 'newest'} onChange={(e) => changeFilter('sort', e.target.value)}><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="distance_asc">Distance to campus</option></select></label></div>
      <div className="sr-mobile-toggle" aria-label="Results view"><button aria-pressed={mobileView === 'list'} onClick={() => setMobileView('list')}>Listings</button><button aria-pressed={mobileView === 'map'} onClick={() => setMobileView('map')}>Map</button></div>
      <div className={`sr-results-layout sr-view-${mobileView}`}>
        <section className="sr-results-list" aria-label="Search results" aria-busy={loading}>
          {loading ? <div className="sr-card-grid">{Array.from({ length: 6 }, (_, i) => <div className="sr-skeleton" key={i} aria-hidden="true"><div /><span /><span /><span /></div>)}</div>
            : error ? <div className="sr-empty-state" role="alert"><SearchIcon name="search" size={36} /><h2>Let’s try that again.</h2><p>{error}</p><button onClick={retry}>Try again</button><button onClick={() => setParams(new URLSearchParams())}>Reset search</button></div>
              : items.length ? <><div className="sr-card-grid">{items.map((listing) => <SearchResultCard key={listing._id} listing={listing} selected={selectedId === listing._id} onSelect={selectListing} preview={preview} />)}</div><nav className="sr-pagination" aria-label="Search result pages"><button disabled={current.results.page === 1} onClick={() => changeFilter('page', String(current.results.page - 1))}>← Previous</button><span>Page {current.results.page} of {current.results.totalPages}</span><button disabled={current.results.page >= current.results.totalPages} onClick={() => changeFilter('page', String(current.results.page + 1))}>Next →</button></nav></>
                : <div className="sr-empty-state"><SearchIcon name="search" size={36} /><h2>No places found just yet.</h2><p>Try a different location or give your filters a little more room.</p><button onClick={() => setParams(new URLSearchParams())}>Reset search</button></div>}
          <p className="sr-results-note">Distances are straight-line miles to Old Main, not walking distances.</p>
        </section>
        <aside className="sr-results-map"><ListingsMap listings={items} selectedId={selectedId} onSelect={selectListing} preview={preview} /></aside>
      </div>
      <footer className="sr-brand-footer">
        <img src="/logo-with-text.png" alt="Nittany Leasing — Student Housing" width="150" height="150" />
        <p>A place for your next chapter.<span>Student housing in State College, Pennsylvania.</span></p>
      </footer>
    </main>
  )
}
