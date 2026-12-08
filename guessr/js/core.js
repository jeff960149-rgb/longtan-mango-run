export const ROUND_MS = 30000
export const ROUND_COUNT = 9
export const MAX_POINTS = 1000
export const titles = [
  [0,'迷路新生'],[2000,'普通雲科人'],[4000,'資深雲科人'],[6000,'雲科活地圖'],[8000,'龍潭路土地公']
]

export function titleFor(score) {
  return [...titles].reverse().find(([min])=>score>=min)?.[1] ?? titles[0][1]
}
export function shuffle(items,random=Math.random) {
  const result=[...items]
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
export function validPoint(p) {
  return !!p && [p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)
}
export function scoreGuess(guess,correct,map) {
  if(!guess) return {error:null,score:0}
  if(!validPoint(guess)||!validPoint(correct)||!(map.width>0&&map.height>0)) throw new RangeError('地圖或座標無效')
  const error=Math.hypot((guess.x-correct.x)*map.width,(guess.y-correct.y)*map.height)/Math.hypot(map.width,map.height)
  return {error,score:Math.max(0,Math.round(MAX_POINTS*(1-error/.35)))}
}
const text=v=>typeof v==='string'&&v.trim().length>0
export function localAssetPath(v){
  if(!text(v)||!/^assets\//.test(v)||/[\\?#:\x00-\x1f]/.test(v))return false
  try{return !decodeURIComponent(v).split('/').some(s=>s===''||s==='.'||s==='..'||s.includes('\\')||s.includes(':'))}catch{return false}
}
export function validateManifest(d){
  const errors=[],map=d?.map
  if(!d||d.version!==1)errors.push('資料版本須為 1。')
  if(!map||!localAssetPath(map.src)||![map.width,map.height].every(n=>Number.isInteger(n)&&n>0&&n<=50000)||!['reference','test'].includes(map.kind)||!text(map.label))errors.push('請檢查地圖路徑、尺寸、名稱與類型。')
  if(map?.kind==='reference'&&(!text(map.source)||!text(map.attribution)))errors.push('參考地圖須註明來源和署名。')
  if(!Array.isArray(d?.locations)||d.locations.length!==ROUND_COUNT){errors.push('一局需要九筆景點。');return errors}
  const ids=new Set(),names=new Set()
  for(const [i,l] of d.locations.entries()){
    const label='第 '+(i+1)+' 筆'
    if(!text(l?.id)||ids.has(l.id)||!text(l?.name)||names.has(l.name)||!text(l?.description))errors.push(label+'的識別碼、景名或介紹無效或重複。')
    ids.add(l?.id);names.add(l?.name)
    if(!localAssetPath(l?.image)||!validPoint(l)||!['reference','test'].includes(l?.positionKind)||!['real','test'].includes(l?.photoKind))errors.push(label+'的照片路徑、座標或素材狀態無效。')
    if(l?.photoKind==='real'&&(!text(l.source)||!text(l.photoCredit)))errors.push(label+'的實景照片須有來源與署名。')
    if(l?.positionKind==='reference'&&(!text(l.positionSource)||map?.kind==='test'))errors.push(label+'的參考點需要可查的定位來源與參考地圖。')
  }
  return errors
}
/** `first` (optional) puts one location at the front, e.g. the photo the home screen asked about. */
export function makeRun(data,random=Math.random,first=null){
  const order=shuffle(data.locations.map(l=>l.id),random)
  const at=order.indexOf(first)
  if(at>0)order.unshift(...order.splice(at,1))
  return {order,round:0,guess:null,rows:[],deadline:0,phase:'loading'}
}
export function beginRound(run,now){if(run.phase!=='loading')return false;run.deadline=now+ROUND_MS;run.phase='guessing';return true}
export function finishRound(run,data,now,reason='confirm'){
  if(run.phase!=='guessing')return null
  if(now>=run.deadline)reason='timeout'
  else if(reason==='timeout'||!run.guess)return null
  const site=data.locations.find(s=>s.id===run.order[run.round])
  const result={id:site.id,guess:run.guess?{...run.guess}:null,reason,...scoreGuess(run.guess,site,data.map)}
  run.rows.push(result);run.phase='revealed';return result
}
export function advance(run){
  if(run.phase!=='revealed')return false
  if(run.round===ROUND_COUNT-1){run.phase='complete';return true}
  run.round++;run.guess=null;run.deadline=0;run.phase='loading';return true
}
export const totalScore=rows=>rows.reduce((sum,row)=>sum+row.score,0)

