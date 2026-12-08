import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile, access} from 'node:fs/promises'
import {ROUND_MS, advance, beginRound, finishRound, localAssetPath, makeRun, scoreGuess, shuffle, titleFor, totalScore, validateManifest} from '../js/core.js'
import {addRecord, readRecords, snapshot} from '../js/records.js'

const root = new URL('../', import.meta.url)
const data = JSON.parse(await readFile(new URL('data/locations.json', root), 'utf8'))
const map = {width:400, height:300}
const origin = {x:0, y:0}
function play(perfect = true) {
  const game = makeRun(data, () => .25)
  for (let i = 0; i < 9; i++) {
    const start = i * 40000
    assert.equal(beginRound(game,start),true)
    if (perfect) {
      const {x,y} = data.locations.find(s => s.id === game.order[i])
      game.guess = {x,y}
    }
    const answered = perfect ? finishRound(game,data,start + 1000) : finishRound(game,data,start + ROUND_MS,'timeout')
    assert.ok(answered)
    assert.equal(finishRound(game,data,start + ROUND_MS),null)
    assert.equal(advance(game),true)
  }
  assert.equal(game.phase,'complete')
  assert.equal(advance(game),false)
  return game
}

test('正式題庫包含九個獨立景點，所有照片、地圖與參考資料齊全', async () => {
  assert.deepEqual(validateManifest(data),[])
  assert.equal(new Set(data.locations.map(s => s.image)).size,9)
  for (const path of [data.map.src,...data.locations.map(s => s.image)]) await access(new URL(path,root))
})
test('洗牌保留全部元素、可產生不同順序，也保留原始題庫', () => {
  const input = data.locations.map(s => s.id), before = [...input]
  assert.deepEqual(shuffle(input,() => 0).sort(),[...before].sort())
  assert.notDeepEqual(makeRun(data,() => 0).order,makeRun(data,() => .99).order)
  assert.deepEqual(input,before)
})
test('首頁出題的照片會排在第一關，其餘八景仍各出現一次', () => {
  for (const id of data.locations.map(s => s.id)) {
    const order = makeRun(data, Math.random, id).order
    assert.equal(order[0], id)
    assert.equal(new Set(order).size, 9)
  }
  assert.equal(makeRun(data, Math.random, 'missing').order.length, 9)
})
test('矩形圖依原始圖幅寬高計算對角線比例，縮放視窗不影響得分', () => {
  assert.deepEqual(scoreGuess(origin,origin,map),{error:0,score:1000})
  assert.deepEqual(scoreGuess(origin,{x:1,y:1},map),{error:1,score:0})
  assert.deepEqual(scoreGuess(origin,{x:.125,y:0},map),{error:.1,score:714})
  assert.deepEqual(scoreGuess(origin,{x:.125,y:0},{width:800,height:600}),{error:.1,score:714})
  assert.equal(scoreGuess(origin,{x:.4375,y:0},map).score,0)
  assert.deepEqual(scoreGuess(null,origin,map),{error:null,score:0})
})
test('每關從資料載入後開始倒數，不能預先作答、重啟或重複提交', () => {
  const r = makeRun(data)
  assert.equal(finishRound(r,data,1),null)
  assert.equal(beginRound(r,1000),true); assert.equal(beginRound(r,9000),false)
  assert.equal(r.deadline,31000)
  assert.equal(finishRound(r,data,9000),null)
  assert.equal(finishRound(r,data,30999,'timeout'),null)
  r.guess={x:.25,y:.4}
  const row = finishRound(r,data,30999,'confirm')
  assert.deepEqual(row.guess,r.guess); assert.equal(row.reason,'confirm')
  assert.equal(finishRound(r,data,31000),null)
  assert.equal(advance(r),true); assert.equal(r.guess,null); assert.equal(r.phase,'loading')
})
test('在期限當下或背景分頁逾時都採最後圖釘，沒有圖釘時為零分', () => {
  for (const timestamp of [ROUND_MS, ROUND_MS + 80000]) {
    const r = makeRun(data); beginRound(r,0); r.guess = {...origin}
    const row = finishRound(r,data,timestamp,'confirm')
    assert.equal(row.reason,'timeout'); assert.deepEqual(row.guess,origin)
  }
  const r = makeRun(data); beginRound(r,0)
  assert.deepEqual(finishRound(r,data,ROUND_MS,'timeout'),{id:r.order[0],reason:'timeout',error:null,score:0,guess:null})
})
test('九題每題只結算一次，總分邊界與稱號完全對應', () => {
  assert.equal(totalScore(play().rows),9000); assert.equal(totalScore(play(false).rows),0)
  const ranges = [[0,1999,'迷路新生'],[2000,3999,'普通雲科人'],[4000,5999,'資深雲科人'],[6000,7999,'雲科活地圖'],[8000,9000,'龍潭路土地公']]
  for (const [low,high,title] of ranges) { assert.equal(titleFor(low),title); assert.equal(titleFor(high),title) }
})
test('編輯後的資料不能引用外部資產、重複景點或無來源的參考位置', () => {
  for (const path of ['https://example.com/a.jpg','assets/../other','assets/%2e%2e/o','assets/file?other','assets/dir%2f..%2fx']) assert.equal(localAssetPath(path),false)
  assert.equal(localAssetPath('assets/photos/雲夢湖.webp'),true)
  const changed = structuredClone(data)
  Object.assign(changed.locations[0],{id:changed.locations[1].id,x:1.01,positionSource:''})
  assert.ok(validateManifest(changed).length >= 3)
  changed.locations.pop(); assert.ok(validateManifest(changed).some(s => s.includes('九筆')))
})
test('紀錄會持久保存最佳分數與最近十五局；瀏覽器禁止儲存仍可完賽', () => {
  let value = null
  const storage = {getItem:() => value,setItem:(key,v) => {value=v}}
  const best = snapshot(play(),data,1), zero = snapshot(play(false),data,2)
  let state = readRecords(storage); assert.equal(state.best,-1)
  let result = addRecord(state,best,storage); assert.equal(result.saved,true); assert.equal(result.records.best,9000)
  for (let i=0;i<17;i++) state = addRecord(readRecords(storage),{...zero,at:10+i},storage).records
  assert.equal(state.games.length,15); assert.ok(state.games.every(g => g.score === 0))
  assert.equal(readRecords(storage).best,9000)
  assert.equal(addRecord(state,zero,null).saved,false)
  value='{broken'; assert.deepEqual(readRecords(storage),{best:-1,games:[]})
})

