# Mio Studio 工具強化驗收

範圍：響應式工作台、鍵盤與減少動態效果、多圖匯入、靜態雙語操作手冊、SEO／GEO 技術條件，以及可安裝的編輯器／動作控制 SDK。

[截圖與結果索引](index.html) · [機器可讀結果](validation.json) · [npm 安裝證據](npm-install.json) · [核心與伺服器測試](unit-tests.txt) · [SDK 文件](../../SDK.md) · [SEO 設定與官方依據](../../SEO.md)

## 重現

Node.js 22.12+（CI 使用 Node 24），取得原始碼後：

```sh
npm install
npx playwright install chromium
npm run verify
```

`verify` 依序檢查型別、核心與伺服器測試、工作台／Demo 建置、SDK tarball 安裝、完整工作台瀏覽器測試、原有編輯器回歸測試與 Demo 瀏覽器測試，最後重建本報告。不需要先手動啟動服務。瀏覽器測試需能開啟本機連接埠，並安裝 Chromium。

個別重跑：

```sh
npm run audit:unit
npm run build
PUBLIC_SITE_URL=https://lian0123.github.io/new-2d/ npm run build:demo
npm run audit:sdk
npm run test:enterprise
npm run test:e2e
npm run test:demo
npm run audit:report
```

正式部署請以自己的真實網址替換 `PUBLIC_SITE_URL`，且路徑必須與 `PAGES_BASE_PATH` 相同。Windows PowerShell 可先設定 `$env:PUBLIC_SITE_URL`，再執行建置。未設定網址的本機建置不捏造 canonical；由 `seo-status.json` 顯示未設定。

## 驗收矩陣

| 項目 | 可重現的檢查 |
| --- | --- |
| 手機／平板／桌面編輯器 | 320、390、820、1440px，實際點選圖層、顯示／隱藏、鎖定、曝光、動畫長度及預設；頁面沒有水平溢出 |
| 鍵盤與動態偏好 | 快速跳轉、原生 dialog 焦點、Escape 還原、減少動態效果預設暫停、觸控目標尺寸 |
| 批次圖片 | PNG／JPEG／WebP 與錯誤檔混合；預覽、排序、移除；尺寸不符拒絕；一次復原／重做、重載及可攜 JSON／PNG |
| 座標與比例 | 花音及姿勢角色在不同專案畫布尺寸上匯入同一圖，檢查輸出像素位置與尺寸 |
| 無 JavaScript 手冊 | 繁中／英文、320／390／768／1440px、鍵盤跳轉與語言切換；內容及 JSON-LD 一致 |
| SEO／GEO | 真實網址設定、canonical、hreflang、sitemap、JSON-LD；未設定網址時不捏造；正式 Node 伺服器提供建置後的手冊 |
| npm 安裝 | 實際 `npm pack` → 獨立 consumer `npm install` tarball → ESM 匯入 → TypeScript → 使用安裝結果進行瀏覽器測試 |
| 編輯器／控制器 | 安裝後編輯專案名稱、回呼、主程式儲存模式；套用動作、播放、暫停、參數覆寫／清除、PNG、銷毀與非法參數拒絕 |
| 靜態 Demo | 五位角色、預設動作、手動參數、圖層、PNG、載入重試；390／820px 操作及手冊導覽 |

測試使用真正的 Canvas／瀏覽器／本機 API，未以 DOM 假元件替代。麥克風回歸使用 Chromium 假音訊裝置，檢查啟動、停止與 track 釋放；不代表實體音訊硬體相容性驗證。大型 JSON 匯入以專案名稱和儲存狀態判定完成，不依賴短暫通知。獨立渲染 fixture 不載入 Vite HMR client，避免依賴最佳化重新導頁干擾像素擷取；主要工作台操作仍使用完整應用。CI 驗證成功後才執行既有 Pages 部署流程；本次沒有另外推送或發佈。

## 界線

- 這是單機創作與瀏覽器整合工具的強化驗收，沒有宣稱具備 SSO、RBAC、多人雲端協作、稽核事件資料庫或 SLA。
- 英文操作手冊已提供；完整編輯器介面目前仍以繁體中文呈現。
- GEO 在此驗證可抓取、語意清楚且能被引用的內容；不保證搜尋收錄、排名、AI 引用或平台核准。repository 子路徑下的 robots.txt 不等同 origin 根目錄 robots 規則。
- 圖片匯入不會自動補繪遮擋區、產生人體骨架或修復素材缺口。此報告不取代逐角色的美術品質驗收。
- SDK 以本機 tarball 交付，尚未公開發布到 npm registry；PNG／JSON 不依賴 API，ZIP 匯出需要本機 Node API。
- 首輪稽核發現 HMR 導頁與無 JavaScript 手冊的平滑捲動問題；已改用隔離 fixture、可聚焦主內容及即時錨點跳轉，再重新驗證。完整最新結果以 validation.json 為準。
