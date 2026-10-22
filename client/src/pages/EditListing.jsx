import { useEffect, useRef, useState } from 'react'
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
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [saving, setSaving] = useState(false)
  const deleteDialog = useRef(null)

  useEffect(() => {
    api(`/api/properties/${id}`)
      .then(setListing)
      .catch((err) => setError(err.message))
  }, [api, id])

  async function handleSubmit(formData) {
    setSaving(true)
    try {
      await api(`/api/properties/${id}`, { method: 'PUT', body: formData })
      navigate(`/properties/${id}`)
    } finally {
      setSaving(false)
    }
  }

  function confirmDelete() {
    setDeleteError('')
    deleteDialog.current.showModal()
  }

  async function handleDelete() {
    if (deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api(`/api/properties/${id}`, { method: 'DELETE' })
      navigate('/profile', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  let content
  if (error) {
    content = <p className="form-error">{error}</p>
  } else if (!listing) {
    content = <p>Loading…</p>
  } else if (listing.owner !== user.id) {
    content = <p className="form-error">You can only edit your own listings.</p>
  } else {
    content = (
      <>
        <ListingForm listing={listing} submitLabel="Save Changes" onSubmit={handleSubmit} />
        <div className="listing-delete">
          <button type="button" className="btn-danger" onClick={confirmDelete} disabled={saving || deleting}>
            Delete Listing
          </button>
        </div>
        <dialog
          ref={deleteDialog}
          className="listing-delete-dialog"
          aria-labelledby="delete-listing-question"
          onCancel={(event) => { if (deleting) event.preventDefault() }}
        >
          <h2 id="delete-listing-question">Are you sure you want to delete this listing?</h2>
          {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
          <div className="listing-delete-actions">
            <button type="button" className="btn-outline" disabled={deleting} onClick={() => deleteDialog.current.close()}>No</button>
            <button type="button" className="btn-danger" disabled={deleting} onClick={handleDelete}>
              {deleting ? 'Deleting…' : 'Yes'}
            </button>
          </div>
        </dialog>
      </>
    )
  }

  return (
    <section className="listing-page">
      <h1>Edit Listing</h1>
      <p className="page-intro">Keep your photos, availability, and lease details up to date.</p>
      {content}
    </section>
  )
}

export default EditListing
