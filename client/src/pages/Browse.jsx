import { useCallback } from 'react'
import { useApi } from '../hooks/useApi.js'
import { loadSearch } from '../utils/searchResults.js'
import SearchResults from './SearchResults.jsx'

export default function Browse() {
  const api = useApi()
  const load = useCallback((params, options) => loadSearch(api, params, options), [api])
  return <SearchResults loadSearch={load} />
}
