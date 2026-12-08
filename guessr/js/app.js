import { ROUND_COUNT, ROUND_MS, advance, beginRound, finishRound, makeRun, titleFor, titles, totalScore, validateManifest } from './core.js'
import { addRecord, readRecords, snapshot } from './records.js'
import { CampusMap } from './map.js'
import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const nodes = (root, selector) => [...root.querySelectorAll(selector)]
const number = n => n.toLocaleString('zh-TW')
const pad = n => String(n).padStart(2, '0')
const element = (tag, text, className) => {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (className) node.className = className
  return node
}
function link(label, url) {
  const a = element('a', label)
  try {
    const verified = new URL(url)
    if (!['http:', 'https:'].includes(verified.protocol)) throw new Error()
    a.href = verified.href; a.target = '_blank'; a.rel = 'noopener noreferrer'
  } catch { return element('span', label) }
  return a
}
nodes(document, '[data-icon]').forEach(n => n.innerHTML = icon(n.dataset.icon))
const screens = ['home', 'arena', 'finish', 'history']
const dialog = $('dialog')
let view = 'home', data, run, activeClock, reviewMap, finishRecord, recordMessage
let storage
try { storage = window.localStorage } catch { /* A restricted browser can still play. */ }
let records = readRecords(storage)
let covers = [], coverIndex = 0
const cachedImages = new Map()

function preload(path) {
  if (!cachedImages.has(path)) {
    const result = new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => { cachedImages.delete(path); reject(new Error('無法載入素材 ' + path)) }
      img.src = path
    })
    cachedImages.set(path, result)
  }
  return cachedImages.get(path)
}
function modal(title, ...content) {
  if (dialog.open) dialog.close()
  reviewMap?.destroy(); reviewMap = null
  $('dialog-title').textContent = title
  $('dialog-body').replaceChildren(...content)
  dialog.showModal()
}
function closeModal() { if (dialog.open) dialog.close() }
$('close-dialog').onclick = closeModal
dialog.addEventListener('click', e => { if (e.target === dialog && !(e.clientX >= dialog.getBoundingClientRect().left && e.clientX <= dialog.getBoundingClientRect().right && e.clientY >= dialog.getBoundingClientRect().top && e.clientY <= dialog.getBoundingClientRect().bottom)) closeModal() })
dialog.addEventListener('close', () => { if (!dialog.open) { reviewMap?.destroy(); reviewMap = null } })

function show(screen) {
  view = screen
  for (const name of screens) $(name).hidden = name !== screen
  for (const [id, name] of [['nav-home','home'], ['nav-history','history']]) {
    if (name === screen) $(id).setAttribute('aria-current','page')
    else $(id).removeAttribute('aria-current')
  }
  window.scrollTo(0, 0)
}
function navigate(action) {
  if (view !== 'arena' || !run || finishRecord) { closeModal(); action(); return }
  const stay = element('button','繼續本局','neutral')
  const leave = element('button','離開挑戰','primary')
  stay.onclick = closeModal
  leave.onclick = () => { closeModal(); clearInterval(activeClock); run = null; action() }
  const buttons = element('div', null, 'dialog-buttons'); buttons.append(stay, leave)
  modal('離開這場挑戰？', element('p','這一局尚未完成，離開後將捨棄本局進度。'), buttons)
}
function renderBest() {
  $('home-best').textContent = records.best < 0 ? '—' : number(records.best)
  $('home-rank').textContent = records.best < 0 ? '完成首局即可登錄成績' : titleFor(records.best)
}
function home() { renderBest(); show('home') }
window.addEventListener('storage', e => {
  if (e.key !== null && e.key !== 'yuntech-guessr.records.v1') return
  records = readRecords(storage)
  renderBest()
  if (view === 'history') history()
})
$('brand').onclick = e => { e.preventDefault(); navigate(home) }
$('nav-home').onclick = () => navigate(home)
$('nav-history').onclick = () => navigate(history)
$('best-link').onclick = history
document.querySelector('.footer a').addEventListener('click', e => {
  if (view === 'arena' && run && !finishRecord && !e.metaKey && !e.ctrlKey) {
    e.preventDefault(); navigate(() => location.assign('editor.html'))
  }
})
function cover(delta = 0) {
  if (!covers.length) return
  coverIndex = (coverIndex + delta + covers.length) % covers.length
  const site = covers[coverIndex]
  $('hero-image').src = site.image; $('hero-image').alt = site.name + '校園風景'
  $('cover-count').textContent = pad(coverIndex + 1) + ' / ' + pad(covers.length)
}
$('cover-prev').onclick = () => cover(-1)
$('cover-next').onclick = () => cover(1)
const map = new CampusMap($('map-view'), { label:'校園挑戰定位地圖', onPick(point) {
  if (run?.phase !== 'guessing') return
  if (Date.now() >= run.deadline) { reveal('timeout'); return }
  run.guess = { ...point }; map.setGuess(point)
  $('confirm').disabled = false
  $('pin-text').textContent = '已放置圖釘，可以再調整位置。'
} })
async function initialize() {
  $('start').disabled = true
  $('home-state').textContent = '正在載入地圖與景點…'
  try {
    const response = await fetch('./data/locations.json', {cache:'no-cache'})
    if (!response.ok) throw new Error('找不到 data/locations.json')
    const candidate = await response.json()
    const errors = validateManifest(candidate)
    if (errors.length) throw new Error(errors.join(' '))
    const mapImage = await preload(candidate.map.src)
    const ratio = (mapImage.naturalWidth / mapImage.naturalHeight) / (candidate.map.width / candidate.map.height)
    if (Math.abs(ratio - 1) > .003) throw new Error('底圖比例與 JSON 尺寸不一致，請用編輯器核對。')
    data = candidate
    covers = ['lake', 'clock', 'pavilion'].map(id => data.locations.find(l => l.id === id)).filter(Boolean)
    if (!covers.length) covers = data.locations.slice(0, 3)
    cover(); map.setMap(data.map)
    $('start').disabled = false; $('home-state').textContent = ''
  } catch (e) {
    $('home-state').replaceChildren(document.createTextNode(e.message + ' '))
    const retry = element('button', '重新載入', 'neutral'); retry.onclick = initialize; $('home-state').append(retry)
  }
}
function startGame() {
  if (!data) return
  clearInterval(activeClock); closeModal(); finishRecord = null; recordMessage = ''
  run = makeRun(data)
  $('map-dock').classList.remove('expanded')
  updateExpandButton()
  show('arena'); loadRound()
}
$('start').onclick = $('replay').onclick = startGame
function setProgress() {
  $('round-name').textContent = '第 ' + pad(run.round + 1) + ' 關'
  $('round-progress').replaceChildren(...run.order.map((_, index) => element('i',null,index < run.round ? 'done' : index === run.round ? 'active' : '')))
  $('game-score').textContent = number(totalScore(run.rows))
}
async function loadRound() {
  const playing = run, index = run.round
  const site = data.locations.find(l => l.id === run.order[index])
  clearInterval(activeClock); closeModal(); setProgress()
  $('answer').hidden = $('legend').hidden = true; $('guess-actions').hidden = false
  $('confirm').disabled = true; $('full-photo').disabled = true; $('round-photo').removeAttribute('src')
  $('round-photo').style.visibility = 'hidden'; $('round-photo').alt = '本關校園風景'
  $('frame-label').textContent = 'CAMPUS FRAME  /  ' + pad(index + 1)
  const flags = [site.photoKind === 'test' ? '測試照片' : site.photoView === 'aerial' ? '校園空拍' : '校園實景']
  if (site.positionKind === 'test' || data.map.kind === 'test') flags.push('測試定位')
  $('photo-tag').textContent = flags.join(' · ')
  $('game-note').textContent = '正在準備本關照片…'
  $('pin-text').textContent = '點一下地圖，放置你的圖釘。'
  $('time').textContent = '30'; $('timer-bar').style.transform = 'scaleX(1)'
  $('arena').classList.remove('urgent')
  map.clear(); map.setInteractive(false); map.resize()
  try {
    const img = await preload(site.image)
    if (run !== playing || run.round !== index || view !== 'arena' || run.phase !== 'loading') return
    $('round-photo').src = img.src; $('round-photo').style.visibility = ''; $('full-photo').disabled = false
    $('game-note').textContent = site.positionKind === 'test' || data.map.kind === 'test'
      ? '本關使用測試定位，請依照片周邊區域估計位置。' : ''
    map.setInteractive(true); beginRound(run, Date.now()); tick()
    activeClock = setInterval(tick, 100)
  } catch (e) {
    if (run !== playing || view !== 'arena') return
    const retry = element('button', '重試本關', 'neutral')
    retry.onclick = loadRound
    $('game-note').replaceChildren(document.createTextNode('本關照片無法載入，計時尚未開始。 '),retry)
  }
}
function tick() {
  if (run?.phase !== 'guessing') return
  const left = Math.max(0, run.deadline - Date.now())
  $('time').textContent = String(Math.ceil(left / 1000))
  $('timer-bar').style.transform = 'scaleX(' + Math.min(left / ROUND_MS, 1) + ')'
  $('arena').classList.toggle('urgent', left <= 5000)
  if (left <= 0) reveal('timeout')
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
function updateExpandButton() {
  const expanded = $('map-dock').classList.contains('expanded')
  $('expand-map').setAttribute('aria-expanded', String(expanded))
  $('expand-map').innerHTML = icon(expanded ? 'small' : 'expand', 16) + '<span>' + (expanded ? '縮小' : '展開') + '</span>'
  map.resize()
}
$('expand-map').onclick = () => { $('map-dock').classList.toggle('expanded'); updateExpandButton() }
$('full-photo').onclick = () => {
  const img = element('img', null, 'modal-photo'); img.alt = '本關完整校園照片'; img.src = $('round-photo').src
  modal('完整照片',img)
}
const errorLabel = r => r.error == null ? '未放置圖釘' : '誤差 ' + (100 * r.error).toFixed(2) + '% 圖幅對角線'
function animateScore(node, score, plus = false) {
  const start = performance.now(), prefix = plus ? '+' : ''
  const animated = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const cycle = t => {
    const fraction = animated ? Math.max(0, Math.min((t - start) / 430, 1)) : 1
    node.textContent = prefix + number(Math.round(score * (1 - (1 - fraction) ** 3)))
    if (fraction < 1) requestAnimationFrame(cycle)
  }
  cycle(start)
}
function reveal(reason) {
  if (!run) return
  const row = finishRound(run, data, Date.now(), reason)
  if (!row) return
  clearInterval(activeClock); closeModal()
  const site = data.locations.find(l => l.id === row.id)
  if (row.reason === 'timeout') { $('time').textContent = '0'; $('timer-bar').style.transform = 'scaleX(0)' }
  $('arena').classList.remove('urgent'); $('game-note').textContent = ''
  const pinLabel = site.positionKind === 'test' ? '練習參考點' : '正確位置'
  map.reveal(row.guess, site, pinLabel)
  $('confirm').disabled = true; $('guess-actions').hidden = true; $('legend').hidden = false
  $('legend').firstElementChild.hidden = !row.guess
  $('answer-pin-label').textContent = pinLabel
  $('answer-reason').textContent = row.reason === 'timeout' ? (row.guess ? '時間到 · 已採用最後圖釘' : '時間到 · 本關未定位') : '答案揭曉'
  $('answer-name').textContent = site.name; $('answer-description').textContent = site.description
  $('answer-credit').replaceChildren(link('照片來源', site.source), document.createTextNode(' · ' + site.photoCredit + ' · '),
    link(site.positionKind === 'test' ? '測試定位依據' : '定位依據', site.positionSource))
  $('error-distance').textContent = errorLabel(row)
  $('answer').hidden = false; animateScore($('earned'),row.score,true)
  $('game-score').textContent = number(totalScore(run.rows))
  const last = run.rows.length === ROUND_COUNT
  $('next').textContent = last ? '查看總成績' : '前往下一關'
  if (last) {
    finishRecord = snapshot(run, data)
    const committed = addRecord(records, finishRecord, storage); records = committed.records
    recordMessage = committed.saved ? (committed.isBest ? '創下個人最高紀錄！' : '個人最佳 ' + number(records.best) + ' 分') : '本次成績已結算，瀏覽器未允許儲存紀錄。'
    renderBest()
  }
  if ($('answer').getBoundingClientRect().bottom > window.innerHeight) $('answer').scrollIntoView({ block:'nearest' })
}
$('confirm').onclick = () => reveal('confirm')
$('next').onclick = () => {
  if (!run || !advance(run)) return
  if (run.phase === 'complete') resultScreen()
  else { window.scrollTo(0,0); loadRound() }
}
function review(game, row, index) {
  const img = element('img',null,'result-photo'); img.src = row.image; img.alt = row.name
  const panel = element('div', null, 'review-map')
  const copy = element('p', row.description)
  const label = row.positionKind === 'test' ? ' · 測試定位' : ''
  modal('第 ' + (index + 1) + ' 關 · ' + row.name, img, copy, element('p', number(row.score) + ' 分 · ' + errorLabel(row) + label), panel)
  reviewMap = new CampusMap(panel, {label:'本關定位回顧'})
  reviewMap.setMap(game.map); reviewMap.resize()
  reviewMap.reveal(row.guess, row.correct, row.positionKind === 'test' ? '練習參考點' : '正確位置')
}
function rowList(game) {
  const list = element('div', null, 'results-list')
  game.rows.forEach((r,i) => {
    const row = element('button',null,'review-row')
    const thumb = element('img'); thumb.src = r.image; thumb.alt = ''; thumb.loading = 'lazy'
    const detail = element('span'); detail.append(element('strong',r.name),element('small', (r.reason === 'timeout' ? '時間到 · ' : '') + errorLabel(r)))
    const arrow = element('span'); arrow.innerHTML = icon('chevron',15)
    row.append(element('span', pad(i+1),'row-number'),thumb,detail,element('b', '+' + number(r.score)),arrow)
    row.onclick = () => review(game, r, i)
    list.append(row)
  })
  return list
}
function resultScreen() {
  show('finish')
  $('finish-title').textContent = titleFor(finishRecord.score); $('new-record').textContent = recordMessage
  animateScore($('final-score'),finishRecord.score)
  $('rows').replaceChildren(rowList(finishRecord))
}
function history() {
  show('history'); const body = $('history-body'); body.replaceChildren()
  if (!records.games.length) {
    const empty = element('div',null,'empty-state')
    const go = element('button', '前往挑戰大廳','primary'); go.onclick = home
    empty.append(element('h2','尚無完賽紀錄'),element('p','完成九關後，就能在這裡回顧你的每一個圖釘。'),go); body.append(empty); return
  }
  body.append(element('p','個人最高 ' + number(records.best) + ' 分 · ' + titleFor(records.best),'history-best'))
  records.games.forEach(game => {
    const item = element('details',null,'record-card')
    const head = element('summary',null,'record-header')
    head.append(element('span', new Date(game.at).toLocaleString('zh-TW')),element('strong',titleFor(game.score)),element('b',number(game.score) + ' 分'))
    item.append(head); item.addEventListener('toggle',() => { if (item.open && item.children.length === 1) item.append(rowList(game)) })
    body.append(item)
  })
}
$('open-help').onclick = () => {
  const scores = element('ul')
  titles.forEach(([min,title],i) => scores.append(element('li',number(min) + '–' + number(i === titles.length-1 ? 9000 : titles[i+1][0]-1) + ' 分　' + title)))
  modal('挑戰玩法',element('p','一局九關，每個景點只出現一次。每關從照片載入後開始倒數 30 秒；觀察照片，點地圖放下圖釘，再按「確認位置」。時間到會採用最後的圖釘，未定位則為 0 分。'),
    element('p','拖曳地圖可平移，滾輪、雙指或 ＋／− 可縮放。鍵盤方向鍵可移動準星，Shift 微調，Enter 放置圖釘。'),
    element('p','命中得 1,000 分。誤差以地圖對角線百分比表示，分數隨誤差線性遞減，達 35% 起為 0 分。總分上限 9,000 分。'),scores)
}
$('credits').onclick = () => {
  if (!data) { modal('素材來源', element('p','請先載入景點資料。')); return }
  const list = element('ul',null,'credit-list')
  for (const site of data.locations) {
    const li = element('li')
    li.append(link(site.name,site.source), document.createTextNode('　' + site.photoCredit + (site.positionKind === 'test' ? '（測試定位）' : '')))
    list.append(li)
  }
  const full = element('a','完整授權、修改內容與定位說明'); full.href = 'SOURCES.md'; full.target = '_blank'; full.rel = 'noopener'
  modal('素材來源', link(data.map.attribution, data.map.source), list, full)
}
renderBest(); initialize()

