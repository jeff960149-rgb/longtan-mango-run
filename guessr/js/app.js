import { ROUND_COUNT, ROUND_MS, advance, beginRound, finishRound, makeRun, titleFor, titles, totalScore, validateManifest } from './core.js'
import { addRecord, readRecords, snapshot } from './records.js'
import { CampusMap } from './map.js'
import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const nodes = (root, selector) => [...root.querySelectorAll(selector)]
const number = n => n.toLocaleString('zh-TW')
const pad = n => String(n).padStart(2, '0')
const pct = error => (100 * error).toFixed(1) + '%'
const gapWords = error => error < .0005 ? '一釘命中' : '差 ' + pct(error)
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

/* The home photo is a question. Each one is cropped and captioned by hand; the copy only uses
   what the location's own description says, so no campus lore is invented. */
const HEROES = [
  { id: 'clock', title: ['這幾根紅柱子，', '你每天都經過。'], ask: '那它在地圖上的哪裡？',
    desktop: '50% 0%', mobile: '100% 0%', align: 'left' },
  { id: 'pavilion', title: ['住宿舍的話，', '抬頭就看得到它。'], ask: '那在地圖上，它在哪？',
    desktop: '50% 26%', mobile: '15% 50%', align: 'right' },
  { id: 'lake', title: ['學餐吃飽，', '走兩步就是這片湖。'], ask: '在地圖上指得出來嗎？',
    desktop: '50% 58%', mobile: '36% 50%', align: 'left' },
]
const FLAVOR = {
  '迷路新生': '沒關係，多走幾趟就熟了。',
  '普通雲科人': '常走的路都認得，其他的……再說。',
  '資深雲科人': '看得出來你在這裡待過一陣子。',
  '雲科活地圖': '學弟妹問路，找你就對了。',
  '龍潭路土地公': '這片地你比誰都熟。',
}
function verdict(row) {
  if (row.error == null) return '時間到，圖釘還沒放下去。'
  if (row.score >= 960) return '幾乎踩在答案上。'
  if (row.score >= 850) return '很近了，再偏一點點就滿分。'
  if (row.score >= 600) return '方向對了，位置還差一段。'
  if (row.score >= 300) return '嗯……你是不是想到別的地方？'
  if (row.score > 0) return '這差得有點遠喔。'
  return '差了大半個校園。'
}

const screens = ['home', 'arena', 'finish', 'history']
const dialog = $('dialog')
let view = 'home', data, run, activeClock, reviewMap, finishRecord, recordMessage, hero, lastBeat = 0
let storage
try { storage = window.localStorage } catch { /* A restricted browser can still play. */ }
let records = readRecords(storage)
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
dialog.addEventListener('click', e => {
  const r = dialog.getBoundingClientRect()
  if (e.target === dialog && !(e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)) closeModal()
})
dialog.addEventListener('close', () => { if (!dialog.open) { reviewMap?.destroy(); reviewMap = null } })

function show(screen) {
  view = screen
  document.body.dataset.view = screen
  for (const name of screens) $(name).hidden = name !== screen
  for (const [id, name] of [['nav-home', 'home'], ['nav-history', 'history']]) {
    if (name === screen) $(id).setAttribute('aria-current', 'page')
    else $(id).removeAttribute('aria-current')
  }
  window.scrollTo(0, 0)
}
function navigate(action) {
  if (view !== 'arena' || !run || finishRecord) { closeModal(); action(); return }
  const stay = element('button', '繼續猜', 'neutral')
  const leave = element('button', '不玩了', 'primary')
  stay.onclick = closeModal
  leave.onclick = () => { closeModal(); clearInterval(activeClock); run = null; action() }
  const buttons = element('div', null, 'dialog-buttons'); buttons.append(stay, leave)
  modal('這局還沒猜完', element('p', '現在離開，這一局的分數就不算了。'), buttons)
}
function renderBest() {
  $('home-best').textContent = records.best < 0 ? '還沒有紀錄' : '你的最佳 ' + number(records.best) + '・' + titleFor(records.best)
}
function home() { renderBest(); pickHero(); show('home') }
window.addEventListener('storage', e => {
  if (e.key !== null && e.key !== 'yuntech-guessr.records.v1') return
  records = readRecords(storage)
  renderBest()
  if (view === 'history') history()
})
$('brand').onclick = e => { e.preventDefault(); navigate(home) }
$('nav-home').onclick = () => navigate(home)
$('nav-history').onclick = () => navigate(history)
$('leave').onclick = () => navigate(home)
$('best-link').onclick = history

function pickHero() {
  if (!data) return
  const choices = HEROES.filter(h => data.locations.some(l => l.id === h.id) && h.id !== hero?.id)
  const next = choices[Math.floor(Math.random() * choices.length)] || hero
  if (!next) return
  hero = next
  const site = data.locations.find(l => l.id === hero.id)
  const box = $('hero')
  box.dataset.align = hero.align
  box.style.setProperty('--pos-desktop', hero.desktop)
  box.style.setProperty('--pos-mobile', hero.mobile)
  $('hero-image').src = site.image
  $('hero-image').alt = '第一題的照片：' + hero.title.join('')
  const title = $('home-title'); title.replaceChildren()
  hero.title.forEach((line, i) => { if (i) title.append(element('br')); title.append(line) })
  $('hero-ask').textContent = hero.ask
  $('hero-credit').textContent = '照片：' + site.photoCredit
}

const map = new CampusMap($('map-view'), { label: '校園地圖，點一下放圖釘', onPick(point) {
  if (run?.phase !== 'guessing') return
  if (Date.now() >= run.deadline) { reveal('timeout'); return }
  run.guess = { ...point }; map.setGuess(point)
  $('confirm').disabled = false
  $('pin-text').textContent = '可以再點別的地方改位置'
} })

async function initialize() {
  $('start').disabled = true
  $('home-state').textContent = '照片和地圖載入中…'
  try {
    const response = await fetch('./data/locations.json', { cache: 'no-cache' })
    if (!response.ok) throw new Error('找不到 data/locations.json')
    const candidate = await response.json()
    const errors = validateManifest(candidate)
    if (errors.length) throw new Error(errors.join(' '))
    const mapImage = await preload(candidate.map.src)
    const ratio = (mapImage.naturalWidth / mapImage.naturalHeight) / (candidate.map.width / candidate.map.height)
    if (Math.abs(ratio - 1) > .003) throw new Error('底圖比例與 JSON 尺寸不一致，請用編輯器核對。')
    data = candidate
    pickHero(); map.setMap(data.map)
    $('start').disabled = false; $('home-state').textContent = ''
  } catch (e) {
    $('home-state').replaceChildren(document.createTextNode(e.message + ' '))
    const retry = element('button', '重新載入', 'neutral'); retry.onclick = initialize; $('home-state').append(retry)
  }
}
function startGame(first = null) {
  if (!data) return
  clearInterval(activeClock); closeModal(); finishRecord = null; recordMessage = ''
  run = makeRun(data, Math.random, first)
  $('game-stage').classList.remove('map-big')
  updateExpandButton()
  show('arena'); loadRound()
}
$('start').onclick = () => startGame(hero?.id)
$('replay').onclick = () => startGame()

function setProgress() {
  $('round-name').textContent = String(run.round + 1)
  $('round-progress').replaceChildren(...run.order.map((_, index) => {
    const dot = element('i', null, index < run.round ? 'done' : index === run.round ? 'active' : '')
    const row = run.rows[index]
    if (row) dot.style.setProperty('--fill', String(row.score / 1000))
    return dot
  }))
  $('game-score').textContent = number(totalScore(run.rows))
}
const isTest = site => site.positionKind === 'test' || data.map.kind === 'test'
async function loadRound() {
  const playing = run, index = run.round
  const site = data.locations.find(l => l.id === run.order[index])
  clearInterval(activeClock); closeModal(); setProgress()
  const stage = $('game-stage')
  stage.classList.remove('revealed')
  $('answer').hidden = true; $('guess-actions').hidden = false; $('photo-answer').hidden = true
  $('confirm').disabled = true; $('full-photo').disabled = true; $('round-photo').removeAttribute('src')
  $('round-photo').style.visibility = 'hidden'; $('round-photo').alt = '第 ' + (index + 1) + ' 張校園照片'
  $('photo-blur').style.backgroundImage = ''
  $('photo-tag').textContent = site.photoKind === 'test' ? '測試照片' : site.photoView === 'aerial' ? '空拍' : '地面照'
  $('test-tag').hidden = $('map-test').hidden = !isTest(site)
  $('game-note').textContent = '照片準備中…'
  $('pin-text').textContent = '點地圖放下圖釘'
  $('time').textContent = '30'; $('timer-bar').style.transform = 'scaleX(1)'
  $('arena').classList.remove('urgent'); lastBeat = 0
  map.clear(); map.setInteractive(false); map.resize()
  try {
    const img = await preload(site.image)
    if (run !== playing || run.round !== index || view !== 'arena' || run.phase !== 'loading') return
    $('round-photo').src = img.src; $('round-photo').style.visibility = ''; $('full-photo').disabled = false
    $('photo-blur').style.backgroundImage = 'url("' + img.src + '")'
    $('game-note').textContent = ''
    map.setInteractive(true); beginRound(run, Date.now()); tick()
    activeClock = setInterval(tick, 100)
    // Warm the next photo so the next round starts without a gap.
    const nextId = run.order[index + 1]
    if (nextId) preload(data.locations.find(l => l.id === nextId).image).catch(() => {})
  } catch (e) {
    if (run !== playing || view !== 'arena') return
    const retry = element('button', '重試這張', 'neutral')
    retry.onclick = loadRound
    $('game-note').replaceChildren(document.createTextNode('這張照片載不出來，倒數還沒開始。 '), retry)
  }
}
function tick() {
  if (run?.phase !== 'guessing') return
  const left = Math.max(0, run.deadline - Date.now())
  const seconds = Math.ceil(left / 1000)
  $('time').textContent = String(seconds)
  $('timer-bar').style.transform = 'scaleX(' + Math.min(left / ROUND_MS, 1) + ')'
  const urgent = left <= 5000 && left > 0
  $('arena').classList.toggle('urgent', urgent)
  // The last five seconds beat once per second: the clock pulses, the edge flashes, phones buzz.
  if (urgent && seconds !== lastBeat) {
    lastBeat = seconds
    const chip = $('time-chip'); chip.classList.remove('beat'); void chip.offsetWidth; chip.classList.add('beat')
    const stage = $('game-stage'); stage.classList.remove('beat'); void stage.offsetWidth; stage.classList.add('beat')
    if (!run.guess) $('pin-text').textContent = '快！還沒放圖釘'
    if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(seconds === 1 ? 60 : 20)
  }
  if (left <= 0) reveal('timeout')
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick() })
function updateExpandButton() {
  const big = $('game-stage').classList.contains('map-big')
  $('expand-map').setAttribute('aria-expanded', String(big))
  $('expand-map').innerHTML = icon(big ? 'small' : 'expand', 16) + '<span>' + (big ? '照片放大' : '地圖放大') + '</span>'
  map.resize()
}
$('expand-map').onclick = () => { $('game-stage').classList.toggle('map-big'); updateExpandButton() }
function fullPhoto() {
  if ($('full-photo').disabled) return
  const img = element('img', null, 'modal-photo'); img.alt = $('round-photo').alt; img.src = $('round-photo').src
  modal('看清楚一點', img)
}
$('full-photo').onclick = fullPhoto
$('round-photo').onclick = () => { if (matchMedia('(max-width: 760px)').matches) fullPhoto() }
const errorLabel = r => r.error == null ? '沒放圖釘' : '差 ' + pct(r.error)
function animateScore(node, score, plus = false) {
  const start = performance.now(), prefix = plus ? '+' : ''
  const animated = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const cycle = t => {
    const fraction = animated ? Math.max(0, Math.min((t - start) / 520, 1)) : 1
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
  const test = isTest(site)
  if (row.reason === 'timeout') { $('time').textContent = '0'; $('timer-bar').style.transform = 'scaleX(0)' }
  $('arena').classList.remove('urgent'); $('game-note').textContent = ''
  const pinLabel = test ? '練習參考點' : '正確位置'
  map.answerPin.dataset.tag = test ? '參考點' : '答案'
  $('game-stage').classList.add('revealed')
  map.reveal(row.guess, site, pinLabel, row.error == null ? '' : '差 ' + pct(row.error))
  $('confirm').disabled = true; $('guess-actions').hidden = true
  $('answer-reason').textContent = [row.reason === 'timeout' ? (row.guess ? '時間到，用你最後的圖釘' : '時間到') : '',
    test ? '測試定位：答案是周邊參考點' : ''].filter(Boolean).join('・')
  $('answer-name').textContent = site.name; $('answer-description').textContent = site.description
  $('photo-answer').textContent = site.name; $('photo-answer').hidden = false
  $('answer-credit').replaceChildren(link('照片', site.source), document.createTextNode(' ' + site.photoCredit + '・'),
    link(test ? '測試定位依據' : '定位依據', site.positionSource))
  $('error-distance').textContent = row.error == null ? '沒放' : pct(row.error)
  $('answer-verdict').textContent = verdict(row)
  $('answer').dataset.tier = row.error == null ? 'miss' : row.score >= 850 ? 'close' : row.score >= 400 ? 'mid' : 'far'
  $('answer').hidden = false; animateScore($('earned'), row.score, true)
  setProgress()
  const last = run.rows.length === ROUND_COUNT
  $('next').innerHTML = (last ? '看總分' : '下一張') + icon('arrow')
  if (last) {
    finishRecord = snapshot(run, data)
    const committed = addRecord(records, finishRecord, storage); records = committed.records
    recordMessage = committed.saved ? (committed.isBest ? '新的個人最佳！' : '你的最佳是 ' + number(records.best) + ' 分') : '這局有算分，但瀏覽器不讓我們存紀錄。'
    renderBest()
  }
  $('next').focus({ preventScroll: true })
}
$('confirm').onclick = () => reveal('confirm')
$('next').onclick = () => {
  if (!run || !advance(run)) return
  if (run.phase === 'complete') resultScreen()
  else { window.scrollTo(0, 0); loadRound() }
}
document.addEventListener('keydown', e => {
  if (view !== 'arena' || dialog.open || e.target.closest?.('.cm-viewport, button, a')) return
  if (e.key === 'Enter' && !$('answer').hidden) $('next').click()
  else if (e.key === 'Enter' && !$('confirm').disabled) $('confirm').click()
})

function review(game, row, index) {
  const img = element('img', null, 'result-photo'); img.src = row.image; img.alt = row.name
  const panel = element('div', null, 'review-map')
  const label = row.positionKind === 'test' ? '・測試定位' : ''
  modal('第 ' + (index + 1) + ' 張・' + row.name, img,
    element('p', number(row.score) + ' 分・' + errorLabel(row) + (row.error == null ? '' : '（圖幅對角線）') + label, 'review-score'),
    panel, element('p', row.description))
  reviewMap = new CampusMap(panel, { label: '這一張的定位回顧' })
  reviewMap.setMap(game.map); reviewMap.resize()
  reviewMap.answerPin.dataset.tag = row.positionKind === 'test' ? '參考點' : '答案'
  reviewMap.reveal(row.guess, row.correct, row.positionKind === 'test' ? '練習參考點' : '正確位置', row.error == null ? '' : '差 ' + pct(row.error))
}
function rowList(game) {
  const list = element('div', null, 'results-grid')
  game.rows.forEach((r, i) => {
    const card = element('button', null, 'result-card')
    card.dataset.tier = r.error == null ? 'miss' : r.score >= 850 ? 'close' : r.score >= 400 ? 'mid' : 'far'
    const thumb = element('img'); thumb.src = r.image; thumb.alt = ''; thumb.loading = 'lazy'
    const text = element('span', null, 'result-text')
    text.append(element('strong', r.name), element('small', errorLabel(r) + (r.positionKind === 'test' ? '・測試定位' : '')))
    card.append(thumb, element('span', String(i + 1), 'result-no'), text, element('b', '+' + number(r.score), 'num'))
    card.setAttribute('aria-label', '第 ' + (i + 1) + ' 張 ' + r.name + '，' + r.score + ' 分，' + errorLabel(r) + '。看定位回顧')
    card.onclick = () => review(game, r, i)
    list.append(card)
  })
  return list
}
/** Picks the one result of this game worth talking about. */
function moments(game) {
  const pinned = game.rows.filter(r => r.error != null)
  const missed = game.rows.length - pinned.length
  if (!pinned.length) return { feature: null, missed }
  const best = pinned.reduce((a, b) => b.error < a.error ? b : a)
  const worst = pinned.reduce((a, b) => b.error > a.error ? b : a)
  // A wild miss is the story people repeat; otherwise celebrate the closest pin.
  const wild = worst !== best && (worst.error >= .25 || (worst.error >= .2 && best.score < 900))
  const feature = wild
    ? { kind: 'worst', row: worst, label: '這局最離譜', line: worst.name + '，差了 ' + pct(worst.error), quip: '欸，這裡你應該有經過吧？' }
    : { kind: 'best', row: best, label: '這局最準', line: best.name + (best.error < .0005 ? '，一釘命中' : '，只差 ' + pct(best.error)), quip: best.score >= 960 ? '這張你閉著眼睛都找得到。' : '這張你真的有在看。' }
  return { feature, best, worst, missed }
}
function renderMoment(game) {
  const box = $('moment'); box.replaceChildren()
  const m = moments(game)
  if (!m.feature) {
    box.append(element('p', '九張都沒放到圖釘。下次先點地圖，再慢慢想。', 'moment-empty'))
    return m
  }
  const { feature } = m
  box.dataset.kind = feature.kind
  const card = element('figure', null, 'moment-card')
  const img = element('img'); img.src = feature.row.image; img.alt = feature.row.name
  const cap = element('figcaption')
  cap.append(element('span', feature.label, 'moment-label'), element('strong', feature.line), element('span', feature.quip, 'moment-quip'))
  card.append(img, cap)
  const others = element('ul', null, 'moment-others')
  if (feature.kind === 'best' && m.worst !== m.best) others.append(element('li', '最遠：' + m.worst.name + '，差 ' + pct(m.worst.error)))
  if (feature.kind === 'worst') others.append(element('li', '最準：' + m.best.name + '，' + gapWords(m.best.error)))
  if (m.missed) others.append(element('li', '時間到沒放圖釘：' + m.missed + ' 張'))
  box.append(card)
  if (others.children.length) box.append(others)
  return m
}
function resultScreen() {
  show('finish')
  const title = titleFor(finishRecord.score)
  $('finish-title').textContent = title
  $('finish-flavor').textContent = FLAVOR[title] || ''
  $('new-record').textContent = recordMessage
  animateScore($('final-score'), finishRecord.score)
  renderMoment(finishRecord)
  $('share-state').textContent = ''
  $('rows').replaceChildren(rowList(finishRecord))
}
function shareText(game) {
  const m = moments(game)
  const lines = ['我在 YunTech Guessr 拿了 ' + number(game.score) + ' 分，稱號「' + titleFor(game.score) + '」。']
  if (m.best) lines.push('最準：' + m.best.name + '（' + gapWords(m.best.error) + '）')
  if (m.worst && m.worst !== m.best) lines.push('最離譜：' + m.worst.name + '（差 ' + pct(m.worst.error) + '）')
  lines.push('你每天經過的地方，猜得到嗎？')
  return lines.join('\n')
}
$('share').onclick = async () => {
  if (!finishRecord) return
  const text = shareText(finishRecord), url = location.href.split('#')[0]
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text, url }); return }
    await navigator.clipboard.writeText(text + '\n' + url)
    $('share-state').textContent = '已複製，貼到班群吧'
  } catch (e) {
    if (e?.name === 'AbortError') return
    const area = element('textarea', text + '\n' + url, 'share-text'); area.readOnly = true; area.rows = 6
    modal('複製這段貼給朋友', area); area.select()
  }
}
function history() {
  show('history'); const body = $('history-body'); body.replaceChildren()
  if (!records.games.length) {
    const empty = element('div', null, 'empty-state')
    const go = element('button', '去猜第一局', 'primary'); go.onclick = home
    empty.append(element('h2', '還沒有玩完的紀錄'), element('p', '猜完九張，這裡就會留下你每一根圖釘。'), go); body.append(empty); return
  }
  body.append(element('p', '最佳 ' + number(records.best) + ' 分・' + titleFor(records.best), 'history-best'))
  records.games.forEach(game => {
    const item = element('details', null, 'record-card')
    const head = element('summary', null, 'record-header')
    head.append(element('span', new Date(game.at).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })), element('strong', titleFor(game.score)), element('b', number(game.score) + ' 分', 'num'))
    item.append(head); item.addEventListener('toggle', () => { if (item.open && item.children.length === 1) item.append(rowList(game)) })
    body.append(item)
  })
}
$('open-help').onclick = () => {
  const scores = element('ul')
  titles.forEach(([min, title], i) => scores.append(element('li', number(min) + '–' + number(i === titles.length - 1 ? 9000 : titles[i + 1][0] - 1) + ' 分：' + title)))
  modal('怎麼玩',
    element('p', '一局九張照片，九個地方各出現一次。照片出來後倒數 30 秒：看照片找線索，在地圖上點一下放圖釘，按「就是這裡」。想改就再點別的地方。'),
    element('p', '時間到會直接用你最後放的圖釘；沒放就是 0 分。最後五秒時鐘會變紅跳動。'),
    element('p', '地圖可以拖曳、滾輪或雙指縮放。鍵盤可用方向鍵移動準星（Shift 微調）、Enter 放圖釘、0 看全圖。'),
    element('p', '距離用「整張地圖對角線」的百分比表示（這張地圖還沒做實地比例尺校準）。完全命中 1,000 分，越遠越少，差到 35% 就是 0 分。九張加起來最高 9,000 分，總分決定稱號：'),
    scores,
    element('p', '「時空膠囊」目前只有周邊參考位置，這張會標示「測試定位」。'))
}
$('credits').onclick = () => {
  if (!data) { modal('照片來源', element('p', '題庫還沒載入。')); return }
  const list = element('ul', null, 'credit-list')
  for (const site of data.locations) {
    const li = element('li')
    li.append(link(site.name, site.source), document.createTextNode('　' + site.photoCredit + (site.positionKind === 'test' ? '（測試定位）' : '')))
    list.append(li)
  }
  const full = element('a', '完整授權、修改內容與定位說明'); full.href = 'SOURCES.md'; full.target = '_blank'; full.rel = 'noopener'
  modal('照片來源', element('p', null).appendChild(link('底圖：' + data.map.attribution, data.map.source)).parentNode, list, full)
}
renderBest(); initialize()
