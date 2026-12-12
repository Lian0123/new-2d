# Mio Studio

使用 **Node.js + TypeScript + React** 製作的 2D 動漫角色工作台。預設角色是 GPT 生成的高品質透明 PNG，日本動漫風格，具有完整的前／中／後髮、衣料與袖子分層。

## 工作台、手冊與品質驗收

```sh
npm install
npm run dev
```

Node.js 22.12+；開啟終端顯示的 Vite 網址。`npm install` 安裝依賴，`npm run dev` 同時啟動編輯器、動作控制器和本機 ZIP 匯出 API。正式本機部署使用 `npm run build && npm start`。

- **RWD 工作區**：320px 手機、平板、桌面保留圖層、動作、光影及時間軸操作；提供鍵盤跳轉、原生對話框焦點管理與減少動態效果偏好支援。
- **多圖匯入**：圖層面板按「匯入多張圖片」，選擇 PNG／JPEG／WebP，預覽、調整前後順序、移除錯誤圖，選擇共用畫布／等比縮放／原始尺寸置中，再一次匯入。整批支援復原；匯入圖片不會自動生成骨架或補繪遮擋區。
- **操作手冊**：工作台導覽列的「操作手冊」，或啟動後開啟 `/guide/`；English 版本在 `/guide/en/`。手冊包含安裝、準備素材、批次匯入、動畫、儲存、匯出與排錯。
- **SEO／GEO**：公開頁提供無需 JavaScript 的產品摘要、雙語手冊、語意結構及結構化資料。建置時設定 `PUBLIC_SITE_URL` 為實際部署完整根網址，才會產生正確的 canonical、sitemap；這些改善可讀性與索引條件，不保證搜尋或 AI 引用排名。
- **可安裝 npm 套件**：`npm run pack:sdk` 產生 `output/npm/mio-2d-studio-1.1.0.tgz`，可在其他專案 `npm install /完整路徑/該檔案.tgz`。提供 React 編輯器 `MioEditor`、純瀏覽器 `MotionController`、TypeScript 型別與角色素材。尚未公開發布到 npm registry。[SDK 整合手冊](docs/SDK.md)。
- **可重現稽核**：`npx playwright install chromium` 後執行 `npm run verify`；涵蓋型別、單元、兩種建置、實際套件安裝、RWD、匯入、SDK 和公開 Demo。報告與限制見 [企業工具強化驗收](docs/qa/enterprise/README.md)。

本版提升的是單機編輯工具的可用性與可整合性；登入、團隊權限、雲端多人協作、完整 UI 多語系及 SLA 仍未實作。

## GitHub Pages 互動 Demo

線上 Demo：[https://lian0123.github.io/new-2d/](https://lian0123.github.io/new-2d/)。已於 2026-10-14 發布並通過實際線上載入、動畫與透明 PNG 下載驗證。

[![Demo 測試與部署](https://github.com/Lian0123/new-2d/actions/workflows/pages.yml/badge.svg)](https://github.com/Lian0123/new-2d/actions/workflows/pages.yml)

獨立的靜態展示頁提供五位角色，每位都能使用 11 種動畫、播放／暫停、時間軸跳轉、游標追蹤、網格、曝光／色溫與透明 PNG 下載。展開「手動調整表情與動作」可控制左右眼、嘴型、轉頭、左右手勢與風力，或恢復動畫控制。頁面顯示實際素材載入狀態，素材失敗時可重試。花音使用獨立部件骨架；其他四位各有 11 個可獨立顯示、隱藏與編輯的透明 PNG 物件，使用各自的眼瞼曲線、頭部與關節限制。物件共用連續動態以保持接縫，腳部與椅子固定，柚月的書本與握持雙手保持剛性。展開「物件圖層」可逐層檢查；眼睛可一鍵切換睜眼、半閉眼、閉眼。完整編輯與 ZIP 匯出仍使用本機工作台。

```sh
npm ci
npm run build:demo
npm run preview:demo
```

開啟 `http://127.0.0.1:5180/new-2d/`。Demo 輸出到 `dist-demo/`，使用原有播放器與素材，不需 Node API、外部字型或 CDN。修改展示頁時可使用 `npm run dev:demo`。

發布：在此 repository 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**，將變更推送到 `main`，或在 Actions 手動執行 **Demo · GitHub Pages**。工作流程會先驗證單元測試、兩種建置與 demo 瀏覽器測試，全部成功後才發布 `dist-demo/`；Pull Request 只驗證。部署步驟會提供實際網站網址。

預設素材與網頁 base 為 `/new-2d/`；workflow 會依 repository 名稱設定。部署到帳號首頁或自訂網域時，建置時使用 `PAGES_BASE_PATH=/ npm run build:demo` 並相應修改 workflow 的 `PAGES_BASE_PATH`。參考 [Vite GitHub Pages 部署](https://vite.dev/guide/static-deploy.html#github-pages)與 [GitHub Pages 自訂工作流程](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

- [操作示意、截圖與驗證方式](docs/DEMO.md)
- [SEO／GEO 部署設定與限制](docs/SEO.md)
- 自動驗證：`npx playwright install chromium`，接著 `npm run build:demo && npm run test:demo`。測試使用建置後的靜態網站，無需先啟動工作台或 API。

![桌面 Demo 操作示意](docs/demo/desktop.png)

## 開啟工作台

```sh
npm install
npm run dev
```

開啟終端顯示的 Vite 網址（預設 `http://127.0.0.1:5173`，占用時會改用下一個埠）。Node API 使用 `http://127.0.0.1:4311`。需要 Node.js 22.12 以上。

```sh
npm run build
npm start
```

正式版由 Node 同時提供編輯器與匯出 API，網址為 `http://127.0.0.1:4311`。

## 已實作

- 花音、櫻咲、蒼月、柚月、凜音均有獨立左右眼、嘴巴、手掌、腿部和衣料圖層。柚月可分別移動書本及握書的左右手。
- 手腕、腿部、服裝、眼睛和嘴巴有對位的備用 PNG。工作台可另外匯入素材，並調整顯示、鎖定、透明度、位移、旋轉、縮放及順序。
- 花音使用連續肩肘骨架。其餘角色使用各自的姿態網格。風吹時，裙襬、褲管、披風和袖口依角色的衣料分件擺動。
- 11 種單一動作、關鍵影格時間軸，以及可儲存與重新選取的動作腳本。每步可設定持續秒數、風力、同時移動多個部件，或切換素材及顯示狀態。
- GPU 網格變形與 Canvas 後備渲染。可拖曳網格頂點、設定表情對位，並調整曝光、色溫、陰影及高光。
- 麥克風音量對嘴；聲音只在目前瀏覽器中處理，不上傳。
- IndexedDB 自動儲存、可攜式 JSON 專案、復原／重做、透明 PNG 截圖。
- 網頁 ZIP 匯出：PNG 素材、專案 JSON、播放器 JS、完整操作頁與嵌入說明，部署後不需要 Node 或 CDN。

## 使用方式

點擊導覽列的「角色範例」選擇角色，切換後可用復原返回原專案。五位角色均提供物件圖層、表情與動作控制；四位姿勢角色的動作依原畫姿態保留小幅變化。手機版也可開啟選擇器。

1. 在展示頁展開「移動與切換部件」，挑一個部件、調整位置或切換素材。工作台可從「圖層與匯入」選擇部件並加入備用透明 PNG。
2. 選「動作腳本」播放內建組合，或按「新增腳本」。逐步挑選動作、秒數與風力，再加入同一步要移動或換件的圖層。用「提前」和「延後」改變順序。
3. 按「儲存並播放」，用播放時間滑桿或步驟按鈕檢視效果。展示頁會按角色記住腳本，工作台會把腳本和備用 PNG 存入專案。選回「單一動畫／時間軸」可繼續編輯關鍵影格。
4. 工作台的「匯出網頁」會把圖層、備用素材和腳本打包成 ZIP。部署時保留解壓後的完整資料夾。麥克風需在 localhost 或 HTTPS 使用。

快捷鍵：`Space` 播放／暫停、`G` 顯示網格、`Ctrl/⌘ S` 下載專案、`Ctrl/⌘ Z` 復原、`Ctrl/⌘ Shift Z` 重做。

## 網頁控制

```html
<canvas id="character" style="width:500px;height:650px"></canvas>
<script src="runtime.js"></script>
<script>
  async function start() {
    const project = await fetch('character.mio.json').then(r => r.json());
    const player = new Mio2D.CharacterPlayer(document.getElementById('character'), project);
    await player.load();
    player.play();
    player.setOptions({ parameters: { armRaise: 0.9, windStrength: 0.6, sleeveSwing: 0.3 } });
    // 清除手動覆寫，重新由時間軸控制：
    // player.setOptions({ parameters: undefined });
  }
  start();
</script>
```

## 驗證與美術來源

```sh
npm test
npm run test:e2e
npm run build
```

瀏覽器測試預設使用 `http://127.0.0.1:5174`；如有不同，可設定 `TEST_BASE_URL`。先安裝 Playwright Chromium；未指定外部網址時，測試會自行啟動工作台與 API。`node --import tsx scripts/smoke-export.ts` 會打包預設角色並測試獨立播放器，產出 `outputs/flower-web.zip`、截圖與 QA 報告。

- [元件、參數與專案格式](docs/FORMAT.md)
- [獨立圖層、衣料動態與網格](docs/LAYERS.md)
- [GPT 圖像生成提示與 QA](docs/image-prompts.md)
- [驗證紀錄](docs/VALIDATION.md)
- [四位角色的素材路徑與生成提示](docs/character-example-prompts.md)
- 姿勢品質稽核：`npm run audit:poses`；逐幀動作、開閉眼比較與數值報告在 [docs/qa/pose-quality/index.html](docs/qa/pose-quality/index.html)，可直接使用的四份網頁包輸出至 `output/pose-quality/`。
- 逐幀檢視：`outputs/motion-qa/index.html`；可用左右鍵檢查每幀。
- 可直接使用的網頁包：`outputs/flower-web.zip`；完整內嵌素材專案：`outputs/hana.mio.json`。
- 獨立部件：`public/assets/characters/hana/parts-v3/`；其他四位在 `public/assets/characters/examples/parts/`（共 44 個透明 PNG）。
- 每位角色分別設定眼睛的上下瞼、閉合曲線、睫毛、皮膚取樣與髮絲邊界；原畫虹膜只被眼瞼遮住，不以縮放壓扁。
- 原畫與表情：`public/assets/characters/hana/`

本專案是獨立的 2D 角色編輯器與播放器，尚未實作完整 Cubism 工具鏈，也不讀寫 `.moc3`。新版補繪了袖子與髮束的遮擋區；左右臂骨架對稱，服裝與髮飾保留原設計細節。網格是整體造型網格，還沒有每個部件獨立的參數權重／多級變形器編輯器。光影為 2D 色彩與漸層效果，無法物理重建原畫的光源；嘴型同步基於音量，尚無音素辨識。

技術參考：[Vite](https://vite.dev/guide/)、[Canvas 2D](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D)。
