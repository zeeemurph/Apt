import { useNavigate } from 'react-router-dom'
import ListingForm from '../components/ListingForm.jsx'
import { useAuth } from '../context/auth.js'
import { useApi } from '../hooks/useApi.js'
import '../styles/listings.css'

function CreateListing() {
  const { user } = useAuth()
  const api = useApi()
  const navigate = useNavigate()

  async function handleSubmit(formData) {
    const listing = await api('/api/properties', { method: 'POST', body: formData })
    navigate(`/properties/${listing._id}`)
  }

  return (
    <section className="listing-page">
      <h1>Post Your Listing</h1>
      <p className="page-intro">Share the space, dates, and details that will help someone find their next home.</p>
      <ListingForm defaultLeaseOwner={user.name} submitLabel="Post Listing" onSubmit={handleSubmit} />
    </section>
  )
}

export default CreateListing
