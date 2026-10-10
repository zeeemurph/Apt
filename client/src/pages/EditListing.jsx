import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ListingForm from '../components/ListingForm.jsx'
import { useAuth } from '../context/auth.js'
import { useApi } from '../hooks/useApi.js'
import '../styles/listings.css'

function EditListing() {
  const { id } = useParams()
  const { user } = useAuth()
  const api = useApi()
  const navigate = useNavigate()
  const [listing, setListing] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/api/properties/${id}`)
      .then(setListing)
      .catch((err) => setError(err.message))
  }, [api, id])

  async function handleSubmit(formData) {
    await api(`/api/properties/${id}`, { method: 'PUT', body: formData })
    navigate(`/properties/${id}`)
  }

  let content
  if (error) {
    content = <p className="form-error">{error}</p>
  } else if (!listing) {
    content = <p>Loading…</p>
  } else if (listing.owner !== user.id) {
    content = <p className="form-error">You can only edit your own listings.</p>
  } else {
    content = <ListingForm listing={listing} submitLabel="Save Changes" onSubmit={handleSubmit} />
  }

  return (
    <section className="listing-page">
      <p className="eyebrow">MANAGE YOUR PLACE</p>
      <h1>Edit Listing</h1>
      <p className="page-intro">Keep your photos, availability, and lease details up to date.</p>
      {content}
    </section>
  )
}

export default EditListing
