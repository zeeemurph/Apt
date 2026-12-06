import { useState } from 'react'
import { Link } from 'react-router-dom'
import SearchIcon from './SearchIcon.jsx'
import { formatPrice, plural } from '../utils/format.js'
import { canMapListing } from '../utils/searchResults.js'

export default function SearchResultCard({ listing, selected, onSelect, preview = false }) {
  const [imageFailed, setImageFailed] = useState(false)
  const canMap = canMapListing(listing)
  const type = listing.propertyType ? listing.propertyType[0].toUpperCase() + listing.propertyType.slice(1) : 'Property'
  const PhotoContainer = preview ? 'div' : Link
  return (
    <article id={`listing-${listing._id}`} className={`sr-card${selected ? ' is-selected' : ''}`} aria-label={listing.name}>
      <PhotoContainer className="sr-card-photo" {...(!preview && { to: `/properties/${listing._id}`, 'aria-label': `View ${listing.name}` })}>
        {listing.photos[0] && !imageFailed
          ? <img src={listing.photos[0].url} alt={preview ? `Illustrative interior for ${listing.name}` : listing.name} loading="lazy" onError={() => setImageFailed(true)} />
          : <div className="sr-photo-empty"><SearchIcon name="image" size={32} /><span>No photo available</span></div>}
        <span className="sr-listing-badge">{listing.listingType === 'room' ? 'Private room' : 'Entire place'}</span>
      </PhotoContainer>
      <div className="sr-card-body">
        <p className="sr-property-type"><SearchIcon name={['apartment', 'condo'].includes(listing.propertyType) ? 'apartment' : 'house'} size={16} />{type}</p>
        <h2>{preview ? listing.name : <Link to={`/properties/${listing._id}`}>{listing.name}</Link>}</h2>
        <p className="sr-price">{formatPrice(listing.pricePerMonth)}<span> / month</span></p>
        <span className="sr-mobile-listing-type">{listing.listingType === 'room' ? 'Private room' : 'Entire place'}</span>
        <p className="sr-card-features"><SearchIcon name="bed" size={16} />{listing.bedrooms === 0 ? 'Studio' : plural(listing.bedrooms, 'bed')}<span aria-hidden="true">·</span>{plural(listing.bathrooms, 'bath')}{listing.parking && <span title="Parking included" aria-label="Parking included"><SearchIcon name="parking" size={16} /></span>}</p>
        <div className="sr-card-bottom">
          <span className="sr-distance"><SearchIcon name="pin" size={15} />{listing.distance ? `${listing.distance.miles.toFixed(1)} mi to Old Main` : 'Distance unavailable'}</span>
          <button type="button" className="sr-map-action" disabled={!canMap} aria-pressed={Boolean(selected)} aria-label={canMap ? `Show ${listing.name} on map` : `Location unavailable for ${listing.name}`} onClick={() => onSelect(listing._id)}>{canMap ? <><span>{selected ? 'Selected' : 'Map'}</span><SearchIcon name="arrow" size={14} /></> : 'No pin'}</button>
        </div>
      </div>
    </article>
  )
}
