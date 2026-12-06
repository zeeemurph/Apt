import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { groupMapListings } from '../utils/searchResults.js'
import { formatPrice } from '../utils/format.js'
import { CALLOUT_HEIGHT, CALLOUT_WIDTH, clusterMapPins, layoutMapCallouts } from '../utils/mapPins.js'
import { bindMapGestureZoom } from '../utils/mapGestureZoom.js'

const CAMPUS = [40.796, -77.863]
const INITIAL_CENTER = [40.7915, -77.86]
const INITIAL_ZOOM = 15
const MAX_ZOOM = 19
const CLUSTER_ZOOM_INCREMENT = 1.25
// Rounded outward from the Pennsylvania Fish and Boat Commission county extent.
const PENNSYLVANIA = [[39.719, -80.520], [42.270, -74.689]]

function updateMinZoom(map) {
  const size = map.getSize()
  if (!size.x || !size.y) return
  const [southwest, northeast] = PENNSYLVANIA.map((corner) => map.project(corner, 0))
  const stateSize = L.bounds(southwest, northeast).getSize()
  const scale = Math.min(size.x / stateSize.x, size.y / stateSize.y)
  map.setMinZoom(Math.max(0, Math.floor(map.getScaleZoom(scale, 0))))
}

function projectPins(map, locations, zoom) {
  return locations.map(({ listing, location }) => {
    const { x, y } = map.project(location, zoom).round()
    return { listing, location, x, y }
  })
}

function hasDistinctLocations(pins) {
  // Listings at the same resolved coordinates share a location array.
  return pins.some(({ location }) => location !== pins[0].location)
}

function revealCluster(map, camera, cluster) {
  if (!hasDistinctLocations(cluster.pins)) return false

  const currentZoom = map.getZoom()
  const bounds = L.latLngBounds(cluster.pins.map(({ location }) => location))
  const padding = L.point(CALLOUT_WIDTH + 24, CALLOUT_HEIGHT * 2 + 24)
  const maxZoom = Math.min(map.getBoundsZoom(bounds, false, padding), currentZoom + CLUSTER_ZOOM_INCREMENT, MAX_ZOOM - 0.05)
  if (maxZoom <= currentZoom) return false

  // Use fractional steps to stop as soon as different locations can be shown.
  let zoom = Math.min(currentZoom + 0.1, maxZoom)
  while (zoom < maxZoom) {
    const clusters = clusterMapPins(projectPins(map, cluster.pins, zoom))
    if (!clusters.some(({ pins }) => hasDistinctLocations(pins))) break
    zoom = Math.min(zoom + 0.1, maxZoom)
  }

  camera.moveTo(bounds.getCenter(), zoom)
  return true
}

function callout(location, label, className = '') {
  const content = document.createElement('span')
  content.className = 'sr-pin-label'
  content.textContent = label
  return L.marker(location, {
    title: label,
    icon: L.divIcon({
      className: `sr-price-pin ${className}`,
      html: content,
      iconSize: [CALLOUT_WIDTH, CALLOUT_HEIGHT],
      iconAnchor: [CALLOUT_WIDTH / 2, CALLOUT_HEIGHT],
    }),
  })
}

export default function ListingsMap({ results, selection, clusterIds, onSelect, onClusterSelect, onClearCluster, viewKey, preview = false }) {
  const container = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const cameraRef = useRef(null)
  const expandedRef = useRef(null)
  const [expanded, setExpanded] = useState(null)
  const markersRef = useRef([])
  const fittedView = useRef(null)
  const revealedSelection = useRef(null)
  const [zoom, setZoom] = useState(INITIAL_ZOOM)
  const [tileError, setTileError] = useState(false)
  const expandedIds = expanded?.viewKey === viewKey && (
    expanded.selection === selection || (clusterIds && [...clusterIds].every((id) => expanded.ids.has(id)))
  ) ? expanded.ids : null
  const locations = useMemo(() => groupMapListings(results?.items ?? []).flatMap(({ coordinates, listings }) => {
    const location = [coordinates.latitude, coordinates.longitude]
    return listings.map((listing) => ({ listing, location }))
  }), [results])

  useEffect(() => {
    const element = container.current
    const map = L.map(element, {
      scrollWheelZoom: false,
      zoomSnap: 0,
      bounceAtZoomLimits: false,
      zoomControl: false,
      maxZoom: MAX_ZOOM,
    }).setView(INITIAL_CENTER, INITIAL_ZOOM)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    map.on('resize', () => updateMinZoom(map))
    updateMinZoom(map)
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: MAX_ZOOM,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => setTileError(true)).addTo(map)
    L.circleMarker(CAMPUS, { radius: 6, fillColor: '#14478a', fillOpacity: 1, color: '#fff', weight: 3 }).addTo(map).bindTooltip('Old Main · campus reference', { direction: 'top' })

    const camera = bindMapGestureZoom(map, (nextZoom) => {
      setZoom(nextZoom)
      const request = expandedRef.current
      if (!request) return
      if (request.zoom === undefined) {
        expandedRef.current = { ...request, zoom: nextZoom }
      } else if (nextZoom < request.zoom - 0.05) {
        expandedRef.current = null
      }
      setExpanded(expandedRef.current)
    })
    cameraRef.current = camera
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }))
    observer.observe(element)
    return () => {
      camera.dispose()
      observer.disconnect()
      map.remove()
      mapRef.current = null
      fittedView.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    function fitInitialView() {
      const { x, y } = map.getSize()
      if (fittedView.current === viewKey || !x || !y || !locations.length) return
      fittedView.current = viewKey
      map.fitBounds([...locations.map(({ location }) => location), CAMPUS], { padding: [55, 55], maxZoom: INITIAL_ZOOM, animate: false })
    }
    if (!locations.length && fittedView.current !== viewKey) map.setView(INITIAL_CENTER, INITIAL_ZOOM, { animate: false })
    fitInitialView()
    map.on('resize', fitInitialView)
    return () => map.off('resize', fitInitialView)
  }, [locations, viewKey])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    const previousPositions = new Map()
    if (expandedIds && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const { marker, ids } of markersRef.current) {
        const rect = marker.getElement()?.getBoundingClientRect()
        if (rect) for (const id of ids) previousPositions.set(id, rect)
      }
    }
    layer.clearLayers()
    markersRef.current = []
    const pins = projectPins(map, locations, zoom)
    const clusters = layoutMapCallouts(pins, expandedIds, zoom === MAX_ZOOM)

    for (const cluster of clusters) {
      const location = map.unproject([cluster.x, cluster.y], zoom)
      const ids = new Set(cluster.pins.map(({ listing }) => listing._id))
      const { x: firstX, y: firstY } = cluster.pins[0]
      const anchorX = cluster.anchorX ?? (ids.size === 1 ? firstX : cluster.x)
      const anchorY = cluster.anchorY ?? (ids.size === 1 ? firstY : cluster.y)
      const displaced = cluster.x !== anchorX || cluster.y !== anchorY
      if (displaced) {
        const anchor = map.unproject([anchorX, anchorY], zoom)
        L.polyline([anchor, location], { interactive: false, color: '#14478a', weight: 1.5 }).addTo(layer)
      }

      function animateCallout(marker) {
        const firstId = cluster.pins[0].listing._id
        const previous = previousPositions.get(firstId)
        if (!previous || !expandedIds?.has(firstId)) return
        const icon = marker.getElement()
        const { x, y } = icon.getBoundingClientRect()
        if (previous.x === x && previous.y === y) return
        icon.firstElementChild.animate(
          [{ transform: `translate(${previous.x - x}px, ${previous.y - y}px)`, opacity: 0.6 }, { transform: 'translate(0, 0)', opacity: 1 }],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        )
      }

      if (cluster.pins.length > 1) {
        const multipleLocations = hasDistinctLocations(cluster.pins)
        const label = `${ids.size} listings`
        const marker = callout(location, label, 'sr-cluster-pin').addTo(layer)
        const icon = marker.getElement()
        icon.setAttribute('aria-label', multipleLocations ? `Zoom to ${label}` : `Show ${label} at this location`)
        function openCluster() {
          map.invalidateSize({ pan: false })
          onClusterSelect(ids)
          if (!multipleLocations) return
          const next = { viewKey, ids }
          cameraRef.current.cancel()
          expandedRef.current = next
          if (revealCluster(map, cameraRef.current, cluster)) {
            map.getContainer().focus({ preventScroll: true })
          } else {
            expandedRef.current = { ...next, zoom: map.getZoom() }
            setExpanded(expandedRef.current)
          }
        }
        marker.on('click', openCluster)
        icon.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          openCluster()
        })
        markersRef.current.push({ marker, ids, cluster })
        animateCallout(marker)
        continue
      }

      const [{ listing, location: actualLocation }] = cluster.pins
      const marker = callout(displaced ? location : actualLocation, formatPrice(listing.pricePerMonth)).addTo(layer)
      marker.getElement().setAttribute('aria-label', `Show ${listing.name} on the listing cards`)
      const popup = document.createElement('div')
      popup.className = 'sr-pin-popup'
      const label = document.createElement('p')
      label.textContent = preview ? 'Sample listing' : 'Listing'
      popup.append(label)
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = `${listing.name} · ${formatPrice(listing.pricePerMonth)}/mo →`
      button.addEventListener('click', () => onSelect(listing._id, 'map'))
      popup.append(button)
      marker.bindPopup(popup, { closeButton: true, maxWidth: 280 })
      // The listing popup has no scrollable content, so wheel gestures still belong to the map.
      marker.on('popupopen', () => L.DomEvent.off(popup.parentElement, 'wheel', L.DomEvent.stopPropagation))
      marker.on('click', () => onSelect(listing._id, 'map'))
      markersRef.current.push({ marker, ids })
      animateCallout(marker)
    }
  }, [locations, zoom, expandedIds, onSelect, onClusterSelect, preview, viewKey])

  useEffect(() => {
    for (const { marker, ids, cluster } of markersRef.current) {
      const selected = ids.has(selection?.id)
      const groupSelected = Boolean(cluster && clusterIds && [...ids].every((id) => clusterIds.has(id)))
      const icon = marker.getElement()
      icon?.classList.toggle('is-selected', selected)
      icon?.classList.toggle('is-group-selected', groupSelected)
      marker.setZIndexOffset(selected || groupSelected ? 1000 : 0)
      icon?.setAttribute('aria-pressed', String(selected || groupSelected))
    }
    const map = mapRef.current
    if (!selection) {
      revealedSelection.current = null
      map.closePopup()
      return
    }
    if (revealedSelection.current === selection) return
    map.invalidateSize({ pan: false })
    if (map.getZoom() !== zoom) return
    const entry = markersRef.current.find(({ ids }) => ids.has(selection.id))
    if (!entry) return
    if (entry.cluster && hasDistinctLocations(entry.cluster.pins) && !expandedIds?.has(selection.id)) {
      const next = { viewKey, ids: entry.ids, selection }
      expandedRef.current = next
      if (!revealCluster(map, cameraRef.current, entry.cluster)) {
        expandedRef.current = { ...next, zoom: map.getZoom() }
        setExpanded(expandedRef.current)
      }
      return
    }

    revealedSelection.current = selection
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const { marker } = entry
    map.panInside(marker.getLatLng(), { padding: [70, 70], animate })
    if (!entry.cluster) marker.openPopup()
  }, [selection, clusterIds, expandedIds, locations, zoom, viewKey])

  function showAll() {
    onClearCluster()
    mapRef.current.fitBounds([...locations.map(({ location }) => location), CAMPUS], { padding: [55, 55], maxZoom: INITIAL_ZOOM })
  }

  return (
    <section className="sr-map-panel" aria-label={preview ? "Map of sample listings" : "Map of listings"}>
      <div className="sr-map-heading"><div><h2>Explore the neighborhood</h2><p>State College, Pennsylvania</p></div><button type="button" onClick={showAll} disabled={!locations.length}>Show all pins</button></div>
      <div className="sr-map-stage">
        <div ref={container} className="sr-leaflet-map" aria-label="Interactive Leaflet map" />
        {tileError && <p className="sr-tile-notice" role="status">Map background unavailable. You can still select listing pins.</p>}
        {results && !locations.length && <p className="sr-map-empty">No locations to show for these results.</p>}
      </div>
      {results && <div className="sr-map-caption"><span><i aria-hidden="true" />{locations.length} of {results.total} matching listings mapped</span>{preview && <span>Sample locations</span>}</div>}
    </section>
  )
}
