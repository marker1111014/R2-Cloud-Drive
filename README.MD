# R2 Cloud Drive ☁️

基于 Cloudflare Workers + R2 的免费云端硬盘，采用 Google Material Design 风格。

[![Telegram](https://img.shields.io/badge/Telegram-@HandsomMJZ-blue?logo=telegram)](https://t.me/HandsomMJZ)

[API 对接说明文档](./API说明文档.MD)

[技术说明文档](./TECHNICAL_DOC.MD)

## 📌 本 Fork 修改說明

本倉庫 Fork 自原專案 [HandsomeMJZ/R2-Cloud-Drive](https://github.com/HandsomeMJZ/R2-Cloud-Drive)（保留原作者署名與原有文件），**僅針對 [worker.js](./worker.js) 進行修補與多語系增強，無需修改既有 D1 資料表結構**：

1. **修復一次上傳多個檔案時目錄只顯示單一檔案的問題**（[`a7018c6`](https://github.com/marker1111014/R2-Cloud-Drive/commit/a7018c6bd80afd24a96327c1b7a7f8f347ac4a80)）
   - 前端將多檔批次上傳改為循序排隊處理，保留佇列狀態顯示。
   - 後端為 D1 KV 加入條件寫入（`putIfAbsent` / `compareAndSwap`）與目錄索引更新重試機制，防止並發請求互相覆蓋目錄索引。
2. **新增預設繁體中文（`zh-TW`）與繁／簡體中文即時切換**（[`228e1d7`](https://github.com/marker1111014/R2-Cloud-Drive/commit/228e1d7e6703f8eb1b06a6bbe5416e9ea58ebfc5)）
   - 預設顯示繁體中文介面、台北時區日期格式與預設標題「R2 雲端硬碟」。
   - 支援於頁面右上角「**繁 / 简**」按鈕、主介面「**介面設定**」選單或 `?lang=zh-TW` / `?lang=zh-CN` 即時切換，並持久化至 Cookie（`r2drive_lang`）、`localStorage` 與 D1 `ui_settings`（保留原有主題與自訂桌布）。
   - 順帶修正分享紀錄清單在瀏覽器端缺少 `formatDate` 的問題。
3. **修復重新命名資料夾時殘留舊資料夾、只新建出新資料夾的問題，並新增專屬重新命名視窗**（[`9f37618`](https://github.com/marker1111014/R2-Cloud-Drive/commit/9f37618900ad183829823903a2e24f859699866a)）
   - 將資料夾／檔案搬移與重新命名改為 D1 `DB.batch()` 單一交易批處理，不論資料夾內含多少檔案皆維持約 3 次 D1 查詢（避免在免費版 50 次查詢上限下中途失敗留下雙資料夾），並同步更新受影響的分享路徑與阻止同名覆蓋。
   - 新增專屬「重新命名」網頁彈窗（取代原生 `prompt()`、檢查 `/` 與非法字元並顯示後端錯誤），同時在底部懸浮選取列（`#selectionBar`）補上重新命名按鈕。
4. **修復資料夾複製 D1 查詢超限、認證防護強化與並發計數競爭問題**（[`a818ec6`](https://github.com/marker1111014/R2-Cloud-Drive/commit/a818ec6cc1e47e5fda9174f705194af755ded431)）
   - 將資料夾／檔案複製（`copyVirtualPath`）改為 D1 `DB.batch()` 單一交易批處理與條件式父目錄更新（含大量檔案的巢狀資料夾複製維持約 3 次 D1 查詢），失敗自動回滾並於提交後清理被覆蓋且無引用的 R2 物件。
   - `/api/login` 與 `/api/share-access` 改用 SHA-256 常數時間密碼比對與依賴 D1/KV TTL 的暴力破解限流（同一 IP 連續失敗 5 次鎖定 300 秒並回傳 HTTP `429` 與 `Retry-After`）；未設定 `ACCESS_PASSWORD` 時於主介面顯示公開存取風險警告橫幅。
   - 外部儲存節點 API（`/api/node/*`）改為常數時間比對並嚴格要求設定 `STORAGE_NODE_TOKEN`（不再回退使用 `ACCESS_PASSWORD`）。
   - `consumeShareAccess`（分享存取次數限制）與 `adjustStoredNodeUsages`（分散式節點用量）改用 CAS（`compareAndSwap` / `putIfAbsent`）原子重試迴圈，並於 `/s/` 與 `/api/share-access` 妥善回傳 `410` / `404`。
5. **中優先級安全性、分享邏輯、D1 批量效能與編輯器高亮修復**（[`2c8275c`](https://github.com/marker1111014/R2-Cloud-Drive/commit/2c8275cbbb186634e4d84cc82157850a52322055)）
   - **XSS 與內容安全**：`PUT /api/ui-background` 限制僅允許驗證魔術數字後的點陣圖片（JPEG/PNG/WebP/GIF/AVIF，阻擋 SVG XSS），`GET /api/ui-background` 與 `GET /api/text-file` 強制加上 `nosniff` 與 `sandbox` CSP（並支援讀取分散式文字檔與對舊版非點陣背景強制附件下載），移除重複路由並清理過期註解。
   - **SSRF 與節點註冊防護**：`/api/storage-nodes*` 與所有節點出站請求強制驗證公開 HTTPS 網址（阻擋內網／本機／Self-Origin）、拒絕保留名稱 `main`、新增節點由伺服器指派 UUID 並為所有外部請求加上逾時保護；滿額節點不再搶佔仍有剩餘空間的節點配額。
   - **認證、Cookie 與分享穩定性**：`getCookie` 捕捉畸形 `%` 編碼防止全站 `URIError` 500；`POST /api/login` 阻擋跨站請求誤觸 IP 鎖定、依 HTTPS 動態附加 `Secure`、`POST /api/logout` 於伺服器端撤銷當前 Session Nonce；新增 `authVersion` 與 PBKDF2-SHA256 分享密碼雜湊（相容舊版 HMAC 分享），修復多人同時解鎖互踢及免密碼 `maxAccesses=1` 分享預覽／下載提前觸頂問題。
   - **D1 批量與孤兒掃描安全**：多選刪除 `deleteMultipleVirtualPaths` 與 `listShares`、`listAllFileEntries`、`findReferencedStorageKeysD1` 全面批量化（多資料夾刪除降至個位數 D1 查詢，大批量寫入自動分塊）；`findAllReferencedStorageKeys` 移除 10 萬筆截斷並跳過非分散式檔案的 `R2.head` 呼叫，同時保護上傳中的分散式／分段分片不被誤判為孤兒刪除；修正 `/api/distributed/complete` 與 `/api/multipart/abort` 失敗殘留與誤刪競爭。
   - **前端編輯器修正**：重寫 `highlightCode` 為單次掃描詞法著色，解決單引號 `&#39;` 與 `class` 關鍵字導致 HTML 標籤損壞及游標錯位的問題。
6. **低優先級 UX 細節、行動端適配、錯誤處理與輸入／CSS 安全補強**（[`6ae98ab`](https://github.com/marker1111014/R2-Cloud-Drive/commit/6ae98ab6a39003a20d31dcbc779f01ecfc542a37)）
   - **行動端響應式與觸控體驗**：頂部新增側邊欄收合鈕（`#mobileMenuBtn`／`#driveSidebar` 滑出抽屜與背景遮罩），讓手機版可使用快速存取、容量明細與清理空間；觸控裝置與行動端列表操作鈕預設顯示（`hover: none`／`<= 768px`），修正 `.action-bar` 換行避免下載進度條水平溢出，並限制版本更新提示框（`#versionTooltip`）寬度不超出視窗。
   - **公開／分享頁與預覽改進**：登入與分享頁透過 `window.__isDriveApp` 略過背景 `/api/clipboard` 與 `/api/storage` 請求以消除 `401`；條件分享頁補上 `#downloadProgress` 與資料夾卡片一鍵下載鈕；PDF 預覽附加 `?inline=1`（搭配後端白名單與 `nosniff`，仍阻止 HTML／SVG 內嵌），並為純文字預覽與節點 R2 物件分頁加入競爭序號防護（保留「載入更多」失敗時的既有列表）。
   - **排序、多選下載與剪貼簿同步**：資料夾與檔案標註 `data-kind`／`data-date`，`downloadSelected` 自動略過資料夾並以錯開 `<a>` 觸發多檔下載以避免瀏覽器彈窗阻擋；`sortTable` 同步排序格狀與清單檢視並將資料夾固定置頂；重新命名與刪除成功後同步更新或清理失效剪貼簿項目（`syncClipboardAfterMutation`）。
   - **輸入清理、並發與表單細節**：新增 `normalizeSafeContentType`（過濾 CRLF 與不安全 MIME）、`normalizeClipboardId`（限制 ID 字元／500 項上限與 `no-store`）、`normalizeBackupClientId` 及備份目錄 `addBackupDir`／`removeBackupDir` D1 CAS 原子重試與 200 筆上限；移除 `/api/distributed/init` 冗餘欄位、限制分享有效天數／到期上限防 `Date` 溢位、依 HTTPS 動態設定 `/api/share-access` Cookie `Secure` 旗標、強化 `jsString` 與 CSS `url(...)` 引號跳脫，並補上跨環境剪貼簿複製回退與操作錯誤處理。
7. **多媒體檔案直接顯示縮圖與快速預覽按鈕**（[`414861b`](https://github.com/marker1111014/R2-Cloud-Drive/commit/414861b)）
   - **圖片與影片即時縮圖**：於主網盤、`/shared` 公開分享頁及 `/s/` 條件分享頁（單檔與資料夾檢視）的格狀卡片（`.file-card-icon.is-media`）與清單列（`.file-row-thumb.is-media`）直接顯示圖片（JPG/PNG/GIF/WebP/AVIF/BMP/ICO）與影片（MP4/WebM/OGG/MOV/M4V/MKV/AVI）縮圖，並為影片縮圖加上播放角標（`.media-video-badge`）。
   - **惰性載入與頻寬／安全保護**：透過 `IntersectionObserver`（`observeMediaThumbnails`）僅針對目前可見檢視與可視範圍載入縮圖；影片採離線 `<video preload="metadata">` 限制最多 2 個並發擷取單張關鍵影格至 `<canvas>` JPEG 快取並立即釋放連線與解碼器，支援格狀／清單切換共享快取；自動略過超過上限的大型影像、不透明／毀損媒體平滑回退原本圖示，且刻意排除 `.svg` 縮圖以維持 XSS 防護。
   - **免選取單鍵預覽**：為主網盤與 `/shared` 可預覽檔案卡片及清單列操作區新增「預覽」按鈕（`visibility`），不需先選中檔案也能單擊直接開啟預覽視窗。
8. **全站人性化與操作效率全面升級（高／中／低優先級共 11 項）**（[`c19bce1`](https://github.com/marker1111014/R2-Cloud-Drive/commit/c19bce1)）
   - **觸控單擊直達與行動體驗**：於觸控／手機端無已選取項目時單擊資料夾直接進入、單擊檔案直開預覽／下載（核取方塊仍獨立負責多選），並於資料夾卡片與清單列補上一鍵「開啟資料夾」（`folder_open`）按鈕。
   - **目錄即時篩選與跨目錄全碟搜尋**：工具列新增即時關鍵字搜尋（`#dirSearchInput`）與類型分類下拉（資料夾／圖片／影片／音訊／文件／壓縮檔），搭配空結果引導畫面與後端 `GET /api/search` 全碟關鍵字＋路徑跳轉／直接預覽視窗（`#searchModal`）。
   - **預覽體驗、圖片縮放與編輯安全網**：預覽視窗新增「上一個／下一個」導覽按鈕、進度計數（`N / M`）與鍵盤 `←`／`→` 切換；圖片支援縮放按鈕與雙擊放大還原；純文字編輯器追蹤未儲存變更（`codeDirty`），關閉或離開頁面時跳出確認提醒。
   - **全頁拖曳上傳與資料夾結構保留**：於頁面任意處拖入檔案即顯示全域遮罩直接排隊上傳，並透過遞迴 `webkitGetAsEntry()`（完整分批讀取）與「選擇資料夾」（`webkitdirectory`）自動建立多層資料夾結構。
   - **上傳可中止、同名策略與背景迷你進度條**：支援單檔或一鍵「取消全部」（中止 XHR 與後端 Multipart／Distributed 工作階段）、關窗後右下角浮動進度條（`#uploadMiniBar`）、同名衝突處理選項（詢問／自動重新命名／覆蓋／略過）以及完成後局部無閃爍重新整理（`refreshDriveView`）。
   - **網格排序與狀態持久化**：新增格狀模式可用的排序下拉與升降冪切換鈕，表頭動態顯示排序箭頭並持久化至 `localStorage`。
   - **局部無閃爍更新、資料夾 ZIP 下載與可復原垃圾桶**：日常操作改用局部 DOM 刷新保留已載入縮圖與捲動位置；資料夾與右鍵下載支援零依賴前端 UTF-8 CRC-32 即時打包 ZIP；主介面刪除改走可復原垃圾桶（`/api/trash*` 與側邊欄「垃圾桶」＋Snackbar 一鍵復原），同時受孤兒清理保護，僅於「徹底刪除／清空」時釋放 R2 與節點空間（保留直接永久刪除 API 契約）。
   - **直覺移動目錄、拖放歸檔與持久化剪貼簿狀態**：新增目標資料夾選擇視窗（`#moveModal`，支援目錄建立與移動／複製）、同視窗拖曳項目至資料夾卡片／麵包屑路徑直接搬移，以及工具列常駐剪貼簿狀態膠囊（`#clipboardPill`）。
   - **統一 `Escape` 關閉、快捷鍵、節點就地編輯、詳細資訊與內建離線工具**：統一 `Escape` 層疊關閉所有彈窗／右鍵選單／側邊欄並新增桌面端 `Ctrl/Cmd+A/C/X/V`、`F2`、`Delete` 快捷鍵；儲存節點支援就地編輯名稱、權重與啟停（金鑰留空自動保留原值）；新增 `GET /api/file-info` 詳細資訊彈窗（含分散式分片分佈）；內建零外部依賴 ISO-18004 純 JS 分享 QR Code 產生器與防 XSS 的 Markdown 渲染預覽切換，並將更新檢查來源對齊本 Fork 倉庫。
9. **純前端安全模式 Office 文件線上預覽（`.docx` / `.xlsx` / `.xls` / `.csv` / `.pptx`）**
   - **隱私零外洩設計**：所有文件均透過同源憑證抓取至瀏覽器記憶體內解析渲染，檔案內容不經過任何第三方線上檢視伺服器；依賴套件僅於預覽 Office 檔案時按需動態載入。
   - **分格式安全渲染**：`.docx` 以 `jszip` + `docx-preview` 渲染於嚴格禁止腳本執行的 `sandbox="allow-same-origin"` + CSP `default-src 'none'` 隔離框架；`.xlsx` / `.xls` / `.csv` 透過 `SheetJS` 解析並以純文字節點渲染多工作表分頁表格（單表上限 5,000 列防卡頓）；`.pptx` 以 `JSZip` + `DOMParser` 解析投影片文字與內嵌圖片（關閉預覽時自動釋放 `Blob` URL）；舊版二進位 `.doc` / `.ppt` 與超過 30 MB 檔案則優雅提示下載。
10. **七項常用人性化功能與網站分頁圖示（Favicon / PWA）**
    - **`.zip` 壓縮檔線上檢視與單檔解壓**：瀏覽器端以 `JSZip` 解析壓縮包目錄（上限 30 MB），支援單檔一鍵下載與純文字／圖片項目即時內嵌預覽。
    - **最近檔案與大檔案排行**：新增 `GET /api/special-list?mode=recent|large` 與側邊欄快速存取分頁（`#specialListModal`），一鍵預覽或跳轉所在資料夾。
    - **我的最愛（星號收藏）**：新增 `GET/POST /api/starred` 儲存於 D1 KV（無需改表），支援右鍵選單收藏／取消收藏與側邊欄「我的最愛」集中管理。
    - **圖片 90° 旋轉與影音播放倍速**：預覽圖片新增左／右旋轉 90° 按鈕；影片與音訊新增 `1x / 1.25x / 1.5x / 2x` 倍速選擇並持久化至 `localStorage`。
    - **批次重新命名**：選取 2 個以上項目時於選取列顯示批次改名鈕，支援「加上前綴／後綴」、「尋找並取代」與「序號遞增」三種模式及即時改名預覽。
    - **程式編輯器行號／自動換行與工具列「新增筆記」**：編輯器左側新增同步捲動行號欄與自動換行切換鈕；工具列新增「新增筆記」可快速建立 `.md`／`.txt`／`.json` 並立即開啟編輯。
    - **PWA 支援與專屬 SVG 網站小圖示**：公開提供 `/favicon.svg`、`/icon.svg`（Material 藍雲端硬碟識別圖示）與 `/manifest.webmanifest`，支援瀏覽器分頁識別及加入主畫面／桌面安裝。

- **檢視改動差異**：[與原專案逐行對比（Compare）](https://github.com/marker1111014/R2-Cloud-Drive/compare/HandsomeMJZ:R2-Cloud-Drive:main...marker1111014:R2-Cloud-Drive:main) ｜ [完整 Commit 紀錄](https://github.com/marker1111014/R2-Cloud-Drive/commits/main)
- **更新提醒說明**：頁尾仍保留原作者連結 `Github@HandsomeMJZ` 與原始授權文件；程式內之版本更新檢查網址（`version.json`）已切換為指向本 Fork 倉庫 `marker1111014/R2-Cloud-Drive`。

---

![截图](https://cloud.mjz.qzz.io/api/download?path=shared%2F%E6%9C%8D%E5%8A%A1%E7%AB%AF.png)

适用于桌面版的客户端[R2-Cloud-Driver-Client](https://github.com/HandsomeMJZ/R2-Cloud-Drive-Client):

![截图](https://cloud.mjz.qzz.io/api/download?path=shared%2F%E5%AE%A2%E6%88%B7%E7%AB%AF.png)

## 功能特性

- 📁 **文件管理**：上传、下载、删除、重命名、新建文件夹
- 🔄 **两种视图**：网格视图 / 列表视图，支持排序
- ✂️ **复制/剪切/粘贴**：通过 D1 持久化剪贴板，跨页面导航不丢失，粘贴完成后自动刷新当前目录
- 🗂️ **D1 路径映射**：R2 对象全部存储在桶根目录，文件夹、复制、剪切、移动、重命名都通过 D1 文件表和目录索引映射虚拟路径
- 🗑 **极速删除**：v1.1.4 重构删除流程，采用 D1 批量操作 + 异步 R2 清理，删除大文件夹速度提升 50-100 倍
- 🔗 **共享文件夹**：`/shared` 路径公开只读共享，无需登录即可下载
- 🔗 **自定义分享链接**：文件和目录分享支持设置 `/s/自定义后缀`，可编辑密码、有效期和访问次数
- 📥 **分享下载直链**：免密码的单文件分享可在分享页面、分享设置和分享管理中复制下载直链
- 🗂️ **分享管理**：左侧菜单统一查看全部分享，支持搜索路径或后缀、编辑、复制、刷新链接和取消分享；顶部也提供入口
- 📦 **大文件分片上传**：大于 512 KiB 的文件自动走分布式存储（优先）或 R2 Multipart Upload 回退，突破单次请求大小限制
- 🌐 **多账号存储节点**：主控账号和外部节点一起参与均衡，超过 512 KiB 的文件按节点容量均衡切片，并优先补齐新增空节点
- 📥 **大文件分段下载**：支持 HTTP Range，网页端大文件会显示进度、实时速度并分段保存
- 🌙 **夜间模式**：深色主题切换，自动记住偏好
- 📊 **容量显示**：默认显示总容量使用情况，点击后展开每个节点的容量明细（每个账号/节点默认 10 GB）
- 🖱️ **右键菜单**：文件/文件夹右键支持复制、剪切、粘贴、下载、重命名、复制链接和删除
- 🎯 **单击选中，双击操作**：单击选中文件，双击下载/进入文件夹
- 📤 **拖拽上传**：支持拖拽文件上传，显示上传进度
- 🧹 **孤儿文件清扫**：未选中文件时点击删除按钮，可扫描并清理 R2 中未被引用的残留对象，释放存储空间
- 🧹 **清理空间入口**：左侧菜单新增“清理空间”，对应原有孤儿文件清理能力
- ✅ **全选与剪切粘贴**：支持全选当前目录项目，复制 / 剪切后进入目标目录粘贴
- 🚀 **上传速度展示**：上传进度显示百分比、已上传大小和实时速度
- 🎨 **界面风格切换**：支持默认风格与 `By Hollow_Lie` 毛玻璃风格切换，并可上传自定义壁纸
- 👁️ **分享预览**：分享页面支持像主页一样点击文件预览，右上角下载
- 📝 **代码编辑**：txt、py、c、yaml 等纯文本 / 代码文件支持在线高亮预览与编辑保存
- 👓 **R2 源文件浏览**：存储节点弹窗内可查看各节点（含主控账号）R2 存储桶中的对象列表，支持分页加载
- 🔔 **版本更新检查**：页脚版本号悬停可查看更新状态，自动对比 GitHub 仓库 `version.json`，有新版本时红色角标提示；点击版本号可强制重新检查

## 分享功能使用说明

1. 选择文件或目录，打开“分享设置”，填写“分享链接后缀”，例如 `my-file`，生成的地址为 `https://你的域名/s/my-file`。
2. 后缀支持 1–64 位英文字母、数字、下划线和短横线，以字母或数字开头；统一转成小写，留空自动生成随机值。已占用的后缀会提示更换。
3. 对于没有访问密码的单文件分享，分享记录中会显示“复制下载直链”；访客打开分享页面也能复制。直链形如 `https://你的域名/api/share-download?id=my-file`，无需先打开分享页面。
4. 左侧“分享管理”可查看全部文件和目录的分享记录，按路径或后缀搜索，再进行编辑、复制、刷新链接和取消分享。
5. 修改后缀会让旧分享地址和旧直链失效；“刷新链接”会换成新的随机后缀并重置访问计数。修改后缀时保留原密码、有效期和访问计数。
6. 下载直链仍受分享有效期、密码和当前访问次数限制约束。访问次数沿用原项目的分享页面访问计数规则，下载请求本身不增加计数；次数用完后下载也会被拒绝。

## 界面与编辑功能

1. 左侧或顶部点击“界面设置”，可在“默认”和 `By Hollow_Lie` 两套 UI 风格之间切换。
2. 同一弹窗可上传自定义壁纸，壁纸存储在当前 R2 桶中并缓存在浏览器本地，最大 8MB；同版本刷新页面不会重复下载，清理空间时会自动保护该壁纸对象。
3. 文件列表支持全选按钮；复制 / 剪切后可进入目标目录点击“粘贴”，剪切中的项目会有半透明状态提示。
4. 上传任务会显示实时速度、已上传大小和进度百分比。
5. 主页和分享页点击可预览图片、视频、音频、PDF 和文本 / 代码文件，预览弹窗右上角可下载。
6. 在主页预览 txt、md、py、c、cpp、json、yaml、ini、sh 等纯文本文件时可直接编辑，支持基础代码高亮和 `Ctrl+S` / `Cmd+S` 保存；分享页预览为只读。

### 已有部署升级

将本项目的 **`worker.js` 完整内容**替换到 Cloudflare Worker 在线编辑器并点击 **Deploy** 即可，无需构建。继续使用原有的 `R2_BUCKET`、`DB` 绑定及环境变量，已有随机分享链接兼容。新功能无需增加绑定或手动迁移数据库；D1 通过主键约束防止同一后缀并发创建时覆盖已有分享。

### 分享 API 扩展

- `POST /api/shares`：在原有请求体中增加可选的 `suffix` 字段；不填或留空则自动生成。
- `PUT /api/shares?id=原后缀`：传入 `suffix` 修改后缀；省略该字段保留原地址，传空字符串生成随机地址。以返回的 `share.id` / `share.url` 为准。
- 分享对象新增 `downloadUrl` 字段：仅免密码的单文件分享返回相对下载地址，其余情况为空字符串。
- `GET /api/shares` 返回全部分享，`GET /api/shares?path=路径` 返回该文件或目录的分享，管理接口沿用站点登录认证。

## 部署教程

### 前置条件

- [Cloudflare](https://dash.cloudflare.com/) 账号
- [PayPal](https://www.paypal.com/) 你的 cloudflare 账号必须绑定 PayPal，否则无法创建 R2 存储桶

## 部署教程

### 步骤 1：创建 R2 存储桶

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. 左侧菜单进入 **R2 Object Storage**
3. 点击 **Create bucket**
4. 输入存储桶名称，例如 `my-cloud-drive`
5. 点击 **Create bucket**

### 步骤 2：创建 D1 数据库

1. 左侧菜单进入 **Workers & Pages**
2. 进入 **D1 SQL Database**
3. 点击 **Create database**
4. 输入数据库名称，例如 `r2-cloud-drive-db`
5. 点击 **Create**

### 步骤 3：创建 Worker 并粘贴代码

1. 左侧菜单进入 **Workers & Pages**
2. 点击 **Create application** 或 **Create**
3. 选择 **Worker**
4. 输入 Worker 名称，例如 `r2-cloud-drive`
5. 创建后进入 Worker 的在线编辑器
6. 删除默认示例代码，把本项目的 `worker.js` 全部内容粘贴进去
7. 点击 **Deploy** 保存部署

### 步骤 4：绑定 R2 和 D1

进入刚创建的 Worker 后，按下面方式添加绑定：

1. 打开 **Settings**
2. 进入 **Bindings**
3. 点击 **Add binding**
4. 选择 **R2 bucket**
5. Variable name 填写 `R2_BUCKET`
6. R2 bucket 选择步骤 1 创建的存储桶
7. 保存
8. 再次点击 **Add binding**
9. 选择 **D1 database**
10. Variable name 填写 `DB`
11. D1 database 选择步骤 2 创建的数据库
12. 保存并点击 **Deploy**

> 注意：绑定名称必须完全一致，代码里使用的是 `env.R2_BUCKET` 和 `env.DB`。

> D1 表会由 Worker 首次访问时自动创建，不需要手动执行建表 SQL。

### 步骤 5：设置变量和密钥（可选）

| 变量名                   | 说明                                                                | 是否必须 | 默认值           |
| ------------------------ | ------------------------------------------------------------------- | -------- | ---------------- |
| `ACCESS_PASSWORD`        | 访问密码，不设置则为公开访问                                        | 可选     | 无               |
| `SITE_TITLE`             | 站点标题                                                            | 可选     | `R2 云盘`        |
| `CLOUD_ICON_URL`         | 云盘图标图片链接                                                    | 可选     | 橙色圆角云朵图标 |
| `LOGIN_BACKGROUND_URL`   | 登录页背景图片链接                                                  | 可选     | 淡灰色背景       |
| `STORAGE_NODE_TOKEN`     | 存储节点密钥，节点 Worker 用于接收主控上传分片                      | 可选     | 无               |
| `DOWNLOAD_RANGE_SIZE_MB` | 服务端拼接分布式文件时的内部读取片段大小（MiB），范围 1~32，默认 32 | 可选     | 32               |

设置方法：

1. 进入 Worker 的 **Settings**
2. 打开 **Variables and Secrets**
3. 点击 **Add**
4. 选择变量类型：
   - `ACCESS_PASSWORD` 建议选择 **Secret**
   - `STORAGE_NODE_TOKEN` 建议选择 **Secret**
   - `SITE_TITLE`、`CLOUD_ICON_URL`、`LOGIN_BACKGROUND_URL` 可选择普通文本变量
5. 填写变量名和值
6. 点击 **Save**
7. 点击 **Deploy** 让配置生效

### 步骤 6：访问 Worker

部署成功后，在 Worker 页面可以看到一个 `https://你的项目名.你的账号.workers.dev` 地址，打开即可访问云盘。

### 步骤 7：自定义域名（可选）

在 Cloudflare Dashboard → Workers & Pages → 你的项目 → Triggers → Custom Domains 中添加你的域名。

## 使用说明

### 管理员操作

1. 访问你的 Worker 地址
2. 如果设置了密码，输入密码登录
3. 进入主界面后可以：

| 操作            | 方式                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| 上传文件        | 点击「上传」按钮或拖拽文件到页面                                          |
| 新建文件夹      | 点击「新建文件夹」                                                        |
| 选中文件/文件夹 | 单击（蓝色高亮）                                                          |
| 下载文件        | 双击文件，或选中后点击操作栏「下载」                                      |
| 进入文件夹      | 双击文件夹                                                                |
| 复制文件        | 选中 → 点击「复制」→ 进入目标文件夹 → 点击「粘贴」，完成后页面自动刷新 |
| 剪切文件        | 选中 → 点击「剪切」→ 进入目标文件夹 → 点击「粘贴」，完成后页面自动刷新 |
| 重命名          | 选中单个文件/文件夹 → 点击「重命名」                                     |
| 删除            | 选中 → 点击「删除」                                                      |
| 切换视图        | 点击工具栏的网格/列表切换按钮                                             |
| 夜间模式        | 点击顶部的月亮/太阳图标                                                   |

### 大文件上传

网页端上传大于 512 KiB 的文件时会优先尝试分布式上传：主控账号和外部存储节点都会加入分配池，按已用容量/总容量均衡保存分片；如果没有配置外部节点，则分片会落到主控账号。分配采用**平方加权轮询算法**（剩余容量的平方作为权重），新增空节点会因剩余容量大而获得指数级优先分配，快速填补容量差距；主控 R2 只保存 manifest 索引。如果分布式上传失败（如节点不可用），会自动回退到 R2 Multipart Upload。

每个分片最大 90 MiB（Cloudflare Free/Pro 单次请求体限制为 100 MB），分布式上传和 R2 Multipart Upload 都最多支持 10,000 个 part。

### 多账号存储节点

多账号容量合并采用“主控账号 + 多个存储节点 + manifest 索引”：

1. 主控 Worker 负责登录、D1 文件表、manifest 索引、下载拼接。
2. 主控账号和存储节点 Worker 都可以保存大文件分片。
3. 大文件上传时，浏览器把每个分片直接上传到主控账号或不同存储节点。
4. 上传完成后，主控在当前 R2 根目录写入一个 manifest 文件，并在 D1 文件表中映射到目标路径。
5. 下载时主控按 manifest 顺序读取节点分片并拼接返回。

### 大文件下载

`/api/download` 支持 `Range` 请求。网页端下载 512 MiB 及以上文件时，会优先使用浏览器 File System Access API 分段保存文件，并在操作栏显示进度条、已下载大小和实时速度。

为了降低 Cloudflare Worker 单次调用的子请求压力，网页端每 512 MiB 发起一次新的 Range 下载请求；主控 Worker 再按 32 MiB 小段从存储节点读取并校验长度。建议使用 Chrome 或 Edge 下载超大文件；不支持 `showSaveFilePicker` 的浏览器会回退到普通浏览器下载。

添加节点步骤：

1. 在另一个 Cloudflare 账号中按同样方法部署本项目 Worker，并绑定该账号自己的 R2 存储桶。
2. 在该节点 Worker 的 **Variables and Secrets** 中添加 `STORAGE_NODE_TOKEN`，值自定义为一串足够长的密钥。
3. 回到主控 Worker 页面，点击顶部或侧边栏的「存储节点」按钮。
4. 填写节点名称、节点 Worker 地址、节点密钥。
5. 点击「添加节点」后，节点配置会保存到主控的 D1 中。
6. 点击节点右侧的 📂 按钮可查看该节点 R2 中的文件对象，支持分页浏览。

分片分配采用**平方加权轮询**：每次分配分片时，按"剩余容量² ÷ 已分配次数"计算得分，剩余容量 2 倍的节点获得 4 倍权重。同时结合主控 D1 中的节点用量估算，避免节点 R2 容量列表延迟导致连续上传分配不准；新增节点通常占用率最低，因此会大幅优先获得后续分片，直到整体趋于均衡。

注意：manifest 不保存节点密钥；节点密钥保存在主控 D1 中。删除分布式文件时，主控会按 manifest 清理各节点上的分片。

容量显示会把主控账号和所有已添加节点合并计算。默认每个账号/节点按 10 GB 计入总容量；例如主控加 2 个节点时，总容量显示为 30 GB。点击侧边栏底部容量区域可展开查看每个节点的使用情况。

### 共享文件夹

1. 创建根目录下的文件夹 `shared`
2. 在此目录下上传需要公开分享的文件
3. 未登录用户可通过 `https://你的域名/shared` 访问和下载这些文件
4. 共享文件夹支持子目录结构

### 存储路径映射

文件实体都会写入 R2 存储桶根目录，不再用 R2 key 前缀模拟目录。D1 中的文件表负责映射虚拟路径，例如 `shared/1.zip` 可以映射到根目录的 `1.zip`，如果根目录文件名冲突则会生成唯一 storage key。每个目录还会维护独立的 D1 目录索引，列表接口优先读取索引。新建文件夹、复制、剪切、移动、重命名和删除都会同步更新 D1 映射表和目录索引；只有最后一个映射被删除时，才会清理对应 R2 对象或分布式分片。

## 项目结构

```
r2-cloud-drive/
├── worker.js          # 主程序（Cloudflare Worker）
├── README.MD          # 本文件
├── TECHNICAL_DOC.MD   # 技术文档
├── API说明文档.MD     # 客户端/API 对接说明
└── version.json       # 版本信息，用于前端自动检查更新
```

## 技术栈

- **运行时**：Cloudflare Workers
- **存储**：Cloudflare R2（文件存储）
- **元数据**：Cloudflare D1（文件路径映射、目录索引、剪贴板持久化、节点配置、节点用量估算）
- **前端**：纯 HTML + CSS + JavaScript（Material Design 风格）
- **图标**：Material Icons Round（通过国内 BootCDN 加载，兼容大陆网络）

## 常见问题

**Q：上传或新建文件夹后看不到？**
A：当前版本会维护 D1 目录索引，上传、新建文件夹、删除、移动后列表会更快同步；如果浏览器仍停留在旧页面，可以手动刷新一次。

**Q：复制/粘贴后页面刷新，数据丢失？**
A：本系统使用 D1 存储剪贴板数据，跨页面导航不会丢失。粘贴成功后页面会自动刷新当前目录；如果粘贴按钮不可用，请先执行复制/剪切操作。

**Q：如何清空剪贴板？**
A：复制/剪切后 Snackbar 会出现「清除」按钮，点击即可清除剪贴板数据。

**Q：共享文件放在哪里？**
A：共享文件夹对应 D1 文件表中的 `shared` 虚拟目录；真实 R2 对象仍存储在桶根目录。
