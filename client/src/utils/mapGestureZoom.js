import L from 'leaflet'

// A short ease follows wheel input without starting a new Leaflet animation per event.
const EASE_TIME_MS = 45
const STOP_DISTANCE = 0.003
const ZOOM_GAIN = 3
const CAMERA_DURATION_MS = 640

export function bindMapGestureZoom(map, onSettled) {
  const element = map.getContainer()
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const hover = window.matchMedia('(hover: hover)')
  const listeners = new AbortController()
  const options = { passive: false, signal: listeners.signal }
  let target = null
  let frame = null
  let lastFrame
  let pinch
  let moving = false

  function synchronize() {
    if (!target) onSettled(map.getZoom())
  }

  function finish() {
    if (!target) return
    cancelAnimationFrame(frame)
    target = null
    frame = null
    if (moving) {
      moving = false
      // GridLayer prunes the older tiles after the replacement tiles finish loading.
      map._moveEnd(true)
    }
  }

  function step(time) {
    const zoom = map.getZoom()
    const destination = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), target.zoom))
    const difference = destination - zoom
    const camera = target.camera
    const elapsed = Math.max(0, time - lastFrame)
    if (camera && moving) camera.elapsed += Math.min(elapsed, 40)
    const phase = camera ? Math.min(1, camera.elapsed / CAMERA_DURATION_MS) : 0
    const settled = reducedMotion.matches || (camera ? phase === 1 : Math.abs(difference) < STOP_DISTANCE)
    const progress = camera ? phase * phase * (3 - 2 * phase) : 1 - Math.exp(-elapsed / EASE_TIME_MS)
    const fromZoom = camera?.zoom ?? zoom
    const nextZoom = settled ? destination : fromZoom + (destination - fromZoom) * progress
    if (nextZoom !== zoom || camera) {
      if (!moving) {
        moving = true
        map._stop()
        map._moveStart(true, true)
      }
      const point = camera && !settled
        ? camera.point.add(target.point.subtract(camera.point).multiplyBy(progress))
        : target.point
      const offset = point.subtract(map.getSize().divideBy(2))
      const center = map.unproject(map.project(target.location, nextZoom).subtract(offset), nextZoom)
      // Leaflet's native pinch path scales loaded tiles while replacement tiles load.
      map._move(center, nextZoom, { pinch: true })
    }

    if (settled) {
      finish()
    } else {
      lastFrame = time
      frame = requestAnimationFrame(step)
    }
  }

  function queueZoom(zoom, anchor) {
    const bounded = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), zoom))
    if (!target && bounded === map.getZoom()) return
    target = { ...anchor, zoom: bounded }
    if (frame !== null) return
    lastFrame = performance.now()
    frame = requestAnimationFrame(step)
  }

  function wheel(event) {
    event.preventDefault()
    event.stopPropagation()
    const delta = event.ctrlKey && event.deltaMode === 0
      ? -event.deltaY / (100 * Math.LN2)
      : L.DomEvent.getWheelDelta(event) / 60
    if (!delta) return
    if (target?.camera) finish()
    const point = map.mouseEventToContainerPoint(event)
    const anchor = target?.point.equals(point) ? target : { point, location: map.containerPointToLatLng(point) }
    const wheelZoom = Math.max(-2, Math.min(2, delta))
    queueZoom((target?.zoom ?? map.getZoom()) + wheelZoom * ZOOM_GAIN, anchor)
  }

  // Safari emits gesture events for trackpad pinches. Leaflet handles touchscreen pinches.
  function startPinch(event) {
    if (!hover.matches) return
    event.preventDefault()
    finish()
    const point = map.mouseEventToContainerPoint(event)
    pinch = { point, location: map.containerPointToLatLng(point), zoom: map.getZoom() }
  }

  function changePinch(event) {
    if (!pinch) return
    event.preventDefault()
    queueZoom(pinch.zoom + map.getScaleZoom(event.scale, 0) * ZOOM_GAIN, pinch)
  }

  function endPinch(event) {
    if (!pinch) return
    event.preventDefault()
    pinch = null
  }

  function moveTo(location, zoom) {
    finish()
    queueZoom(zoom, {
      location,
      point: map.getSize().divideBy(2),
      camera: { elapsed: 0, point: map.latLngToContainerPoint(location), zoom: map.getZoom() },
    })
    if (reducedMotion.matches && frame !== null) {
      cancelAnimationFrame(frame)
      step(performance.now())
    }
  }

  element.addEventListener('wheel', wheel, options)
  element.addEventListener('gesturestart', startPinch, options)
  element.addEventListener('gesturechange', changePinch, options)
  element.addEventListener('gestureend', endPinch, options)
  map.on('movestart', finish)
  map.on('zoomend', synchronize)
  function dispose() {
    listeners.abort()
    cancelAnimationFrame(frame)
    map.off('movestart', finish)
    map.off('zoomend', synchronize)
  }
  return { moveTo, cancel: finish, dispose }
}
