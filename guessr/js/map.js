/** Campus image coordinates always use the top-left origin and the range [0, 1]. */
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const validPoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)
  && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
const MAX_ZOOM = 12
let nextId = 0

const marker = (type, label) => {
  const element = document.createElement('span')
  element.className = 'cm-marker cm-' + type
  element.setAttribute('role', 'img')
  element.setAttribute('aria-label', label)
  element.title = label
  element.innerHTML = '<i aria-hidden="true"></i>'
  return element
}

export class CampusMap {
  constructor(root, { onPick = () => {}, label = '校園地圖' } = {}) {
    this.root = root
    this.onPick = onPick
    this.mapWidth = this.mapHeight = 1
    this.width = this.height = 0
    this.zoom = 1
    this.center = { x: 0.5, y: 0.5 }
    this.guess = this.answer = this.cursor = null
    this.showBoth = false
    this.interactive = true
    this.hasImage = false
    this.pointers = new Map()
    this.pinch = null
    this.abort = new AbortController()

    const helpId = 'cm-help-' + ++nextId
    root.classList.add('campus-map')
    root.innerHTML = `
      <div class="cm-viewport" tabindex="0" role="application" aria-describedby="${helpId}">
        <img class="cm-image" alt="" draggable="false">
        <svg class="cm-route" aria-hidden="true">
          <line class="cm-line-halo"></line><line class="cm-line"></line>
        </svg>
        <div class="cm-cursor" aria-hidden="true" hidden></div>
        <span class="cm-gap" aria-hidden="true" hidden></span>
      </div>
      <div class="cm-controls" role="group" aria-label="地圖檢視工具">
        <button type="button" data-action="in" aria-label="放大地圖" title="放大地圖（+）"><span aria-hidden="true">＋</span></button>
        <button type="button" data-action="out" aria-label="縮小地圖" title="縮小地圖（−）"><span aria-hidden="true">−</span></button>
        <button type="button" data-action="fit" aria-label="顯示全圖" title="顯示全圖（0）"><i class="cm-fit-icon" aria-hidden="true"></i></button>
      </div>
      <span class="cm-credit" hidden></span>
      <span class="cm-error" role="status" hidden>地圖圖片載入失敗</span>
      <span class="cm-help" id="${helpId}">拖曳平移，滾輪或雙指縮放。點選地圖可定位。鍵盤可用方向鍵移動準星、Shift 微調、Enter 放置圖釘，0 顯示全圖。</span>
      <span class="cm-help cm-live" aria-live="polite" aria-atomic="true"></span>`
    this.view = root.querySelector('.cm-viewport')
    this.view.setAttribute('aria-label', label)
    this.image = root.querySelector('.cm-image')
    this.route = root.querySelector('.cm-route')
    this.crosshair = root.querySelector('.cm-cursor')
    this.live = root.querySelector('.cm-live')
    this.credit = root.querySelector('.cm-credit')
    this.error = root.querySelector('.cm-error')
    this.gap = root.querySelector('.cm-gap')
    this.guessPin = marker('guess', '你的定位')
    this.answerPin = marker('answer', '正確位置')
    this.guessPin.dataset.tag = '你'
    this.answerPin.dataset.tag = '答案'
    this.view.append(this.guessPin, this.answerPin)

    const listen = (node, event, callback, options = {}) => node.addEventListener(
      event, callback, { ...options, signal: this.abort.signal },
    )
    listen(this.view, 'pointerdown', (e) => this.pointerDown(e))
    listen(this.view, 'pointermove', (e) => this.pointerMove(e))
    listen(this.view, 'pointerup', (e) => this.pointerEnd(e, true))
    listen(this.view, 'pointercancel', (e) => this.pointerEnd(e, false))
    listen(this.view, 'lostpointercapture', (e) => this.pointerEnd(e, false))
    listen(this.view, 'wheel', (e) => {
      if (!this.hasImage) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.height : 1
      const amount = clamp(e.deltaY * unit, -500, 500)
      this.zoomAt(this.zoom * Math.exp(-amount * .0025), this.localPoint(e))
    }, { passive: false })
    listen(this.view, 'keydown', (e) => this.keyDown(e))
    listen(this.view, 'focus', () => {
      if (this.interactive && this.view.matches(':focus-visible')) {
        this.cursor = { ...(this.guess || this.center) }
        this.render()
      }
    })
    listen(this.view, 'blur', () => { this.cursor = null; this.render() })
    listen(root.querySelector('.cm-controls'), 'click', (e) => {
      const button = e.target.closest('button')
      if (!button) return
      const action = button.dataset.action
      if (action === 'fit') this.fit()
      else this.zoomAt(this.zoom * (action === 'in' ? 1.6 : 1 / 1.6), this.viewCenter())
    })
    listen(this.image, 'load', () => {
      this.hasImage = true
      this.error.hidden = true
      if (!this.hasKnownSize) {
        this.mapWidth = this.image.naturalWidth || 1
        this.mapHeight = this.image.naturalHeight || 1
      }
      this.resize()
    })
    listen(this.image, 'error', () => {
      this.hasImage = false
      this.error.hidden = false
      this.render()
    })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(this.view)
    this.resize()
  }

  setMap({ src, width, height, attribution = '' }) {
    this.hasKnownSize = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0
    this.mapWidth = this.hasKnownSize ? width : 1
    this.mapHeight = this.hasKnownSize ? height : 1
    this.hasImage = false
    this.error.hidden = true
    this.credit.textContent = attribution
    this.credit.hidden = !attribution
    this.image.src = src
    if (this.image.complete && this.image.naturalWidth) {
      this.hasImage = true
      if (!this.hasKnownSize) {
        this.mapWidth = this.image.naturalWidth
        this.mapHeight = this.image.naturalHeight
      }
    }
    this.clear()
  }

  clear() {
    this.guess = this.answer = this.cursor = null
    this.gap.textContent = ''
    this.interactive = true
    this.live.textContent = ''
    this.cancelGestures()
    this.fit()
  }

  setGuess(point) {
    this.guess = validPoint(point) ? { x: point.x, y: point.y } : null
    this.render()
  }

  setInteractive(enabled) {
    this.interactive = Boolean(enabled)
    this.cursor = null
    this.cancelGestures()
    this.render()
  }

  /** `gapText` (optional) is drawn on the middle of the line between the two pins. */
  reveal(guess, correct, label = '正確位置', gapText = '') {
    this.guess = validPoint(guess) ? { ...guess } : null
    this.answer = validPoint(correct) ? { ...correct } : null
    this.gap.textContent = gapText
    this.answerPin.setAttribute('aria-label', label)
    this.answerPin.title = label
    this.setInteractive(false)
    this.showBoth = true
    this.fitAnswer()
  }

  fit() {
    this.showBoth = false
    this.zoom = 1
    this.center = { x: .5, y: .5 }
    this.render()
  }

  resize() {
    this.width = this.view.clientWidth
    this.height = this.view.clientHeight
    if (this.showBoth) this.fitAnswer()
    else this.render()
  }

  fitAnswer() {
    if (!this.answer || !this.width || !this.height) return
    const other = this.guess || this.answer
    const fit = Math.min(this.width / this.mapWidth, this.height / this.mapHeight)
    const freeWidth = Math.max(this.width * .48, this.width - 120)
    const freeHeight = Math.max(this.height * .48, this.height - 110)
    const spanX = Math.abs(other.x - this.answer.x) * this.mapWidth * fit
    const spanY = Math.abs(other.y - this.answer.y) * this.mapHeight * fit
    this.zoom = clamp(Math.min(freeWidth / (spanX || 1), freeHeight / (spanY || 1)), 1, 3)
    this.center = midpoint(other, this.answer)
    this.render()
  }

  viewCenter() {
    return { x: this.width / 2, y: this.height / 2 }
  }

  geometry() {
    const scale = Math.min(this.width / this.mapWidth, this.height / this.mapHeight) * this.zoom
    const w = this.mapWidth * scale
    const h = this.mapHeight * scale
    const marginX = Math.min(.5, this.width / (2 * w))
    const marginY = Math.min(.5, this.height / (2 * h))
    this.center.x = clamp(this.center.x, marginX, 1 - marginX)
    this.center.y = clamp(this.center.y, marginY, 1 - marginY)
    return { w, h, left: this.width / 2 - this.center.x * w, top: this.height / 2 - this.center.y * h }
  }

  localPoint(event) {
    const rect = this.view.getBoundingClientRect()
    return {
      x: (event.clientX - rect.left) * this.width / (rect.width || 1),
      y: (event.clientY - rect.top) * this.height / (rect.height || 1),
    }
  }

  imagePoint(local) {
    const g = this.geometry()
    return { x: (local.x - g.left) / g.w, y: (local.y - g.top) / g.h }
  }

  zoomAt(level, local, anchor = this.imagePoint(local)) {
    if (!this.hasImage || !this.width || !this.height) return
    this.showBoth = false
    this.zoom = clamp(level, 1, MAX_ZOOM)
    const g = this.geometry()
    this.center = {
      x: anchor.x - (local.x - this.width / 2) / g.w,
      y: anchor.y - (local.y - this.height / 2) / g.h,
    }
    this.render()
  }

  pointerDown(e) {
    if (!this.hasImage || e.button !== 0 || this.pointers.size >= 2) return
    const local = this.localPoint(e)
    this.cursor = null
    this.view.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { start: local, local, moved: false })
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      a.moved = b.moved = true
      this.pinch = { distance: Math.max(1, distance(a.local, b.local)), zoom: this.zoom,
        anchor: this.imagePoint(midpoint(a.local, b.local)) }
    }
    this.render()
  }

  pointerMove(e) {
    const pointer = this.pointers.get(e.pointerId)
    if (!pointer) return
    const previous = pointer.local
    pointer.local = this.localPoint(e)
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const level = this.pinch.zoom * distance(a.local, b.local) / this.pinch.distance
      this.zoomAt(level, midpoint(a.local, b.local), this.pinch.anchor)
      return
    }
    const threshold = e.pointerType === 'touch' ? 7 : 4
    if (!pointer.moved && distance(pointer.local, pointer.start) < threshold) return
    const from = pointer.moved ? previous : pointer.start
    pointer.moved = true
    this.showBoth = false
    const g = this.geometry()
    this.center.x -= (pointer.local.x - from.x) / g.w
    this.center.y -= (pointer.local.y - from.y) / g.h
    this.render()
  }

  pointerEnd(e, allowTap) {
    const pointer = this.pointers.get(e.pointerId)
    if (!pointer) return
    const local = this.localPoint(e)
    const threshold = e.pointerType === 'touch' ? 7 : 4
    const tapped = !pointer.moved && allowTap && distance(pointer.start, local) < threshold
    this.pointers.delete(e.pointerId)
    this.pinch = null
    if (this.view.hasPointerCapture(e.pointerId)) this.view.releasePointerCapture(e.pointerId)
    if (tapped && this.interactive) this.pick(this.imagePoint(local))
    else this.render()
  }

  cancelGestures() {
    const ids = [...this.pointers.keys()]
    this.pointers.clear()
    this.pinch = null
    for (const id of ids) {
      if (this.view.hasPointerCapture(id)) this.view.releasePointerCapture(id)
    }
  }

  pick(point) {
    if (!this.hasImage || !validPoint(point)) return
    this.guess = { x: +point.x.toFixed(6), y: +point.y.toFixed(6) }
    this.render()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.guessPin.firstElementChild.animate([
        { transform: 'translateY(-6px) rotate(-45deg)' },
        { transform: 'translateY(0) rotate(-45deg)' },
      ], { duration: 190, easing: 'ease-out' })
    }
    this.onPick({ ...this.guess })
  }

  keyDown(e) {
    if (!this.hasImage || e.altKey || e.ctrlKey || e.metaKey) return
    const zoomKeys = ['+', '=', '-', '0', 'Home']
    if (zoomKeys.includes(e.key)) {
      e.preventDefault()
      if (e.key === '0' || e.key === 'Home') this.fit()
      else this.zoomAt(this.zoom * (e.key === '-' ? 1 / 1.6 : 1.6), this.viewCenter())
      return
    }
    if (!this.interactive) return
    const directions = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }
    const direction = directions[e.key]
    if (!direction && e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    this.cursor ||= { ...(this.guess || this.center) }
    if (!direction) {
      this.pick(this.cursor)
      return
    }
    const g = this.geometry(), step = e.shiftKey ? 2 : 12
    this.cursor.x = clamp(this.cursor.x + direction[0] * step / g.w, 0, 1)
    this.cursor.y = clamp(this.cursor.y + direction[1] * step / g.h, 0, 1)
    const screenX = g.left + this.cursor.x * g.w
    const screenY = g.top + this.cursor.y * g.h
    const pad = Math.min(24, this.width / 4, this.height / 4)
    this.center.x += (screenX - clamp(screenX, pad, this.width - pad)) / g.w
    this.center.y += (screenY - clamp(screenY, pad, this.height - pad)) / g.h
    this.live.textContent = '準星位於水平 ' + (this.cursor.x * 100).toFixed(1) + '%、垂直 ' + (this.cursor.y * 100).toFixed(1) + '%'
    this.render()
  }

  render() {
    this.root.dataset.interactive = String(this.interactive)
    this.root.dataset.dragging = String([...this.pointers.values()].some(p => p.moved))
    this.guessPin.hidden = !this.guess
    this.answerPin.hidden = !this.answer
    this.route.style.display = this.guess && this.answer ? '' : 'none'
    this.root.dataset.revealed = String(Boolean(this.answer))
    this.crosshair.hidden = !this.cursor || !this.interactive
    this.root.querySelector('[data-action="out"]').disabled = !this.hasImage || this.zoom <= 1
    this.root.querySelector('[data-action="in"]').disabled = !this.hasImage || this.zoom >= MAX_ZOOM
    if (!this.width || !this.height) return
    const g = this.geometry()
    this.image.style.width = g.w + 'px'
    this.image.style.height = g.h + 'px'
    this.image.style.transform = 'translate(' + g.left + 'px,' + g.top + 'px)'
    const screen = p => ({ x: g.left + p.x * g.w, y: g.top + p.y * g.h })
    for (const [node, point] of [[this.guessPin,this.guess], [this.answerPin,this.answer], [this.crosshair,this.cursor]]) {
      if (!point) continue
      const p = screen(point)
      node.style.left = p.x + 'px'
      node.style.top = p.y + 'px'
      if (node !== this.crosshair) node.dataset.edge = p.y < 26 ? 'top' : 'normal'
    }
    if (this.guess && this.answer) {
      const from = screen(this.guess), to = screen(this.answer)
      const close = distance(from,to) < 22
      this.root.dataset.closePins = String(close)
      this.gap.hidden = !this.gap.textContent || distance(from,to) < 64
      if (!this.gap.hidden) {
        this.gap.style.left = (from.x + to.x) / 2 + 'px'
        this.gap.style.top = (from.y + to.y) / 2 + 'px'
      }
      for (const line of this.route.children) {
        line.setAttribute('x1', from.x); line.setAttribute('y1', from.y)
        line.setAttribute('x2', to.x); line.setAttribute('y2', to.y)
      }
    } else { delete this.root.dataset.closePins; this.gap.hidden = true }
  }

  destroy() {
    this.cancelGestures()
    this.observer.disconnect()
    this.abort.abort()
    this.root.replaceChildren()
    this.root.classList.remove('campus-map')
    for (const key of ['interactive','dragging','closePins','revealed']) delete this.root.dataset[key]
  }
}
