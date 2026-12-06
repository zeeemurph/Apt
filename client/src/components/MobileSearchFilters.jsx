import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import SearchIcon from './SearchIcon.jsx'
import { UTILITY_LABELS } from '../utils/format.js'

const filterKeys = ['propertyType', 'listingType', 'minPrice', 'maxPrice', 'minBedrooms', 'minBathrooms', 'maxDistance', 'furnished', 'laundry', 'utilities', 'parking', 'petsAllowed', 'availableFrom', 'availableUntil']
const labels = { apartment: 'Apartment', house: 'House', townhouse: 'Townhouse', condo: 'Condo', other: 'Other', entire: 'Entire place', room: 'Private room', yes: 'Yes', no: 'No', partially: 'Partially', 'in-unit': 'In unit', 'in-building': 'In building', none: 'None', ...UTILITY_LABELS }
const title = (value) => labels[value] ?? value[0].toUpperCase() + value.slice(1)
const headings = { propertyType: 'Property type', listingType: 'Looking for', maxPrice: 'Monthly budget', all: 'Filters and sorting' }

// Mobile edits are a draft: only Apply changes the existing search URL/loader.
export default function MobileSearchFilters({ params, filters, onApply }) {
  const [group, setGroup] = useState(null)
  const [draft, setDraft] = useState(() => new URLSearchParams(params))
  const dialogRef = useRef(null)
  const triggerRef = useRef(null)
  const count = filterKeys.filter((key) => params.has(key)).length

  useLayoutEffect(() => {
    if (group) dialogRef.current.showModal()
  }, [group])

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 701px)')
    const close = () => dialogRef.current.close()
    desktop.addEventListener('change', close)
    return () => desktop.removeEventListener('change', close)
  }, [])

  function open(field, event) {
    triggerRef.current = event.currentTarget
    setDraft(new URLSearchParams(params))
    setGroup(field)
  }
  function update(field, value) {
    setDraft((previous) => {
      const next = new URLSearchParams(previous)
      if (value === '') next.delete(field)
      else next.set(field, value)
      return next
    })
  }
  function select(field, label, options = filters[field]) {
    return <label className="mobile-filter-field"><span>{label}</span><select value={draft.get(field) ?? ''} onChange={(e) => update(field, e.target.value)}><option value="">Any</option>{options.map(({ value, count }) => <option key={String(value)} value={String(value)}>{title(value)}{count == null ? '' : ` (${count})`}</option>)}</select></label>
  }
  function numeric(field, label, step = '1') {
    return <label className="mobile-filter-field"><span>{label}</span><input type="number" inputMode={step === '1' ? 'numeric' : 'decimal'} min="0" step={step} value={draft.get(field) ?? ''} placeholder="Any" onChange={(e) => update(field, e.target.value)} /></label>
  }
  function toggleUtility(value) {
    const selected = new Set(draft.get('utilities')?.split(',') ?? [])
    if (selected.has(value)) selected.delete(value)
    else selected.add(value)
    update('utilities', [...selected].join(','))
  }
  function reset() {
    setDraft((previous) => {
      const next = new URLSearchParams(previous)
      for (const key of [...filterKeys, 'sort']) next.delete(key)
      return next
    })
  }
  const all = group === 'all'
  return <>
    <div className="sr-mobile-filters" aria-label="Listing filters">
      <button type="button" className="sr-filter-chip" aria-label={`Property type: ${params.get('propertyType') ? title(params.get('propertyType')) : 'Any'}`} aria-haspopup="dialog" onClick={(e) => open('propertyType', e)}><SearchIcon name="apartment" size={16} /><span>{params.get('propertyType') ? title(params.get('propertyType')) : 'Type'}</span></button>
      <button type="button" className="sr-filter-chip" aria-label={`Looking for: ${params.get('listingType') ? title(params.get('listingType')) : 'Any'}`} aria-haspopup="dialog" onClick={(e) => open('listingType', e)}><SearchIcon name="bed" size={16} /><span>{params.get('listingType') === 'room' ? 'Room' : params.get('listingType') === 'entire' ? 'Entire' : 'Any'}</span></button>
      <button type="button" className="sr-filter-chip" aria-label={`Max monthly rent: ${params.get('maxPrice') ? `$${params.get('maxPrice')}` : 'Any'}`} aria-haspopup="dialog" onClick={(e) => open('maxPrice', e)}><SearchIcon name="dollar" size={16} /><span>{params.get('maxPrice') ? `≤ $${Number(params.get('maxPrice')).toLocaleString()}` : 'Budget'}</span></button>
      <button type="button" className="sr-filter-chip sr-more-filters" aria-label={`More filters and sorting${count ? `, ${count} active filters` : ''}`} aria-haspopup="dialog" onClick={(e) => open('all', e)}><SearchIcon name="filters" size={18} />{count > 0 && <span className="sr-filter-count">{count}</span>}</button>
    </div>
    {createPortal(<dialog ref={dialogRef} className="sr-filter-dialog" aria-labelledby="mobile-filter-title" onClose={() => { setGroup(null); if (window.matchMedia('(max-width: 700px)').matches) triggerRef.current?.focus() }} onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close() }}>
      <form onSubmit={(event) => { event.preventDefault(); onApply(draft); dialogRef.current.close() }}>
        <header><h2 id="mobile-filter-title">{headings[group] ?? 'Filters'}</h2><button type="button" className="mobile-filter-close" aria-label="Close filters" onClick={() => dialogRef.current.close()}><SearchIcon name="close" /></button></header>
        <div className="mobile-filter-fields">
          {(all || group === 'propertyType') && select('propertyType', 'Property type')}
          {(all || group === 'listingType') && select('listingType', 'Looking for')}
          {(all || group === 'maxPrice') && numeric('maxPrice', 'Max monthly rent ($)')}
          {all && <>
            {numeric('minPrice', 'Min monthly rent ($)')}
            {numeric('minBedrooms', 'Min bedrooms')}
            {numeric('minBathrooms', 'Min bathrooms', '0.5')}
            {numeric('maxDistance', 'Max distance (miles)', '0.1')}
            {select('furnished', 'Furnished')}
            {select('laundry', 'Laundry')}
            <label className="mobile-filter-field"><span>Move-in date</span><input type="date" value={draft.get('availableFrom') ?? ''} onChange={(e) => update('availableFrom', e.target.value)} /></label>
            <label className="mobile-filter-field"><span>Move-out date</span><input type="date" min={draft.get('availableFrom') || undefined} value={draft.get('availableUntil') ?? ''} onChange={(e) => update('availableUntil', e.target.value)} /></label>
            <div className="mobile-filter-checks">{['parking', 'petsAllowed'].map((field) => filters[field].some(({ value }) => value === true) && <label key={field}><input type="checkbox" checked={draft.get(field) === 'true'} onChange={(e) => update(field, e.target.checked ? 'true' : '')} />{field === 'parking' ? 'Parking included' : 'Pets allowed'}</label>)}</div>
            <fieldset className="mobile-filter-checks"><legend>Included utilities</legend>{filters.utilities.map(({ value }) => <label key={value}><input type="checkbox" checked={(draft.get('utilities')?.split(',') ?? []).includes(value)} onChange={() => toggleUtility(value)} />{title(value)}</label>)}</fieldset>
            <label className="mobile-filter-field"><span>Sort by</span><select value={draft.get('sort') ?? 'newest'} onChange={(e) => update('sort', e.target.value)}><option value="newest">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="distance_asc">Distance to campus</option></select></label>
            <p className="mobile-filter-note">Dates must fit within the listing’s availability.</p>
          </>}
        </div>
        <footer>{all && <button type="button" className="btn-outline" onClick={reset}>Reset filters</button>}<button type="submit" className="btn-primary">Apply filters</button></footer>
      </form>
    </dialog>, document.body)}
  </>
}
