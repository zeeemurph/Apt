import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ListingForm from '../components/ListingForm.jsx'
import { useAuth } from '../context/auth.js'
import { useApi } from '../hooks/useApi.js'
import '../styles/listings.css'

const DESCRIPTION_EXAMPLES = [
  'e.g., Furnished room from May through July, with a bed, desk, and closet. You’ll share the kitchen and bathroom with two roommates. Wi-Fi is included, and we split electricity three ways.',
  'e.g., Downtown studio from June 1 to August 10, a 10-minute walk to campus. It comes with a bed and desk, and there’s coin laundry downstairs. Water is included, and electricity is extra.',
  'e.g., Private room and bath for spring semester. One roommate shares the kitchen and in-unit laundry. The bus stop is a block away, and a covered parking spot is $40 a month.',
  'e.g., Unfurnished one-bedroom near a grocery store, available January through May. Water and trash are included, and cats are allowed with a pet fee. Message me to arrange an evening tour.',
  'e.g., Entire furnished two-bedroom townhouse for June and July, with in-unit laundry and one parking spot. Both bedrooms have desks. Move-in is flexible by a week if you need an earlier start.',
]

function CreateListing() {
  const { user } = useAuth()
  const api = useApi()
  const navigate = useNavigate()
  const [descriptionExample] = useState(() =>
    DESCRIPTION_EXAMPLES[Math.floor(Math.random() * DESCRIPTION_EXAMPLES.length)],
  )

  async function handleSubmit(formData) {
    const listing = await api('/api/properties', { method: 'POST', body: formData })
    navigate(`/properties/${listing._id}`)
  }

  return (
    <section className="listing-page">
      <h1>Post Your Listing</h1>
      <p className="page-intro">Share the space, dates, and details that will help someone find their next home.</p>
      <ListingForm
        defaultLeaseOwner={user.name}
        descriptionExample={descriptionExample}
        submitLabel="Post Listing"
        onSubmit={handleSubmit}
      />
    </section>
  )
}

export default CreateListing
