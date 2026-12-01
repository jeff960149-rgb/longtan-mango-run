import { drawScenery } from './scenery.js'

export const sites = [
  { id: 'lake', name: '雲夢湖', title: '泡泡裡的神鵝', hint: '水面冒泡，鵝頭會鑽進湖裡。對準泡泡，等白鵝浮起展翅再拍。' },
  { id: 'bell', name: '雲科精神鐘塔', title: '跟鐘聲對唱', hint: '看鵝喙邊的金色音符。最亮的一拍，牠會仰頭開口。' },
  { id: 'lawn', name: '青青大草原', title: '追風箏的鵝', hint: '牠先退一步，再朝風箏短衝。把鏡頭稍微移前，等彩帶飄到鵝喙。' },
  { id: 'fountain', name: '雲湧八方', title: '躍過飛泉', hint: '注意腳邊的水珠。神鵝跳到最高、兩翅張滿時按快門。' },
  { id: 'plaza', name: '龍潭藝文廣場', title: '廣場獨舞', hint: '看著牠踏出的舞步。兩隻腳一前一後、翅膀揚起就是亮相。' },
  { id: 'lotus', name: '雲哪裡荷花池', title: '蜻蜓點鵝', hint: '先讓取景框跟著鵝。等藍蜻蜓飛到牠的喙尖。' },
  { id: 'tower', name: '觀雲閣', title: '跟燕子比翼', hint: '兩隻燕子會在頭頂交會。拍下神鵝跟著展翅的瞬間。' },
  { id: 'garden', name: '扶輪園', title: '戴上一片秋天', hint: '神鵝追著金葉煞停。先停住鏡頭，等牠回頭、葉子碰到頭頂。' },
  { id: 'capsule', name: '時空膠囊', title: '寄一封給未來', hint: '等印著紅色封蠟的信封落到鵝喙，拍下牠接信的表情。' },
  { id: 'finale', name: '畢業大合照', title: '帽子飛起來了', hint: '同學先假裝拋帽。等鐘聲響、學士帽真的飛到最高時按下快門。' },
]

const cycles = [
  // Seconds per loop, first pose, lateral travel, path phase, ground height, lift, timing window.
  [4.80, 1.72, 103, .04, 280, 4, 1.24], [4.60, 1.44, 113, .48, 279, 6, 1.10],
  [4.50, 1.54, 140, -.62, 286, 13, 1.03], [4.20, 1.64, 112, .51, 288, 29, 1.04],
  [4.55, 1.42, 130, -.72, 284, 14, .99], [5.20, 1.79, 117, .61, 280, 5, 1.02],
  [4.45, 1.55, 130, -.55, 282, 12, .99], [5.00, 1.72, 124, .61, 284, 7, .98],
  [4.60, 1.63, 127, -.45, 282, 9, .96], [5.35, 1.90, 84, .19, 282, 6, 1.04],
]
const TAU = Math.PI * 2
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const smooth = (n) => { const v = clamp(n, 0, 1); return v * v * (3 - 2 * v) }
const siteNumber = (i) => Number.isInteger(i) ? clamp(i, 0, sites.length - 1) : 0
const aimValue = (x) => Number.isFinite(x) ? clamp(x, 0, 640) : 320
const sprint = [[0,-.84],[.19,-.47],[.34,-.60],[.53,.40],[.65,.79],[.77,.59],[1,-.84]]
const turn = [[0,-.77],[.14,-.52],[.35,.40],[.46,.65],[.56,.65],[.73,.24],[1,-.77]]

function track(keys, progress) {
  let i = 1
  while (i < keys.length - 1 && progress > keys[i][0]) i++
  const [start, from] = keys[i-1], [end, to] = keys[i]
  return from + (to - from) * smooth((progress - start) / (end - start))
}

function pose(index, seconds) {
  const [period, first, amplitude, offset, ground, lift, window] = cycles[index]
  const t = Number.isFinite(seconds) ? seconds : 0
  const cycle = (t - first) / period
  const delta = (cycle - Math.floor(cycle + .5)) * period
  const angle = delta / period * TAU
  const quality = 1 - smooth((Math.abs(delta) - .068) / (window - .068))
  const progress = delta / period + .5
  const direction = index === 1 || index === 4 || index === 6 || index === 8 ? -1 : 1
  let path = direction * (.80 * Math.sin(angle + offset) + .20 * Math.sin(2 * angle + offset))
  let dir = direction * (.80 * Math.cos(angle + offset) + .40 * Math.cos(2 * angle + offset)) < 0 ? -1 : 1
  let dive = 0, fake = 0
  if (index === 0) {
    const dock = smooth((delta + 1.56) / .54) * (1 - smooth((delta - .18) / .60))
    path += (.08 - path) * dock
    dive = smooth((delta + 1.48) / .36) * (1 - smooth((delta + .75) / .37))
    if (dock > .3) dir = 1
  } else if (index === 2) {
    path = track(sprint, progress)
    dir = progress < .19 || (progress > .34 && progress < .65) ? 1 : -1
  } else if (index === 7) {
    path = track(turn, progress)
    dir = progress < .475 ? 1 : -1
  } else if (index === 9) {
    fake = 1 - smooth(Math.abs(delta + 1.18) / .37)
  }
  const wet = index === 0 || index === 5
  const step = Math.sin(angle * (wet ? 3 : index === 2 ? 8 : 5) + .4)
  return {
    x: 320 + amplitude * path, y: ground - lift * quality + (wet ? 1.5 : 2.1) * step + dive * 4 + fake * 2,
    quality, delta, angle, ground, wet, step, dir, dive, fake,
    stage: quality > .88 ? 3 : quality > .53 ? 2 : quality > .20 || fake > .50 ? 1 : 0,
  }
}

export function sample(siteIndex, timeSeconds) {
  const { x, y, quality } = pose(siteNumber(siteIndex), timeSeconds)
  return { x, y, quality }
}

export function cue(siteIndex, timeSeconds) {
  const a = pose(siteNumber(siteIndex), timeSeconds)
  if (a.quality >= .90) return 2
  return a.delta < 0 && a.quality >= .22 ? 1 : 0
}

export function scoreShot(siteIndex, t, aimX) {
  const index = siteNumber(siteIndex), target = pose(index, t)
  const dx = aimValue(aimX) - target.x, distance = Math.abs(dx)
  const alignment = 1 - smooth((distance - 3) / (104 - 2.1 * index))
  const raw = Math.round(100 * alignment * (.27 + .73 * target.quality))
  const score = target.quality < .90 || distance > 22 ? Math.min(88,raw) : raw
  const medal = score >= 89 ? 'gold' : score >= 65 ? 'silver' : score >= 37 ? 'bronze' : 'miss'
  let tip
  if (medal === 'gold') tip = index === 9 ? '帽子、笑容與神鵝的翅尖，都趕上了這一拍！' : '動作和構圖都抓到了，這張值得放大！'
  else if (distance > 22) tip = dx > 0 ? '把取景框往左移一點，讓神鵝留在四個框角之間。' : '把取景框往右移一點，讓神鵝留在四個框角之間。'
  else if (target.delta < 0) tip = '對準了！這張早了一點，等牠把動作做滿再拍。'
  else tip = '對準了！動作已經收回，下次在亮起的第一拍按快門。'
  return { score, medal, tip }
}

const plumage = {
  outline: '#3d5456', shade: '#a6c1ba', lightShade: '#d3ded0', cream: '#f6efd4',
  white: '#fffbe4', beak: '#f5a04e', beakLight: '#ffca6b', mouth: '#8b5142',
  eye: '#233b40', ribbon: '#c9664c', ribbonLight: '#f48b59', foot: '#d98142',
}
const sprites = new Map()

function canvasFor(ctx, w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h)
  const c = (ctx.canvas.ownerDocument || document).createElement('canvas')
  c.width = w; c.height = h
  return c
}

// Rasterize small silhouettes one row at a time so diagonals and feather tips keep crisp square pixels.
function shape(g, color, points) {
  const ys = points.map(p => p[1])
  g.fillStyle = color
  for (let row = Math.floor(Math.min(...ys)), end = Math.ceil(Math.max(...ys)); row < end; row++) {
    const y = row + .5, hits = []
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i], b = points[j]
      if ((a[1] > y) !== (b[1] > y)) hits.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]))
    }
    hits.sort((a, b) => a - b)
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const x = Math.ceil(hits[i] - .5), end = Math.ceil(hits[i + 1] - .5)
      if (end > x) g.fillRect(x, row, end - x, 1)
    }
  }
}

function box(g, color, x, y, w, h) {
  g.fillStyle = color
  g.fillRect(Math.round(x), Math.round(y), w, h)
}

function pixelLine(g, color, x0, y0, x1, y1, width = 1) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
  g.fillStyle = color
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    g.fillRect(Math.round(x0 + (x1 - x0) * f), Math.round(y0 + (y1 - y0) * f), width, width)
  }
}

function gooseSprite(ctx, stage, stride, index) {
  const wet = index === 0 || index === 5, singing = index === 1 || index === 4
  const key = [stage, stride, index].join('/')
  if (sprites.has(key)) return sprites.get(key)
  const art = canvasFor(ctx, 56, 50), g = art.getContext('2d'), c = plumage
  const form = (color, points) => shape(g, color, points)
  const rect = (color, x, y, w, h) => box(g, color, x, y, w, h)
  if (!wet) {
    for (const [base, sign, near] of [[17, -1, false], [25, 1, true]]) {
      const step = stage === 3 ? sign * (index === 2 || index === 4 ? 6 : 3) : (stride ? 1 : -1) * sign * 2
      const bottom = 42 + (stage === 3 && !near ? -2 : 0) - (index === 3 && stage >= 2 ? 3 : 0)
      const foot = base + step
      pixelLine(g, c.mouth, base, 35, foot, bottom, 2)
      form(near ? c.mouth : '#a86b45', [[foot-2,bottom],[foot+1,bottom-1],[foot+5,bottom],[foot+7,bottom],[foot+7,bottom+2],[foot-2,bottom+2]])
      rect(near ? c.beak : c.foot, foot-1, bottom, 7, 1)
    }
  }
  if (stage >= 2 && index !== 5 && index !== 8) {
    const raise = stage === 3 ? 0 : 4
    g.save(); g.translate(0, raise)
    form(c.outline, [[24,27],[24,20],[26,14],[28,7],[30,5],[31,12],[34,8],[34,16],[37,13],[36,20],[31,26]])
    form(c.shade, [[25,25],[27,16],[29,8],[30,15],[33,11],[32,18],[35,16],[34,21],[29,26]])
    g.restore()
  }
  form(c.outline, [[2,22],[8,25],[13,25],[16,23],[24,22],[30,23],[34,20],[37,21],[39,25],[39,30],[35,35],[29,38],[21,39],[13,38],[8,35],[5,32],[2,28],[6,28]])
  form(c.shade, [[4,24],[12,27],[17,25],[29,24],[34,22],[37,24],[37,30],[33,34],[28,37],[18,38],[12,36],[7,32],[4,29],[9,30]])
  form(c.cream, [[5,24],[11,26],[17,24],[23,23],[31,24],[34,21],[37,23],[37,28],[33,32],[28,35],[19,36],[13,34],[9,31],[7,27]])
  form(c.white, [[6,24],[13,26],[20,24],[28,24],[31,25],[29,27],[18,27],[11,29]])
  // The raised neck and wide, flat bill distinguish the campus goose from a duckling.
  const hy = stage >= 2 ? (singing ? -3 : -2) : stage === 1 ? 0 : 2
  const hx = stage >= 2 && (index === 5 || index === 8) ? 2 : stage === 0 && wet ? 1 : 0
  form(c.outline, [[28,28],[29,25],[31,23],[31,19],[30+hx,15+hy],[30+hx,10+hy],[34+hx,7+hy],[40+hx,7+hy],[43+hx,10+hy],[44+hx,14+hy],[42+hx,17+hy],[37+hx,18+hy],[36,21],[38,25],[39,29],[36,33],[32,33]])
  form(c.lightShade, [[29,28],[32,23],[32,19],[31+hx,15+hy],[32+hx,10+hy],[35+hx,8+hy],[40+hx,8+hy],[43+hx,11+hy],[43+hx,15+hy],[40+hx,17+hy],[36+hx,17+hy],[35,21],[37,26],[38,29],[35,32],[31,33]])
  form(c.white, [[32,28],[34,24],[33,19],[32+hx,14+hy],[33+hx,10+hy],[36+hx,8+hy],[40+hx,8+hy],[42+hx,11+hy],[43+hx,14+hy],[40+hx,16+hy],[36+hx,16+hy],[34,21],[36,26],[37,29],[34,32],[31,32]])
  const faceX = 40 + hx, eyeY = 11 + hy
  if (singing && stage >= 2) {
    rect(c.eye, faceX-1, eyeY, 3, 1); rect(c.eye, faceX-2, eyeY+1, 1, 1)
  } else {
    rect(c.eye, faceX-1, eyeY, 3, 3); rect(c.white, faceX-1, eyeY, 1, 1)
  }
  rect('#e7b695', faceX-4, eyeY+4, 3, 1)
  const billY = 13 + hy
  const open = singing && stage >= 2
  form(c.mouth, [[42+hx,billY],[45+hx,billY-1],[47+hx,billY],[51+hx,billY+1],[51+hx,billY+3],[48+hx,billY+4],[43+hx,billY+4]])
  form(c.beak, [[43+hx,billY],[46+hx,billY],[50+hx,billY+1],[50+hx,billY+2],[47+hx,billY+3],[43+hx,billY+3]])
  rect(c.beakLight, 45+hx, billY, 3, 1); rect(c.mouth, 45+hx, billY+1, 1, 1)
  if (open) {
    form(c.mouth, [[43+hx,billY+3],[48+hx,billY+3],[48+hx,billY+6],[45+hx,billY+6],[42+hx,billY+4]])
    rect(c.beak, 45+hx, billY+5, 4, 1)
  }
  form(c.ribbon, [[31,20],[36,19],[37,21],[33,22],[31,26],[28,26],[31,22]])
  rect(c.ribbonLight, 32, 20, 4, 1)
  if (stage <= 1 || index === 5) {
    const a = stage === 1 ? -2 : 0
    form(c.shade, [[8,27+a],[15,28+a],[20,26],[26,25],[29,27],[27,31],[22,34],[18,34],[13,32],[10,30]])
    form(c.lightShade, [[9,27+a],[16,29+a],[22,26],[27,26],[28,28],[25,31],[20,32],[16,31]])
    form(c.white, [[10,27+a],[16,28+a],[22,26],[26,26],[26,28],[22,29],[16,30]])
    rect(c.shade, 15, 31, 4, 1); rect(c.shade, 20, 31, 3, 1)
  } else if (index === 8) {
    form(c.outline, [[11,28],[17,28],[23,27],[30,24],[36,20],[38,20],[37,23],[36,25],[39,23],[39,26],[35,30],[28,33],[21,34],[15,32]])
    form(c.lightShade, [[13,29],[21,29],[28,25],[36,22],[34,26],[37,25],[36,28],[29,32],[22,33],[17,31]])
    form(c.white, [[13,28],[21,28],[28,25],[36,22],[33,27],[28,30],[21,31]])
  } else if (index === 2 || index === 4) {
    form(c.outline, [[27,26],[21,24],[13,22],[5,19],[2,16],[1,17],[3,22],[7,25],[2,23],[1,25],[6,29],[14,32],[21,33],[27,30]])
    form(c.lightShade, [[26,26],[20,25],[12,23],[4,20],[7,24],[12,27],[4,25],[8,29],[15,31],[21,32],[26,29]])
    form(c.white, [[25,26],[19,25],[12,23],[5,20],[10,25],[17,28],[22,29]])
  } else {
    const folded = stage === 2 ? 5 : 0
    const wing = points => points.map(([x,y]) => [x, y < 24 ? y + folded : y])
    form(c.outline, wing([[27,26],[23,23],[18,18],[13,9],[11,3],[9,3],[9,10],[11,14],[6,9],[4,9],[5,15],[8,20],[4,17],[2,17],[4,23],[8,28],[15,32],[22,33],[27,30]]))
    form(c.lightShade, wing([[26,26],[22,23],[17,18],[12,9],[10,5],[10,10],[13,17],[6,11],[6,15],[11,23],[5,19],[5,22],[10,28],[16,31],[22,32],[26,29]]))
    form(c.white, wing([[25,26],[21,23],[16,18],[11,7],[12,13],[15,20],[7,12],[8,17],[13,24],[7,20],[10,25],[16,29],[21,30],[24,29]]))
    pixelLine(g,c.shade,15,21+folded,20,26); pixelLine(g,c.shade,11,24+Math.floor(folded/2),16,28)
  }
  if (index === 9) {
    const hatY = 6 + hy
    form('#2c414b', [[29,hatY],[36,hatY-4],[43,hatY-4],[49,hatY],[40,hatY+3],[35,hatY+3]])
    form('#466170', [[30,hatY],[37,hatY-3],[43,hatY-3],[47,hatY],[39,hatY+2]])
    rect('#eabd66',45,hatY+1,1,4); rect('#f6ce73',44,hatY+5,3,2)
    form('#398174', [[30,23],[33,22],[35,25],[32,29],[30,28],[33,25]])
  }
  sprites.set(key, art)
  return art
}

function drawGoose(ctx, a, index) {
  const sprite = gooseSprite(ctx, a.stage, a.step > 0, index)
  ctx.save()
  if (a.wet) {
    ctx.beginPath(); ctx.rect(a.x-73, a.y-95, 146, a.ground + 25 - a.y + 95); ctx.clip()
  }
  ctx.translate(Math.round(a.x), Math.round(a.y + 32 * a.dive)); ctx.scale(a.dir, 1)
  if (a.dive > 0) ctx.rotate(a.dive * .99)
  ctx.drawImage(sprite, -54, -50, 112, 100)
  ctx.restore()
}

function reflection(g, a, index) {
  const y = a.ground + 25, scale = .71
  g.save()
  g.globalAlpha *= .33
  g.beginPath()
  for (let row=1;row<58;row+=8) g.rect(a.x-75,y+row,150,7)
  g.clip()
  g.translate(Math.sin(a.angle*3)*1.5,y*(1+scale)); g.scale(1,-scale)
  drawGoose(g,a,index)
  g.restore()
}

function bubbles(g,a) {
  const early = smooth((a.delta + 1.68) / .34) * (1 - smooth((a.delta + .38) / .36))
  if (early <= 0) return
  g.save(); g.globalAlpha *= early
  for (let i=0;i<6;i++) {
    const phase = (a.angle / TAU * 4 + i*.18 + 8) % 1
    const x = 354 + Math.sin(i*2.4)*14 + Math.sin(phase*TAU+i)*3
    const y = a.ground + 21 - phase*(19 + (i%3)*5)
    const s = i%3 + 2
    box(g,'#e1f0df',x-s+1,y-s,s*2-2,1); box(g,'#c7e4dc',x-s,y-s+1,1,s*2-2)
    box(g,'#82b7be',x+s-1,y-s+1,1,s*2-2); box(g,'#a1ced0',x-s+1,y+s-1,s*2-2,1)
    box(g,'#fff9dd',x-s+1,y-s+1,2,1)
  }
  g.restore()
}

function sparkle(g, x, y, size, color) {
  box(g, color, x-size, y, size*2+1, 1)
  box(g, color, x, y-size, 1, size*2+1)
  if (size > 3) box(g, color, x-1, y-1, 3, 3)
}

function ripples(g, a, frontLayer) {
  const level = a.ground + 24 + Math.sin(a.angle * 2) * 1.3
  for (let i = 0; i < 2; i++) {
    const wave = (a.angle / TAU * 2 + i * .5 + 4) % 1
    const width = 27 + 24 * wave + 7 * a.quality
    const y = level + i * 4 + wave * 2
    const color = i || frontLayer ? '#c9e5d7' : '#6ba6ad'
    if (frontLayer) {
      box(g, color, a.x + 3 - width * .60, y + 3, Math.round(width * .49), 2)
      box(g, color, a.x + 6, y + 3, Math.round(width * .37), 2)
    } else {
      box(g, color, a.x - width, y - 1, 12, 2)
      box(g, color, a.x + width - 8, y - 1, 13, 2)
    }
  }
}

function shadow(g, a) {
  const x = a.x, y = a.ground + 37, w = Math.round(30 - a.quality * 4)
  g.save(); g.globalAlpha = .30
  box(g, '#4e6960', x - w, y - 2, w*2, 5)
  box(g, '#4e6960', x - w + 6, y - 4, w*2-12, 2)
  box(g, '#4e6960', x - w + 7, y + 3, w*2-14, 2)
  g.restore()
}

function littleNote(g, x, y, scale, color) {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(scale,scale)
  box(g,color,-3,0,4,2); box(g,color,-4,1,3,2); box(g,color,0,-6,1,8)
  box(g,color,1,-6,3,1); box(g,color,3,-5,1,2)
  g.restore()
}

function leaf(g, x, y, flip) {
  g.save(); g.translate(Math.round(x),Math.round(y)); g.scale(flip,1)
  shape(g, '#ad6b35', [[-6,-1],[-4,-4],[1,-5],[6,-4],[4,0],[0,4],[-4,4]])
  shape(g, '#e2a745', [[-5,-1],[-3,-3],[1,-4],[4,-4],[2,0],[-1,2],[-4,3]])
  pixelLine(g,'#f4ce76',-3,2,3,-3); pixelLine(g,'#865936',-6,4,-3,2)
  g.restore()
}

function graduate(g, x, y, palette, arm, tall) {
  const [hair, skin, stole] = palette
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(2,tall ? 2.12 : 2)
  const rect = (c,x,y,w,h) => box(g,c,x,y,w,h)
  const robe = '#384c5d', rim = '#2c414e'
  rect(rim,-5,9,4,7); rect(rim,1,9,4,7)
  rect('#513f3b',-6,15,5,2); rect('#513f3b',1,15,6,2)
  shape(g,rim,[[-5,-7],[5,-7],[8,1],[6,10],[-7,10],[-8,0]])
  shape(g,robe,[[-4,-6],[4,-6],[6,1],[5,9],[-5,9],[-6,0]])
  shape(g,stole,[[-4,-6],[-2,-7],[0,-2],[3,-7],[4,-6],[2,0],[3,6],[1,5],[0,0],[-2,4],[-3,3],[-2,-1]])
  rect(skin,-2,-9,4,3)
  rect(hair,-5,-17,10,8); rect(skin,-4,-15,8,7); rect(skin,-3,-9,6,2)
  rect(hair,-4,-16,8,2); rect(hair,-4,-14,2,2)
  rect(rim,-2,-13,1,1); rect(rim,2,-13,1,1); rect('#a56d55',0,-10,2,1)
  shape(g, '#263f49', [[-8,-17],[-1,-21],[3,-21],[8,-18],[1,-15],[-2,-15]])
  rect('#517181',-3,-20,6,1); pixelLine(g,'#e8b951',5,-18,6,-14); rect('#f0c46b',5,-14,3,2)
  const handY = -5 - Math.round(10 * arm)
  pixelLine(g,robe,4,-4,8,-1,4); pixelLine(g,robe,8,-1,11,handY+3,3)
  rect(skin,10,handY,3,4)
  pixelLine(g,robe,-6,-4,-9,1,3); pixelLine(g,stole,-9,0,-10,-4,2)
  rect('#ebddad',-12,-7,5,4); rect('#c57556',-10,-7,1,4)
  g.restore()
}

const alumni = [
  ['#413c37','#d69d76','#c4915c'], ['#51443d','#e9b991','#74a7a0'],
  ['#383e46','#bd8c69','#ce805e'], ['#615044','#e7ba95','#dab762'],
]

function graduationGroup(g, a) {
  const offsets = [-109,-62,66,110]
  offsets.forEach((offset, i) => {
    const wave = Math.min(1, a.quality*1.12 + a.fake * (i === 2 ? .58 : .22))
    graduate(g,a.x + offset, a.ground - 8 - (i % 2)*6 - a.quality*3,alumni[i],wave,i % 2 === 0)
  })
  const y = a.ground - 33 - 88*a.quality - 9*a.fake, x = a.x + 84 - 37*a.quality - 4*a.fake
  shape(g,'#e9d69f',[[x-18,y],[x-1,y-9],[x+16,y-3],[x+3,y+7],[x-6,y+6]])
  shape(g,'#304a55',[[x-15,y],[x-1,y-7],[x+14,y-2],[x+2,y+5],[x-4,y+4]])
  shape(g,'#527380',[[x-12,y],[x,y-5],[x+11,y-2],[x+1,y+2]])
  pixelLine(g,'#dfb25c',x+9,y-2,x+13,y+6,2); box(g,'#f0bd5e',x+12,y+6,4,4)
  if (a.quality>.45) {
    pixelLine(g,'#e6bd73',x+3,y+9,x+5,y+15,2)
    pixelLine(g,'#fbdf95',x+9,y+13,x+11,y+17)
  }
}

function airborneCue(g, index, a) {
  const q = a.quality, sin = Math.sin(a.angle), d = a.dir, x = a.x, y = a.y
  const bx = x + 45*d, by = y - (a.stage >= 2 ? 26 : 19)
  if (index === 0 || index === 3) {
    if (index === 0) bubbles(g,a)
    if (index === 0 && q < .19) return
    const rise = index === 3 ? 32 : 22
    for (let i=0;i<5;i++) {
      const sign = i % 2 ? -1 : 1, move = (i+1)*.54 + a.angle*1.8
      const dx = sign*(22+i*5+q*8), dy = 12-i*3.4-q*rise+Math.sin(move)*3
      box(g, '#6baab4', x+dx,y+dy,3,5); box(g, '#e9f3dc',x+dx,y+dy-1,2,3)
    }
  } else if (index === 1 || index === 4) {
    for (let i=0;i<3;i++) {
      const travel = (a.angle / TAU * 2 + i / 3 + 4) % 1
      if (i && q < .15) continue
      const nx = bx + d*(10+travel*21+i*3)
      const ny = by - 7 - travel*24 - i*4
      littleNote(g,nx,ny,i===1?1:1.5, i===1?'#4b8782':'#b76c48')
      if (q > .82) box(g,'#f8d36b',nx-3,ny+1,4,1)
    }
  } else if (index === 2) {
    const kx=bx + d*(19+25*(1-q)), ky=by - 45 - (1-q)*15 + Math.sin(a.angle*2)*3
    const endX=bx+d*(3+21*(1-q)), endY=by-4-9*(1-q)
    pixelLine(g,'#7d8b78',kx,ky+14,kx+d*4,ky+22)
    pixelLine(g,'#7d8b78',kx+d*4,ky+22,endX,endY)
    for (let i=1;i<=2;i++) {
      const fx=kx+(endX-kx)*(i/3), fy=ky+14+(endY-ky-14)*(i/3)
      box(g,i===1?'#d87d58':'#5d9792',fx-3,fy,6,3)
    }
    shape(g,'#886b4a', [[kx,ky-13],[kx+12,ky-1],[kx,ky+15],[kx-12,ky-1]])
    shape(g,'#e8a347', [[kx,ky-11],[kx+10,ky-1],[kx,ky+12]])
    shape(g,'#e78260', [[kx,ky-11],[kx-10,ky-1],[kx,ky+12]])
    pixelLine(g,'#f5d28a',kx-9,ky-1,kx+8,ky-1)
  } else if (index === 5) {
    const ox = bx + d*(6+35*(1-q)), oy = by - 2 - (1-q)*18 + Math.sin(a.angle*4)*2
    const wings = Math.sin(a.angle*18) > 0 ? 4 : 6
    pixelLine(g,'#b2dcd3',ox-3,oy,ox-10,oy-wings,3); pixelLine(g,'#bde4db',ox+2,oy,ox+9,oy-wings,2)
    pixelLine(g,'#87c6c7',ox-3,oy,ox-9,oy+wings,2); pixelLine(g,'#a5d1cd',ox+2,oy,ox+7,oy+wings,2)
    box(g,'#365f73',ox-7,oy,15,2); box(g,'#5c9ab1',ox+4*d,oy-1,4,4)
  } else if (index === 6) {
    for (const sign of [-1,1]) {
      const ox=x+sign*(14+53*(1-q)), oy=y-57-sign*3-10*(1-q)+Math.sin(a.angle*3)*3
      pixelLine(g,'#486b78',ox-8,oy-4,ox,oy+2,2)
      pixelLine(g,'#476475',ox,oy+2,ox+8,oy-(a.step>0?5:2),2)
      box(g,'#718f93',ox-6,oy-3,3,1)
    }
  } else if (index === 7 || index === 9) {
    if (index === 7) {
      const ox=x + 28 - 55*smooth((a.delta+.57)/.65) + 9*sin, oy=y-43-(1-q)*29
      leaf(g,ox,oy, sin>0?1:-1)
      leaf(g,x-d*(30+10*sin),y-34-q*10,d)
    } else {
      for (let i=0;i<Math.floor(q*11);i++) {
        const f=(i/11+a.angle/TAU+2)%1, ox=x-122+i*24+Math.sin(i+a.angle*2)*7
        const oy=y-91+f*45-q*9
        const color=['#e6ae52','#ce7866','#659e9b'][i%3]
        box(g,color,ox,oy,i%2?3:5,i%2?5:2)
      }
      if (q>.19) littleNote(g,x-39,y-52-q*9,q>.8?2:1,'#bd8552')
      leaf(g,x+73,y-53-q*12,d)
    }
  } else if (index === 8) {
    const ox=bx+d*(9+39*(1-q)), oy=by+2-(1-q)*33+Math.sin(a.angle*3)*2
    g.save(); g.translate(Math.round(ox),Math.round(oy))
    g.rotate(Math.round((.10+sin*.26)*12)/12)
    box(g,'#9b7d58',-9,-6,18,12); box(g,'#f4e0ae',-8,-5,16,10)
    pixelLine(g,'#b69d74',-7,-4,0,1); pixelLine(g,'#b69d74',0,1,7,-4)
    box(g,'#c37154',-2,-1,4,3); g.restore()
  }
}

function finder(g, a, focusX) {
  const aligned = Math.abs(focusX - a.x) < 21
  const ready = a.quality >= .90 && aligned
  const near = a.quality >= .48 && aligned
  const color = ready ? '#ffd66e' : near ? '#b9e8c2' : '#f8f6e6'
  const width = ready ? 104 : 112, height = ready ? 82 : 88
  const x = Math.round(focusX), y = Math.round(a.y), w = width/2, h = height/2
  for (const dx of [-1,1]) for (const dy of [-1,1]) {
    const px=x+dx*w, py=y+dy*h
    const armX=dx<0?px:px-12, armY=dy<0?py:py-10
    box(g,'#39585a',armX-1,py-1,15,4); box(g,'#39585a',px-1,armY-1,4,13)
    box(g,color,armX,py,13,2); box(g,color,px,armY,2,11)
  }
  box(g,'#3d5957',x-5,y,3,2); box(g,'#3d5957',x+3,y,3,2)
  box(g,color,x-5,y-1,3,1); box(g,color,x+3,y-1,3,1)
  if (ready) {
    box(g,'#6e633b',x-3,y-h-6,7,4)
    box(g,color,x-2,y-h-6,5,2); box(g,color,x-1,y-h-4,3,2)
  }
}

export function paint(ctx, siteIndex, t, aimX, { guides = true } = {}) {
  const index = siteNumber(siteIndex), a = pose(index, t), focusX = aimValue(aimX)
  const zoom = 1.18
  ctx.save()
  ctx.beginPath(); ctx.rect(0,0,640,400); ctx.clip()
  ctx.clearRect(0,0,640,400)
  ctx.imageSmoothingEnabled = false
  ctx.save()
  // Zoom around the focus point: pointer coordinates equal finder coordinates, and both views have the same crop.
  ctx.translate(focusX, a.y); ctx.scale(zoom,zoom); ctx.translate(-focusX,-a.y)
  drawScenery(ctx, sites[index].id, Number.isFinite(t) ? t : 0)
  if (a.wet) { reflection(ctx,a,index); ripples(ctx,a,false) }
  else shadow(ctx,a)
  if (index === 9) graduationGroup(ctx,a)
  drawGoose(ctx,a,index)
  if (a.wet) ripples(ctx,a,true)
  airborneCue(ctx,index,a)
  if (a.quality > .84) {
    const s = a.quality > .96 ? 4 : 2
    sparkle(ctx,a.x - 41*a.dir,a.y-38,s,'#fce394')
    sparkle(ctx,a.x + 45*a.dir,a.y-43,Math.max(1,s-1),'#fff2b7')
  }
  ctx.restore()
  if (guides) finder(ctx,a,focusX)
  ctx.restore()
}
