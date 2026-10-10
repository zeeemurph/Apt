import SearchResults from './SearchResults.jsx'
import { loadPreviewSearch } from '../utils/searchPreview.js'

export default function SearchPreview() {
  return <SearchResults loadSearch={loadPreviewSearch} preview />
}
