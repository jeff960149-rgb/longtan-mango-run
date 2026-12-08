import { localAssetPath, totalScore, validPoint } from './core.js'

const KEY = 'yuntech-guessr.records.v1'
const LIMIT = 15
const validScore = n => Number.isInteger(n) && n >= 0 && n <= 9000

export function readRecords(storage) {
  try {
    const saved = JSON.parse(storage.getItem(KEY))
    const records = Array.isArray(saved?.games) ? saved.games.filter(validGame).slice(0, LIMIT) : []
    return { best: Math.max(validScore(saved?.best) ? saved.best : -1, ...records.map(r => r.score)), games: records }
  } catch {
    return { best: -1, games: [] }
  }
}
function validGame(game) {
  return game && validScore(game.score) && Number.isFinite(game.at) && localAssetPath(game.map?.src)
    && [game.map.width, game.map.height].every(n => Number.isFinite(n) && n > 0)
    && Array.isArray(game.rows) && game.rows.length === 9 && game.rows.every(r =>
      r && typeof r.name === 'string' && localAssetPath(r.image) && validPoint(r.correct)
      && (r.guess === null || validPoint(r.guess)) && Number.isInteger(r.score) && r.score >= 0 && r.score <= 1000
      && (r.error === null || Number.isFinite(r.error) && r.error >= 0 && r.error <= 1))
    && totalScore(game.rows) === game.score
}
export function snapshot(run, data, at = Date.now()) {
  return { at, score: totalScore(run.rows), map: { ...data.map }, rows: run.rows.map(result => {
    const site = data.locations.find(l => l.id === result.id)
    return { ...result, correct: {x:site.x, y:site.y}, name: site.name, description:site.description,
      image:site.image, photoKind:site.photoKind, positionKind:site.positionKind }
  }) }
}
export function addRecord(records, game, storage) {
  const stored = readRecords(storage)
  const games = [...stored.games]
  for (const recent of records.games) {
    if (!games.some(g => g.at === recent.at && g.score === recent.score)) games.push(recent)
  }
  games.sort((a, b) => b.at - a.at)
  const bestBefore = Math.max(stored.best, records.best)
  const next = { best: Math.max(bestBefore, game.score), games: [game, ...games].slice(0, LIMIT) }
  const isBest = game.score > bestBefore
  try { storage.setItem(KEY, JSON.stringify(next)); return { records: next, saved: true, isBest } }
  catch { return { records: next, saved: false, isBest } }
}

