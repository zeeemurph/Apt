import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SearchResultCard from '../components/SearchResultCard.jsx'
import SearchFilters from '../components/SearchFilters.jsx'
import MobileSearchFilters from '../components/MobileSearchFilters.jsx'
import SearchIcon from '../components/SearchIcon.jsx'
import ListingsMap from '../components/ListingsMap.jsx'
import { appendSearchPage, emptyFilters } from '../utils/searchResults.js'
import '../styles/search-results.css'

const emptyItems = []
export default function SearchResults({ loadSearch, preview = false }) {
  const [params, setParams] = useSearchParams()
  const queryKey = params.toString()
  const sentinel = useRef(null)
  const list = useRef(null)
  const animatedCluster = useRef(null)
  const exitingCards = useRef(null)
  const [nextRequest, setNextRequest] = useState(null)
  const [response, setResponse] = useState(null)
  const [failure, setFailure] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState(null)
  const [clusterFocus, setClusterFocus] = useState(null)
  const [mobileView, setMobileView] = useState('list')
  const requestKey = `${queryKey}:${attempt}`
  const page = nextRequest?.key === requestKey ? nextRequest.page : 1
  const current = response?.key === requestKey ? response.data : null
  const error = failure?.key === requestKey && failure.page === 1 ? failure.message : null
  const loading = !current && !error
  const moreError = failure?.key === requestKey && failure.page === page && page > 1 ? failure.message : null
  const loadingMore = !!current && page > current.results.page && !moreError
  const hasMore = !!current && current.results.page < current.results.totalPages
  const items = current?.results.items ?? emptyItems
  const map = current?.results.map
  const selected = map && selection?.key === requestKey ? selection : null
  const focus = map && clusterFocus?.key === requestKey ? clusterFocus : null
  const selectedCardLoaded = focus?.single && items.some((item) => focus.ids.has(item._id))
  const clusterIds = selectedCardLoaded ? null : focus?.ids ?? null
  const visibleItems = clusterIds ? map.items.filter((item) => clusterIds.has(item._id)) : items

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Find a sublet · Nittany Leasing'
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams(queryKey)
    query.set('page', String(page))
    loadSearch(query, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        setResponse((previous) => {
          if (page === 1 || previous?.key !== requestKey) return { key: requestKey, data }
          return { key: requestKey, data: appendSearchPage(previous.data, data) }
        })
      })
      .catch((error) => { if (!controller.signal.aborted && error.name !== 'AbortError') setFailure({ key: requestKey, page, message: error.message }) })
    return () => controller.abort()
  }, [queryKey, requestKey, page, loadSearch, nextRequest])

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore || moreError) return
    setNextRequest({ key: requestKey, page: current.results.page + 1 })
  }, [hasMore, loadingMore, moreError, requestKey, current])

  useEffect(() => {
    if (clusterIds || !sentinel.current || !hasMore || loadingMore || moreError || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadMore()
    }, { rootMargin: '200px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, moreError, loadMore, mobileView, clusterIds])

  useEffect(() => {
    list.current?.scrollTo({ top: 0 })
    return () => exitingCards.current?.cancel()
  }, [queryKey])

  useLayoutEffect(() => {
    const pane = list.current
    if (!pane?.clientWidth || animatedCluster.current === clusterIds) return
    exitingCards.current?.cancel()
    exitingCards.current = null
    animatedCluster.current = clusterIds
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const animation = pane.animate(
      [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    return () => animation.cancel()
  }, [clusterIds, mobileView])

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
    exitingCards.current?.cancel()
    setSelection({ key: requestKey, id })
    if (source === 'map') {
      setClusterFocus((previous) => previous?.key === requestKey && previous.ids.has(id)
        ? previous
        : { key: requestKey, ids: new Set([id]), single: true })
      setMobileView('list')
      requestAnimationFrame(() => {
        const card = document.getElementById(`listing-${id}`)
        card?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        card?.querySelector('button')?.focus({ preventScroll: true })
      })
    } else setMobileView('map')
  }, [requestKey])
  const selectCluster = useCallback((ids) => {
    const pane = list.current
    exitingCards.current?.cancel()
    const showSelectedCards = () => {
      setSelection(null)
      setClusterFocus({ key: requestKey, ids })
      pane?.scrollTo({ top: 0 })
    }
    if (!pane?.clientWidth || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showSelectedCards()
      return
    }
    const animation = pane.animate(
      [{ opacity: getComputedStyle(pane).opacity, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-8px)' }],
      { duration: 130, easing: 'ease-in', fill: 'forwards' },
    )
    exitingCards.current = animation
    animation.finished.then(showSelectedCards, () => {})
  }, [requestKey])
  function clearCluster() {
    exitingCards.current?.cancel()
    setClusterFocus(null)
  }
  function retry() {
    if (params.get('previewState') === 'error') changeFilter('previewState', '')
    else setAttempt((value) => value + 1)
  }

  return (
    <main className="search-results">
      {preview && <div className="sr-preview-banner"><span><strong>Design preview</strong> Sample listings, photos and map locations.</span><label>Preview state<select aria-label="Preview state" value={params.get('previewState') ?? ''} onChange={(e) => changeFilter('previewState', e.target.value)}><option value="">Normal</option><option value="loading">Loading</option><option value="empty">No results</option><option value="error">Error</option></select></label></div>}
      <header className="sr-page-header"><div><h1><span className="sr-desktop-heading">A place for your next chapter.</span><span className="sr-mobile-heading">Find your next place.</span></h1><p>Find a sublet that fits your semester.</p></div><span className="sr-area-label"><SearchIcon name="pin" size={18} />Near Penn State</span></header>
      <section className="sr-search-tools" aria-label="Search and filter listings">
        <form className="sr-search-form" key={params.get('q') ?? ''} onSubmit={(e) => { e.preventDefault(); changeFilter('q', new FormData(e.currentTarget).get('q').trim()) }}><SearchIcon name="search" /><input type="search" name="q" aria-label="Search by location or property name" placeholder="Search by location or property name" defaultValue={params.get('q') ?? ''} /><button type="submit">Search</button></form>
        <SearchFilters params={params} filters={current?.filters ?? emptyFilters} onChange={changeFilter} onClear={clearFilters} />
        <MobileSearchFilters params={params} filters={current?.filters ?? emptyFilters} onApply={(draft) => { const next = new URLSearchParams(draft); next.delete('page'); setParams(next) }} />
      </section>
      <div className="sr-results-toolbar"><p role="status" aria-live="polite">{loading ? 'Finding your place…' : error ? 'Listings unavailable' : <><strong>{current.results.total} {current.results.total === 1 ? 'place' : 'places'}</strong> to make your own{params.get('q') && <span> for “{params.get('q')}”</span>}</>}</p><label>Sort by<select aria-label="Sort listings" value={params.get('sort') ?? 'newest'} onChange={(e) => changeFilter('sort', e.target.value)}><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="distance_asc">Distance to campus</option></select></label></div>
      <div className="sr-mobile-toggle" aria-label="Results view"><button aria-pressed={mobileView === 'list'} onClick={() => setMobileView('list')}>Listings{clusterIds && ` (${visibleItems.length})`}</button><button aria-pressed={mobileView === 'map'} onClick={() => setMobileView('map')}>Map</button></div>
      <div className={`sr-results-layout sr-view-${mobileView}`}>
        <section ref={list} className="sr-results-list" aria-label="Search results" aria-busy={loading} tabIndex={0}>
          {loading ? <div className="sr-card-grid">{Array.from({ length: 6 }, (_, i) => <div className="sr-skeleton" key={i} aria-hidden="true"><div /><span /><span /><span /></div>)}</div>
            : error ? <div className="sr-empty-state" role="alert"><SearchIcon name="search" size={36} /><h2>Let’s try that again.</h2><p>{error}</p><button onClick={retry}>Try again</button><button onClick={() => setParams(new URLSearchParams())}>Reset search</button></div>
              : visibleItems.length ? <>
                {clusterIds && <div className="sr-cluster-results"><span role="status">{focus.single ? '1 listing selected' : `${visibleItems.length} listings in this group`}</span><button type="button" onClick={() => { clearCluster(); list.current?.focus({ preventScroll: true }) }}>Show all listings</button></div>}
                <div className="sr-card-grid">{visibleItems.map((listing) => <SearchResultCard key={listing._id} listing={listing} selected={selected?.id === listing._id} onSelect={selectListing} preview={preview} />)}</div>
                {!clusterIds && <div ref={sentinel} className="sr-pagination" aria-live="polite">
                  {moreError ? <><span role="alert">{moreError}</span><button onClick={() => { setFailure(null); setNextRequest({ key: requestKey, page }) }}>Try again</button></>
                    : loadingMore ? <span role="status">Loading more places…</span>
                      : hasMore ? <button onClick={loadMore}>Load more places</button>
                        : <span>You’ve seen all {current.results.total} places.</span>}
                </div>}</>
                : <div className="sr-empty-state"><SearchIcon name="search" size={36} /><h2>No places found just yet.</h2><p>Try a different location or give your filters a little more room.</p><button onClick={() => setParams(new URLSearchParams())}>Reset search</button></div>}
        </section>
        <aside className="sr-results-map"><ListingsMap results={map} selection={selected} clusterIds={clusterIds} onSelect={selectListing} onClusterSelect={selectCluster} onClearCluster={clearCluster} viewKey={requestKey} preview={preview} /></aside>
      </div>

    </main>
  )
}
