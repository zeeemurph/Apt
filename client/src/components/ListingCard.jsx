import { Link } from 'react-router-dom'
import { formatDate, formatPrice, plural } from '../utils/format.js'

function ListingCard({ listing }) {
  const photo = listing.photos?.[0]

  return (
    <Link to={`/properties/${listing._id}`} className="listing-card">
      <div className="listing-card-photo">
        {photo ? <img src={photo.url} alt="" /> : <span className="listing-card-no-photo">No photos</span>}
        {listing.status === 'taken' && <span className="listing-badge">Taken</span>}
      </div>
      <div className="listing-card-body">
        <p className="listing-card-price">
          {formatPrice(listing.pricePerMonth)}
          <span> / month</span>
        </p>
        <p className="listing-card-address">{listing.address}</p>
        <p className="listing-card-meta">
          {plural(listing.bedrooms, 'bed')} · {plural(listing.bathrooms, 'bath')}
          {listing.listingType === 'room' && ' · Private room'}
        </p>
        <p className="listing-card-meta">
          {formatDate(listing.availableFrom)} – {formatDate(listing.availableUntil)}
        </p>
      </div>
    </Link>
  )
}

export default ListingCard
