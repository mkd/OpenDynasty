// SPDX-License-Identifier: AGPL-3.0-only
import { Camera } from './camera'
import { surface } from './surface'
import { bounds, corners, features, pick, type Point, sites, type Tile, tiles } from './world'

const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const button = (id: string) => get<HTMLButtonElement>(id)
const banners = ['#7adddd', '#ee8568', '#f7cd6c']
const harbor = [
  sites[0].early,
  sites[0].late,
  'Homes shelter behind the walls of a stone keep. A breakwater protects the landing below.',
  'Fishing boats land below the courtyards. Gardens and terraces line the paths up from the water.',
]
const bridge = [[-1, -1], [5, 5], [7, 4], [7, 4]]

/** The board owns the camera and interface. Each painting is a replaceable visual study. */
export function createAtlas() {
  const camera = new Camera()
  const field = get('field')
  const ground = get<HTMLCanvasElement>('ground')
  const overlay = get<HTMLCanvasElement>('overlay')
  const ctx = overlay.getContext('2d')!
  const renderer = surface(ground)
  get('renderer').textContent = 'Map renderer · ' + renderer.kind + '  /  16 × 12 hexes'
  const images = [...document.querySelectorAll<HTMLImageElement>('#plates img')]
  const controls = [...document.querySelectorAll<HTMLButtonElement>('[data-stage]')]
  let stage = 1, generation = 0
  let source: HTMLCanvasElement | undefined
  let selected: Tile | undefined, over: Tile | undefined
  let scheduled = 0, pixelRatio = 1
  let grid = false, labels = true, moved = false

  const markers = sites.map((site, i) => {
    const marker = document.createElement('button')
    marker.className = 'place'
    marker.style.setProperty('--banner', banners[i])
    marker.append(document.createElement('i'), document.createTextNode(site.name))
    marker.onclick = () => select(site.tile)
    get('places').append(marker)
    return marker
  })

  function select(tile?: Tile) {
    selected = tile
    get('inspector').hidden = !tile
    markers.forEach((marker, i) => {
      marker.ariaPressed = String(sites[i].tile === tile)
    })
    invalidate()
    if (!tile) return
    const site = sites.findIndex((s) => s.tile === tile)
    const crossing = tile.col === bridge[stage][0] && tile.row === bridge[stage][1]
    const [label, info] = features[tile.kind]
    get('type').textContent = site >= 0
      ? sites[site].type
      : 'Hex ' + (tile.col + 1) + ' · ' + (tile.row + 1)
    get('name').textContent = sites[site]?.name ?? (crossing ? 'Stone crossing' : label)
    get('description').textContent = site === 0
      ? harbor[stage]
      : site >= 0
      ? sites[site][stage ? 'late' : 'early']
      : crossing
      ? 'A stone arch connects the two banks of the valley.'
      : info
    get('trait').hidden = site < 0
    get('trait').textContent = sites[site]?.benefit ?? ''
    const art = get('detail-art')
    art.hidden = site < 0
    if (site >= 0) {
      art.style.backgroundImage = 'url("' + images[stage].src + '")'
      art.style.backgroundSize = '235%'
      art.style.backgroundPosition = ['27% 76%', '92% 17%', '95% 70%'][site]
    }
  }

  async function setStage(index: number) {
    const request = ++generation
    get('error').hidden = true
    try {
      const image = images[index]
      await image.decode()
      if (request !== generation) return
      const plate = document.createElement('canvas')
      plate.width = image.naturalWidth
      plate.height = image.naturalHeight
      plate.getContext('2d', { alpha: false })!.drawImage(image, 0, 0)
      source = plate
      stage = index
      try {
        localStorage.setItem('od-review-layout', String(index))
      } catch { /* Local only. */ }
      controls.forEach((control, i) => {
        control.ariaPressed = String(index === i)
      })
      select(selected)
    } catch (error) {
      if (request !== generation) return
      get('error').textContent =
        'The terrain could not load. Select a different study or reload the page.'
      get('error').hidden = false
      console.error(error)
    }
  }
  controls.forEach((control, index) => control.onclick = () => void setStage(index))
  // Only remember the review choice. Private browsing may disable storage.
  try {
    const saved = Number(localStorage.getItem('od-review-layout') ?? 1)
    if (controls[saved]) stage = saved
  } catch { /* Continue without a preference. */ }
  void setStage(stage)

  function path(tile: Tile) {
    const p = camera.screen(tile)
    corners.forEach(([x, y], i) => {
      const u = p.x + x * camera.scale, v = p.y + y * camera.scale
      if (i) ctx.lineTo(u, v)
      else ctx.moveTo(u, v)
    })
    ctx.closePath()
  }

  function draw() {
    scheduled = 0
    if (!source || get('map').hidden) return
    const { width, height, scale } = camera
    const origin = camera.screen({ x: 0, y: 0 })
    renderer.draw(
      source,
      origin.x * pixelRatio,
      origin.y * pixelRatio,
      bounds.width * scale * pixelRatio,
      bounds.height * scale * pixelRatio,
    )
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    if (grid) {
      ctx.beginPath()
      tiles.forEach(path)
      ctx.strokeStyle = '#172c28a8'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.strokeStyle = '#fff6cfba'
      ctx.lineWidth = .85
      ctx.stroke()
    }
    for (const tile of new Set([over, selected])) {
      if (!tile) continue
      ctx.beginPath()
      path(tile)
      ctx.fillStyle = tile === selected ? '#fbd15a38' : '#fff8d321'
      ctx.fill()
      ctx.strokeStyle = tile === selected ? '#ffe5a0' : '#fffdd1b5'
      ctx.lineWidth = tile === selected ? 2.8 : 1.4
      ctx.shadowColor = '#2c1a08'
      ctx.shadowBlur = 4
      ctx.stroke()
      ctx.shadowBlur = 0
    }
    markers.forEach((marker, i) => {
      const { x, y } = camera.screen(sites[i].tile)
      marker.hidden = !labels || x < -40 || x > width + 40 || y < 25 || y > height + 80
      const offset = Math.min(115, 36 * scale)
      marker.style.left = x + 'px'
      marker.style.top = (y + 39 - offset) + 'px'
    })
    get('scale').textContent = Math.round(camera.zoom * 100) + '%'
    button('out').disabled = camera.zoom <= 1
    button('in').disabled = camera.zoom >= 4
  }

  function invalidate() {
    if (!scheduled) scheduled = requestAnimationFrame(draw)
  }
  // Cover a laptop viewport. On a portrait screen keep the harbor in sight.
  function home() {
    camera.home()
    const ratio = camera.width / camera.height
    const aspect = bounds.width / bounds.height
    camera.zoom = Math.min(3.55, Math.max(ratio / aspect, aspect / ratio))
    if (ratio < 1) camera.focus({ x: 640, y: 425 })
    moved = false
    invalidate()
  }
  function resize() {
    if (!field.clientWidth || !field.clientHeight) return
    camera.width = field.clientWidth
    camera.height = field.clientHeight
    pixelRatio = Math.min(2, window.devicePixelRatio || 1)
    for (const canvas of [ground, overlay]) {
      canvas.width = Math.round(camera.width * pixelRatio)
      canvas.height = Math.round(camera.height * pixelRatio)
    }
    if (!moved) home()
    invalidate()
  }
  new ResizeObserver(resize).observe(field)
  function zoom(value: number, anchor?: Point) {
    moved = true
    camera.zoomAt(value, anchor)
    invalidate()
  }
  function pan(x: number, y: number) {
    camera.pan(x, y)
    moved = true
    over = undefined
    invalidate()
  }
  button('toggleGrid').onclick = () => {
    grid = !grid
    button('toggleGrid').ariaPressed = String(grid)
    invalidate()
  }
  button('labels').onclick = () => {
    labels = !labels
    button('labels').ariaPressed = String(labels)
    invalidate()
  }
  button('dismiss').onclick = () => select()
  button('home').onclick = home
  button('in').onclick = () => zoom(camera.zoom * 1.45)
  button('out').onclick = () => zoom(camera.zoom / 1.45)
  button('scale').onclick = () => zoom(camera.zoom < 1.6 ? 1.8 : camera.zoom < 2.8 ? 3 : 1)

  const point = (e: MouseEvent) => ({ x: e.clientX, y: e.clientY })
  field.addEventListener('wheel', (event) => {
    event.preventDefault()
    const delta = event.deltaY * (event.deltaMode ? 15 : 1)
    zoom(camera.zoom * Math.exp(-delta * .002), point(event))
    over = pick(camera.world(point(event)))
  }, { passive: false })

  const pointers = new Map<number, Point>()
  let start: Point | undefined
  field.onpointerdown = (e) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return
    field.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, point(e))
    start = pointers.size === 1 ? point(e) : undefined
  }
  field.onpointermove = (e) => {
    const p = point(e), old = pointers.get(e.pointerId)
    if (!old) {
      if (e.pointerType === 'mouse') {
        const tile = pick(camera.world(p))
        if (tile !== over) {
          over = tile
          invalidate()
        }
      }
      return
    }
    if (start && Math.hypot(start.x - p.x, start.y - p.y) < 4) return
    start = undefined
    pointers.set(e.pointerId, p)
    if (pointers.size === 1) pan(p.x - old.x, p.y - old.y)
    if (pointers.size === 2) {
      const other = [...pointers.values()].find((v) => v !== p)!
      const distance = (a: Point) => Math.hypot(a.x - other.x, a.y - other.y)
      const middle = { x: (old.x + other.x) / 2, y: (old.y + other.y) / 2 }
      zoom(camera.zoom * distance(p) / Math.max(distance(old), 1), middle)
      pan((p.x - old.x) / 2, (p.y - old.y) / 2)
    }
  }
  field.onpointerup = (e) => {
    if (pointers.delete(e.pointerId) && start) {
      const tile = pick(camera.world(point(e)))
      select(tile)
    }
    start = undefined
  }
  field.onpointercancel = field.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId)
    start = undefined
  }
  field.onpointerleave = () => {
    over = undefined
    invalidate()
  }

  // This measures presented frame intervals during a scripted pan, not GPU time.
  const guide = get<HTMLDialogElement>('guide')
  const measure = button('benchmark')
  measure.onclick = () => {
    if (!source || measure.disabled) return
    const saved = { x: camera.x, y: camera.y, zoom: camera.zoom }
    const intervals: number[] = []
    const result = get('result')
    const viewport = camera.width + ' × ' + camera.height
    let start = 0, last = 0
    measure.disabled = true
    guide.close()
    field.inert = true
    function step(time: number) {
      if (!start) start = time
      const elapsed = time - start
      if (last) intervals.push(time - last)
      last = time
      const interrupted = get('map').hidden || document.hidden || guide.open
      if (elapsed < 4000 && !interrupted) {
        camera.zoom = 2
        camera.focus({
          x: bounds.width / 2 + 275 * Math.sin(elapsed / 4000 * Math.PI * 2),
          y: bounds.height / 2,
        })
        draw()
        requestAnimationFrame(step)
        return
      }
      Object.assign(camera, saved)
      invalidate()
      field.inert = false
      measure.disabled = false
      if (interrupted || elapsed > 4500 || !intervals.length) {
        result.textContent = 'Test interrupted. Keep the map visible and try again.'
        return
      }
      intervals.sort((a, b) => a - b)
      const p95 = intervals[Math.ceil(intervals.length * .95) - 1]
      result.textContent = viewport + ' · ' + (intervals.length * 1000 / elapsed).toFixed(1) +
        ' fps · 95th percentile ' + p95.toFixed(1) + ' ms per frame'
      guide.showModal()
    }
    requestAnimationFrame(step)
  }

  function handleKey(key: string) {
    if (measure.disabled) return false
    const bindings: Record<string, () => void> = {
      g: () => button('toggleGrid').click(),
      l: () => button('labels').click(),
      '0': home,
      '=': () => button('in').click(),
      '+': () => button('in').click(),
      '-': () => button('out').click(),
      arrowleft: () => pan(65, 0),
      arrowright: () => pan(-65, 0),
      arrowup: () => pan(0, 65),
      arrowdown: () => pan(0, -65),
    }
    if (key === 'escape' && selected) {
      select()
      return true
    }
    if (/^[123]$/.test(key)) {
      const tile = sites[Number(key) - 1].tile
      const point = camera.screen(tile)
      if (point.x < 60 || point.x > camera.width - 60 || point.y < 115 || point.y > camera.height - 70) {
        camera.focus(tile)
        moved = true
      }
      select(tile)
      return true
    }
    if (!Object.hasOwn(bindings, key)) return false
    bindings[key]()
    return true
  }
  return {
    handleKey,
    resume() {
      resize()
      field.focus({ preventScroll: true })
    },
  }
}
