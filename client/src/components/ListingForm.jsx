import { useEffect, useRef, useState } from 'react'
import { LEGACY_UTILITY, UTILITIES, toDateInputValue } from '../utils/format.js'
import { countryOptions, DEFAULT_COUNTRY, formatListingAddress } from '../utils/listingAddress.js'

const MAX_PHOTOS = 10
const MAX_PHOTO_SIZE = 5 * 1024 * 1024
const MAX_ROOM_COUNT = 10
const ADDRESS_FIELDS = ['streetAddress', 'city', 'state', 'postalCode', 'countryCode']

function RequiredLabel({ children }) {
  return <span>{children} <span className="required-marker" aria-hidden="true">*</span></span>
}

function initialFields(listing, defaultLeaseOwner) {
  return {
    ...(listing ? { address: listing.address ?? '' } : {
      streetAddress: '',
      city: '',
      state: '',
      postalCode: '',
      countryCode: DEFAULT_COUNTRY,
    }),
    listingType: listing?.listingType ?? 'entire',
    roommates: listing?.roommates ?? 0,
    bedrooms: listing?.bedrooms ?? '',
    bathrooms: listing?.bathrooms ?? '',
    pricePerMonth: listing?.pricePerMonth ?? '',
    securityDeposit: listing?.securityDeposit ?? '',
    leaseOwner: listing?.leaseOwner ?? defaultLeaseOwner,
    managementCompany: listing?.managementCompany ?? '',
    availableFrom: toDateInputValue(listing?.availableFrom),
    availableUntil: toDateInputValue(listing?.availableUntil),
    furnished: listing?.furnished ?? 'no',
    laundry: listing?.laundry ?? 'none',
    utilities: listing?.utilities ?? [],
    parking: listing?.parking ?? false,
    petsAllowed: listing?.petsAllowed ?? false,
    description: listing?.description ?? '',
    status: listing?.status ?? 'available',
  }
}

// Used by both the Create and Edit pages. onSubmit receives the FormData to send.
function ListingForm({ listing, defaultLeaseOwner, descriptionExample, submitLabel, onSubmit }) {
  const [fields, setFields] = useState(() => initialFields(listing, defaultLeaseOwner))
  const [existingPhotos, setExistingPhotos] = useState(listing?.photos ?? [])
  const [newPhotos, setNewPhotos] = useState([])
  const [error, setError] = useState('')
  const [invalidFields, setInvalidFields] = useState([])
  const [saving, setSaving] = useState(false)
  const errorRef = useRef(null)

  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])

  const photoCount = existingPhotos.length + newPhotos.length
  const isUSAddress = fields.countryCode === DEFAULT_COUNTRY
  const selectedUtilityCount = UTILITIES.filter(({ value }) => fields.utilities.includes(value)).length
  const allUtilitiesSelected = selectedUtilityCount === UTILITIES.length

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setFields({ ...fields, [name]: type === 'checkbox' ? checked : value })
    setInvalidFields((current) => current.filter((field) => field !== name))
  }

  function toggleUtility(value) {
    setFields((current) => ({
      ...current,
      utilities: current.utilities.includes(value)
        ? current.utilities.filter((u) => u !== value)
        : [...current.utilities, value],
    }))
  }

  function toggleAllUtilities() {
    const selected = allUtilitiesSelected ? [] : UTILITIES.map(({ value }) => value)
    setFields((current) => ({
      ...current,
      utilities: current.utilities.includes(LEGACY_UTILITY.value)
        ? [...selected, LEGACY_UTILITY.value]
        : selected,
    }))
  }

  function handlePhotosChosen(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''

    if (files.some((file) => file.size > MAX_PHOTO_SIZE)) {
      setError('Each photo must be 5 MB or smaller')
      return
    }
    if (photoCount + files.length > MAX_PHOTOS) {
      setError(`A listing can have at most ${MAX_PHOTOS} photos`)
      return
    }
    setError('')
    setInvalidFields((current) => current.filter((field) => field !== 'photos'))
    setNewPhotos([
      ...newPhotos,
      ...files.map((file) => ({ file, preview: URL.createObjectURL(file) })),
    ])
  }

  function removeNewPhoto(index) {
    URL.revokeObjectURL(newPhotos[index].preview)
    setNewPhotos(newPhotos.filter((_, i) => i !== index))
  }

  function removeExistingPhoto(publicId) {
    setExistingPhotos(existingPhotos.filter((photo) => photo.publicId !== publicId))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const controls = Array.from(e.currentTarget.elements).filter((control) => control.willValidate)
    const missing = controls.filter((control) => control.required && !control.value.trim())
    const invalid = controls.filter((control) => !control.validity.valid || missing.includes(control))
    const missingPhotos = photoCount === 0
    setInvalidFields([...invalid.map((control) => control.name), ...(missingPhotos ? ['photos'] : [])])
    const roomCountExceeded = invalid.some((control) =>
      (control.name === 'bedrooms' || control.name === 'bathrooms') && control.validity.rangeOverflow,
    )
    if (roomCountExceeded) {
      setError(`Enter no more than ${MAX_ROOM_COUNT} bedrooms or bathrooms.`)
      return
    }
    if (invalid.length || missingPhotos) {
      setError(missingPhotos
        ? (missing.length ? 'Please fill in all required fields and add at least one photo.' : 'Please add at least one photo.')
        : missing.length ? 'Please fill in all required fields.' : 'Please check the highlighted fields.')
      errorRef.current?.focus()
      return
    }
    if (fields.availableUntil <= fields.availableFrom) {
      setInvalidFields(['availableUntil'])
      setError('Available until must be after available starting.')
      errorRef.current?.focus()
      return
    }
    let data = fields
    if (!listing) {
      const { streetAddress, city, state, postalCode, countryCode, ...details } = fields
      const address = formatListingAddress({ streetAddress, city, state, postalCode, countryCode })
      if (address.length > 250) {
        setInvalidFields(ADDRESS_FIELDS)
        setError('Enter an address of up to 250 characters.')
        return
      }
      data = { ...details, address, countryCode }
    }

    setSaving(true)
    const formData = new FormData()
    formData.append('data', JSON.stringify(data))
    formData.append('keepPhotos', JSON.stringify(existingPhotos.map((photo) => photo.publicId)))
    newPhotos.forEach(({ file }) => formData.append('photos', file))

    try {
      await onSubmit(formData)
    } catch (err) {
      setError(err.message)
      if (err.field) setInvalidFields(err.field === 'address' && !listing ? ADDRESS_FIELDS : [err.field])
      setSaving(false)
    }
  }

  return (
    <form className="listing-form" onSubmit={handleSubmit} noValidate>
      <p className="form-hint"><span className="required-marker" aria-hidden="true">*</span> Required fields</p>
      <fieldset aria-invalid={invalidFields.includes('photos') || undefined} aria-describedby="listing-photo-hint">
        <legend><RequiredLabel>Photos</RequiredLabel></legend>
        <div className="photo-grid">
          {existingPhotos.map((photo) => (
            <div key={photo.publicId} className="photo-thumb">
              <img src={photo.url} alt="" />
              <button type="button" aria-label="Remove photo" onClick={() => removeExistingPhoto(photo.publicId)}>
                ×
              </button>
            </div>
          ))}
          {newPhotos.map((photo, index) => (
            <div key={photo.preview} className="photo-thumb">
              <img src={photo.preview} alt="" />
              <button type="button" aria-label="Remove photo" onClick={() => removeNewPhoto(index)}>
                ×
              </button>
            </div>
          ))}
          {photoCount < MAX_PHOTOS && (
            <label className="photo-add">
              <input type="file" accept="image/*" multiple onChange={handlePhotosChosen} />
              + Add photos
            </label>
          )}
        </div>
        <p className="form-hint" id="listing-photo-hint">At least one photo is required. Up to {MAX_PHOTOS} photos, 5 MB each.</p>
      </fieldset>

      <fieldset>
        <legend>The place</legend>
        {listing ? (
          <label>
            <RequiredLabel>Address</RequiredLabel>
            <input name="address" value={fields.address} onChange={handleChange} required pattern=".*\S.*" maxLength={250} title="Enter an address, not just spaces" aria-invalid={invalidFields.includes('address') || undefined} />
          </label>
        ) : (
          <>
            <label>
              <RequiredLabel>Street address</RequiredLabel>
              <input name="streetAddress" autoComplete="address-line1" value={fields.streetAddress} onChange={handleChange} required aria-invalid={invalidFields.includes('streetAddress') || undefined} />
            </label>
            <div className="form-row">
              <label>
                <RequiredLabel>City</RequiredLabel>
                <input name="city" autoComplete="address-level2" value={fields.city} onChange={handleChange} required aria-invalid={invalidFields.includes('city') || undefined} />
              </label>
              <label>
                {isUSAddress ? <RequiredLabel>State</RequiredLabel> : 'State or province'}
                <input name="state" autoComplete="address-level1" value={fields.state} onChange={handleChange} required={isUSAddress} aria-invalid={invalidFields.includes('state') || undefined} />
              </label>
            </div>
            <div className="form-row">
              <label>
                {isUSAddress ? <RequiredLabel>ZIP code</RequiredLabel> : 'Postal code'}
                <input
                  name="postalCode"
                  autoComplete="postal-code"
                  value={fields.postalCode}
                  onChange={handleChange}
                  required={isUSAddress}
                  pattern={isUSAddress ? '\\s*[0-9]{5}(-[0-9]{4})?\\s*' : undefined}
                  title={isUSAddress ? 'Enter a 5-digit ZIP code or ZIP+4' : undefined}
                  aria-invalid={invalidFields.includes('postalCode') || undefined}
                />
              </label>
              <label>
                <RequiredLabel>Country</RequiredLabel>
                <select name="countryCode" autoComplete="country" value={fields.countryCode} onChange={handleChange} required aria-invalid={invalidFields.includes('countryCode') || undefined}>
                  {countryOptions.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
                </select>
              </label>
            </div>
          </>
        )}
        <div className="form-row">
          <label>
            Listing type
            <select name="listingType" value={fields.listingType} onChange={handleChange}>
              <option value="entire">Entire apartment</option>
              <option value="room">Private room in a shared apartment</option>
            </select>
          </label>
          {fields.listingType === 'room' && (
            <label>
              Number of roommates
              <input type="number" name="roommates" min="0" value={fields.roommates} onChange={handleChange} aria-invalid={invalidFields.includes('roommates') || undefined} />
            </label>
          )}
        </div>
        <div className="form-row">
          <label>
            <RequiredLabel>Bedrooms</RequiredLabel>
            <input
              type="number"
              name="bedrooms"
              min="0"
              max={listing ? undefined : MAX_ROOM_COUNT}
              className={!listing && Number(fields.bedrooms) === MAX_ROOM_COUNT ? 'room-count-at-cap' : undefined}
              value={fields.bedrooms}
              onChange={handleChange}
              required
              aria-invalid={invalidFields.includes('bedrooms') || undefined}
            />
          </label>
          <label>
            <RequiredLabel>Bathrooms</RequiredLabel>
            <input
              type="number"
              name="bathrooms"
              min="0"
              max={listing ? undefined : MAX_ROOM_COUNT}
              step="0.5"
              className={!listing && Number(fields.bathrooms) === MAX_ROOM_COUNT ? 'room-count-at-cap' : undefined}
              value={fields.bathrooms}
              onChange={handleChange}
              required
              aria-invalid={invalidFields.includes('bathrooms') || undefined}
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Furnished
            <select name="furnished" value={fields.furnished} onChange={handleChange}>
              <option value="yes">Yes</option>
              <option value="partially">Partially</option>
              <option value="no">No</option>
            </select>
          </label>
          <label>
            Laundry
            <select name="laundry" value={fields.laundry} onChange={handleChange}>
              <option value="in-unit">In unit</option>
              <option value="in-building">In building</option>
              <option value="none">None</option>
            </select>
          </label>
        </div>
        <label className="checkbox">
          <input type="checkbox" name="parking" checked={fields.parking} onChange={handleChange} />
          Parking included
        </label>
        <label className="checkbox">
          <input type="checkbox" name="petsAllowed" checked={fields.petsAllowed} onChange={handleChange} />
          Pets allowed
        </label>
      </fieldset>

      <fieldset>
        <legend>Price &amp; dates</legend>
        <div className="form-row">
          <label>
            <RequiredLabel>Price per month ($)</RequiredLabel>
            <input type="number" name="pricePerMonth" min="0" value={fields.pricePerMonth} onChange={handleChange} required aria-invalid={invalidFields.includes('pricePerMonth') || undefined} />
          </label>
          <label>
            Security deposit ($)
            <input
              type="text"
              inputMode="decimal"
              name="securityDeposit"
              pattern="[0-9]+([.][0-9]{1,2})?"
              title="Enter a nonnegative dollar amount with up to two decimal places, such as 1000 or 1000.50"
              value={fields.securityDeposit}
              onChange={handleChange}
              placeholder="Optional, e.g. 1000.00"
              aria-invalid={invalidFields.includes('securityDeposit') || undefined}
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            <RequiredLabel>Available starting</RequiredLabel>
            <input type="date" name="availableFrom" value={fields.availableFrom} onChange={handleChange} required aria-invalid={invalidFields.includes('availableFrom') || undefined} />
          </label>
          <label>
            <RequiredLabel>Available until</RequiredLabel>
            <input
              type="date"
              name="availableUntil"
              min={fields.availableFrom || undefined}
              value={fields.availableUntil}
              onChange={handleChange}
              required
              aria-invalid={invalidFields.includes('availableUntil') || undefined}
            />
          </label>
        </div>
        <p className="form-hint">The length of the sublease is calculated from these dates.</p>
      </fieldset>

      <fieldset className="listing-utilities">
        <legend>Utilities included in rent</legend>
        <div className="listing-utility-header form-hint">
          <p>Check each utility covered by the monthly rent.</p>
          <div className="listing-utility-toolbar">
            <span className="listing-utility-count" role="status">{selectedUtilityCount} of {UTILITIES.length} selected</span>
            <button type="button" aria-controls="listing-utility-options" onClick={toggleAllUtilities}>
              {allUtilitiesSelected ? 'Clear all' : 'Select all'}
            </button>
          </div>
        </div>
        <div className="checkbox-grid" id="listing-utility-options">
          {UTILITIES.map((utility) => (
            <label key={utility.value} className="checkbox">
              <input
                type="checkbox"
                checked={fields.utilities.includes(utility.value)}
                onChange={() => toggleUtility(utility.value)}
              />
              {utility.label}
            </label>
          ))}
        </div>
        {listing?.utilities?.includes(LEGACY_UTILITY.value) && (
          <>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={fields.utilities.includes(LEGACY_UTILITY.value)}
                onChange={() => toggleUtility(LEGACY_UTILITY.value)}
                aria-describedby="legacy-utility-hint"
              />
              {LEGACY_UTILITY.label} (previous selection)
            </label>
            <p className="form-hint" id="legacy-utility-hint">To update this selection, uncheck it and choose Natural gas, Heat, or both as your lease specifies.</p>
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>Lease details</legend>
        <div className="form-row">
          <label>
            <RequiredLabel>Current owner of the lease</RequiredLabel>
            <input name="leaseOwner" value={fields.leaseOwner} onChange={handleChange} required pattern=".*\S.*" title="Enter the lease owner's name, not just spaces" aria-invalid={invalidFields.includes('leaseOwner') || undefined} />
          </label>
          <label>
            Lease management company
            <input name="managementCompany" value={fields.managementCompany} onChange={handleChange} />
          </label>
        </div>
        <div className="listing-description-field">
          <label htmlFor="listing-description"><RequiredLabel>Description</RequiredLabel></label>
          {descriptionExample && (
            <p className="form-hint" id="listing-description-hint">
              In a few sentences, describe the space, what’s included or shared, and how you get to campus. Mention any extra costs or flexible dates.
            </p>
          )}
          <textarea
            id="listing-description"
            name="description"
            rows="5"
            value={fields.description}
            placeholder={descriptionExample}
            onChange={handleChange}
            required
            aria-describedby={descriptionExample ? 'listing-description-hint' : undefined}
            aria-invalid={invalidFields.includes('description') || undefined}
          />
        </div>
        {listing && (
          <label>
            Status
            <select name="status" value={fields.status} onChange={handleChange}>
              <option value="available">Available</option>
              <option value="taken">Taken (hidden from Browse)</option>
            </select>
          </label>
        )}
      </fieldset>

      <div className="listing-form-actions">
        <div ref={errorRef} className="listing-submit-error" role="alert" tabIndex={-1}>
          {error && <p className="form-error">{error}</p>}
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

export default ListingForm
