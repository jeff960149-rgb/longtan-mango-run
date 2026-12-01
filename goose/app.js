import { sites, sample, scoreShot, paint, cue } from './game.js'

const id = name => document.getElementById(name)
const ctx = name => id(name).getContext('2d')
const finder = ctx('finder'), print = ctx('print')
const medalNames = { gold: '金牌', silver: '銀牌', bronze: '銅牌', miss: '擦身而過' }
const storagePrefix = 'longtan.goose.v1.'
const limit = (value, min, max) => Math.max(min, Math.min(value, max))
const memory = new Map()
let storageAvailable = true
function read(key) {
  if (!storageAvailable && memory.has(key)) return memory.get(key)
  try { return localStorage.getItem(storagePrefix + key) ?? memory.get(key) }
  catch { storageAvailable = false; return memory.get(key) }
}
function save(key, value) {
  memory.set(key, value)
  try { localStorage.setItem(storagePrefix + key, value) }
  catch { storageAvailable = false }
}
function record(index) {
  try {
    const shot = JSON.parse(read(sites[index].id) || 'null')
    if (!shot || !Number.isFinite(shot.t) || shot.t < 0 || !Number.isFinite(shot.aim) || shot.aim < 0 || shot.aim > 640) return null
    const result = scoreShot(index, shot.t, shot.aim)
    return result.medal === 'miss' ? null : { ...shot, ...result }
  } catch { return null }
}
function firstOpen() {
  const next = sites.findIndex((_, index) => !record(index))
  return next === -1 ? sites.length - 1 : next
}
function featuredSite() {
  const open = firstOpen()
  if (!record(sites.length - 1)) return open
  const unfinishedGold = sites.findIndex((_, index) => record(index)?.medal !== 'gold')
  return unfinishedGold < 0 ? open : unfinishedGold
}
function progressText() {
  const records = sites.map((_, index) => record(index))
  const places = records.slice(0, -1).filter(Boolean).length
  const gold = records.filter(shot => shot?.medal === 'gold').length
  return '已收集 ' + places + ' / 9 景　・　金牌 ' + gold + ' 枚' + (gold === sites.length ? '　・　全金牌畢業' : records.at(-1) ? '　・　已畢業' : '')
}

let site = 0, time = 0, aim = 320, screen = 'menu', currentShot = null
let previous = null, animation = 0, replay = null, lastCue = -1, history = []
let audio = null, muted = read('muted') === 'yes'
const directions = new Map()
function audioReady() {
  if (muted) return
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!audio && Audio) audio = new Audio()
    if (audio?.state === 'suspended') audio.resume().catch(() => {})
  } catch {}
}
function tone(frequency, duration, delay = 0, type = 'sine') {
  if (muted || audio?.state !== 'running') return
  const start = audio.currentTime + delay
  const note = audio.createOscillator(), volume = audio.createGain()
  note.type = type; note.frequency.value = frequency
  volume.gain.setValueAtTime(0.001, start)
  volume.gain.exponentialRampToValueAtTime(0.085, start + 0.012)
  volume.gain.exponentialRampToValueAtTime(0.001, start + duration)
  note.connect(volume); volume.connect(audio.destination)
  note.start(start); note.stop(start + duration + 0.02)
}
function soundLabel() {
  id('sound').textContent = muted ? '音效關' : '音效開'
  id('sound').setAttribute('aria-pressed', String(!muted))
}
id('sound').onclick = () => {
  muted = !muted; save('muted', muted ? 'yes' : 'no')
  audioReady(); tone(622, 0.1); soundLabel()
}
soundLabel()

function show(next, focus) {
  cancelAnimationFrame(animation)
  animation = 0; previous = null; replay = null
  directions.clear()
  screen = next; document.body.dataset.screen = next
  window.scrollTo(0, 0)
  if (focus) id(focus).focus({ preventScroll: true })
}
function home() {
  show('menu')
  id('progress').textContent = progressText()
  const preview = featuredSite()
  id('begin').textContent = !record(0) ? '開始拍攝' : !record(sites.length - 1) ? '繼續拍攝' :
    record(preview)?.medal === 'gold' ? '重溫畢業合照' : '挑戰下一面金牌'
  let moment = 0
  for (let t = 0; t < 7; t += 0.05) if (sample(preview,t).quality > sample(preview,moment).quality) moment = t
  paint(ctx('cover'), preview, moment, sample(preview,moment).x, { guides: false })
}
const cueText = ['跟著神鵝移動', '留意動作預兆', '就是現在！']
function drawPlay() {
  paint(finder, site, time, aim)
  const phase = cue(site,time)
  if (phase !== lastCue) {
    id('cue-label').textContent = cueText[phase]
    id('cue-label').dataset.phase = String(phase)
    if (phase === 1) tone(392, 0.13)
    if (phase === 2) { tone(659, 0.16); if (sites[site].id === 'bell' || site === sites.length - 1) tone(988, 0.37, 0.04) }
    lastCue = phase
  }
}
function step(now) {
  if (screen !== 'play' || document.hidden) return
  const dt = previous === null ? 0 : Math.min(0.075, (now - previous) / 1000)
  previous = now; time += dt
  let move = 0
  for (const direction of directions.values()) move += direction
  aim = limit(aim + Math.sign(move) * 240 * dt, 40, 600)
  if (!history.length || time - history.at(-1)[0] >= 0.045) {
    history.push([time, aim])
    if (history.length > 36) history.shift()
  }
  drawPlay()
  animation = requestAnimationFrame(step)
}
function start(index, from = null) {
  audioReady()
  site = index; time = from ? Math.max(0, from.t - 1.45) : 0
  aim = from ? replayAim(from, time) : 320
  history = []; lastCue = -1; currentShot = null
  id('station-count').textContent = index === sites.length - 1 ? '畢業任務' : '取景任務　' + (index + 1) + ' / 9'
  id('site-name').textContent = sites[index].name
  id('site-task').textContent = sites[index].title
  id('site-hint').textContent = sites[index].hint
  show('play', 'finder')
  drawPlay(); animation = requestAnimationFrame(step)
}
function replayAim(shot, at) {
  const points = Array.isArray(shot.trace) ? shot.trace.filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) : []
  if (!points.length) return shot.aim
  const after = points.findIndex(p => p[0] >= at)
  if (after === -1) return shot.aim
  if (after === 0) return points[0][1]
  const [a, b] = [points[after-1], points[after]]
  return a[1] + (b[1] - a[1]) * limit((at-a[0]) / Math.max(0.001,b[0]-a[0]),0,1)
}
function message(text) {
  if (id('shot-status').textContent !== text) id('shot-status').textContent = text
}
let resultNote = ''
function still() {
  paint(print, site, currentShot.t, currentShot.aim, { guides: false })
}
function startReplay(now = performance.now(), delay = 0) {
  if (!currentShot) return
  cancelAnimationFrame(animation)
  replay = { start: now + delay, from: Math.max(0, currentShot.t - 1), to: currentShot.t + 1 }
  if (!delay) message('慢動作回放')
  animation = requestAnimationFrame(replayFrame)
}
function replayFrame(now) {
  if (screen !== 'result' || !replay || document.hidden) return
  if (now >= replay.start) {
    const t = replay.from + (now - replay.start) * 0.00065
    if (t >= replay.to) {
      replay = null; still(); message(resultNote); return
    }
    message(t < currentShot.t ? '慢動作回放・快門前' : '慢動作回放・快門後')
    paint(print, site, t, replayAim(currentShot, t), { guides: true })
  }
  animation = requestAnimationFrame(replayFrame)
}
function showResult(shot, note, autoReplay) {
  currentShot = shot; resultNote = note
  const last = site === sites.length - 1
  const canAdvance = !!record(site)
  id('result').dataset.medal = shot.medal
  id('award').textContent = medalNames[shot.medal]
  id('result-name').textContent = sites[site].name
  id('score').textContent = String(shot.score)
  id('tip').textContent = shot.tip
  id('next').hidden = !canAdvance
  id('next').textContent = last ? '翻開畢業相簿' : site === sites.length-2 ? '拍畢業大合照' : '前往下一景'
  show('result', 'result-name')
  still(); message(note)
  if (autoReplay && !matchMedia('(prefers-reduced-motion: reduce)').matches) startReplay(performance.now(),1000)
}
function shoot() {
  if (screen !== 'play') return
  const result = scoreShot(site,time,aim)
  const shot = { t: time, aim, trace: [...history, [time,aim]], ...result }
  const prev = record(site)
  let note = prev ? '個人最佳 ' + prev.score + ' 分' : '可以重拍，也能下載這張照片'
  if (result.medal !== 'miss' && (!prev || result.score > prev.score)) {
    save(sites[site].id, JSON.stringify({ t: time, aim, trace: shot.trace }))
    note = !storageAvailable ? '本次已收進相簿，瀏覽器無法永久儲存' :
      prev ? '刷新個人最佳　' + prev.score + ' → ' + result.score + ' 分' :
      site === sites.length - 1 ? '畢業大合照已收進相簿' : '明信片已收進相簿・下一站已解鎖'
  }
  tone(175, 0.075, 0, 'triangle')
  if (result.medal !== 'miss') {
    tone(523, 0.13, 0.09); tone(result.medal === 'gold' ? 1046 : 784, 0.23, 0.20)
  }
  showResult(shot, note, true)
}
function imageFor(index, shot) {
  const canvas = document.createElement('canvas')
  canvas.width = 256; canvas.height = 160
  const context = canvas.getContext('2d')
  context.scale(0.4,0.4)
  paint(context, index, shot?.t ?? 0.6, shot?.aim ?? 320, { guides: false })
  return canvas.toDataURL('image/png')
}
function album() {
  const open = firstOpen()
  show('album', 'album-home')
  id('album-progress').textContent = progressText()
  const grid = id('album-grid')
  grid.replaceChildren()
  sites.forEach((place,index) => {
    const shot = record(index), locked = index > open
    const button = document.createElement('button')
    button.className = 'album-card'; button.type = 'button'; button.disabled = locked
    button.dataset.medal = shot?.medal ?? 'none'
    const img = document.createElement('img')
    img.alt = ''; img.width = 256; img.height = 160; img.src = imageFor(index,shot)
    const name = document.createElement('span'), caption = document.createElement('small')
    name.textContent = place.name
    caption.textContent = shot ? medalNames[shot.medal] + '　' + shot.score + ' 分' : locked ? '尚未解鎖' : '可以拍攝'
    button.append(img,name,caption)
    button.onclick = () => {
      if (!shot) return start(index)
      site = index
      showResult(shot, '相簿典藏・個人最佳', false)
    }
    grid.append(button)
  })
}
function download() {
  if (!currentShot) return
  const canvas = document.createElement('canvas')
  canvas.width = 1024; canvas.height = 724
  const c = canvas.getContext('2d')
  c.fillStyle = '#fff8e7'; c.fillRect(0,0,1024,724)
  c.save(); c.translate(24,24); c.scale(976/640,976/640)
  c.beginPath(); c.rect(0,0,640,400); c.clip()
  paint(c, site, currentShot.t, currentShot.aim, { guides: false }); c.restore()
  c.fillStyle = '#163d3b'; c.font = 'bold 30px system-ui,sans-serif'
  c.fillText(sites[site].name, 28, 682)
  c.textAlign = 'right'; c.font = 'bold 22px system-ui,sans-serif'
  c.fillText('神鵝搶鏡　／　' + medalNames[currentShot.medal] + '　' + currentShot.score + ' 分',994,680)
  const link = document.createElement('a')
  link.download = '神鵝搶鏡-' + sites[site].name + '-' + currentShot.score + '.png'
  link.href = canvas.toDataURL('image/png'); document.body.append(link); link.click(); link.remove()
  cancelAnimationFrame(animation); replay = null; still(); message('已匯出這張明信片')
}
id('begin').onclick = () => start(featuredSite())
id('open-album').onclick = album
id('result-album').onclick = album
id('album-home').onclick = id('play-home').onclick = () => { home(); id('begin').focus({preventScroll:true}) }
if (id('result-home')) id('result-home').onclick = home
id('retry').onclick = () => start(site,currentShot)
id('next').onclick = () => site === sites.length - 1 ? album() : start(site+1)
id('replay').onclick = () => startReplay()
id('download').onclick = download
id('shutter').onclick = shoot

function nudge(direction) { aim = limit(aim + direction * 12, 40,600) }
for (const [name,direction] of [['left',-1],['right',1]]) {
  const button = id(name)
  button.onpointerdown = e => {
    if (e.button !== 0) return
    e.preventDefault(); audioReady(); button.setPointerCapture(e.pointerId)
    nudge(direction); directions.set(e.pointerId,direction); drawPlay()
  }
  button.onlostpointercapture = button.onpointerup = button.onpointercancel = e => directions.delete(e.pointerId)
  button.onclick = e => { if (e.detail === 0) nudge(direction) }
}
const field = id('finder')
field.tabIndex = -1
let drag = null
field.onpointerdown = e => {
  if (drag || e.button !== 0) return
  drag = { id: e.pointerId, x:e.clientX, aim }; field.setPointerCapture(e.pointerId)
}
field.onpointermove = e => {
  if (drag?.id === e.pointerId) aim = limit(drag.aim + (e.clientX-drag.x) * 640 / field.getBoundingClientRect().width,40,600)
}
field.onpointerup = field.onpointercancel = field.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = null }
const keys = { ArrowLeft:-1, KeyA:-1, ArrowRight:1, KeyD:1 }
window.addEventListener('keydown', e => {
  if (screen !== 'play' || e.altKey || e.ctrlKey || e.metaKey) return
  if (keys[e.code]) {
    e.preventDefault()
    if (!e.repeat) { nudge(keys[e.code]); directions.set(e.code,keys[e.code]) }
  }
  if (e.code === 'Space' && (e.target === field || e.target === document.body || [id('left'),id('right'),id('shutter')].includes(e.target))) {
    e.preventDefault(); if (!e.repeat) shoot()
  }
})
window.addEventListener('keyup', e => directions.delete(e.code))
window.addEventListener('blur', () => { directions.clear(); drag = null })
document.addEventListener('visibilitychange', () => {
  directions.clear(); drag = null; previous = null; cancelAnimationFrame(animation)
  if (document.hidden) return
  if (screen === 'play') animation = requestAnimationFrame(step)
  if (screen === 'result' && replay) { replay = null; still(); message(resultNote) }
})
window.addEventListener('storage', e => {
  if (e.key === storagePrefix+'muted') { muted = read('muted') === 'yes'; soundLabel() }
  if (screen === 'menu') home()
  if (screen === 'album') album()
})
id('result-name').tabIndex = -1
home()
