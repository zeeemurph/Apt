import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { groupMapListings } from '../utils/searchResults.js'
import { formatPrice } from '../utils/format.js'

const CAMPUS = [40.796, -77.863]
export default function ListingsMap({ listings, selectedId, onSelect, preview = false }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const markersRef = useRef(new Map())
  const [tileError, setTileError] = useState(false)
  const groups = useMemo(() => groupMapListings(listings), [listings])
  const mappedCount = groups.reduce((sum, group) => sum + group.listings.length, 0)

  useEffect(() => {
    const map = L.map(container.current, { scrollWheelZoom: false, zoomControl: false }).setView([40.7915, -77.86], 15)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => setTileError(true)).addTo(map)
    L.circleMarker(CAMPUS, { radius: 6, fillColor: '#14478a', fillOpacity: 1, color: '#fff', weight: 3 }).addTo(map).bindTooltip('Old Main · campus reference', { direction: 'top' })
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(container.current)
    return () => { observer.disconnect(); map.remove(); mapRef.current = null }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    layer.clearLayers()
    markersRef.current.clear()
    for (const group of groups) {
      const prices = group.listings.map((listing) => listing.pricePerMonth)
      const content = document.createElement('span')
      content.className = 'sr-pin-label'
      content.textContent = `${formatPrice(Math.min(...prices))}${group.listings.length > 1 ? ` · +${group.listings.length - 1}` : ''}`
      const marker = L.marker([group.coordinates.latitude, group.coordinates.longitude], {
        icon: L.divIcon({ className: 'sr-price-pin', html: content, iconSize: [92, 36], iconAnchor: [46, 36] }),
        keyboard: true, title: group.listings.map((listing) => listing.name).join(', '),
      }).addTo(layer)
      marker.getElement().setAttribute('aria-label', `Show ${group.listings.map((listing) => listing.name).join(' and ')} on the listing cards`)
      const popup = document.createElement('div')
      popup.className = 'sr-pin-popup'
      const label = document.createElement('p')
      label.textContent = group.listings.length > 1 ? `${group.listings.length} listings at this location` : preview ? 'Sample listing' : 'Listing'
      popup.append(label)
      for (const listing of group.listings) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = `${listing.name} · ${formatPrice(listing.pricePerMonth)}/mo →`
        button.addEventListener('click', () => onSelect(listing._id, 'map'))
        popup.append(button)
        markersRef.current.set(listing._id, marker)
      }
      marker.bindPopup(popup, { closeButton: true, maxWidth: 280 })
      // Shared coordinates open a choice first, especially on the mobile map view.
      if (group.listings.length === 1) marker.on('click', () => onSelect(group.listings[0]._id, 'map'))
    }
    if (groups.length) map.fitBounds([...groups.map((group) => [group.coordinates.latitude, group.coordinates.longitude]), CAMPUS], { padding: [55, 55], maxZoom: 15, animate: false })
    else map.setView([40.7915, -77.86], 15, { animate: false })
  }, [groups, onSelect, preview])

  useEffect(() => {
    for (const marker of new Set(markersRef.current.values())) {
      const selected = selectedId && marker === markersRef.current.get(selectedId)
      marker.getElement()?.classList.toggle('is-selected', Boolean(selected))
      marker.setZIndexOffset(selected ? 1000 : 0)
      marker.getElement()?.setAttribute('aria-pressed', String(Boolean(selected)))
    }
    const marker = markersRef.current.get(selectedId)
    if (marker) {
      const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      mapRef.current.panInside(marker.getLatLng(), { padding: [70, 70], animate })
      marker.openPopup()
    }
  }, [selectedId, groups])

  function showAll() {
    const points = groups.map((group) => [group.coordinates.latitude, group.coordinates.longitude])
    if (points.length) mapRef.current.fitBounds([...points, CAMPUS], { padding: [55, 55], maxZoom: 15 })
  }

  return (
    <section className="sr-map-panel" aria-label={preview ? "Map of sample listings" : "Map of listings"}>
      <div className="sr-map-heading"><div><h2>Explore the neighborhood</h2><p>State College, Pennsylvania</p></div><button type="button" onClick={showAll} disabled={!mappedCount}>Show all pins</button></div>
      <div className="sr-map-stage">
        <div ref={container} className="sr-leaflet-map" aria-label="Interactive Leaflet map" />
        {tileError && <p className="sr-tile-notice" role="status">Map background unavailable. You can still select listing pins.</p>}
        {!mappedCount && <p className="sr-map-empty">No locations to show for these results.</p>}
      </div>
      <div className="sr-map-caption"><span><i aria-hidden="true" />{mappedCount} of {listings.length} listings on this page mapped</span><span>{preview ? 'Sample locations' : 'Current page'}</span></div>
    </section>
  )
}
