import { useState } from 'react'
import SearchIcon from './SearchIcon.jsx'

const labels = { apartment: 'Apartment', house: 'House', townhouse: 'Townhouse', condo: 'Condo', other: 'Other', entire: 'Entire place', room: 'Private room', yes: 'Yes', no: 'No', partially: 'Partially', 'in-unit': 'In unit', 'in-building': 'In building', none: 'None', 'gas/heat': 'Gas / heat' }
const title = (value) => labels[value] ?? value[0].toUpperCase() + value.slice(1)
export default function SearchFilters({ params, filters, onChange, onClear }) {
  const [expanded, setExpanded] = useState(false)
  const filterKeys = ['propertyType', 'listingType', 'minPrice', 'maxPrice', 'minBedrooms', 'minBathrooms', 'maxDistance', 'furnished', 'laundry', 'utilities', 'parking', 'petsAllowed', 'availableFrom', 'availableUntil']
  const count = filterKeys.filter((key) => params.has(key)).length
  function fieldSelect(field, label) {
    return <label className="sr-field"><span>{label}</span><select aria-label={label} value={params.get(field) ?? ''} onChange={(e) => onChange(field, e.target.value)}><option value="">Any</option>{filters[field].map(({ value, count }) => <option key={value} value={String(value)}>{title(value)} ({count})</option>)}</select></label>
  }
  function numeric(field, label, options = {}) {
    return <label className="sr-field"><span>{label}</span><input type="number" aria-label={label} min="0" step={options.step ?? '1'} max={options.max} placeholder={options.placeholder ?? 'Any'} value={params.get(field) ?? ''} onChange={(e) => onChange(field, e.target.value)} /></label>
  }
  function toggleUtility(value) {
    const selected = new Set(params.get('utilities')?.split(',') ?? [])
    if (selected.has(value)) selected.delete(value)
    else selected.add(value)
    onChange('utilities', [...selected].join(','))
  }
  return (
    <div className="sr-filters">
      <div className="sr-filter-row">
        {fieldSelect('propertyType', 'Property type')}
        {fieldSelect('listingType', 'Looking for')}
        {numeric('maxPrice', 'Max monthly rent', { placeholder: filters.ranges ? `Up to $${filters.ranges.maxPrice.toLocaleString()}` : 'Any', max: filters.ranges?.maxPrice })}
        <button type="button" className={`sr-filter-toggle${expanded ? ' is-open' : ''}`} aria-expanded={expanded} aria-controls="search-extra-filters" onClick={() => setExpanded(!expanded)}><SearchIcon name="filters" />Filters{count > 0 && <span>{count}</span>}</button>
        {count > 0 && <button type="button" className="sr-clear" onClick={onClear}>Clear filters</button>}
      </div>
      {expanded && <div id="search-extra-filters" className="sr-extra-filters">
        <div className="sr-filter-grid">
          {numeric('minPrice', 'Min monthly rent')}
          {numeric('minBedrooms', 'Min bedrooms', { max: filters.ranges?.maxBedrooms })}
          {numeric('minBathrooms', 'Min bathrooms', { step: '0.5', max: filters.ranges?.maxBathrooms })}
          {numeric('maxDistance', 'Max distance (miles)', { step: '0.1', max: filters.distance?.max })}
          {fieldSelect('furnished', 'Furnished')}
          {fieldSelect('laundry', 'Laundry')}
          <label className="sr-field"><span>Move-in date</span><input aria-label="Move-in date" type="date" value={params.get('availableFrom') ?? ''} onChange={(e) => onChange('availableFrom', e.target.value)} /></label>
          <label className="sr-field"><span>Move-out date</span><input aria-label="Move-out date" type="date" min={params.get('availableFrom') || undefined} value={params.get('availableUntil') ?? ''} onChange={(e) => onChange('availableUntil', e.target.value)} /></label>
        </div>
        <div className="sr-checkbox-row">{['parking', 'petsAllowed'].map((field) => filters[field].some(({ value }) => value === true) && <label key={field}><input type="checkbox" checked={params.get(field) === 'true'} onChange={(e) => onChange(field, e.target.checked ? 'true' : '')} />{field === 'parking' ? 'Parking included' : 'Pets allowed'}</label>)}</div>
        <fieldset className="sr-utility-options"><legend>Included utilities</legend><div className="sr-checkbox-row">{filters.utilities.map(({ value }) => <label key={value}><input type="checkbox" checked={(params.get('utilities')?.split(',') ?? []).includes(value)} onChange={() => toggleUtility(value)} />{title(value)}</label>)}</div></fieldset>
        <p className="sr-filter-note">Distance is straight-line miles to Old Main. Dates must fit within the listing’s availability.</p>
      </div>}
    </div>
  )
}
