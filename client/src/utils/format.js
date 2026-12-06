export const UTILITIES = [
  { value: 'electricity', label: 'Electricity' },
  { value: 'water', label: 'Water' },
  { value: 'gas', label: 'Natural gas' },
  { value: 'heat', label: 'Heat' },
  { value: 'internet', label: 'Internet' },
  { value: 'trash', label: 'Trash' },
  { value: 'sewer', label: 'Sewer' },
  { value: 'hot-water', label: 'Hot water' },
  { value: 'cable-tv', label: 'Cable TV' },
]

export const LEGACY_UTILITY = { value: 'gas/heat', label: 'Gas / Heat' }

export const UTILITY_LABELS = Object.fromEntries(
  [...UTILITIES, LEGACY_UTILITY].map(({ value, label }) => [value, label]),
)

export function formatPrice(amount) {
  return `$${Number(amount).toLocaleString()}`
}

// Dates are stored as midnight UTC, so format them in UTC to avoid showing the day before
export function formatDate(date) {
  return new Date(date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

// Turns a stored date into the YYYY-MM-DD value a date input expects
export function toDateInputValue(date) {
  return date ? new Date(date).toISOString().slice(0, 10) : ''
}

export function plural(count, word) {
  return `${count} ${word}${Number(count) === 1 ? '' : 's'}`
}
