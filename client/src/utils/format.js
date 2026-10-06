export const UTILITIES = [
  { value: 'electricity', label: 'Electricity' },
  { value: 'water', label: 'Water' },
  { value: 'gas/heat', label: 'Gas / Heat' },
  { value: 'internet', label: 'Internet' },
  { value: 'trash', label: 'Trash' },
  { value: 'sewer', label: 'Sewer' },
]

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
