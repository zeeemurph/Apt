export function mergeMessages(previous, incoming, { animateNew = false } = {}) {
  const messages = new Map(previous.map((message) => [message._id, message]))
  incoming.forEach((message) => {
    const existing = messages.get(message._id)
    // Stable IDs keep an arrival from replaying on polls or send-response races.
    const animateIn = existing ? existing.animateIn : animateNew
    messages.set(message._id, animateIn ? { ...message, animateIn: true } : message)
  })
  return [...messages.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id))
}

export function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || '?'
}

export function messageTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(value))
}

export function messageDate(value) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}
