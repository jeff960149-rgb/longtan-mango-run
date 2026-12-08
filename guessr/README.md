# YunTech Guessr — 你有多雲科？

看一張雲科大校園照片，在地圖上標記景點。九個景點每局各出現一次，每關 30 秒。遊戲以繁體中文呈現，使用 HTML、CSS 和原生 JavaScript 模組。執行時只會從同一網站讀取圖片和題庫。

## 本機試玩

在含有 `index.html` 的專案目錄執行下列指令。Python 3 的靜態檔案伺服器即可提供網站。

```sh
python3 -m http.server 5192 --bind 127.0.0.1
```

在瀏覽器開啟 [遊戲大廳](http://127.0.0.1:5192/) 或 [座標編輯器](http://127.0.0.1:5192/editor.html)。Windows 也可使用 `py -m http.server 5192 --bind 127.0.0.1`。若 5192 正由此遊戲使用，可直接開啟連結。遊戲透過 HTTP 讀取 ES 模組和 JSON。

## 怎麼玩

1. 首頁的照片就是第一題（鐘塔、觀雲閣、雲夢湖三選一），按「開始猜」後其餘八景隨機排列，九景各出現一次。照片載入後才開始計時。
2. 桌面左邊是照片、右邊是地圖，照片以完整構圖顯示，不會被地圖蓋住；「地圖放大」可加大地圖。手機照片在上、地圖在中間，「就是這裡」在螢幕底部。點地圖放下紅色圖釘，可重複點擊修改。
3. 按「就是這裡」，或等時間到自動採用最後圖釘；沒放釘該關 0 分。最後五秒時鐘轉紅跳動、畫面邊緣閃紅，手機會震動。揭曉時地圖放大，標出「你」與「答案」，連線中間標示距離。
4. 九關結束後顯示總分、稱號，並挑出這局最準或最離譜的一景；「傳給朋友」可複製戰績。個人最佳與最近 15 局存在該瀏覽器的 LocalStorage。

鍵盤操作可用 Tab 進入地圖，以方向鍵移動準星、Shift 加方向鍵微調、Enter 放置圖釘、0 顯示全圖。倒數會在檢視照片、開啟說明和切換分頁期間繼續進行。

## 誤差與稱號

JSON 座標從圖片左上角 (0, 0) 到右下角 (1, 1)。將猜測位置與答案的 X、Y 差分別乘以底圖原始寬、高，計算直線長度，再除以原圖對角線，即得比例 `d`。本地圖尚未做實地比例尺校準，介面顯示的是圖幅對角線百分比。例如 `d = 0.07` 顯示 7.00%，可得 800 分。

```text
每關分數 = max(0, round(1000 × (1 − d / 0.35)))
```

| 總分 | 稱號 |
| --- | --- |
| 0–1,999 | 迷路新生 |
| 2,000–3,999 | 普通雲科人 |
| 4,000–5,999 | 資深雲科人 |
| 6,000–7,999 | 雲科活地圖 |
| 8,000–9,000 | 龍潭路土地公 |

## 照片與定位

九張題目圖使用五張地面照片與四張校園空拍裁圖。雲湧八方、龍潭藝文廣場、扶輪園及時空膠囊採空拍視角。前八個景點有參考地物可核對；時空膠囊只能核實圖書館與中央廣場周邊，因此這關標為「測試定位」。完整資料列出每張照片的作者、授權、裁切資訊和定位依據。[素材來源](SOURCES.md)

## 用編輯器換照片與定位

1. 開啟 `editor.html`。可編輯預設九景，也可用「匯入 JSON」載入先前匯出的版本。
2. 選擇景點，載入本機照片並指定專案相對路徑，例如 `assets/photos/lake.webp`。把原始照片實際複製到該路徑。編輯頁上傳的檔案只供瀏覽器預覽。
3. 點地圖設定圖釘，或輸入 0 至 1 的 X、Y。填寫名稱、介紹與來源。測試素材選「測試」，核對後才改為實景或參考定位。更換底圖會清除原來的九個座標，需要重新落釘。
4. 「匯出 JSON」會下載 `locations.json`。以匯出檔取代 `data/locations.json`，把圖片、地圖和 JSON 一起放進網站，重新載入遊戲即可。更新正式素材時，同步更新 `SOURCES.md` 中的授權資料。

題庫格式包含 `version`、`map` 和九筆 `locations`。每筆景點以 `id` 為識別碼，`name` / `description` 為解答，`image` 為本地圖片路徑，`x` / `y` 為答案。素材狀態使用 `photoKind`（real 或 test）、`photoView`（ground 或 aerial）及 `positionKind`（reference 或 test）。`source`、`photoCredit` 與 `positionSource` 分別記錄照片來源、署名和定位依據。

## 部署至 GitHub Pages

1. 建立 GitHub repository，將本專案目錄裡的檔案放到要發布的分支根目錄。確認該層有 `index.html`、`editor.html`、`.nojekyll`、`assets/`、`css/`、`js/`、`data/` 和 `SOURCES.md`。也可以整份放進既有 repository 的 `docs/`。
2. 在該 repository 的 **Settings → Pages → Build and deployment** 選擇 **Deploy from a branch**。
3. 選擇剛才的分支及 **/(root)** 或 **/docs**，再按 **Save**。部署完成後開啟 Pages 顯示的網址。所有資產採相對路徑，可直接用於專案型網址。
4. 打開大廳與 `editor.html` 各一次，確認照片及地圖正常顯示。在地圖上放釘並確認位置，檢查已發布的 JSON 與圖片相符。

GitHub 提供分支來源與目錄設定的操作說明。[GitHub Pages 官方文件](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 程式與測試

`js/core.js` 負責洗牌、狀態轉換、作答與計分，`js/records.js` 負責本機紀錄，`js/map.js` 是遊戲和編輯器共用的地圖。兩個頁面分別從 `js/app.js` 和 `js/editor.js` 啟動。照片位於 `assets/photos/`，底圖為 `assets/map.svg`。

有 Node.js 18 以上即可在專案目錄執行測試，無需安裝套件或建置。

```sh
node --test tests/*.test.js
```

