import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useApi } from '../hooks/useApi.js'
import { UTILITY_LABELS, formatDate, formatPrice } from '../utils/format.js'
import ListingChat from '../components/ListingChat.jsx'
import '../styles/listings.css'

const FURNISHED = { yes: 'Furnished', partially: 'Partially furnished', no: 'Unfurnished' }
const LAUNDRY = { 'in-unit': 'In unit', 'in-building': 'In building', none: 'None' }

function Property() {
  const { id } = useParams()
  const { user } = useAuth()
  const api = useApi()
  const [listing, setListing] = useState(null)
  const [error, setError] = useState('')
  const [photoIndex, setPhotoIndex] = useState(0)

  useEffect(() => {
    api(`/api/properties/${id}`)
      .then((data) => {
        setListing(data)
        setPhotoIndex(0)
      })
      .catch((err) => setError(err.message))
  }, [api, id])

  if (error) {
    return (
      <section className="listing-page">
        <p className="form-error">{error}</p>
      </section>
    )
  }
  if (!listing) {
    return (
      <section className="listing-page">
        <p>Loading…</p>
      </section>
    )
  }

  const isOwner = listing.owner === user.id
  const photos = listing.photos ?? []
  // Older imports store the building name before the numbered street address.
  const addressLine = listing.address.split(',')[0].trim()
  const legacyName = addressLine.match(/^([^\d]+?)\s+\d+\S*\s+/)?.[1]
  const title = listing.propertyName?.trim() || legacyName || addressLine
  const utilities = Object.keys(UTILITY_LABELS)
    .filter((value) => listing.utilities?.includes(value))
    .map((value) => UTILITY_LABELS[value])

  const details = [
    ['Type', listing.listingType === 'room' ? 'Private room in a shared apartment' : 'Entire apartment'],
    listing.listingType === 'room' && ['Roommates', listing.roommates],
    ['Bedrooms', listing.bedrooms],
    ['Bathrooms', listing.bathrooms],
    ['Furnished', FURNISHED[listing.furnished]],
    ['Laundry', LAUNDRY[listing.laundry]],
    ['Parking', listing.parking ? 'Included' : 'Not included'],
    ['Pets', listing.petsAllowed ? 'Allowed' : 'Not allowed'],
    ['Security deposit', listing.securityDeposit != null ? formatPrice(listing.securityDeposit) : 'None listed'],
    ['Utilities included', utilities.length > 0 ? utilities.join(', ') : 'None'],
    ['Lease owner', listing.leaseOwner],
    listing.managementCompany && ['Management company', listing.managementCompany],
  ].filter(Boolean)

  return (
    <section className="listing-page property">
      <Link className="back-link" to="/browse">← Back to sublets</Link>
      <div className="property-header">
        <div>
          <h1>{title}</h1>
          <p className="property-posted">Posted {formatDate(listing.createdAt)}</p>
          <p className="property-price">
            {formatPrice(listing.pricePerMonth)}
            <span> / month</span>
            {listing.status === 'taken' && <span className="listing-badge inline">Taken</span>}
          </p>
        </div>
        {isOwner && (
          <Link to={`/properties/${listing._id}/edit`} className="btn-primary">
            Edit Listing
          </Link>
        )}
      </div>

      <div className="property-overview">
        {photos.length > 0 ? (
          <div className="gallery">
            <img className="gallery-main" src={photos[photoIndex].url} alt={`Photo ${photoIndex + 1} of ${listing.address}`} />
            {photos.length > 1 && (
              <div className="gallery-thumbs">
                {photos.map((photo, index) => (
                  <button
                    key={photo.publicId}
                    type="button"
                    className={index === photoIndex ? 'active' : ''}
                    onClick={() => setPhotoIndex(index)}
                    aria-label={`Show photo ${index + 1}`}
                  >
                    <img src={photo.url} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="gallery-empty">No photos yet</div>
        )}

        <div className="property-summary">
          <div className="property-section property-location">
            <h2>Address</h2>
            <p>{listing.address}</p>
          </div>
          <div className="property-dates">
            <div>
              <span>Available starting</span>
              <strong>{formatDate(listing.availableFrom)}</strong>
            </div>
            <div>
              <span>Available until</span>
              <strong>{formatDate(listing.availableUntil)}</strong>
            </div>
            <div>
              <span>Length</span>
              <strong>{listing.subleaseLength}</strong>
            </div>
          </div>

          <div className="property-section">
            <h2>Details</h2>
            <dl className="property-details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {listing.description && (
        <div className="property-section">
          <h2>Description</h2>
          <p className="property-description">{listing.description}</p>
        </div>
      )}

      <ListingChat key={listing._id} listing={listing} user={user} />
    </section>
  )
}

export default Property
