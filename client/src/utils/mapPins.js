export const CALLOUT_WIDTH = 100
export const CALLOUT_HEIGHT = 32

function overlap(a, b) {
  const width = Math.max(0, CALLOUT_WIDTH - Math.abs(a.x - b.x))
  const height = Math.max(0, CALLOUT_HEIGHT - Math.abs(a.y - b.y))
  return width * height / (CALLOUT_WIDTH * CALLOUT_HEIGHT)
}

export function clusterMapPins(pins) {
  const clusters = []
  for (const pin of pins) {
    let cluster = { x: pin.x, y: pin.y, pins: [pin] }
    let overlappingIndex = clusters.findIndex((other) => overlap(cluster, other) > 0.25)
    // A merged bubble can overlap another group after its position changes.
    while (overlappingIndex !== -1) {
      const [other] = clusters.splice(overlappingIndex, 1)
      const count = cluster.pins.length + other.pins.length
      cluster = {
        x: (other.x * other.pins.length + cluster.x * cluster.pins.length) / count,
        y: (other.y * other.pins.length + cluster.y * cluster.pins.length) / count,
        pins: [...other.pins, ...cluster.pins],
      }
      overlappingIndex = clusters.findIndex((candidate) => overlap(cluster, candidate) > 0.25)
    }
    clusters.push(cluster)
  }
  return clusters
}

export function layoutMapCallouts(pins, expandedIds, atMaxZoom) {
  if (atMaxZoom) return spreadMapPins(pins.map((pin) => ({ x: pin.x, y: pin.y, pins: [pin] })))
  if (!expandedIds?.size) return clusterMapPins(pins)

  const expanded = new Map()
  const remaining = []
  for (const pin of pins) {
    if (!expandedIds.has(pin.listing._id)) {
      remaining.push(pin)
      continue
    }
    // Pins at the same resolved coordinates share a location array.
    const callout = expanded.get(pin.location) ?? { x: pin.x, y: pin.y, pins: [] }
    callout.pins.push(pin)
    expanded.set(pin.location, callout)
  }

  const callouts = [...expanded.values(), ...clusterMapPins(remaining)]
  return spreadMapPins(callouts.map((callout) => ({ ...callout, anchorX: callout.x, anchorY: callout.y })))
}

export function spreadMapPins(pins) {
  const placed = []
  // Reserve each original position before moving the callouts that collide.
  const displaced = pins.filter((pin) => {
    if (placed.some((other) => overlap(pin, other) > 0)) return true
    placed.push(pin)
    return false
  })

  for (const pin of displaced) {
    for (let ring = 1; ; ring++) {
      const offsets = Array.from({ length: 8 * ring }, (_, index) => {
        const angle = index * Math.PI / (4 * ring)
        return {
          ...pin,
          x: pin.x + Math.round(Math.sin(angle) * ring * (CALLOUT_WIDTH + 6)),
          y: pin.y + Math.round(Math.cos(angle) * ring * (CALLOUT_HEIGHT + 6)),
        }
      })
      const position = offsets.find((offset) => placed.every((other) => overlap(offset, other) === 0))
      if (position) {
        placed.push(position)
        break
      }
    }
  }
  return placed
}
