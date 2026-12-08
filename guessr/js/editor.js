import { CampusMap } from './map.js';
import { localAssetPath, validateManifest } from './core.js';

const byId = (id) => document.getElementById(id);
const field = (id, value) => { byId(id).value = value ?? ''; };
const mapFields = {
  'map-label': 'label', 'map-source': 'source', 'map-credit': 'attribution'
};
const spotFields = {
  'spot-name': 'name', 'spot-description': 'description', 'photo-source': 'source',
  'photo-credit': 'photoCredit', 'position-source': 'positionSource'
};
let manifest;
let selected = 0;
let dirty = false;
let loading = 0;
let reading = false;
let assignedMap = null;
const uploadedPhotos = new Map();
const current = () => manifest.locations[selected];
const pointReady = (spot) => Number.isFinite(spot.x) && Number.isFinite(spot.y) &&
  spot.x >= 0 && spot.x <= 1 && spot.y >= 0 && spot.y <= 1;

function announce(message, error = false) {
  const output = byId('editor-message');
  output.textContent = message;
  output.classList.toggle('error', error);
}

function unsaved() {
  if (!dirty) announce('有尚未匯出的編輯。');
  dirty = true;
}

function safeName(name, fallback) {
  // A browser's file picker returns a name, never a usable deployment path.
  return name.normalize().replace(/[\\/:*?"<>|%#\x00-\x1f]/g, '_').trim() || fallback;
}

function mapSource() {
  return assignedMap?.url || manifest.map.src;
}

function photoSource(spot) {
  return uploadedPhotos.get(spot.id)?.url || spot.image;
}

function detachUploads() {
  for (const entry of uploadedPhotos.values()) URL.revokeObjectURL(entry.url);
  uploadedPhotos.clear();
  if (assignedMap) URL.revokeObjectURL(assignedMap.url);
  assignedMap = null;
}

function updateRail() {
  const ready = manifest.locations.filter(pointReady).length;
  byId('point-count').textContent = ready + ' / ' + manifest.locations.length;
  const nav = byId('spot-list'), select = byId('spot-select');
  nav.replaceChildren();
  select.replaceChildren();
  manifest.locations.forEach((spot, index) => {
    const button = document.createElement('button');
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    dot.classList.toggle('ready', pointReady(spot));
    button.type = 'button';
    button.textContent = spot.name || '尚未命名';
    button.prepend(dot);
    if (index === selected) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => selectSpot(index));
    nav.append(button);
    select.add(new Option(spot.name || '尚未命名', String(index), false, index === selected));
  });
}

function updateCopyList() {
  const list = byId('copy-list');
  list.replaceChildren();
  const files = [];
  if (assignedMap) files.push([assignedMap.name, manifest.map.src]);
  for (const spot of manifest.locations) {
    const file = uploadedPhotos.get(spot.id);
    if (file) files.push([file.name, spot.image]);
  }
  for (const [name, path] of files) {
    const li = document.createElement('li');
    li.textContent = name + ' → ' + path;
    list.append(li);
  }
}

function paintMapMetadata() {
  const config = manifest.map;
  for (const [id, key] of Object.entries(mapFields)) field(id, config[key]);
  field('map-path', config.src);
  field('map-kind', config.kind);
  byId('map-status').textContent = config.kind === 'reference' ? '參考底圖' : '測試底圖';
  byId('map-dimensions').textContent = config.width + ' × ' + config.height + ' px';
}

function displayPhoto() {
  const photo = byId('photo-preview');
  byId('photo-error').hidden = true;
  photo.hidden = false;
  photo.alt = (current().name || '景點') + '照片預覽';
  photo.src = photoSource(current());
}

function selectSpot(index) {
  selected = index;
  const spot = current();
  for (const [id, key] of Object.entries(spotFields)) field(id, spot[key]);
  field('photo-path', spot.image);
  field('photo-kind', spot.photoKind);
  field('photo-view', spot.photoView ?? 'ground');
  field('position-kind', spot.positionKind);
  field('coord-x', spot.x);
  field('coord-y', spot.y);
  field('photo-file', '');
  updateRail();
  displayPhoto();
  campusMap.setGuess(pointReady(spot) ? { x: spot.x, y: spot.y } : null);
}

function resetLocationReferences() {
  for (const spot of manifest.locations) {
    spot.x = null;
    spot.y = null;
    spot.positionKind = 'test';
    spot.positionSource = '';
  }
}

function setPoint(x, y, fromMap) {
  const spot = current();
  if (fromMap) {
    x = Number(x.toFixed(6));
    y = Number(y.toFixed(6));
    field('coord-x', x);
    field('coord-y', y);
  }
  if (spot.x !== x || spot.y !== y) {
    spot.x = x;
    spot.y = y;
    spot.positionKind = 'test';
    field('position-kind', 'test');
    unsaved();
  }
  campusMap.setGuess(pointReady(spot) ? { x, y } : null);
  updateRail();
}

const campusMap = new CampusMap(byId('editor-map'), {
  label: '校園底圖，設定景點位置',
  onPick: ({ x, y }) => { if (manifest && !reading) setPoint(x, y, true); }
});

function loadManifest(data, source) {
  const errors = validateManifest(data);
  if (errors.length) throw new Error(errors.join(' '));
  detachUploads();
  manifest = data;
  dirty = false;
  byId('workspace').hidden = false;
  byId('export-notes').hidden = false;
  byId('export-json').disabled = false;
  paintMapMetadata();
  campusMap.setMap({ ...data.map, src: mapSource() });
  campusMap.clear();
  selectSpot(0);
  updateCopyList();
  announce('已載入 ' + source + '，共 ' + data.locations.length + ' 個景點。');
}

function decodeImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => image.naturalWidth && image.naturalHeight
      ? resolve({ width: image.naturalWidth, height: image.naturalHeight })
      : reject(new Error('圖片沒有可使用的長寬。'));
    image.onerror = () => reject(new Error('無法開啟圖片，請確認路徑或選擇有效的本機圖片。'));
    image.src = url;
  });
}

async function previewFile(file) {
  const url = URL.createObjectURL(file);
  try { return { url, name: file.name, ...await decodeImage(url) }; }
  catch (error) { URL.revokeObjectURL(url); throw error; }
}

function setReading(value) {
  reading = value;
  byId('workspace').inert = value;
  byId('import-trigger').disabled = value;
  byId('export-json').disabled = value || !manifest;
}

function resetPhotoMetadata(spot) {
  spot.photoView = 'ground';
  spot.photoKind = 'test';
  spot.source = '';
  spot.photoCredit = '';
}

async function replacePhoto(file) {
  const spot = current();
  const upload = await previewFile(file);
  const old = uploadedPhotos.get(spot.id);
  if (old) URL.revokeObjectURL(old.url);
  uploadedPhotos.set(spot.id, upload);
  spot.image = 'assets/photos/' + safeName(file.name, spot.id + '.jpg');
  resetPhotoMetadata(spot);
  unsaved();
  selectSpot(selected);
  updateCopyList();
  announce('已載入照片，視角預設為地面拍攝。可調整視角、確認素材類型並填寫來源與署名。');
}

function applyNewMap(path, dimensions, upload) {
  if (assignedMap) URL.revokeObjectURL(assignedMap.url);
  assignedMap = upload;
  Object.assign(manifest.map, {
    src: path, width: dimensions.width, height: dimensions.height,
    label: upload?.name || path.split('/').pop(), kind: 'test', source: '', attribution: ''
  });
  resetLocationReferences();
  unsaved();
  paintMapMetadata();
  campusMap.setMap({ ...manifest.map, src: mapSource() });
  campusMap.clear();
  selectSpot(selected);
  updateCopyList();
  announce('已更換底圖。九個景點都需要在新圖上放置圖釘。');
}

async function replaceMap(file) {
  const upload = await previewFile(file);
  if (!window.confirm('更換底圖會清除九景的位置與定位依據。要換成這張地圖嗎？')) {
    URL.revokeObjectURL(upload.url);
    return;
  }
  applyNewMap('assets/' + safeName(file.name, 'campus-map.png'), upload, upload);
}

async function fileAction(input, task) {
  const file = input.files?.[0];
  if (!file) return;
  loading += 1;
  setReading(true);
  try { await task(file); }
  catch (error) { announce(error.message || '讀取檔案失敗。', true); }
  finally { input.value = ''; setReading(false); }
}

function validateForExport() {
  for (const [index, spot] of manifest.locations.entries()) {
    let message = '';
    if (!pointReady(spot)) message = '請在底圖上點選位置，或輸入介於 0 與 1 的 X、Y。';
    else if (!spot.name.trim() || !spot.description.trim()) message = '請填寫景點名稱和簡短介紹。';
    else if (!localAssetPath(spot.image)) message = '請填寫專案內的照片相對路徑。';
    else if (spot.photoKind === 'real' && (!spot.source?.trim() || !spot.photoCredit?.trim())) message = '真實照片請填署名及來源。';
    else if (spot.positionKind === 'reference' && !spot.positionSource?.trim()) message = '已核對的位置請填定位依據。';
    if (message) { selectSpot(index); throw new Error((spot.name || '第 ' + (index + 1) + ' 景') + '：' + message); }
  }
  const errors = validateManifest(manifest);
  if (errors.length) throw new Error(errors.join(' '));
}

function exportJSON() {
  try {
    validateForExport();
    const blob = new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
    const downloadURL = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadURL;
    link.download = 'locations.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(downloadURL), 1500);
    dirty = false;
    updateCopyList();
    announce('已匯出 locations.json。請將檔案放入遊戲的 data/ 資料夾。');
  } catch (error) { announce(error.message || '匯出失敗。', true); }
}

byId('spot-select').addEventListener('change', (event) => selectSpot(Number(event.target.value)));
byId('photo-preview').addEventListener('error', () => {
  byId('photo-preview').hidden = true;
  byId('photo-error').hidden = false;
});
for (const [id, key] of Object.entries(spotFields)) {
  byId(id).addEventListener('input', (event) => {
    current()[key] = event.target.value;
    if (key === 'name') updateRail();
    unsaved();
  });
}
for (const [id, key] of Object.entries(mapFields)) {
  byId(id).addEventListener('input', (event) => {
    manifest.map[key] = event.target.value;
    unsaved();
  });
}
for (const id of ['coord-x', 'coord-y']) {
  byId(id).addEventListener('input', () => {
    const read = (axis) => {
      const n = byId(axis).valueAsNumber;
      return Number.isFinite(n) ? n : null;
    };
    setPoint(read('coord-x'), read('coord-y'), false);
  });
}
for (const [id, key] of [['photo-kind', 'photoKind'], ['photo-view', 'photoView'], ['position-kind', 'positionKind']]) {
  byId(id).addEventListener('change', (event) => {
    if (key === 'positionKind' && event.target.value === 'reference' && manifest.map.kind === 'test') {
      announce('請先在底圖設定中核對來源並選擇「參考地圖」，再標記正式位置。', true);
      event.target.value = 'test';
      return;
    }
    current()[key] = event.target.value;
    unsaved();
  });
}
byId('map-kind').addEventListener('change', (event) => {
  manifest.map.kind = event.target.value;
  if (manifest.map.kind === 'test') {
    for (const spot of manifest.locations) spot.positionKind = 'test';
    field('position-kind', current().positionKind);
  }
  unsaved();
  paintMapMetadata();
});
byId('photo-path').addEventListener('change', (event) => {
  const spot = current(), path = event.target.value.trim();
  if (spot.image === path) return;
  if (!localAssetPath(path)) {
    field('photo-path', spot.image);
    announce('照片路徑需指向專案內的檔案，例如 assets/photos/lake.jpg。', true);
    return;
  }
  spot.image = path;
  if (!uploadedPhotos.has(spot.id)) {
    resetPhotoMetadata(spot);
  }
  unsaved();
  selectSpot(selected);
  updateCopyList();
});
byId('map-path').addEventListener('change', async (event) => {
  const path = event.target.value.trim();
  if (path === manifest.map.src) return;
  if (!localAssetPath(path)) { field('map-path', manifest.map.src); announce('請輸入專案內的底圖相對路徑。', true); return; }
  if (assignedMap) {
    manifest.map.src = path; unsaved(); updateCopyList(); return;
  }
  setReading(true);
  try {
    const dimensions = await decodeImage(path);
    if (window.confirm('套用此底圖路徑將清除原有九景定位。是否套用？')) applyNewMap(path, dimensions, null);
    else field('map-path', manifest.map.src);
  } catch (error) { field('map-path', manifest.map.src); announce(error.message, true); }
  finally { setReading(false); }
});
byId('photo-file').addEventListener('change', (event) => fileAction(event.target, replacePhoto));
byId('map-file').addEventListener('change', (event) => fileAction(event.target, replaceMap));
byId('import-trigger').addEventListener('click', () => byId('import-file').click());
byId('import-file').addEventListener('change', (event) => fileAction(event.target, async (file) => {
  const imported = JSON.parse(await file.text());
  if (dirty && !window.confirm('匯入其他題庫會取代尚未匯出的編輯。是否繼續？')) return;
  loadManifest(imported, file.name);
}));
byId('export-json').addEventListener('click', exportJSON);
window.addEventListener('beforeunload', (event) => {
  if (dirty) { event.preventDefault(); event.returnValue = ''; }
});
const initialLoad = loading;
try {
  const response = await fetch('./data/locations.json');
  if (!response.ok) throw new Error('找不到預設題庫。');
  const data = await response.json();
  if (initialLoad === loading) loadManifest(data, '預設題庫');
} catch (error) {
  if (initialLoad === loading) announce((error.message || '載入失敗。') + ' 可使用「匯入 JSON」選擇題庫。', true);
}
