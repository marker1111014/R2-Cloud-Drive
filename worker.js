/**
 * R2 Cloud Drive - Cloudflare Worker
 * Material Design Style
 * By HandsomeMJZ
 * ============================================
 * 配置说明 (Configuration)
 * ============================================
 *
 * 1. R2 存储桶 (必须)
 *    在 wrangler.toml 中绑定 R2 存储桶:
 *    [[r2_buckets]]
 *    binding = "R2_BUCKET"
 *    bucket_name = "your-bucket-name"
 *
 * 2. D1 数据库 (必须 - 用于文件路径映射和上传会话)
 *    在 wrangler.toml 中绑定 D1:
 *    [[d1_databases]]
 *    binding = "DB"
 *    database_name = "your-db-name"
 *    database_id = "your-database-id"
 *
 * 3. 访问密码 (可选 - 不设置则为公开访问)
 *    在 Worker 环境变量中设置:
 *    ACCESS_PASSWORD = "your-password"
 *
 * 4. 站点标题 (可选)
 *    SITE_TITLE = "My Cloud Drive"
 *
 * 5. 云盘图标 (可选 - 图片链接)
 *    CLOUD_ICON_URL = "https://example.com/icon.png"
 *
 * 6. 登录页背景图 (可选 - 图片链接，不设置则为淡灰色)
 *    LOGIN_BACKGROUND_URL = "https://example.com/login-bg.jpg"
 *
 * 7. 存储节点密钥 (可选 - 节点 Worker 接收分片时使用)
 *    STORAGE_NODE_TOKEN = "your-node-token"
 */

const MIME_TYPES = {
  // Images
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp',
  // Videos
  mp4: 'video/mp4', webm: 'video/webm', ogg: 'video/ogg', avi: 'video/x-msvideo',
  mov: 'video/quicktime', m4v: 'video/mp4', mkv: 'video/x-matroska',
  // Audio
  mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac',
  m4a: 'audio/mp4', opus: 'audio/opus',
  // Documents
  pdf: 'application/pdf', doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Text
  txt: 'text/plain', md: 'text/markdown', csv: 'text/csv',
  html: 'text/html', css: 'text/css', js: 'text/javascript',
  json: 'application/json', xml: 'application/xml',
  // Archives
  zip: 'application/zip', tar: 'application/x-tar', gz: 'application/gzip',
  rar: 'application/x-rar-compressed', '7z': 'application/x-7z-compressed',
};

function getMimeType(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function getFileIcon(filename) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico'];
  const videoExts = ['mp4', 'webm', 'ogg', 'avi', 'mov', 'm4v', 'mkv'];
  const audioExts = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus'];
  const docExts = ['pdf', 'doc', 'docx'];
  const sheetExts = ['xls', 'xlsx', 'csv'];
  const slideExts = ['ppt', 'pptx'];
  const codeExts = ['js', 'ts', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'rb', 'php', 'html', 'css', 'json', 'xml', 'yaml', 'yml'];
  const archiveExts = ['zip', 'tar', 'gz', 'rar', '7z'];
  const textExts = ['txt', 'md', 'log'];

  if (imageExts.includes(ext)) return { icon: 'image', color: '#34A853' };
  if (videoExts.includes(ext)) return { icon: 'movie', color: '#EA4335' };
  if (audioExts.includes(ext)) return { icon: 'audio_file', color: '#FBBC04' };
  if (docExts.includes(ext)) return { icon: 'description', color: '#4285F4' };
  if (sheetExts.includes(ext)) return { icon: 'table_chart', color: '#34A853' };
  if (slideExts.includes(ext)) return { icon: 'slideshow', color: '#FF6D00' };
  if (codeExts.includes(ext)) return { icon: 'code', color: '#9C27B0' };
  if (archiveExts.includes(ext)) return { icon: 'folder_zip', color: '#795548' };
  if (textExts.includes(ext)) return { icon: 'article', color: '#607D8B' };
  return { icon: 'insert_drive_file', color: '#5F6368' };
}

const THUMB_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'bmp', 'ico']);
const THUMB_VIDEO_EXTS = new Set(['mp4', 'webm', 'ogg', 'avi', 'mov', 'm4v', 'mkv']);
const PREVIEWABLE_EXTS = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'bmp', 'ico',
  'mp4', 'webm', 'ogg', 'avi', 'mov', 'm4v', 'mkv',
  'mp3', 'wav', 'flac', 'aac', 'm4a', 'opus',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'zip',
  'txt', 'md', 'html', 'css', 'js', 'ts', 'py', 'java', 'c', 'cpp', 'h', 'hpp',
  'go', 'rs', 'rb', 'php', 'json', 'xml', 'yaml', 'yml', 'log', 'sh', 'bash',
  'sql', 'conf', 'ini', 'cfg', 'toml', 'env', 'gitignore', 'makefile', 'dockerfile',
  'cmake', 'gradle', 'svelte', 'vue', 'jsx', 'tsx', 'mjs', 'cjs'
]);

function getMediaThumbKind(filename = '') {
  const name = String(filename || '');
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return '';
  const ext = name.slice(dot + 1).toLowerCase();
  if (THUMB_IMAGE_EXTS.has(ext)) return 'image';
  if (THUMB_VIDEO_EXTS.has(ext)) return 'video';
  return '';
}

function isPreviewableFilename(filename = '') {
  const name = String(filename || '');
  const dot = name.lastIndexOf('.');
  const ext = (dot >= 0 ? name.slice(dot + 1) : name).toLowerCase();
  return PREVIEWABLE_EXTS.has(ext);
}

function renderCardMediaBox(fileName, thumbPath, size, icon, color, isSingleShare = false) {
  const thumbKind = getMediaThumbKind(fileName);
  const cls = 'file-card-icon' + (thumbKind ? ' is-media' : '') + (isSingleShare ? ' single-share-media' : '');
  const attrs = thumbKind
    ? ` data-thumb-kind="${thumbKind}" data-thumb-path="${escapeAttr(thumbPath)}" data-thumb-size="${Number(size) || 0}"`
    : '';
  const playBadge = thumbKind === 'video'
    ? '<span class="media-video-badge" aria-hidden="true"><span class="material-icons-round">play_arrow</span></span>'
    : '';
  const iconSize = isSingleShare ? 40 : 32;
  return `<div class="${cls}" style="background:${color}18"${attrs}><span class="material-icons-round file-thumb-fallback" style="color:${color};font-size:${iconSize}px">${icon}</span>${playBadge}</div>`;
}

function renderRowMediaThumb(fileName, thumbPath, size, icon, color) {
  const thumbKind = getMediaThumbKind(fileName);
  const cls = 'file-row-thumb' + (thumbKind ? ' is-media' : '');
  const attrs = thumbKind
    ? ` data-thumb-kind="${thumbKind}" data-thumb-path="${escapeAttr(thumbPath)}" data-thumb-size="${Number(size) || 0}"`
    : '';
  const playDot = thumbKind === 'video'
    ? '<span class="media-video-badge compact" aria-hidden="true"><span class="material-icons-round">play_arrow</span></span>'
    : '';
  return `<span class="${cls}"${thumbKind ? ` style="background:${color}18"` : ''}${attrs}><span class="material-icons-round file-thumb-fallback" style="color:${color};font-size:22px">${icon}</span>${playDot}</span>`;
}

function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

const DEFAULT_LANG = 'zh-TW';
const LANG_COOKIE = 'r2drive_lang';

function normalizeLang(lang = '') {
  return String(lang || '').trim() === 'zh-CN' ? 'zh-CN' : 'zh-TW';
}

const I18N_MESSAGES = {
  'zh-TW': {
    'common.siteTitle': 'R2 雲端硬碟',
    'common.langToggleBadge': '繁',
    'common.langToggleTitle': '目前語言：繁體中文（點擊切換為简体中文）',
    'common.footerDisclaimer': '使用者儲存之內容須符合當地法律法規，本程式不承擔法律責任。',
    'common.mainAccount': '主控帳號',
    'common.localBucket': '本機 R2 儲存桶',
    'common.close': '關閉',
    'common.cancel': '取消',
    'common.save': '儲存',
    'common.copy': '複製',
    'common.edit': '編輯',
    'common.delete': '刪除',
    'common.refresh': '重新整理',
    'common.unknownError': '未知錯誤',
    'common.loading': '載入中...',
    'common.folder': '資料夾',
    'common.done': '完成',

    'login.titleSuffix': '登入',
    'login.subtitle': '安全存取您的雲端檔案',
    'login.pwdLabel': '存取密碼',
    'login.pwdPlaceholder': '請輸入密碼',
    'login.submit': '登入',
    'login.visitShared': '前往共享資料夾',
    'login.invalidPwd': '密碼錯誤，請重試',
    'auth.rateLimited': '嘗試次數過多，請於 {seconds} 秒後再試',

    'shared.titleSuffix': '共享',
    'shared.folder': '共享資料夾',
    'shared.loginManage': '登入管理',
    'shared.tipLabel': '提示',
    'shared.notice': '此資料夾內容公開共享，僅支援下載檢視。如需管理檔案，請登入帳號。',
    'shared.emptyTitle': '共享資料夾為空',
    'shared.emptyDesc': '管理員尚未分享任何檔案到共享資料夾',

    'share.titleSuffix': '分享',
    'share.accessTitleSuffix': '分享驗證',
    'share.fileTitleSuffix': '分享檔案',
    'share.folderTitleSuffix': '分享目錄',
    'share.notFoundTitle': '分享不存在',
    'share.notFoundMsg': '這個分享連結不存在或已被刪除。',
    'share.unavailableTitle': '分享不可用',
    'share.accessLimitMsg': '這個分享連結的存取次數已用完。',
    'share.expiredMsg': '這個分享連結已過期。',
    'share.fileNotFoundTitle': '檔案不存在',
    'share.fileNotFoundMsg': '分享的檔案已被移動或刪除。',
    'share.protectedTitle': '受保護的分享',
    'share.pwdLabel': '分享密碼',
    'share.pwdPlaceholder': '請輸入分享密碼',
    'share.unlockBtn': '開啟分享',
    'share.unlockInvalid': '密碼錯誤或分享不可用',
    'share.unlockFailed': '開啟失敗，請稍後重試',
    'share.errNotFound': '分享不存在',
    'share.errLimitReached': '分享存取次數已達上限',
    'share.errExpired': '分享已過期',
    'share.errPasswordIncorrect': '分享密碼錯誤',
    'share.suffixInvalid': '分享後綴須為 1–64 位英文字母、數字、底線或短橫線，且以字母或數字開頭',
    'share.suffixTaken': '分享後綴已被使用，請更換',
    'share.fileBreadcrumb': '分享檔案',
    'share.copyDirectLink': '複製下載直鏈',
    'share.directLinkHint': '直鏈無須登入或密碼，分享過期、存取次數用完或取消分享後失效。',
    'share.folderSidebar': '分享目錄',
    'share.ruleLabel': '分享規則',
    'share.dirEmptyTitle': '目錄為空',
    'share.dirEmptyDesc': '這個分享目錄下暫無可存取檔案',
    'share.expiresAt': '有效期限至 {date}',
    'share.permanent': '永久有效',
    'share.accessCountLimit': '已存取 {count} / {max} 次',
    'share.accessCount': '已存取 {count} 次',
    'share.modalManageTitle': '分享管理',
    'share.modalSettingsTitle': '分享設定',
    'share.targetLabel': '分享對象',
    'share.allTargets': '全部檔案和目錄的分享',
    'share.searchPlaceholder': '搜尋分享路徑或後綴',
    'share.searchAria': '搜尋分享',
    'share.suffixLabel': '分享連結後綴 /s/',
    'share.suffixPlaceholder': '例如 my-file，留空自動產生',
    'share.suffixHint': '1–64 位字母、數字、底線或短橫線，以字母或數字開頭，統一轉為小寫。修改後舊分享連結與直鏈將失效；重新產生連結會換成隨機後綴。',
    'share.pwdPlaceholderDefault': '留空表示無需密碼',
    'share.pwdHintCreate': '建立新分享時留空表示無需密碼',
    'share.clearPwd': '移除目前密碼',
    'share.daysLabel': '有效天數',
    'share.daysHint': '0 或留空表示永久有效',
    'share.maxAccessLabel': '存取次數',
    'share.maxAccessHint': '0 或留空表示不限次數',
    'share.createdHint': '分享連結已建立',
    'share.loadingRecords': '正在載入分享紀錄...',
    'share.newBtn': '新增分享',
    'share.createBtn': '建立分享',
    'share.saveChanges': '儲存修改',
    'share.saving': '儲存中...',
    'share.creating': '建立中...',
    'share.invalidDays': '有效天數格式不正確',
    'share.invalidMaxAccess': '存取次數格式不正確',
    'share.updated': '分享設定已更新',
    'share.createdAndCopied': '分享連結已建立並複製',
    'share.updateFailed': '更新分享失敗：',
    'share.createFailed': '建立分享失敗：',
    'share.linkCopied': '分享連結已複製',
    'share.directLinkCopied': '下載直鏈已複製',
    'share.manualCopyDirectLink': '請手動複製下載直鏈',
    'share.needPwd': '需要密碼',
    'share.noPwd': '無需密碼',
    'share.reasonExpired': '已過期',
    'share.reasonLimit': '存取次數已用完',
    'share.reasonNotFound': '分享不存在',
    'share.inactivePrefix': ' · 已失效：',
    'share.noRecords': '暫無分享紀錄',
    'share.typeFolder': '目錄：',
    'share.typeFile': '檔案：',
    'share.refreshLink': '重新產生連結',
    'share.cancelShare': '取消分享',
    'share.loadRecordsFailed': '分享紀錄載入失敗',
    'share.pwdKeepHint': '留空則保留原密碼',
    'share.pwdNewPlaceholder': '輸入新密碼',
    'share.pwdEditHint': '編輯分享時，密碼留空表示保持不變',
    'share.backToAll': '返回全部分享',
    'share.cancelled': '分享已取消',
    'share.cancelFailed': '取消分享失敗：',
    'share.refreshedAndCopied': '分享連結已重新產生並複製',
    'share.refreshFailed': '重新產生連結失敗：',
    'share.selectOneToShare': '請選擇一個檔案或目錄再分享',
    'share.metaLimit': '存取 {count} / {max} 次',

    'drive.darkMode': '夜間模式',
    'drive.storageNodes': '儲存節點',
    'drive.shareManager': '分享管理',
    'drive.uiSettings': '介面設定',
    'drive.logout': '登出',
    'drive.myDrive': '我的雲端硬碟',
    'drive.uploadFile': '上傳檔案',
    'drive.quickAccess': '快速存取',
    'drive.rootDir': '根目錄',
    'drive.cleanupMenu': '清理空間',
    'drive.viewStorageDetails': '檢視容量明細',
    'drive.dirStats': '{files} 個檔案，{folders} 個資料夾',
    'drive.calculating': '計算中...',
    'drive.upload': '上傳',
    'drive.newFolder': '新增資料夾',
    'drive.gridView': '格狀檢視',
    'drive.listView': '清單檢視',
    'drive.selectAllToggle': '全選 / 取消全選',
    'drive.selectAll': '全選',
    'drive.unselected': '未選取',
    'drive.copy': '複製',
    'drive.cut': '剪下',
    'drive.paste': '貼上',
    'drive.preview': '預覽',
    'drive.rename': '重新命名',
    'drive.download': '下載',
    'drive.delete': '刪除',
    'drive.emptyTitle': '此資料夾為空',
    'drive.emptyDesc': '點擊「上傳」按鈕開始上傳檔案，或建立新資料夾',
    'drive.uploadNow': '立即上傳',
    'drive.colName': '名稱',
    'drive.colSize': '大小',
    'drive.colDate': '修改時間',
    'drive.colAction': '操作',
    'drive.select': '選取',
    'drive.more': '更多',
    'drive.clearSelection': '取消選取',
    'drive.selectedBarCount': '已選取 {n} 個',
    'drive.actionSelectedCount': '已選 {n} 項',
    'drive.menu': '選單',
    'drive.noPasswordWarning': '尚未設定存取密碼（ACCESS_PASSWORD），目前所有人皆可管理與刪除檔案，建議儘速於 Worker 環境變數設定 ACCESS_PASSWORD。',

    'ctx.shareSettings': '分享設定',
    'ctx.copyLink': '複製連結',

    'preview.title': '預覽',
    'preview.imgFailTitle': '圖片載入失敗',
    'preview.imgFailDesc': '請嘗試下載檢視',
    'preview.tooLarge': '檔案過大，無法線上預覽或編輯，請下載檢視。',
    'preview.loadFail': '檔案載入失敗，請嘗試下載檢視。',
    'preview.officeTitle': '暫不支援線上預覽',
    'preview.officeDesc': 'Office / WPS 文件暫不支援線上預覽，請下載後使用本機軟體檢視。',
    'preview.downloadFile': '下載檔案',
    'preview.unsupportedTitle': '暫不支援預覽',
    'preview.unsupportedDesc': '此檔案類型暫不支援線上預覽，請下載檢視。',
    'preview.plainTextPrefix': '純文字 / ',
    'preview.readOnlyHint': '分享預覽唯讀',
    'preview.editableHint': '可編輯，Ctrl+S 儲存',
    'preview.saving': '儲存中...',
    'preview.saveFailed': '儲存失敗',
    'preview.savedAt': '已儲存 {time}',
    'preview.fileSaved': '檔案已儲存',
    'preview.saveFailedPrefix': '儲存失敗：{msg}',

    'clipboard.selectCopy': '請先選擇要複製的檔案或資料夾',
    'clipboard.copied': '已複製 {n} 項，請進入目標資料夾後貼上',
    'clipboard.clear': '清除',
    'clipboard.selectCut': '請先選擇要剪下的檔案或資料夾',
    'clipboard.cut': '已剪下 {n} 項，請進入目標資料夾後貼上',
    'clipboard.empty': '剪貼簿為空，請先複製或剪下',
    'clipboard.pasting': '正在貼上 {n} 項...',
    'clipboard.pastePartial': '操作完成，失敗 {n} 項，正在重新整理...',
    'clipboard.pasteDone': '操作完成，正在重新整理...',
    'clipboard.pasteFailed': '貼上失敗',
    'clipboard.selectOneRename': '請只選擇一個項目重新命名',
    'clipboard.renamePrompt': '重新命名為:',
    'clipboard.renameModalTitle': '重新命名',
    'clipboard.renameCurrentLabel': '原名稱',
    'clipboard.renameNameLabel': '新名稱',
    'clipboard.renamePlaceholder': '請輸入新名稱',
    'clipboard.renameSubmitBtn': '確認重新命名',
    'clipboard.renameSavingBtn': '重新命名中...',
    'clipboard.renameInvalidSlash': '名稱不能包含 / 或 \\',
    'clipboard.renameInvalidDot': '名稱不能為 . 或 ..',
    'clipboard.renamed': '已重新命名',
    'clipboard.renameFailed': '重新命名失敗',
    'clipboard.renameFailedPrefix': '重新命名失敗：{msg}',
    'clipboard.selectDownload': '請先選擇要下載的檔案',
    'clipboard.selectOnePreview': '請只選擇一個檔案進行預覽',
    'clipboard.linkCopied': '連結已複製',
    'clipboard.confirmDeleteOne': '確定刪除 "{name}"？',
    'clipboard.deleted': '已刪除',
    'clipboard.deleteFailed': '刪除失敗',
    'clipboard.confirmDeleteBatch': '確定刪除選取的 {n} 個檔案？',
    'clipboard.deletedBatch': '已刪除 {n} 個檔案',
    'clipboard.downloadFailed': '下載失敗',
    'clipboard.skipFoldersDownload': '已略過資料夾，僅下載一般檔案',
    'clipboard.manualCopyPrompt': '請手動複製連結',

    'storage.usedTotal': '已用 {used} / 共 {total}',
    'storage.fetchFailed': '無法取得儲存資訊',
    'storage.noNodeData': '暫無節點容量資訊',
    'storage.offline': ' · 離線',
    'storage.usageUnavailable': ' · 用量不可用',

    'orphan.title': '清理孤兒檔案',
    'orphan.desc': '掃描 R2 儲存桶中未被任何檔案對應參照的「孤兒」物件。這些物件通常由刪除操作異常中斷產生，佔用儲存空間但無法存取。',
    'orphan.prompt': '點擊「開始掃描」按鈕尋找未被引用的 R2 物件',
    'orphan.startScan': '開始掃描',
    'orphan.deleteSelected': '刪除選取',
    'orphan.scanning': '正在掃描 R2 物件...',
    'orphan.scanningBtn': '掃描中...',
    'orphan.scanSummary': '共掃描 {total} 個物件，發現 {count} 個孤兒檔案 ({size})',
    'orphan.noneFound': '未發現孤兒檔案，所有 R2 物件均被引用',
    'orphan.scanFailed': '掃描失敗：{msg}',
    'orphan.rescan': '重新掃描',
    'orphan.confirmDelete': '確定刪除選取的 {n} 個孤兒檔案？此操作無法復原。',
    'orphan.deleting': '刪除中...',
    'orphan.deletedSummary': '已刪除 {deleted} 個孤兒檔案，釋放 {size}',
    'orphan.deletedFailedPart': '，失敗 {n} 個',
    'orphan.allCleared': '所有孤兒檔案已清除',
    'orphan.remainingSummary': '剩餘 {count} 個孤兒檔案 ({size})',
    'orphan.deleteFailedPrefix': '刪除失敗：{msg}',

    'upload.modalTitle': '上傳檔案',
    'upload.dropTitle': '拖放檔案到此處',
    'upload.dropDesc': '或點擊選擇檔案，支援多檔案同時上傳',
    'upload.chooseFiles': '選擇檔案',
    'upload.queued': '排隊中',
    'upload.batchFailed': '{n} 個檔案上傳失敗：{msg}',
    'upload.failed': '上傳失敗',
    'upload.completed': '上傳完成',
    'upload.distributedFallback': '分散式儲存不可用，改用主 R2 上傳',
    'upload.fileTooLarge': '檔案過大',
    'upload.distributedUnavailable': '分散式儲存不可用',
    'upload.fileTooSmallSuffix': '（檔案過小）',
    'upload.partFailed': '分片 {n} 上傳失敗 (HTTP {status})：{detail}',
    'upload.partNetworkError': '分片 {n} 網路錯誤：{url}',
    'upload.partsLog': ' 個分片',

    'nodes.modalTitle': '儲存節點',
    'nodes.backToList': '返回節點清單',
    'nodes.r2FilesTitle': 'R2 檔案',
    'nodes.loadMore': '載入更多...',
    'nodes.nameLabel': '節點名稱',
    'nodes.namePlaceholder': '帳號 A',
    'nodes.urlLabel': '節點 Worker 位址',
    'nodes.tokenLabel': '節點金鑰',
    'nodes.addNodeBtn': '新增節點',
    'nodes.invalidResponse': '伺服器回應異常，請重新整理頁面重試',
    'nodes.loadFailedPrefix': '載入失敗：{msg}',
    'nodes.networkError': '網路錯誤',
    'nodes.emptyNodes': '暫無儲存節點，大於 512KB 的檔案將分配到外部節點',
    'nodes.enabled': '啟用',
    'nodes.disabled': '停用',
    'nodes.viewR2Files': '檢視 R2 檔案',
    'nodes.test': '測試',
    'nodes.missingFields': '請填寫節點名稱、位址與金鑰',
    'nodes.saveFailed': '儲存節點失敗',
    'nodes.saved': '節點已儲存',
    'nodes.confirmDelete': '確定刪除這個儲存節點？',
    'nodes.deleted': '節點已刪除',
    'nodes.deleteFailed': '刪除節點失敗',
    'nodes.testOk': '節點正常，容量 {used} / {total}',
    'nodes.testNoStorage': '節點可連線，但容量介面不可用，請更新節點 Worker',
    'nodes.testFail': '節點連線失敗',
    'nodes.r2TitlePrefix': 'R2 檔案 — ',
    'nodes.r2Stats': '共 {count} 個物件，總大小 {size}',
    'nodes.r2More': '（還有更多...）',
    'nodes.r2Empty': '此節點暫無 R2 物件',

    'folderModal.title': '新增資料夾',
    'folderModal.nameLabel': '資料夾名稱',
    'folderModal.namePlaceholder': '請輸入資料夾名稱',
    'folderModal.createBtn': '建立',
    'folderModal.created': '資料夾已建立',
    'folderModal.createFailed': '建立失敗',

    'settings.title': '介面設定',
    'settings.langLabel': '介面語言',
    'settings.langZhTW': '繁體中文（預設）',
    'settings.langZhCN': '简体中文',
    'settings.langHint': '切換後會儲存設定並重新整理頁面，立即套用到所有介面與提示訊息。',
    'settings.themeLabel': '介面風格',
    'settings.themeDefault': '預設',
    'settings.themeHint': '預設保持原本 Material 風格；By Hollow_Lie 啟用 pull.js 的毛玻璃卡片、圓形選取器與懸浮操作島。',
    'settings.bgLabel': '自訂桌布',
    'settings.noBg': '尚未設定自訂桌布',
    'settings.chooseImg': '選擇圖片',
    'settings.clearBg': '清除桌布',
    'settings.bgHint': '圖片會儲存到目前 R2 桶，最大 8MB。建議使用 16:9 橫圖。',
    'settings.themeChanged': '介面風格已切換',
    'settings.themeSavedLocalOnly': '介面風格已於本機切換，伺服器儲存失敗',
    'settings.chooseImgFile': '請選擇圖片檔案',
    'settings.imgTooLarge': '圖片不能超過 8MB',
    'settings.uploadingBg': '正在上傳桌布...',
    'settings.bgUploadFailed': '上傳失敗',
    'settings.bgUpdated': '桌布已更新',
    'settings.setBgFailed': '設定桌布失敗：{msg}',
    'settings.confirmClearBg': '確定清除自訂桌布？',
    'settings.clearBgFailed': '清除失敗',
    'settings.restoredDefaultBg': '已恢復預設桌布',
    'settings.clearBgFailedPrefix': '清除桌布失敗：{msg}',

    'version.checkUpdate': '檢查更新',
    'version.newBadge': '有新版本',
    'version.tooltipTitle': '版本更新檢查',
    'version.checking': '正在檢查...',
    'version.checkingFull': '正在檢查更新...',
    'version.viewGithub': '前往 GitHub 檢視 →',
    'version.fetchFailed': '無法取得最新版本資訊，請檢查網路連線。點擊此處重試。',
    'version.noReleaseNotes': '暫無更新說明',
    'version.justNow': '剛剛',
    'version.minutesAgo': '{n} 分鐘前',
    'version.foundNew': '發現新版本 v{version}',
    'version.currentVersion': '目前版本：v{version}',
    'version.releaseDate': '發佈日期：{date}',
    'version.unknown': '未知',
    'version.lastCheck': '上次檢查：{ago} · 點擊版本號重新檢查',
    'version.goDownload': '前往下載最新版本 →',
    'version.upToDate': '已是最新版本',
    'version.remoteVersion': '遠端版本：v{version}',

    'backend.missingR2': '未設定 R2 儲存桶。請在 wrangler.toml 中綁定 R2_BUCKET。',
    'backend.missingDb': '未設定 D1 資料庫。檔案路徑對應需要綁定 DB。',
    'backend.textConflict': '檔案已被其他操作修改，請重新整理後再儲存',
    'backend.renameTargetExists': '目標名稱已存在，請更換其他名稱',
    'backend.invalidMoveTarget': '無法將資料夾移動或重新命名到自身或其子目錄',
    'backend.invalidBgImage': '僅支援 JPG、PNG、WebP、GIF 或 AVIF 圖片格式',
    'backend.invalidNodeUrl': '儲存節點必須使用公開有效的 HTTPS 網址（不可使用內網、本機位址或目前網域）',
    'backend.nodeIdReserved': '節點 ID 不可為保留名稱 main',

    'common.refreshed': '清單已重新整理',
    'drive.openFolder': '開啟資料夾',
    'drive.moveTo': '移動到',
    'filter.typeLabel': '檔案類型篩選',
    'filter.all': '全部類型',
    'filter.folder': '資料夾',
    'filter.image': '圖片',
    'filter.video': '影片',
    'filter.audio': '音訊',
    'filter.doc': '文件',
    'filter.archive': '壓縮檔',
    'filter.emptyTitle': '沒有符合的篩選結果',
    'filter.emptyDesc': '目前目錄下沒有符合關鍵字或類型篩選的項目，可清除篩選或搜尋整個雲端硬碟',
    'filter.clearBtn': '清除篩選',
    'sort.label': '排序方式',
    'sort.toggleDir': '切換升冪/降冪',
    'search.currentPlaceholder': '篩選目前目錄...',
    'search.globalTitle': '全碟搜尋',
    'search.globalPlaceholder': '搜尋全碟檔名或路徑...',
    'search.currentScopeOnly': '僅目前目錄',
    'search.typePrompt': '輸入關鍵字或選擇類型開始搜尋全碟',
    'search.noResults': '找不到符合的檔案或資料夾',
    'search.searchWholeDrive': '搜尋整個雲端硬碟',
    'search.openParentDir': '開啟所在資料夾',
    'upload.dropDescFolder': '支援同時拖入多個檔案或整個資料夾，大於 512KB 自動分片上傳',
    'upload.conflictPolicyLabel': '同名檔案處理',
    'upload.conflictAsk': '每次詢問',
    'upload.conflictRename': '自動重新命名保留兩者',
    'upload.conflictOverwrite': '直接覆蓋',
    'upload.conflictSkip': '略過同名檔案',
    'upload.cancelAll': '取消全部上傳',
    'upload.chooseFolder': '選擇資料夾',
    'upload.miniProgress': '正在上傳 {active} 個任務 · {pct}%',
    'upload.cancelled': '已取消',
    'upload.cancelItem': '取消此上傳',
    'upload.confirmOverwriteBatch': '發現 {n} 個同名檔案（例如 {sample}）。點擊「確定」覆蓋，點擊「取消」略過衝突項。',
    'upload.skippedConflicts': '已略過 {n} 個同名衝突檔案',
    'upload.completedWithCancel': '已完成 {ok} 個，取消 {cancel} 個',
    'download.preparingZip': '正在打包下載資料夾...',
    'download.zipReady': '已打包 {count} 個檔案並開始下載',
    'preview.prevFile': '上一個',
    'preview.nextFile': '下一個',
    'preview.zoomToggle': '縮放圖片',
    'preview.zoomHint': '雙擊圖片可放大或還原',
    'preview.unsavedConfirm': '文字修改尚未儲存，確定放棄變更並離開嗎？',
    'preview.unsavedBadge': '● 有未儲存的變更',
    'preview.mdPreviewBtn': '渲染預覽',
    'preview.mdSourceBtn': '原始碼編輯',
    'clipboard.pillCopy': '已複製 {n} 項（來自 {src}）',
    'clipboard.pillCut': '已剪下 {n} 項（來自 {src}）',
    'clipboard.confirmTrashOne': '確定將 "{name}" 移入垃圾桶？（可在垃圾桶復原）',
    'clipboard.confirmTrashBatch': '確定將選取的 {n} 項移入垃圾桶？（可在垃圾桶復原）',
    'clipboard.copyingProgress': '正在複製 {n} 項...',
    'move.modalTitle': '移動或複製到目錄',
    'move.parentDir': '上一層目錄',
    'move.copyHere': '複製到此',
    'move.moveHere': '移動到此',
    'move.selectItemsFirst': '請先選取要移動或複製的項目',
    'move.summaryCount': '已選取 {n} 項，請瀏覽並進入目標資料夾',
    'move.noSubfolders': '目前目錄暫無子資料夾，可直接點擊下方「移動到此」或「複製到此」',
    'move.sameFolderHint': '目標目錄與目前所在目錄相同',
    'move.movingProgress': '正在移動 {n} 項...',
    'move.failed': '移動操作失敗',
    'move.partialFailed': '{n} 項操作失敗：{msg}',
    'move.success': '已移動至 {target}',
    'trash.sidebarMenu': '垃圾桶',
    'trash.modalTitle': '垃圾桶',
    'trash.desc': '移入垃圾桶的檔案與資料夾可隨時復原，也可徹底清空以釋放空間（儲存空間將同步釋放）。',
    'trash.restoreAll': '全部復原',
    'trash.emptyBtn': '清空垃圾桶',
    'trash.emptyDesc': '垃圾桶是空的',
    'trash.restoreBtn': '復原',
    'trash.purgeOne': '徹底刪除',
    'trash.movedUndoMsg': '已將 {n} 項移入垃圾桶',
    'trash.undoBtn': '復原',
    'trash.restoredCount': '已復原 {n} 項',
    'trash.restoreFailed': '復原失敗',
    'trash.confirmPurgeOne': '確定徹底刪除此項？徹底刪除後將無法復原。',
    'trash.purgedMsg': '已徹底刪除',
    'trash.purgeFailed': '徹底刪除失敗',
    'trash.confirmEmptyAll': '確定清空整個垃圾桶並釋放空間？此操作無法復原。',
    'trash.emptiedMsg': '垃圾桶已清空',
    'info.modalTitle': '詳細資訊',
    'info.nameLabel': '名稱',
    'info.pathLabel': '路徑',
    'info.kindLabel': '類型',
    'info.sizeLabel': '大小',
    'info.contentsLabel': '包含內容',
    'info.contentsValue': '{files} 個檔案，{folders} 個子資料夾',
    'info.createdAtLabel': '建立時間',
    'info.storageModeLabel': '儲存模式',
    'info.storageDistributed': '分散式多節點儲存',
    'info.storageMainR2': '主 R2 儲存桶',
    'info.storageKeyLabel': '物件鍵值',
    'info.uploadedAtLabel': '上傳時間',
    'info.nodeDistTitle': '節點分片分佈（共 {parts} 片）',
    'share.qrTooLong': '連結過長，無法產生 QR Code',
    'share.qrCaption': '掃碼開啟分享連結',
    'nodes.weightLabel': '權重 (1-100)',
    'nodes.tokenKeepHint': '編輯節點時金鑰留空將保留原金鑰',
    'nodes.weightPrefix': '權重 {w}',
    'nodes.editBtn': '編輯節點',
    'preview.officeLoading': '正在於本機安全解析 Office 文件...',
    'preview.officeLegacyDesc': '舊版二進位 .doc / .ppt 格式暫不支援瀏覽器本機解析，請下載或另存為 .docx / .pptx 後預覽。',
    'preview.officeParseFail': '無法在瀏覽器中解析此文件（可能是加密檔案、格式損壞或依賴庫載入失敗），請下載後檢視。',
    'preview.officeEmptySheet': '此工作表暫無資料',
    'preview.officeEmptySlides': '未偵測到可顯示的投影片內容',
    'preview.officeRowsTruncated': '僅顯示前 {shown} 列（共 {total} 列），完整內容請下載檢視',
    'preview.officeSlideCounter': '共 {n} 頁投影片',
    'preview.rotateLeft': '逆時針旋轉 90°',
    'preview.rotateRight': '順時針旋轉 90°',
    'preview.speedLabel': '播放倍速',
    'preview.wrapBtn': '自動換行',
    'preview.zipTitle': '壓縮檔預覽',
    'preview.zipLoading': '正在解析壓縮檔內容...',
    'preview.zipTooLarge': '壓縮檔超過 30 MB，請下載後使用本機軟體解壓檢視。',
    'preview.zipLoadFailed': '無法解析此壓縮檔，可能檔案已損壞或受密碼保護。',
    'preview.zipCount': '共 {count} 個檔案',
    'preview.zipEmpty': '此壓縮檔為空',
    'newFile.toolbarBtn': '新增筆記',
    'newFile.title': '新增文字 / 筆記檔案',
    'newFile.nameLabel': '檔案名稱（支援 .md / .txt / .json / 程式碼檔案）',
    'newFile.namePlaceholder': '例如：note.md',
    'newFile.createBtn': '建立並編輯',
    'newFile.created': '檔案已建立',
    'newFile.createFailed': '建立檔案失敗',
    'newFile.alreadyExists': '同名檔案已存在',
    'batchRename.btnTitle': '批次重新命名',
    'batchRename.title': '批次重新命名',
    'batchRename.modeLabel': '命名模式',
    'batchRename.modePrefixSuffix': '加上前綴 / 後綴',
    'batchRename.modeReplace': '尋找並取代文字',
    'batchRename.modeSequence': '序號遞增命名',
    'batchRename.prefixLabel': '前綴',
    'batchRename.suffixLabel': '後綴',
    'batchRename.findLabel': '尋找內容',
    'batchRename.replaceLabel': '取代為',
    'batchRename.seqBaseLabel': '基礎名稱',
    'batchRename.seqStartLabel': '起始編號',
    'batchRename.previewLabel': '改名預覽',
    'batchRename.applyBtn': '開始重新命名',
    'batchRename.needTwo': '請至少勾選 2 個項目',
    'batchRename.done': '已完成 {count} 個項目的批次重新命名',
    'batchRename.partial': '已重新命名 {ok}/{total} 個項目（{msg}）',
    'batchRename.failed': '重新命名失敗',
    'specialList.starredMenu': '我的最愛',
    'specialList.recentMenu': '最近檔案',
    'specialList.largeMenu': '大檔案排行',
    'specialList.recentTitle': '最近上傳檔案',
    'specialList.largeTitle': '大檔案佔用排行',
    'specialList.starredTitle': '我的最愛',
    'specialList.recentTab': '最近檔案',
    'specialList.largeTab': '大檔案',
    'specialList.starredTab': '我的最愛',
    'specialList.emptyFiles': '暫無檔案紀錄',
    'specialList.emptyStarred': '尚未收藏任何檔案或資料夾，可在右鍵選單中點擊「加入 / 取消收藏」',
    'specialList.starToggle': '加入 / 取消收藏',
    'specialList.unstar': '取消收藏',
    'specialList.openFolder': '開啟所在資料夾',
    'specialList.starredToast': '已加入我的最愛',
    'specialList.unstarredToast': '已取消收藏'
  },
  'zh-CN': {
    'common.siteTitle': 'R2 云盘',
    'common.langToggleBadge': '简',
    'common.langToggleTitle': '当前语言：简体中文（点击切换为繁體中文）',
    'common.footerDisclaimer': '用户存储之内容需符合当地法律法规，本程序不承担法律责任。',
    'common.mainAccount': '主控账号',
    'common.localBucket': '本地 R2 存储桶',
    'common.close': '关闭',
    'common.cancel': '取消',
    'common.save': '保存',
    'common.copy': '复制',
    'common.edit': '编辑',
    'common.delete': '删除',
    'common.refresh': '刷新',
    'common.unknownError': '未知错误',
    'common.loading': '加载中...',
    'common.folder': '文件夹',
    'common.done': '完成',

    'login.titleSuffix': '登录',
    'login.subtitle': '安全访问您的云端文件',
    'login.pwdLabel': '访问密码',
    'login.pwdPlaceholder': '请输入密码',
    'login.submit': '登录',
    'login.visitShared': '访问共享文件夹',
    'login.invalidPwd': '密码错误，请重试',
    'auth.rateLimited': '尝试次数过多，请于 {seconds} 秒后再试',

    'shared.titleSuffix': '共享',
    'shared.folder': '共享文件夹',
    'shared.loginManage': '登录管理',
    'shared.tipLabel': '提示',
    'shared.notice': '此文件夹内容公开共享，仅支持下载查看。如需管理文件，请登录账号。',
    'shared.emptyTitle': '共享文件夹为空',
    'shared.emptyDesc': '管理员尚未分享任何文件到共享文件夹',

    'share.titleSuffix': '分享',
    'share.accessTitleSuffix': '分享访问',
    'share.fileTitleSuffix': '分享文件',
    'share.folderTitleSuffix': '分享目录',
    'share.notFoundTitle': '分享不存在',
    'share.notFoundMsg': '这个分享链接不存在或已被删除。',
    'share.unavailableTitle': '分享不可用',
    'share.accessLimitMsg': '这个分享链接的访问次数已用完。',
    'share.expiredMsg': '这个分享链接已过期。',
    'share.fileNotFoundTitle': '文件不存在',
    'share.fileNotFoundMsg': '分享的文件已被移动或删除。',
    'share.protectedTitle': '受保护的分享',
    'share.pwdLabel': '分享密码',
    'share.pwdPlaceholder': '请输入分享密码',
    'share.unlockBtn': '访问分享',
    'share.unlockInvalid': '密码错误或分享不可用',
    'share.unlockFailed': '访问失败，请稍后重试',
    'share.errNotFound': '分享不存在',
    'share.errLimitReached': '分享访问次数已用完',
    'share.errExpired': '分享已过期',
    'share.errPasswordIncorrect': '分享密码错误',
    'share.suffixInvalid': '分享后缀须为 1–64 位英文字母、数字、下划线或短横线，且以字母或数字开头',
    'share.suffixTaken': '分享后缀已被使用，请更换',
    'share.fileBreadcrumb': '分享文件',
    'share.copyDirectLink': '复制下载直链',
    'share.directLinkHint': '直链无需登录或密码，分享过期、访问次数用完或取消分享后失效。',
    'share.folderSidebar': '分享目录',
    'share.ruleLabel': '分享规则',
    'share.dirEmptyTitle': '目录为空',
    'share.dirEmptyDesc': '这个分享目录下暂无可访问文件',
    'share.expiresAt': '有效期至 {date}',
    'share.permanent': '长期有效',
    'share.accessCountLimit': '已访问 {count} / {max} 次',
    'share.accessCount': '已访问 {count} 次',
    'share.modalManageTitle': '分享管理',
    'share.modalSettingsTitle': '分享设置',
    'share.targetLabel': '分享对象',
    'share.allTargets': '全部文件和目录的分享',
    'share.searchPlaceholder': '搜索分享路径或后缀',
    'share.searchAria': '搜索分享',
    'share.suffixLabel': '分享链接后缀 /s/',
    'share.suffixPlaceholder': '例如 my-file，留空自动生成',
    'share.suffixHint': '1–64 位字母、数字、下划线或短横线，以字母或数字开头，统一转为小写。修改后旧分享链接和直链失效；刷新链接会生成随机后缀。',
    'share.pwdPlaceholderDefault': '留空表示无需密码',
    'share.pwdHintCreate': '创建新分享时留空表示无需密码',
    'share.clearPwd': '移除当前密码',
    'share.daysLabel': '有效天数',
    'share.daysHint': '0 或留空表示长期有效',
    'share.maxAccessLabel': '访问次数',
    'share.maxAccessHint': '0 或留空表示不限次数',
    'share.createdHint': '分享链接已创建',
    'share.loadingRecords': '正在加载分享记录...',
    'share.newBtn': '新建分享',
    'share.createBtn': '创建分享',
    'share.saveChanges': '保存修改',
    'share.saving': '保存中...',
    'share.creating': '创建中...',
    'share.invalidDays': '有效天数格式不正确',
    'share.invalidMaxAccess': '访问次数格式不正确',
    'share.updated': '分享设置已更新',
    'share.createdAndCopied': '分享链接已创建并复制',
    'share.updateFailed': '更新分享失败：',
    'share.createFailed': '创建分享失败：',
    'share.linkCopied': '分享链接已复制',
    'share.directLinkCopied': '下载直链已复制',
    'share.manualCopyDirectLink': '请手动复制下载直链',
    'share.needPwd': '需要密码',
    'share.noPwd': '无需密码',
    'share.reasonExpired': '已过期',
    'share.reasonLimit': '访问次数已用完',
    'share.reasonNotFound': '分享不存在',
    'share.inactivePrefix': ' · 已失效：',
    'share.noRecords': '暂无分享记录',
    'share.typeFolder': '目录：',
    'share.typeFile': '文件：',
    'share.refreshLink': '刷新链接',
    'share.cancelShare': '取消分享',
    'share.loadRecordsFailed': '分享记录加载失败',
    'share.pwdKeepHint': '留空则保留原密码',
    'share.pwdNewPlaceholder': '输入新密码',
    'share.pwdEditHint': '编辑分享时，密码留空表示保持不变',
    'share.backToAll': '返回全部分享',
    'share.cancelled': '分享已取消',
    'share.cancelFailed': '取消分享失败：',
    'share.refreshedAndCopied': '分享链接已刷新并复制',
    'share.refreshFailed': '刷新链接失败：',
    'share.selectOneToShare': '请选择一个文件或目录再分享',
    'share.metaLimit': '访问 {count} / {max} 次',

    'drive.darkMode': '夜间模式',
    'drive.storageNodes': '存储节点',
    'drive.shareManager': '分享管理',
    'drive.uiSettings': '界面设置',
    'drive.logout': '退出登录',
    'drive.myDrive': '我的云盘',
    'drive.uploadFile': '上传文件',
    'drive.quickAccess': '快速访问',
    'drive.rootDir': '根目录',
    'drive.cleanupMenu': '清理空间',
    'drive.viewStorageDetails': '查看容量明细',
    'drive.dirStats': '{files} 个文件，{folders} 个文件夹',
    'drive.calculating': '计算中...',
    'drive.upload': '上传',
    'drive.newFolder': '新建文件夹',
    'drive.gridView': '网格视图',
    'drive.listView': '列表视图',
    'drive.selectAllToggle': '全选 / 取消全选',
    'drive.selectAll': '全选',
    'drive.unselected': '未选中',
    'drive.copy': '复制',
    'drive.cut': '剪切',
    'drive.paste': '粘贴',
    'drive.preview': '预览',
    'drive.rename': '重命名',
    'drive.download': '下载',
    'drive.delete': '删除',
    'drive.emptyTitle': '此文件夹为空',
    'drive.emptyDesc': '点击"上传"按钮开始上传文件，或创建新文件夹',
    'drive.uploadNow': '立即上传',
    'drive.colName': '名称',
    'drive.colSize': '大小',
    'drive.colDate': '修改时间',
    'drive.colAction': '操作',
    'drive.select': '选择',
    'drive.more': '更多',
    'drive.clearSelection': '取消选择',
    'drive.selectedBarCount': '{n} 个已选中',
    'drive.actionSelectedCount': '已选 {n} 项',
    'drive.menu': '菜单',
    'drive.noPasswordWarning': '尚未设置访问密码（ACCESS_PASSWORD），目前所有人均可管理与删除文件，建议尽快在 Worker 环境变量中设置 ACCESS_PASSWORD。',

    'ctx.shareSettings': '分享设置',
    'ctx.copyLink': '复制链接',

    'preview.title': '预览',
    'preview.imgFailTitle': '图片加载失败',
    'preview.imgFailDesc': '请尝试下载查看',
    'preview.tooLarge': '文件过大，无法在线预览或编辑，请下载查看。',
    'preview.loadFail': '文件加载失败，请尝试下载查看。',
    'preview.officeTitle': '暂不支持在线预览',
    'preview.officeDesc': 'Office / WPS 文档暂不支持在线预览，请下载后使用本地软件查看。',
    'preview.downloadFile': '下载文件',
    'preview.unsupportedTitle': '暂不支持预览',
    'preview.unsupportedDesc': '此文件类型暂不支持在线预览，请下载查看。',
    'preview.plainTextPrefix': '纯文本 / ',
    'preview.readOnlyHint': '分享预览只读',
    'preview.editableHint': '可编辑，Ctrl+S 保存',
    'preview.saving': '保存中...',
    'preview.saveFailed': '保存失败',
    'preview.savedAt': '已保存 {time}',
    'preview.fileSaved': '文件已保存',
    'preview.saveFailedPrefix': '保存失败：{msg}',

    'clipboard.selectCopy': '请先选择要复制的文件或文件夹',
    'clipboard.copied': '已复制 {n} 项，请进入目标文件夹后粘贴',
    'clipboard.clear': '清除',
    'clipboard.selectCut': '请先选择要剪切的文件或文件夹',
    'clipboard.cut': '已剪切 {n} 项，请进入目标文件夹后粘贴',
    'clipboard.empty': '剪贴板为空，请先复制或剪切',
    'clipboard.pasting': '正在粘贴 {n} 项...',
    'clipboard.pastePartial': '操作完成，失败 {n} 项，正在刷新...',
    'clipboard.pasteDone': '操作完成，正在刷新...',
    'clipboard.pasteFailed': '粘贴失败',
    'clipboard.selectOneRename': '请只选择一个项目进行重命名',
    'clipboard.renamePrompt': '重命名为:',
    'clipboard.renameModalTitle': '重命名',
    'clipboard.renameCurrentLabel': '原名称',
    'clipboard.renameNameLabel': '新名称',
    'clipboard.renamePlaceholder': '请输入新名称',
    'clipboard.renameSubmitBtn': '确认重命名',
    'clipboard.renameSavingBtn': '重命名中...',
    'clipboard.renameInvalidSlash': '名称不能包含 / 或 \\',
    'clipboard.renameInvalidDot': '名称不能为 . 或 ..',
    'clipboard.renamed': '已重命名',
    'clipboard.renameFailed': '重命名失败',
    'clipboard.renameFailedPrefix': '重命名失败：{msg}',
    'clipboard.selectDownload': '请先选择要下载的文件',
    'clipboard.selectOnePreview': '请只选择一个文件进行预览',
    'clipboard.linkCopied': '链接已复制',
    'clipboard.confirmDeleteOne': '确定删除 "{name}"？',
    'clipboard.deleted': '已删除',
    'clipboard.deleteFailed': '删除失败',
    'clipboard.confirmDeleteBatch': '确定删除选中的 {n} 个文件？',
    'clipboard.deletedBatch': '已删除 {n} 个文件',
    'clipboard.downloadFailed': '下载失败',
    'clipboard.skipFoldersDownload': '已跳过文件夹，仅下载普通文件',
    'clipboard.manualCopyPrompt': '请手动复制链接',

    'storage.usedTotal': '已用 {used} / 共 {total}',
    'storage.fetchFailed': '无法获取存储信息',
    'storage.noNodeData': '暂无节点容量信息',
    'storage.offline': ' · 离线',
    'storage.usageUnavailable': ' · 用量不可用',

    'orphan.title': '清扫孤儿文件',
    'orphan.desc': '扫描 R2 存储桶中未被任何文件映射引用的"孤儿"对象。这些对象通常由删除操作异常中断产生，占用存储空间但不可访问。',
    'orphan.prompt': '点击"扫描"按钮查找未被引用的 R2 对象',
    'orphan.startScan': '开始扫描',
    'orphan.deleteSelected': '删除选中',
    'orphan.scanning': '正在扫描 R2 对象...',
    'orphan.scanningBtn': '扫描中...',
    'orphan.scanSummary': '共扫描 {total} 个对象，发现 {count} 个孤儿文件 ({size})',
    'orphan.noneFound': '未发现孤儿文件，所有 R2 对象均被引用',
    'orphan.scanFailed': '扫描失败：{msg}',
    'orphan.rescan': '重新扫描',
    'orphan.confirmDelete': '确定删除选中的 {n} 个孤儿文件？此操作不可撤销。',
    'orphan.deleting': '删除中...',
    'orphan.deletedSummary': '已删除 {deleted} 个孤儿文件，释放 {size}',
    'orphan.deletedFailedPart': '，失败 {n} 个',
    'orphan.allCleared': '所有孤儿文件已清除',
    'orphan.remainingSummary': '剩余 {count} 个孤儿文件 ({size})',
    'orphan.deleteFailedPrefix': '删除失败：{msg}',

    'upload.modalTitle': '上传文件',
    'upload.dropTitle': '拖放文件到此处',
    'upload.dropDesc': '或点击选择文件，支持多文件同时上传',
    'upload.chooseFiles': '选择文件',
    'upload.queued': '排队中',
    'upload.batchFailed': '{n} 个文件上传失败：{msg}',
    'upload.failed': '上传失败',
    'upload.completed': '上传完成',
    'upload.distributedFallback': '分布式存储不可用，使用主 R2 上传',
    'upload.fileTooLarge': '文件过大',
    'upload.distributedUnavailable': '分布式存储不可用',
    'upload.fileTooSmallSuffix': '（文件过小）',
    'upload.partFailed': '分片 {n} 上传失败 (HTTP {status})：{detail}',
    'upload.partNetworkError': '分片 {n} 网络错误：{url}',
    'upload.partsLog': ' 个分片',

    'nodes.modalTitle': '存储节点',
    'nodes.backToList': '返回节点列表',
    'nodes.r2FilesTitle': 'R2 文件',
    'nodes.loadMore': '加载更多...',
    'nodes.nameLabel': '节点名称',
    'nodes.namePlaceholder': '账号 A',
    'nodes.urlLabel': '节点 Worker 地址',
    'nodes.tokenLabel': '节点密钥',
    'nodes.addNodeBtn': '添加节点',
    'nodes.invalidResponse': '服务器响应异常，请刷新页面重试',
    'nodes.loadFailedPrefix': '加载失败：{msg}',
    'nodes.networkError': '网络错误',
    'nodes.emptyNodes': '暂无存储节点，大于 512KB 的文件将分布到外部节点',
    'nodes.enabled': '启用',
    'nodes.disabled': '停用',
    'nodes.viewR2Files': '查看R2文件',
    'nodes.test': '测试',
    'nodes.missingFields': '请填写节点名称、地址和密钥',
    'nodes.saveFailed': '保存节点失败',
    'nodes.saved': '节点已保存',
    'nodes.confirmDelete': '确定删除这个存储节点？',
    'nodes.deleted': '节点已删除',
    'nodes.deleteFailed': '删除节点失败',
    'nodes.testOk': '节点正常，容量 {used} / {total}',
    'nodes.testNoStorage': '节点可连接，但容量接口不可用，请更新节点 Worker',
    'nodes.testFail': '节点连接失败',
    'nodes.r2TitlePrefix': 'R2 文件 — ',
    'nodes.r2Stats': '共 {count} 个对象，总大小 {size}',
    'nodes.r2More': '（还有更多...）',
    'nodes.r2Empty': '此节点暂无 R2 对象',

    'folderModal.title': '新建文件夹',
    'folderModal.nameLabel': '文件夹名称',
    'folderModal.namePlaceholder': '请输入文件夹名称',
    'folderModal.createBtn': '创建',
    'folderModal.created': '文件夹已创建',
    'folderModal.createFailed': '创建失败',

    'settings.title': '界面设置',
    'settings.langLabel': '界面语言',
    'settings.langZhTW': '繁體中文（默认）',
    'settings.langZhCN': '简体中文',
    'settings.langHint': '切换后会保存偏好并刷新页面，立即应用到所有界面与提示信息。',
    'settings.themeLabel': '界面风格',
    'settings.themeDefault': '默认',
    'settings.themeHint': '默认保持原本 Material 风格；By Hollow_Lie 启用 pull.js 的毛玻璃卡片、圆形选择器和悬浮操作岛。',
    'settings.bgLabel': '自定义壁纸',
    'settings.noBg': '尚未设置自定义壁纸',
    'settings.chooseImg': '选择图片',
    'settings.clearBg': '清除壁纸',
    'settings.bgHint': '图片会保存到当前 R2 桶，最大 8MB。建议使用 16:9 横图。',
    'settings.themeChanged': '界面风格已切换',
    'settings.themeSavedLocalOnly': '界面风格已本地切换，服务器保存失败',
    'settings.chooseImgFile': '请选择图片文件',
    'settings.imgTooLarge': '图片不能超过 8MB',
    'settings.uploadingBg': '正在上传壁纸...',
    'settings.bgUploadFailed': '上传失败',
    'settings.bgUpdated': '壁纸已更新',
    'settings.setBgFailed': '设置壁纸失败：{msg}',
    'settings.confirmClearBg': '确定清除自定义壁纸？',
    'settings.clearBgFailed': '清除失败',
    'settings.restoredDefaultBg': '已恢复默认壁纸',
    'settings.clearBgFailedPrefix': '清除壁纸失败：{msg}',

    'version.checkUpdate': '检查更新',
    'version.newBadge': '有新版本',
    'version.tooltipTitle': '版本更新检查',
    'version.checking': '正在检查...',
    'version.checkingFull': '正在检查更新...',
    'version.viewGithub': '前往 GitHub 查看 →',
    'version.fetchFailed': '无法获取最新版本信息，请检查网络连接。点击此处重试。',
    'version.noReleaseNotes': '暂无更新说明',
    'version.justNow': '刚刚',
    'version.minutesAgo': '{n} 分钟前',
    'version.foundNew': '发现新版本 v{version}',
    'version.currentVersion': '当前版本：v{version}',
    'version.releaseDate': '发布日期：{date}',
    'version.unknown': '未知',
    'version.lastCheck': '上次检查：{ago} · 点击版本号重新检查',
    'version.goDownload': '前往下载最新版本 →',
    'version.upToDate': '已是最新版本',
    'version.remoteVersion': '远程版本：v{version}',

    'backend.missingR2': '未配置 R2 存储桶。请在 wrangler.toml 中绑定 R2_BUCKET。',
    'backend.missingDb': '未配置 D1 数据库。文件路径映射需要绑定 DB。',
    'backend.textConflict': '文件已被其他操作修改，请刷新后再保存',
    'backend.renameTargetExists': '目标名称已存在，请更换其他名称',
    'backend.invalidMoveTarget': '无法将文件夹移动或重命名到自身或其子目录',
    'backend.invalidBgImage': '仅支持 JPG、PNG、WebP、GIF 或 AVIF 图片格式',
    'backend.invalidNodeUrl': '存储节点必须使用公开有效的 HTTPS 网址（不可使用内网、本机地址或当前域名）',
    'backend.nodeIdReserved': '节点 ID 不可为保留名称 main',

    'common.refreshed': '列表已刷新',
    'drive.openFolder': '打开文件夹',
    'drive.moveTo': '移动到',
    'filter.typeLabel': '文件类型筛选',
    'filter.all': '全部类型',
    'filter.folder': '文件夹',
    'filter.image': '图片',
    'filter.video': '视频',
    'filter.audio': '音频',
    'filter.doc': '文档',
    'filter.archive': '压缩包',
    'filter.emptyTitle': '没有匹配的筛选结果',
    'filter.emptyDesc': '当前目录下没有符合关键词或类型筛选的项目，可清除筛选或搜索整个云盘',
    'filter.clearBtn': '清除筛选',
    'sort.label': '排序方式',
    'sort.toggleDir': '切换升序/降序',
    'search.currentPlaceholder': '筛选当前目录...',
    'search.globalTitle': '全盘搜索',
    'search.globalPlaceholder': '搜索全盘文件名或路径...',
    'search.currentScopeOnly': '仅当前目录',
    'search.typePrompt': '输入关键词或选择类型开始搜索全盘',
    'search.noResults': '未找到匹配的文件或文件夹',
    'search.searchWholeDrive': '搜索整个云盘',
    'search.openParentDir': '打开所在文件夹',
    'upload.dropDescFolder': '支持同时拖入多个文件或整个文件夹，大于 512KB 自动分片上传',
    'upload.conflictPolicyLabel': '同名文件处理',
    'upload.conflictAsk': '每次询问',
    'upload.conflictRename': '自动重命名保留两者',
    'upload.conflictOverwrite': '直接覆盖',
    'upload.conflictSkip': '跳过同名文件',
    'upload.cancelAll': '取消全部上传',
    'upload.chooseFolder': '选择文件夹',
    'upload.miniProgress': '正在上传 {active} 个任务 · {pct}%',
    'upload.cancelled': '已取消',
    'upload.cancelItem': '取消此上传',
    'upload.confirmOverwriteBatch': '发现 {n} 个同名文件（例如 {sample}）。点击「确定」覆盖，点击「取消」跳过冲突项。',
    'upload.skippedConflicts': '已跳过 {n} 个同名冲突文件',
    'upload.completedWithCancel': '已完成 {ok} 个，取消 {cancel} 个',
    'download.preparingZip': '正在打包下载文件夹...',
    'download.zipReady': '已打包 {count} 个文件并开始下载',
    'preview.prevFile': '上一个',
    'preview.nextFile': '下一个',
    'preview.zoomToggle': '缩放图片',
    'preview.zoomHint': '双击图片可放大或还原',
    'preview.unsavedConfirm': '文本修改尚未保存，确定放弃更改并离开吗？',
    'preview.unsavedBadge': '● 有未保存的修改',
    'preview.mdPreviewBtn': '渲染预览',
    'preview.mdSourceBtn': '源码编辑',
    'clipboard.pillCopy': '已复制 {n} 项（来自 {src}）',
    'clipboard.pillCut': '已剪切 {n} 项（来自 {src}）',
    'clipboard.confirmTrashOne': '确定将 "{name}" 移入回收站？（可在回收站恢复）',
    'clipboard.confirmTrashBatch': '确定将选中的 {n} 项移入回收站？（可在回收站恢复）',
    'clipboard.copyingProgress': '正在复制 {n} 项...',
    'move.modalTitle': '移动或复制到目录',
    'move.parentDir': '上一级目录',
    'move.copyHere': '复制到此',
    'move.moveHere': '移动到此',
    'move.selectItemsFirst': '请先选择要移动或复制的项目',
    'move.summaryCount': '已选择 {n} 项，请浏览并进入目标文件夹',
    'move.noSubfolders': '当前目录暂无子文件夹，可直接点击下方「移动到此」或「复制到此」',
    'move.sameFolderHint': '目标目录与当前所在目录相同',
    'move.movingProgress': '正在移动 {n} 项...',
    'move.failed': '移动操作失败',
    'move.partialFailed': '{n} 项操作失败：{msg}',
    'move.success': '已移动至 {target}',
    'trash.sidebarMenu': '回收站',
    'trash.modalTitle': '回收站',
    'trash.desc': '移入回收站的文件与文件夹可随时恢复，也可彻底清空以释放空间（存储空间将同步释放）。',
    'trash.restoreAll': '全部恢复',
    'trash.emptyBtn': '清空回收站',
    'trash.emptyDesc': '回收站为空',
    'trash.restoreBtn': '恢复',
    'trash.purgeOne': '彻底删除',
    'trash.movedUndoMsg': '已将 {n} 项移入回收站',
    'trash.undoBtn': '撤销',
    'trash.restoredCount': '已恢复 {n} 项',
    'trash.restoreFailed': '恢复失败',
    'trash.confirmPurgeOne': '确定彻底删除此项？彻底删除后无法再恢复。',
    'trash.purgedMsg': '已彻底删除',
    'trash.purgeFailed': '彻底删除失败',
    'trash.confirmEmptyAll': '确定清空整个回收站并释放空间？此操作不可撤销。',
    'trash.emptiedMsg': '回收站已清空',
    'info.modalTitle': '详细信息',
    'info.nameLabel': '名称',
    'info.pathLabel': '路径',
    'info.kindLabel': '类型',
    'info.sizeLabel': '大小',
    'info.contentsLabel': '包含内容',
    'info.contentsValue': '{files} 个文件，{folders} 个子文件夹',
    'info.createdAtLabel': '创建时间',
    'info.storageModeLabel': '存储模式',
    'info.storageDistributed': '分布式多节点存储',
    'info.storageMainR2': '主 R2 存储桶',
    'info.storageKeyLabel': '对象键',
    'info.uploadedAtLabel': '上传时间',
    'info.nodeDistTitle': '节点分片分布（共 {parts} 片）',
    'share.qrTooLong': '链接过长，无法生成二维码',
    'share.qrCaption': '扫码打开分享链接',
    'nodes.weightLabel': '权重 (1-100)',
    'nodes.tokenKeepHint': '编辑节点时密钥留空将保留原密钥',
    'nodes.weightPrefix': '权重 {w}',
    'nodes.editBtn': '编辑节点',
    'preview.officeLoading': '正在于本地安全解析 Office 文档...',
    'preview.officeLegacyDesc': '旧版二进制 .doc / .ppt 格式暂不支持浏览器本地解析，请下载或另存为 .docx / .pptx 后预览。',
    'preview.officeParseFail': '无法在浏览器中解析此文档（可能是加密文件、格式损坏或依赖库加载失败），请下载后查看。',
    'preview.officeEmptySheet': '此工作表暂无数据',
    'preview.officeEmptySlides': '未检测到可显示的幻灯片内容',
    'preview.officeRowsTruncated': '仅显示前 {shown} 行（共 {total} 行），完整内容请下载查看',
    'preview.officeSlideCounter': '共 {n} 页幻灯片',
    'preview.rotateLeft': '逆时针旋转 90°',
    'preview.rotateRight': '顺时针旋转 90°',
    'preview.speedLabel': '播放倍速',
    'preview.wrapBtn': '自动换行',
    'preview.zipTitle': '压缩包预览',
    'preview.zipLoading': '正在解析压缩包内容...',
    'preview.zipTooLarge': '压缩包超过 30 MB，请下载后使用本机软件解压查看。',
    'preview.zipLoadFailed': '无法解析此压缩包，可能文件已损坏或受密码保护。',
    'preview.zipCount': '共 {count} 个文件',
    'preview.zipEmpty': '此压缩包为空',
    'newFile.toolbarBtn': '新建笔记',
    'newFile.title': '新建文本 / 笔记文件',
    'newFile.nameLabel': '文件名称（支持 .md / .txt / .json / 代码文件）',
    'newFile.namePlaceholder': '例如：note.md',
    'newFile.createBtn': '创建并编辑',
    'newFile.created': '文件已创建',
    'newFile.createFailed': '创建文件失败',
    'newFile.alreadyExists': '同名文件已存在',
    'batchRename.btnTitle': '批量重命名',
    'batchRename.title': '批量重命名',
    'batchRename.modeLabel': '命名模式',
    'batchRename.modePrefixSuffix': '添加前缀 / 后缀',
    'batchRename.modeReplace': '查找并替换文本',
    'batchRename.modeSequence': '序号递增命名',
    'batchRename.prefixLabel': '前缀',
    'batchRename.suffixLabel': '后缀',
    'batchRename.findLabel': '查找内容',
    'batchRename.replaceLabel': '替换为',
    'batchRename.seqBaseLabel': '基础名称',
    'batchRename.seqStartLabel': '起始编号',
    'batchRename.previewLabel': '改名预览',
    'batchRename.applyBtn': '开始重命名',
    'batchRename.needTwo': '请至少勾选 2 个项目',
    'batchRename.done': '已完成 {count} 个项目的批量重命名',
    'batchRename.partial': '已重命名 {ok}/{total} 个项目（{msg}）',
    'batchRename.failed': '重命名失败',
    'specialList.starredMenu': '我的收藏',
    'specialList.recentMenu': '最近文件',
    'specialList.largeMenu': '大文件排行',
    'specialList.recentTitle': '最近上传文件',
    'specialList.largeTitle': '大文件占用排行',
    'specialList.starredTitle': '我的收藏',
    'specialList.recentTab': '最近文件',
    'specialList.largeTab': '大文件',
    'specialList.starredTab': '我的收藏',
    'specialList.emptyFiles': '暂无文件记录',
    'specialList.emptyStarred': '尚未收藏任何文件或文件夹，可在右键菜单中点击「加入 / 取消收藏」',
    'specialList.starToggle': '加入 / 取消收藏',
    'specialList.unstar': '取消收藏',
    'specialList.openFolder': '打开所在文件夹',
    'specialList.starredToast': '已加入我的收藏',
    'specialList.unstarredToast': '已取消收藏'
  }
};

function t(lang, key, vars = null) {
  const code = normalizeLang(lang);
  const dict = I18N_MESSAGES[code] || I18N_MESSAGES[DEFAULT_LANG];
  let text = Object.prototype.hasOwnProperty.call(dict, key)
    ? dict[key]
    : (I18N_MESSAGES[DEFAULT_LANG][key] || key);
  if (vars) {
    for (const k of Object.keys(vars)) {
      text = text.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return text;
}

function getClientI18n(lang) {
  const code = normalizeLang(lang);
  return I18N_MESSAGES[code] || I18N_MESSAGES[DEFAULT_LANG];
}

function safeScriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function renderLangToggleButton(lang, extraClass = '') {
  const current = normalizeLang(lang);
  const next = current === 'zh-CN' ? 'zh-TW' : 'zh-CN';
  const label = t(current, 'common.langToggleBadge');
  const title = t(current, 'common.langToggleTitle');
  const cls = ['icon-btn', 'lang-btn', extraClass].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" id="langToggle" title="${escapeAttr(title)}" aria-label="${escapeAttr(title)}" onclick="${jsAttr(`setAppLanguage(${jsString(next)})`)}"><span class="material-icons-round">translate</span><span class="lang-btn-badge">${escapeHtml(label)}</span></button>`;
}

function getRequestCookieLang(request) {
  try {
    const url = new URL(request.url);
    const queryLang = url.searchParams.get('lang');
    if (queryLang === 'zh-TW' || queryLang === 'zh-CN') return queryLang;
  } catch {}
  const cookieLang = getCookie(request, LANG_COOKIE);
  if (cookieLang === 'zh-TW' || cookieLang === 'zh-CN') return cookieLang;
  return '';
}

async function resolveRequestLang(request, env) {
  const direct = getRequestCookieLang(request);
  if (direct) return direct;
  if (hasMetadataStore(env)) {
    try {
      const settings = await kvGetJson(env, UI_SETTINGS_KV_KEY);
      if (settings?.lang === 'zh-TW' || settings?.lang === 'zh-CN') return settings.lang;
    } catch {}
  }
  return DEFAULT_LANG;
}

function formatDate(date, lang = DEFAULT_LANG) {
  if (!date) return '-';
  const isCn = normalizeLang(lang) === 'zh-CN';
  return new Date(date).toLocaleString(isCn ? 'zh-CN' : 'zh-TW', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
    timeZone: isCn ? 'Asia/Shanghai' : 'Asia/Taipei'
  });
}

function escapeAttr(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtml(value = '') {
  return escapeAttr(value);
}

function jsString(value = '') {
  return JSON.stringify(String(value ?? ''))
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\//g, '\\u002f')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function jsAttr(source = '') {
  return escapeAttr(source);
}

function renderLogoIcon(iconUrl = '', fallbackIcon = 'cloud') {
  const url = String(iconUrl || '').trim();
  if (url) {
    return `<div class="logo-icon logo-icon-custom"><img src="${escapeAttr(url)}" alt=""></div>`;
  }
  return `<div class="logo-icon"><span class="material-icons-round">${fallbackIcon}</span></div>`;
}

function renderHTML(content, title = '', lang = DEFAULT_LANG) {
  const activeLang = normalizeLang(lang);
  const pageTitle = title || t(activeLang, 'common.siteTitle');
  const htmlLang = activeLang === 'zh-CN' ? 'zh-CN' : 'zh-Hant';
  return `<!DOCTYPE html>
<html lang="${htmlLang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#FB8C00">
<title>${escapeHtml(pageTitle)}</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3">
<link rel="apple-touch-icon" href="/icon.svg?v=3">
<link rel="manifest" href="/manifest.webmanifest?v=3">
<link href="https://cdn.jsdelivr.net/npm/material-icons@1.13.12/iconfont/round.css" rel="stylesheet">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
    --primary: #1A73E8;
    --primary-light: #E8F0FE;
    --primary-dark: #1557B0;
    --surface: #FFFFFF;
    --background: #F8F9FA;
    --on-surface: #202124;
    --on-surface-variant: #5F6368;
    --outline: #DADCE0;
    --error: #D93025;
    --success: #1E8E3E;
    --warning: #F29900;
    --shadow-1: 0 1px 2px rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15);
    --shadow-2: 0 1px 3px rgba(60,64,67,.3), 0 4px 8px 3px rgba(60,64,67,.15);
    --shadow-3: 0 4px 8px 3px rgba(60,64,67,.15), 0 1px 3px rgba(60,64,67,.3);
    --radius-s: 4px;
    --radius-m: 8px;
    --radius-l: 16px;
    --radius-xl: 28px;
    --font-display: -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    --font-body: -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", "PingFang SC", "Microsoft YaHei", "Segoe UI", Roboto, sans-serif;
  }

  /* ── Dark Mode ── */
  [data-theme="dark"] {
    --primary: #8AB4F8;
    --primary-light: #1A2332;
    --primary-dark: #C6DAFC;
    --surface: #1E1E1E;
    --background: #121212;
    --on-surface: #E8EAED;
    --on-surface-variant: #9AA0A6;
    --outline: #3C4043;
    --error: #F28B82;
    --success: #81C995;
    --warning: #FDD663;
    --shadow-1: 0 1px 2px rgba(0,0,0,.3), 0 1px 3px 1px rgba(0,0,0,.15);
    --shadow-2: 0 1px 3px rgba(0,0,0,.3), 0 4px 8px 3px rgba(0,0,0,.15);
    --shadow-3: 0 4px 8px 3px rgba(0,0,0,.15), 0 1px 3px rgba(0,0,0,.3);
  }
  [data-theme="dark"] .snackbar { background: #3C4043; color: #E8EAED; }
  [data-theme="dark"] .snackbar-action { color: #8AB4F8; }
  [data-theme="dark"] .selection-bar { background: #1A2332; color: #8AB4F8; }
  [data-theme="dark"] .selection-bar .icon-btn { color: #8AB4F8; }
  [data-theme="dark"] .login-card { background: #1E1E1E; }
  [data-theme="dark"] .file-card-icon[style*="FFF8E1"] { background: #3C2E00 !important; }

  html, body { height: 100vh; overflow: hidden; }
  body {
    font-family: var(--font-body);
    background: var(--background);
    color: var(--on-surface);
    height: 100vh;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    -webkit-font-smoothing: antialiased;
  }

  /* ── Top App Bar ── */
  .app-bar {
    z-index: 100;
    height: 64px;
    background: var(--surface);
    border-bottom: 1px solid var(--outline);
    display: flex; align-items: center;
    padding: 0 24px; gap: 16px;
    box-shadow: var(--shadow-1);
  }
  .app-bar-logo {
    display: flex; align-items: center; gap: 10px;
    text-decoration: none; color: inherit;
  }
  .logo-icon {
    width: 40px; height: 40px;
    background: linear-gradient(135deg, #FFB74D 0%, #FB8C00 100%);
    border-radius: 12px;
    display: flex; align-items: center; justify-content: center;
    color: white; font-size: 20px;
    overflow: hidden; flex-shrink: 0;
  }
  /* Material Icons Round：jsDelivr CDN 提供 @font-face 和基础样式，此处增强对齐和尺寸稳定性 */
  .material-icons-round {
    font-family: "Material Icons Round";
    font-weight: normal;
    font-style: normal;
    font-size: 24px;
    line-height: 1;
    letter-spacing: normal;
    text-transform: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
    word-wrap: normal;
    direction: ltr;
    flex-shrink: 0;
    vertical-align: middle;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    -moz-osx-font-smoothing: grayscale;
    font-feature-settings: "liga";
  }
  .logo-icon .material-icons-round { font-size: inherit; }
  .logo-icon-custom { background: transparent; }
  .logo-icon-custom img {
    width: 100%; height: 100%;
    display: block; object-fit: cover;
  }
  .app-bar-title {
    font-family: var(--font-display);
    font-size: 22px; font-weight: 400;
    color: var(--on-surface);
  }
  .app-bar-spacer { flex: 1; }
  .app-bar-actions { display: flex; align-items: center; gap: 8px; }

  /* ── Icon Button ── */
  .icon-btn {
    width: 40px; height: 40px;
    border: none; background: transparent; cursor: pointer;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    color: var(--on-surface-variant);
    transition: background .2s;
    position: relative;
  }
  .icon-btn:hover { background: rgba(60,64,67,.08); }
  .icon-btn:active { background: rgba(60,64,67,.12); }
  .icon-btn:disabled { opacity: .38; cursor: default; pointer-events: none; }
  .icon-btn .material-icons-round { font-size: 20px; }

  .theme-ripple {
    position: fixed; left: 0; top: 0; z-index: 10000;
    width: 1px; height: 1px; border-radius: 50%;
    pointer-events: none; transform: translate(-50%, -50%) scale(0);
    transition: transform .55s cubic-bezier(.4, 0, .2, 1);
    will-change: transform;
  }
  ::view-transition-old(root),
  ::view-transition-new(root) {
    animation: none;
    mix-blend-mode: normal;
  }

  /* ── Layout ── */
  .layout { display: flex; flex: 1; min-height: 0; }

  /* ── Sidebar ── */
  .mobile-menu-btn { display: none; }
  .sidebar-backdrop {
    display: none; position: fixed; inset: 0;
    background: rgba(0,0,0,.45); z-index: 250;
  }
  .sidebar {
    width: 256px; flex-shrink: 0;
    background: var(--surface);
    padding: 8px 0;
    border-right: 1px solid var(--outline);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .sidebar-section { padding: 8px 0; }
  .sidebar-label {
    font-family: var(--font-display);
    font-size: 11px; font-weight: 500;
    color: var(--on-surface-variant);
    letter-spacing: .8px; text-transform: uppercase;
    padding: 8px 16px 4px;
  }
  .sidebar-item {
    display: flex; align-items: center; gap: 12px;
    padding: 0 16px; height: 40px; cursor: pointer;
    border-radius: var(--radius-xl); margin: 2px 8px;
    border: none; background: transparent;
    color: var(--on-surface-variant);
    transition: background .15s;
    text-decoration: none; font-size: 14px;
    font-family: var(--font-body); font-weight: 500;
    width: calc(100% - 16px); text-align: left;
  }
  .sidebar-item:hover { background: rgba(60,64,67,.08); }
  .sidebar-item.active {
    background: var(--primary-light);
    color: var(--primary-dark);
    font-weight: 700;
  }
  .sidebar-item.active .material-icons-round { color: var(--primary); }
  .sidebar-item .material-icons-round { font-size: 20px; }
  .sidebar-divider { height: 1px; background: var(--outline); margin: 8px 16px; }

  /* ── Main Content ── */
  .main { flex: 1; padding: 24px 32px; overflow-x: hidden; overflow-y: auto; min-height: 0; }

  /* ── Breadcrumb ── */
  .breadcrumb {
    display: flex; align-items: center; gap: 4px;
    margin-bottom: 20px; flex-wrap: wrap;
  }
  .breadcrumb-item {
    display: flex; align-items: center; gap: 4px;
    font-family: var(--font-display); font-size: 14px;
  }
  .breadcrumb-link {
    color: var(--on-surface-variant); text-decoration: none;
    padding: 4px 8px; border-radius: var(--radius-s);
    transition: background .15s;
  }
  .breadcrumb-link:hover { background: rgba(60,64,67,.08); color: var(--on-surface); }
  .breadcrumb-current { color: var(--on-surface); font-weight: 500; padding: 4px 8px; }
  .breadcrumb-sep { color: var(--on-surface-variant); font-size: 18px; }

  /* ── Toolbar ── */
  .toolbar {
    display: flex; align-items: center; gap: 12px;
    margin-bottom: 16px; flex-wrap: wrap;
  }
  .toolbar-right { margin-left: auto; display: flex; align-items: center; gap: 8px; }

  /* ── FAB ── */
  .fab {
    display: inline-flex; align-items: center; gap: 8px;
    background: var(--primary); color: white;
    border: none; border-radius: var(--radius-xl);
    padding: 0 24px; height: 48px; cursor: pointer;
    font-family: var(--font-display); font-size: 14px; font-weight: 500;
    box-shadow: var(--shadow-2); transition: box-shadow .2s, background .2s;
    letter-spacing: .25px;
  }
  .fab:hover { background: var(--primary-dark); box-shadow: var(--shadow-3); }
  .fab .material-icons-round { font-size: 18px; }

  /* ── Outlined Button ── */
  .btn-outlined {
    display: inline-flex; align-items: center; gap: 8px;
    background: transparent; color: var(--primary);
    border: 1px solid var(--outline); border-radius: var(--radius-xl);
    padding: 0 20px; height: 40px; cursor: pointer;
    font-family: var(--font-display); font-size: 14px; font-weight: 500;
    transition: background .15s, border-color .15s;
  }
  .btn-outlined:hover { background: var(--primary-light); border-color: var(--primary); }
  .btn-outlined .material-icons-round { font-size: 18px; }

  /* ── File Grid ── */
  .file-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 8px;
    margin-bottom: 32px;
  }
  .file-card {
    background: var(--surface);
    border: 1px solid var(--outline);
    border-radius: var(--radius-m);
    padding: 12px;
    cursor: pointer;
    transition: box-shadow .15s, border-color .15s;
    display: flex; flex-direction: column; gap: 8px;
    position: relative; user-select: none;
  }
  .file-card:hover { box-shadow: var(--shadow-2); border-color: transparent; }
  .file-card.selected { border-color: var(--primary); background: var(--primary-light); }
  .file-card-icon {
    width: 48px; height: 48px;
    border-radius: var(--radius-s);
    display: flex; align-items: center; justify-content: center;
    font-size: 28px;
  }
  .file-card-icon.is-media {
    width: 100%; height: 124px;
    position: relative; overflow: hidden;
  }
  .file-card-icon.single-share-media {
    height: 220px;
  }
  .file-card-icon.is-media.thumb-ready {
    background: rgba(128,128,128,.08) !important;
  }
  .file-thumb-img {
    position: absolute; inset: 0;
    width: 100%; height: 100%;
    object-fit: cover; display: block;
    opacity: 0; transition: opacity .18s ease;
    z-index: 1; pointer-events: none;
  }
  .file-card-icon.single-share-media .file-thumb-img {
    object-fit: contain;
  }
  .file-thumb-img.loaded { opacity: 1; }
  .file-thumb-fallback { transition: opacity .15s ease; }
  .is-media.thumb-ready .file-thumb-fallback { opacity: 0; }
  .media-video-badge {
    position: absolute; right: 6px; bottom: 6px;
    width: 26px; height: 26px; border-radius: 50%;
    background: rgba(0,0,0,.62); color: #fff;
    display: flex; align-items: center; justify-content: center;
    z-index: 2; pointer-events: none;
    opacity: 0; transition: opacity .15s ease;
    box-shadow: 0 2px 6px rgba(0,0,0,.28);
  }
  .is-media.thumb-ready .media-video-badge { opacity: 1; }
  .media-video-badge .material-icons-round { font-size: 16px; }
  .media-video-badge.compact { width: 15px; height: 15px; right: 2px; bottom: 2px; }
  .media-video-badge.compact .material-icons-round { font-size: 11px; }
  .file-row-thumb {
    position: relative;
    width: 24px; height: 24px;
    display: inline-flex; align-items: center; justify-content: center;
    border-radius: 6px; overflow: hidden; flex: 0 0 auto;
  }
  .file-row-thumb.is-media { width: 36px; height: 36px; }
  .file-row-thumb.is-media.thumb-ready { background: rgba(128,128,128,.08) !important; }
  .file-card-name {
    font-size: 13px; font-weight: 500;
    color: var(--on-surface);
    overflow: hidden; text-overflow: ellipsis;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    line-height: 1.4;
  }
  .file-card-meta {
    font-size: 11px; color: var(--on-surface-variant);
    display: flex; flex-direction: column; gap: 2px;
    margin-top: auto;
  }
  .file-card-actions {
    position: absolute; top: 8px; right: 8px;
    display: flex; align-items: center; gap: 2px;
    opacity: 0; transition: opacity .15s; z-index: 3;
  }
  .file-card-actions .icon-btn {
    width: 32px; height: 32px;
    background: rgba(255,255,255,.78);
    backdrop-filter: blur(8px);
  }
  .file-card-actions .icon-btn .material-icons-round { font-size: 18px; }
  [data-theme="dark"] .file-card-actions .icon-btn { background: rgba(32,33,36,.78); }
  .file-card:hover .file-card-actions { opacity: 1; }

  /* ── File List (Table) ── */
  .file-list { width: 100%; border-collapse: collapse; }
  .file-list th {
    text-align: left; padding: 8px 12px;
    font-size: 12px; font-weight: 500;
    color: var(--on-surface-variant);
    border-bottom: 1px solid var(--outline);
    white-space: nowrap; cursor: pointer; user-select: none;
  }
  .file-list th:hover { color: var(--on-surface); }
  .file-list th .th-inner { display: flex; align-items: center; gap: 4px; }
  .file-list td { padding: 6px 12px; border-bottom: 1px solid var(--outline); }
  .file-list tr:hover td { background: rgba(60,64,67,.04); }
  .file-list tr.selected td { background: var(--primary-light); }
  .file-row-icon { display: flex; align-items: center; gap: 12px; }
  .file-row-name {
    font-size: 14px; color: var(--on-surface); cursor: pointer;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 400px;
  }
  .file-row-name:hover { color: var(--primary); text-decoration: underline; }
  .file-row-meta { font-size: 13px; color: var(--on-surface-variant); white-space: nowrap; }
  .file-row-actions { opacity: 0; display: flex; gap: 4px; }
  tr:hover .file-row-actions, tr:focus-within .file-row-actions { opacity: 1; }
  @media (hover: none), (max-width: 768px) { .file-row-actions { opacity: 1; } }

  /* ── Empty State ── */
  .empty-state {
    display: flex; flex-direction: column; align-items: center;
    justify-content: center; padding: 80px 0; gap: 16px;
    color: var(--on-surface-variant);
  }
  .empty-state > .material-icons-round { font-size: 80px; opacity: .4; color: var(--primary); }
  .empty-state h3 { font-family: var(--font-display); font-size: 20px; font-weight: 400; }
  .empty-state p { font-size: 14px; text-align: center; max-width: 300px; }

  /* ── Modal ── */
  .modal-overlay {
    position: fixed; inset: 0; z-index: 200;
    background: rgba(0,0,0,.6);
    display: flex; align-items: center; justify-content: center;
    padding: 24px; opacity: 0; pointer-events: none;
    transition: opacity .2s;
  }
  .modal-overlay.open { opacity: 1; pointer-events: all; }
  .modal {
    background: var(--surface); border-radius: var(--radius-l);
    width: 100%; max-width: 480px;
    box-shadow: var(--shadow-3);
    transform: translateY(20px) scale(.97);
    transition: transform .2s;
    overflow: hidden;
  }
  .modal-overlay.open .modal { transform: none; }
  .modal-header {
    padding: 24px 24px 16px;
    display: flex; align-items: center; gap: 12px;
  }
  .modal-title { font-family: var(--font-display); font-size: 20px; font-weight: 400; }
  .modal-body { padding: 0 24px 16px; }
  .modal-footer {
    padding: 8px 16px 16px;
    display: flex; justify-content: flex-end; gap: 8px;
  }
  .share-summary {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 12px; margin-bottom: 16px;
    border: 1px solid var(--outline); border-radius: var(--radius-m);
    background: rgba(60,64,67,.04);
  }
  #shareModal .modal { max-width: 720px; max-height: calc(100dvh - 48px); display: flex; flex-direction: column; }
  #shareModal .modal-body { overflow-y: auto; min-height: 0; }
  #shareModal .modal-header, #shareModal .modal-footer { flex-shrink: 0; }
  #shareModal .share-records { max-height: none; overflow: visible; }
  #shareModal .share-record-meta { overflow-wrap: anywhere; }
  #shareModal .modal-footer { flex-wrap: wrap; }
  .share-summary .material-icons-round { color: var(--primary); }
  .share-summary-main { min-width: 0; flex: 1; }
  .share-summary-label { font-size: 12px; color: var(--on-surface-variant); margin-bottom: 2px; }
  .share-summary-path { font-size: 14px; color: var(--on-surface); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .share-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .share-form-grid .full { grid-column: 1 / -1; }
  .share-hint { font-size: 12px; color: var(--on-surface-variant); margin-top: 6px; line-height: 1.45; }
  .share-result {
    display: none; margin-top: 16px; padding: 12px;
    border: 1px solid var(--outline); border-radius: var(--radius-m);
    background: var(--primary-light);
  }
  .share-result.open { display: block; }
  .share-link-row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
  .share-link-row .text-field { flex: 1; min-width: 0; }
  .share-records {
    margin-top: 18px; border-top: 1px solid var(--outline);
    padding-top: 14px; display: flex; flex-direction: column; gap: 8px;
    max-height: 260px; overflow-y: auto;
  }
  .share-record-row {
    border: 1px solid var(--outline); border-radius: var(--radius-m);
    padding: 10px 12px; background: var(--surface);
  }
  .share-record-row.editing { border-color: var(--primary); background: var(--primary-light); }
  .share-record-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
  .share-record-url {
    flex: 1; min-width: 0; font-size: 13px; color: var(--primary);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .share-record-meta { font-size: 12px; color: var(--on-surface-variant); line-height: 1.5; }
  .share-record-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
  .share-record-actions .btn-outlined { height: 32px; padding: 0 10px; font-size: 12px; }
  .share-record-empty {
    padding: 14px; border: 1px dashed var(--outline); border-radius: var(--radius-m);
    color: var(--on-surface-variant); font-size: 13px; text-align: center;
  }
  @media (max-width: 640px) {
    .share-form-grid { grid-template-columns: 1fr; }
    .share-link-row { flex-direction: column; align-items: stretch; }
  }

  /* ── Upload Zone ── */
  .upload-zone {
    border: 2px dashed var(--outline); border-radius: var(--radius-m);
    padding: 40px 24px; text-align: center;
    cursor: pointer; transition: border-color .15s, background .15s;
    margin-bottom: 16px;
  }
  .upload-zone:hover, .upload-zone.drag-over {
    border-color: var(--primary); background: var(--primary-light);
  }
  .upload-zone .material-icons-round { font-size: 48px; color: var(--primary); margin-bottom: 12px; }
  .upload-zone h4 { font-family: var(--font-display); font-size: 16px; margin-bottom: 4px; }
  .upload-zone p { font-size: 13px; color: var(--on-surface-variant); }

  /* ── Preview Modal ── */
  .preview-overlay {
    position: fixed; inset: 0; z-index: 220;
    background: rgba(0,0,0,.7);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
    opacity: 0; pointer-events: none;
    transition: opacity .2s;
  }
  .preview-overlay.open { opacity: 1; pointer-events: all; }
  .preview-modal {
    background: var(--surface); border-radius: var(--radius-l);
    width: 100%; max-width: 92vw;
    height: 88vh;
    box-shadow: var(--shadow-3);
    display: flex; flex-direction: column;
    overflow: hidden;
  }
  .preview-header {
    display: flex; align-items: center; gap: 12px;
    padding: 14px 20px;
    border-bottom: 1px solid var(--outline);
    flex-shrink: 0;
  }
  .preview-title {
    font-family: var(--font-display);
    font-size: 16px; font-weight: 500;
    flex: 1; overflow: hidden;
    text-overflow: ellipsis; white-space: nowrap;
  }
  .preview-header-actions {
    display: flex; align-items: center; gap: 4px;
  }
  .preview-body {
    flex: 1; min-height: 0;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
    background: var(--background);
  }
  .preview-body img {
    max-width: 100%; max-height: 100%;
    object-fit: contain;
    padding: 8px;
  }
  .preview-body video {
    max-width: 100%; max-height: 100%;
    width: 100%; padding: 8px;
  }
  .preview-body audio {
    width: 80%; padding: 0 24px;
  }
  .preview-body iframe,
  .preview-body embed {
    width: 100%; height: 100%;
    border: none;
  }
  .preview-body .preview-text-wrap {
    width: 100%; height: 100%;
    overflow: auto;
    padding: 16px 24px;
  }
  .preview-body .preview-text-wrap pre {
    font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-all;
    color: var(--on-surface);
    margin: 0;
  }
  .preview-loading {
    display: flex; flex-direction: column;
    align-items: center; gap: 12px;
    color: var(--on-surface-variant);
  }
  .preview-unavailable {
    display: flex; flex-direction: column;
    align-items: center; gap: 12px;
    color: var(--on-surface-variant);
    padding: 24px; text-align: center;
  }
  .preview-unavailable .material-icons-round { font-size: 64px; opacity: .4; }
  .preview-unavailable h3 { font-family: var(--font-display); font-size: 18px; font-weight: 400; margin: 0; }
  .preview-unavailable p { font-size: 14px; margin: 0; max-width: 360px; }

  /* ── Progress ── */
  .progress-list { display: flex; flex-direction: column; gap: 8px; max-height: 200px; overflow-y: auto; }
  .progress-item { display: flex; flex-direction: column; gap: 4px; }
  .progress-item-name { font-size: 13px; display: flex; justify-content: space-between; }
  .progress-bar { height: 4px; background: var(--outline); border-radius: 2px; overflow: hidden; }
  .progress-fill { height: 100%; background: var(--primary); border-radius: 2px; transition: width .3s; }
  .progress-fill.done { background: var(--success); }
  .progress-fill.error { background: var(--error); }

  /* ── Input ── */
  .text-field {
    width: 100%; padding: 12px 16px;
    border: 1px solid var(--outline); border-radius: var(--radius-s);
    font-family: var(--font-body); font-size: 14px; color: var(--on-surface);
    background: var(--surface); outline: none; transition: border-color .15s;
  }
  .text-field:focus { border-color: var(--primary); border-width: 2px; }
  .field-label {
    display: block; font-size: 12px; font-weight: 500;
    color: var(--on-surface-variant); margin-bottom: 6px;
  }

  /* ── Chip ── */
  .chip {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 0 12px; height: 32px; border-radius: 16px;
    border: 1px solid var(--outline); background: transparent;
    font-size: 13px; cursor: pointer; font-family: var(--font-body);
    color: var(--on-surface); transition: background .15s;
  }
  .chip:hover { background: rgba(60,64,67,.08); }
  .chip.active { background: var(--primary-light); border-color: var(--primary); color: var(--primary-dark); }
  .chip .material-icons-round { font-size: 16px; }

  /* ── Snackbar ── */
  .snackbar {
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%) translateY(80px);
    background: #323232; color: white; border-radius: var(--radius-s);
    padding: 12px 24px; font-size: 14px; z-index: 300;
    display: flex; align-items: center; gap: 16px;
    box-shadow: var(--shadow-3); transition: transform .3s cubic-bezier(.4,0,.2,1);
    white-space: nowrap;
  }
  .snackbar.show { transform: translateX(-50%) translateY(0); }
  .snackbar-action { color: #BB86FC; font-weight: 500; cursor: pointer; background: none; border: none; font-size: 14px; }

  /* ── Login ── */
  .login-wrap {
    flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center;
    background: #F1F3F4;
    position: relative; overflow: hidden; padding: 24px;
  }
  [data-theme="dark"] .login-wrap { background: var(--background); }
  .login-bg-image {
    position: absolute; inset: 0; z-index: 0;
    width: 100%; height: 100%; object-fit: cover;
  }
  .login-top-actions {
    position: fixed; top: 24px; right: 24px; z-index: 2;
    display: flex; align-items: center; gap: 8px;
  }
  .login-top-actions .icon-btn,
  .login-theme-toggle {
    background: var(--surface); box-shadow: var(--shadow-1);
  }
  .lang-btn {
    width: auto; min-width: 40px; padding: 0 10px; gap: 4px;
    border-radius: 20px; font-family: var(--font-body);
  }
  .lang-btn-badge {
    font-size: 12px; font-weight: 600; line-height: 1;
  }
  .login-card {
    background: var(--surface); border-radius: var(--radius-l);
    padding: 48px 40px; width: 400px; max-width: 100%;
    box-shadow: var(--shadow-2); text-align: center;
    position: relative; z-index: 1;
  }
  .login-logo { margin-bottom: 32px; }
  .login-logo .logo-icon { width: 64px; height: 64px; margin: 0 auto 16px; border-radius: 20px; font-size: 32px; }
  .login-title { font-family: var(--font-display); font-size: 28px; font-weight: 400; margin-bottom: 8px; }
  .login-sub { color: var(--on-surface-variant); font-size: 14px; margin-bottom: 32px; }
  .login-btn {
    width: 100%; height: 48px; background: var(--primary); color: white;
    border: none; border-radius: var(--radius-xl); cursor: pointer;
    font-family: var(--font-display); font-size: 16px; font-weight: 500;
    margin-top: 16px; transition: background .15s; box-shadow: var(--shadow-1);
  }
  .login-btn:hover { background: var(--primary-dark); }
  .login-error { color: var(--error); font-size: 13px; margin-top: 8px; min-height: 20px; }
  .no-auth-banner {
    display: flex; align-items: center; gap: 10px;
    padding: 10px 14px; margin-bottom: 14px;
    border-radius: var(--radius-m);
    background: #FEF7E0; color: #8A5A00;
    border: 1px solid #FAD165; font-size: 13px; line-height: 1.5;
  }
  .no-auth-banner .material-icons-round { font-size: 18px; flex-shrink: 0; color: #B06000; }
  [data-theme="dark"] .no-auth-banner {
    background: rgba(251, 188, 4, 0.14); color: #FDD663;
    border-color: rgba(251, 188, 4, 0.4);
  }
  [data-theme="dark"] .no-auth-banner .material-icons-round { color: #FDD663; }

  /* ── View Toggle ── */
  .view-toggle { display: flex; border: 1px solid var(--outline); border-radius: var(--radius-m); overflow: hidden; }
  .view-toggle-btn {
    width: 40px; height: 36px; border: none; background: transparent;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--on-surface-variant); transition: background .15s;
  }
  .view-toggle-btn:hover { background: rgba(60,64,67,.08); }
  .view-toggle-btn.active { background: var(--primary-light); color: var(--primary); }
  .view-toggle-btn .material-icons-round { font-size: 20px; }

  /* ── Responsive ── */
  @media (max-width: 768px) {
    .mobile-menu-btn { display: inline-flex; }
    .sidebar {
      display: flex;
      position: fixed;
      top: 64px; left: 0; bottom: 0;
      width: 260px; max-width: 82vw;
      z-index: 260;
      box-shadow: var(--shadow-3);
      overflow-y: auto;
      transform: translateX(-105%);
      transition: transform .22s cubic-bezier(.4, 0, .2, 1);
    }
    .sidebar.mobile-open { transform: translateX(0); }
    .sidebar-backdrop.open { display: block; }
    .main { padding: 16px; }
    .file-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
    .app-bar-title { font-size: 18px; }
    .login-top-actions { top: 16px; right: 16px; }
  }

  /* ── Context Menu ── */
  .context-menu {
    position: fixed; z-index: 250;
    background: var(--surface); border-radius: var(--radius-m);
    box-shadow: var(--shadow-3); padding: 4px 0; min-width: 180px;
    display: none;
  }
  .context-menu.open { display: block; }
  .context-menu-item {
    display: flex; align-items: center; gap: 12px;
    padding: 10px 16px; cursor: pointer; font-size: 14px;
    color: var(--on-surface); transition: background .1s;
  }
  .context-menu-item:hover { background: rgba(60,64,67,.08); }
  .context-menu-item.danger { color: var(--error); }
  .context-menu-item .material-icons-round { font-size: 18px; color: var(--on-surface-variant); }
  .context-menu-item.danger .material-icons-round { color: var(--error); }
  .context-menu-divider { height: 1px; background: var(--outline); margin: 4px 0; }

  /* ── Storage Bar ── */
  .storage-info { padding: 16px; margin-top: auto; border: none; background: transparent; text-align: left; width: 100%; cursor: pointer; }
  .storage-info:hover { background: rgba(60,64,67,.08); }
  .storage-bar { height: 4px; background: var(--outline); border-radius: 2px; overflow: hidden; margin: 6px 0; }
  .storage-fill { height: 100%; background: var(--primary); border-radius: 2px; }
  .storage-text { font-size: 12px; color: var(--on-surface-variant); }
  .storage-details { display: none; margin-top: 12px; gap: 10px; flex-direction: column; }
  .storage-info.expanded .storage-details { display: flex; }
  .storage-node-name { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: var(--on-surface); }
  .storage-node-meta { font-size: 11px; color: var(--on-surface-variant); margin-top: 2px; }

  /* ── Selection Bar ── */
  .selection-bar {
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 150;
    background: var(--primary); color: white; height: 56px;
    display: flex; align-items: center; padding: 0 24px; gap: 16px;
    transform: translateY(100%); transition: transform .25s cubic-bezier(.4,0,.2,1);
    box-shadow: 0 -2px 8px rgba(0,0,0,.2);
  }
  .selection-bar.open { transform: none; }
  .selection-bar-count { font-family: var(--font-display); font-size: 16px; font-weight: 500; flex: 1; }
    .selection-bar .icon-btn { color: white; }
  .selection-bar .icon-btn:hover { background: rgba(255,255,255,.15); }

  /* ── Action Bar (Horizontal) ── */
  .action-bar {
    display: flex; align-items: center; gap: 4px;
    background: var(--surface);
    border: 1px solid var(--outline);
    border-radius: var(--radius-m);
    padding: 4px 8px;
    margin-bottom: 16px;
    min-height: 48px;
    flex-wrap: wrap;
    box-shadow: var(--shadow-1);
    transition: opacity .2s;
  }
  .action-bar:empty { display: none; }
  .action-bar-count {
    font-size: 13px; font-weight: 500;
    color: var(--on-surface-variant);
    padding: 0 8px; white-space: nowrap;
  }
  .action-bar-divider {
    width: 1px; height: 28px;
    background: var(--outline); margin: 0 4px;
  }
  .action-btn {
    display: inline-flex; align-items: center; gap: 4px;
    padding: 6px 12px;
    border: none; background: transparent;
    border-radius: var(--radius-s);
    cursor: pointer;
    font-family: var(--font-body); font-size: 13px; font-weight: 500;
    color: var(--on-surface-variant);
    transition: background .15s, color .15s;
    white-space: nowrap;
  }
  .action-btn:hover { background: rgba(60,64,67,.08); color: var(--on-surface); }
  .action-btn:active { background: rgba(60,64,67,.12); }
  .action-btn .material-icons-round { font-size: 18px; }
  .action-btn.danger:hover { color: var(--error); background: rgba(217,48,37,.08); }
  .action-btn:disabled {
    opacity: .38; cursor: default; pointer-events: none;
  }
  [data-theme="dark"] .action-btn:hover { background: rgba(232,234,237,.08); color: var(--on-surface); }
  [data-theme="dark"] .action-btn.danger:hover { background: rgba(242,139,130,.08); }
  .action-bar.download-only { display: none; }
  .action-bar.download-only.has-download { display: flex; }
  .download-progress {
    display: none; align-items: center; gap: 10px;
    margin-left: auto; min-width: 260px; max-width: 560px;
    flex: 1 1 360px; padding: 2px 4px;
  }
  .download-progress.open { display: flex; }
  .download-progress .material-icons-round {
    font-size: 18px; color: var(--primary); flex: 0 0 auto;
  }
  .download-progress-main {
    display: flex; flex-direction: column; gap: 5px;
    min-width: 0; flex: 1;
  }
  .download-progress-top {
    display: flex; align-items: center; justify-content: space-between;
    gap: 12px; min-width: 0; font-size: 12px;
  }
  .download-progress-name {
    min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    color: var(--on-surface); font-weight: 500;
  }
  .download-progress-stats {
    color: var(--on-surface-variant); white-space: nowrap; flex: 0 0 auto;
  }
  .download-progress-bar {
    height: 6px; border-radius: 999px; overflow: hidden;
    background: var(--outline);
  }
  .download-progress-fill {
    width: 0%; height: 100%; border-radius: inherit;
    background: var(--primary); transition: width .15s linear, background .15s;
  }
  .download-progress.done .download-progress-fill { background: var(--success); }
  .download-progress.error .download-progress-fill { background: var(--error); }
  @media (max-width: 720px) {
    .download-progress { min-width: 100%; margin-left: 0; }
  }

  .node-list { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
  .node-row {
    display: flex; align-items: center; gap: 12px;
    padding: 10px 12px; border: 1px solid var(--outline);
    border-radius: var(--radius-m); background: var(--background);
  }
  .node-row-main { flex: 1; min-width: 0; }
  .node-row-title { font-size: 14px; font-weight: 500; color: var(--on-surface); }
  .node-row-sub { font-size: 12px; color: var(--on-surface-variant); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .node-row-bar { height: 4px; background: var(--outline); border-radius: 2px; overflow: hidden; margin-top: 8px; }
  .node-row-fill { height: 100%; background: var(--primary); border-radius: 2px; }
  .node-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .node-form-grid .full { grid-column: 1 / -1; }
  @media (max-width: 560px) {
    .node-form-grid { grid-template-columns: 1fr; }
  }

  /* ── R2 File Viewer (in storage node modal) ── */
  .r2file-view { display: none; flex-direction: column; gap: 0; }
  .r2file-view.open { display: flex; }
  .r2file-toolbar { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
  .r2file-toolbar .node-row-title { flex: 1; }
  .r2file-list { display: flex; flex-direction: column; gap: 4px; max-height: 360px; overflow-y: auto; margin-bottom: 12px; }
  .r2file-row {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 12px; border-radius: var(--radius-s);
    border: 1px solid transparent;
    font-size: 13px; font-family: 'Consolas','Monaco',monospace;
    color: var(--on-surface);
  }
  .r2file-row:hover { background: rgba(60,64,67,.06); }
  .r2file-key {
    flex: 1; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .r2file-size { font-size: 12px; color: var(--on-surface-variant); white-space: nowrap; flex-shrink: 0; }
  .r2file-stats { font-size: 12px; color: var(--on-surface-variant); margin-bottom: 8px; }
  .r2file-load-more { text-align: center; margin-top: 4px; }
  .r2file-load-more button {
    padding: 6px 20px; border: 1px solid var(--outline);
    border-radius: var(--radius-xl); background: transparent;
    cursor: pointer; font-size: 13px; color: var(--primary);
    transition: background .15s;
  }
  .r2file-load-more button:hover { background: rgba(60,64,67,.08); }
  .r2file-load-more button:disabled { opacity: .38; cursor: default; }
  .node-view-toggle { display: none; }
  .node-view-toggle.open { display: flex; }

  /* ── Orphan Cleanup ── */
  .orphan-list { display: flex; flex-direction: column; gap: 4px; max-height: 360px; overflow-y: auto; margin-bottom: 12px; }
  .orphan-row {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 12px; border-radius: var(--radius-s);
    cursor: pointer; transition: background .1s;
    border: 1px solid transparent;
  }
  .orphan-row:hover { background: rgba(60,64,67,.06); }
  .orphan-row:has(input:checked) { background: var(--primary-light); border-color: var(--primary); }
  .orphan-check { width: 18px; height: 18px; flex-shrink: 0; cursor: pointer; accent-color: var(--primary); }
  .orphan-key {
    flex: 1; min-width: 0; font-size: 13px; font-family: 'Consolas','Monaco',monospace;
    color: var(--on-surface); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .orphan-size { font-size: 12px; color: var(--on-surface-variant); white-space: nowrap; flex-shrink: 0; }
  .orphan-select-all { display: flex; align-items: center; gap: 8px; padding: 4px 12px; margin-bottom: 4px; font-size: 13px; color: var(--on-surface-variant); cursor: pointer; }
  .orphan-stats { font-size: 12px; color: var(--on-surface-variant); padding: 0 12px; margin-bottom: 8px; }
  @keyframes spin { to { transform: rotate(360deg); } }

    /* ── Dark Mode Toggle ── */
  /* Icon is handled by JS toggleDarkMode() */

  /* ── Foot Bar ── */
  .foot-bar {
    background: var(--surface);
    border-top: 1px solid var(--outline);
    padding: 12px 24px;
    font-size: 12px;
    color: var(--on-surface-variant);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    flex-wrap: wrap;
    text-align: center;
    line-height: 1.6;
  }
  .foot-bar a {
    color: var(--primary);
    text-decoration: none;
  }
  .foot-bar a:hover {
    text-decoration: underline;
  }
  .foot-bar-sep {
    color: var(--outline);
    user-select: none;
  }
  @media (max-width: 768px) {
    .foot-bar {
      padding: 10px 16px;
      flex-direction: column;
      gap: 6px;
    }
    .foot-bar-sep {
      display: none;
    }
  }

  /* Glass surfaces, round selection controls and floating action island (pull.js). */
  :root {
    --glass-blur: blur(28px) saturate(190%);
    --glass-bg: rgba(255,255,255,.60);
    --glass-bg-strong: rgba(255,255,255,.86);
    --glass-border: rgba(255,255,255,.70);
    --glass-shadow: 0 8px 32px rgba(31,38,135,.16), inset 0 1px 0 rgba(255,255,255,.65);
    --font-body: -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif;
    --font-display: var(--font-body);
  }
  [data-theme="dark"] {
    --glass-bg: rgba(28,28,32,.55); --glass-bg-strong: rgba(28,28,32,.88);
    --glass-border: rgba(255,255,255,.22);
    --glass-shadow: 0 8px 32px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.18);
  }
  body.theme-hollow { background: radial-gradient(1200px 600px at 12% -10%,rgba(26,115,232,.16),transparent 60%), radial-gradient(1000px 520px at 88% -8%,rgba(156,39,176,.14),transparent 60%), var(--background); }
  body.theme-hollow::before, body.has-custom-bg::before { content:''; position:fixed; inset:0; pointer-events:none; z-index:0; }
  body.theme-hollow::before { background:radial-gradient(640px 380px at 55% 88%,rgba(52,168,83,.14),transparent 70%); }
  body.has-custom-bg::before { background:linear-gradient(rgba(248,249,250,.45),rgba(248,249,250,.65)),var(--drive-bg-image) center / cover no-repeat; }
  [data-theme="dark"] body.has-custom-bg::before { background:linear-gradient(rgba(18,18,18,.50),rgba(18,18,18,.72)),var(--drive-bg-image) center / cover no-repeat; }
  .app-bar, .layout, body > main, .login-wrap, .foot-bar { position:relative; z-index:1; }
  body:not(.theme-hollow) .foot-bar { background:var(--surface); backdrop-filter:none; -webkit-backdrop-filter:none; }
  body.theme-hollow .app-bar, body.theme-hollow .sidebar, body.theme-hollow .foot-bar, body.theme-hollow .action-bar, body.theme-hollow .file-list { background:var(--glass-bg); backdrop-filter:var(--glass-blur); -webkit-backdrop-filter:var(--glass-blur); border-color:var(--glass-border); }
  body.theme-hollow .modal, body.theme-hollow .preview-modal, body.theme-hollow .context-menu, body.theme-hollow .login-card { background:var(--glass-bg-strong); backdrop-filter:var(--glass-blur); -webkit-backdrop-filter:var(--glass-blur); border:1px solid var(--glass-border); box-shadow:var(--glass-shadow); border-radius:24px; }
  body.theme-hollow .login-top-actions .icon-btn { background:var(--glass-bg-strong); backdrop-filter:var(--glass-blur); -webkit-backdrop-filter:var(--glass-blur); border:1px solid var(--glass-border); }
  body.theme-hollow .file-card { background:var(--glass-bg); backdrop-filter:var(--glass-blur); -webkit-backdrop-filter:var(--glass-blur); border:1px solid var(--glass-border); box-shadow:var(--glass-shadow); border-radius:20px; animation:cardIn .35s ease backwards; }
  body.theme-hollow .file-card.selected { background:var(--primary-light); border-color:var(--primary); }
  @keyframes cardIn { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:none; } }
  .file-card-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
  .row-check { width:24px; height:24px; border-radius:50%; border:2px solid rgba(128,128,128,.55); background:var(--surface); display:inline-flex; align-items:center; justify-content:center; cursor:pointer; flex:none; padding:0; }
  body.theme-hollow .row-check { background:var(--glass-bg); }
  .row-check .material-icons-round { font-size:16px; visibility:hidden; }
  .row-check.on, .row-check.partial { background:var(--primary); border-color:var(--primary); color:var(--surface); }
  .row-check.on .material-icons-round, .row-check.partial .material-icons-round { visibility:visible; }
  .file-card.cut, .file-list tr.cut { opacity:.55; }
  body.theme-hollow .selection-bar { left:50%; right:auto; transform:translateX(-50%) translateY(120px); bottom:22px; width:max-content; max-width:calc(100vw - 24px); height:auto; min-height:56px; padding:8px 10px; gap:4px; background:rgba(22,22,28,.82); color:#fff; border:1px solid rgba(255,255,255,.25); border-radius:999px; box-shadow:0 12px 40px rgba(0,0,0,.4); backdrop-filter:var(--glass-blur); overflow-x:auto; visibility:hidden; }
  body.theme-hollow .selection-bar.open { transform:translateX(-50%) translateY(0); visibility:visible; }
  .selection-bar-count { flex:none; padding:0 8px; font-size:14px; white-space:nowrap; }
  body.theme-hollow .selection-bar .icon-btn { color:#fff; flex:none; }
  body.theme-hollow .snackbar { border-radius:999px; backdrop-filter:var(--glass-blur); }
  .upload-item { flex-wrap:wrap; }
  .upload-item-pct { min-width:180px; width:auto; text-align:right; font-variant-numeric:tabular-nums; }
  #settingsModal .modal { max-width:640px; max-height:90dvh; overflow-y:auto; }
  .bg-preview { width:100%; aspect-ratio:16/9; background:var(--background) center / cover no-repeat; border:1px solid var(--outline); border-radius:16px; margin-bottom:16px; display:flex; align-items:center; justify-content:center; color:var(--on-surface-variant); }
  .settings-actions { display:flex; gap:8px; flex-wrap:wrap; }
  .preview-modal { width:min(1100px,96vw); height:88dvh; max-height:94dvh; }
  .preview-header-actions { flex-shrink:0; }
  .preview-body .preview-text-wrap { width:100%; height:100%; overflow:auto; align-self:stretch; }
  .preview-body .preview-text-wrap pre { margin:0; white-space:pre; overflow:visible; }
  .code-editor { width:100%; height:100%; display:flex; flex-direction:column; background:var(--surface); }
  .code-toolbar { display:flex; align-items:center; gap:12px; padding:8px 12px; border-bottom:1px solid var(--outline); font-size:12px; flex-wrap:wrap; }
  .code-status { flex:1; color:var(--on-surface-variant); }
  .code-surface { position:relative; flex:1; min-height:0; overflow:hidden; }
  .code-surface pre, .code-surface textarea { position:absolute; inset:0; width:100%; height:100%; border:0; margin:0; padding:16px; font:14px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace; letter-spacing:normal; tab-size:4; white-space:pre; overflow:auto; text-align:left; border-radius:0; }
  .code-surface pre { pointer-events:none; color:var(--on-surface); background:transparent; }
  .code-surface textarea { resize:none; background:transparent; color:transparent; caret-color:var(--on-surface); -webkit-text-fill-color:transparent; outline:none; }
  .code-surface textarea::selection { background:rgba(66,133,244,.30); }
  .tok-comment { color:#5c8062; } .tok-string { color:#a53e20; } .tok-keyword { color:#8654b5; font-weight:600; } .tok-number { color:#146a9a; } .tok-key { color:#1565c0; }
  [data-theme="dark"] .tok-comment { color:#8aab80; } [data-theme="dark"] .tok-string { color:#e7ad85; } [data-theme="dark"] .tok-keyword { color:#c5a3f0; } [data-theme="dark"] .tok-number { color:#8dcce8; } [data-theme="dark"] .tok-key { color:#8ab4f8; }
  @media (max-width:768px) {
    .app-bar { padding:0 10px; gap:8px; } .app-bar-title { max-width:34vw; font-size:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .app-bar-actions { gap:2px; } .app-bar-actions .icon-btn { width:34px; height:36px; } .app-bar-actions .lang-btn { width:auto; min-width:44px; padding:0 6px; } .desktop-only { display:none; }
    .toolbar { flex-wrap:wrap; gap:8px; } .action-bar { flex-wrap:wrap; overflow-x:visible; } .action-btn { flex-shrink:0; }
    .action-btn span:not(.material-icons-round) { display:none; } .file-grid { grid-template-columns:repeat(auto-fill, minmax(152px, 1fr)); }
    .file-card-icon.is-media { height:104px; } .file-card-icon.single-share-media { height:180px; }
    .file-card-actions { opacity:1; } .file-card-actions .icon-btn { width:28px; height:28px; }
    .preview-overlay { padding:6px; } .preview-modal { width:100%; height:94dvh; } .preview-header { padding:10px; }
    .preview-header-actions { gap:0; } .selection-bar-count { font-size:12px; } .selection-bar .icon-btn { width:34px; }
    .main { padding-bottom:90px; } .upload-item-pct { width:100%; text-align:left; }
  }
  @media (prefers-reduced-motion:reduce) { .file-card { animation:none; } }

  /* ── Search, Filter & Grid Sort ── */
  .filter-hidden { display: none !important; }
  .dir-filter-bar {
    display: flex; align-items: center; gap: 6px;
    flex: 1 1 240px; min-width: 180px; max-width: 480px;
  }
  .dir-search-wrap {
    flex: 1; min-width: 120px; position: relative;
    display: flex; align-items: center;
  }
  .dir-search-wrap .material-icons-round {
    position: absolute; left: 10px; font-size: 18px;
    color: var(--on-surface-variant); pointer-events: none;
  }
  .dir-search-input {
    width: 100%; height: 38px; padding: 0 12px 0 34px;
    border: 1px solid var(--outline); border-radius: var(--radius-xl);
    background: var(--surface); color: var(--on-surface);
    font-size: 13px; outline: none; transition: border-color .15s, box-shadow .15s;
  }
  .dir-search-input:focus { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(26,115,232,.14); }
  .dir-type-select {
    height: 38px; padding: 0 10px; border: 1px solid var(--outline);
    border-radius: var(--radius-xl); background: var(--surface);
    color: var(--on-surface); font-size: 13px; cursor: pointer; outline: none;
  }
  .sort-control-group { display: inline-flex; align-items: center; gap: 2px; margin-right: 4px; }
  .sort-th { cursor: pointer; user-select: none; }
  .sort-th.active-sort { color: var(--primary); font-weight: 600; }
  .clipboard-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 999px;
    background: var(--primary-light); color: var(--primary);
    font-size: 12px; font-weight: 500; max-width: 240px;
  }
  .clipboard-pill .material-icons-round { font-size: 15px; }
  .clipboard-pill-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .clipboard-pill-clear {
    background: none; border: 0; color: inherit; cursor: pointer;
    display: inline-flex; align-items: center; padding: 2px; border-radius: 50%;
  }
  .clipboard-pill-clear:hover { background: rgba(26,115,232,.15); }
  .drop-target-hover {
    outline: 2px dashed var(--primary) !important;
    background: var(--primary-light) !important;
  }

  /* ── Global Drop Overlay & Mini Progress Bar ── */
  .global-drop-overlay {
    position: fixed; inset: 0; z-index: 450;
    background: rgba(26,115,232,.14); backdrop-filter: blur(6px);
    display: none; align-items: center; justify-content: center;
    padding: 24px; pointer-events: all;
  }
  .global-drop-overlay.open { display: flex; }
  .global-drop-card {
    background: var(--surface); border: 2px dashed var(--primary);
    border-radius: 24px; padding: 40px 48px; text-align: center;
    box-shadow: var(--shadow-3); max-width: 420px; pointer-events: none;
  }
  .global-drop-card .material-icons-round { font-size: 56px; color: var(--primary); margin-bottom: 10px; }
  .global-drop-card h3 { font-size: 18px; margin-bottom: 6px; }
  .global-drop-card p { font-size: 13px; color: var(--on-surface-variant); }
  .upload-mini-bar {
    position: fixed; right: 20px; bottom: 20px; z-index: 360;
    display: none; align-items: center; gap: 10px;
    background: var(--surface); border: 1px solid var(--outline);
    border-radius: 16px; box-shadow: var(--shadow-3);
    padding: 10px 14px; min-width: 260px; max-width: calc(100vw - 32px); cursor: pointer;
  }
  .upload-mini-bar.open { display: flex; }
  .upload-mini-bar .material-icons-round { color: var(--primary); }
  .upload-mini-main { flex: 1; min-width: 0; }
  .upload-mini-text { font-size: 12px; font-weight: 500; margin-bottom: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .upload-mini-track { height: 5px; border-radius: 4px; background: var(--outline); overflow: hidden; }
  .upload-mini-fill { height: 100%; width: 0%; background: var(--primary); transition: width .2s; }
  .upload-policy-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 12px 0; flex-wrap: wrap; }
  .upload-policy-select { width: auto; min-width: 190px; height: 38px; padding: 4px 10px; }
  .progress-item-right { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .progress-cancel-btn { width: 24px !important; height: 24px !important; color: var(--on-surface-variant); }
  .progress-cancel-btn .material-icons-round { font-size: 16px !important; }

  /* ── Move, Trash, Global Search, Info, QR Modals ── */
  .move-summary { font-size: 13px; color: var(--on-surface-variant); margin-bottom: 10px; }
  .move-path-bar { display: flex; align-items: center; gap: 8px; padding: 6px 10px; background: var(--background); border: 1px solid var(--outline); border-radius: 12px; margin-bottom: 10px; }
  .move-current-path { flex: 1; min-width: 0; font-family: ui-monospace, monospace; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .move-mkdir-btn { height: 32px; padding: 0 12px; font-size: 12px; }
  .move-folder-list, .trash-list, .search-results-list { display: flex; flex-direction: column; gap: 6px; max-height: 320px; overflow-y: auto; }
  .move-folder-row {
    display: flex; align-items: center; gap: 10px; width: 100%; text-align: left;
    padding: 10px 12px; border: 1px solid var(--outline); border-radius: 10px;
    background: var(--surface); color: var(--on-surface); cursor: pointer; font-size: 14px;
  }
  .move-folder-row:hover:not(:disabled) { background: var(--primary-light); border-color: var(--primary); }
  .move-folder-row:disabled, .move-folder-row.disabled { opacity: .45; cursor: not-allowed; }
  .move-folder-row .move-arrow { margin-left: auto; color: var(--on-surface-variant); font-size: 18px; }
  .trash-row, .search-result-row {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 10px 12px; border: 1px solid var(--outline); border-radius: 12px;
    background: var(--background);
  }
  .trash-row-main, .search-result-main { flex: 1; min-width: 0; cursor: pointer; }
  .trash-row-title, .search-result-title { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .trash-row-meta, .search-result-path { font-size: 12px; color: var(--on-surface-variant); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .trash-row-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .trash-row-actions .btn-outlined { height: 32px; padding: 0 12px; font-size: 12px; }
  .global-search-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
  .global-search-controls .text-field[type="search"] { flex: 1 1 200px; }
  .search-scope-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--on-surface-variant); cursor: pointer; }
  .search-result-row:hover { border-color: var(--primary); background: var(--primary-light); }
  .search-empty-hint { padding: 24px 12px; text-align: center; font-size: 13px; color: var(--on-surface-variant); }
  .info-kv-list { display: flex; flex-direction: column; gap: 8px; }
  .info-kv-row { display: flex; gap: 12px; padding: 8px 10px; border-radius: 10px; background: var(--background); font-size: 13px; }
  .info-kv-key { width: 104px; flex-shrink: 0; color: var(--on-surface-variant); font-weight: 500; }
  .info-kv-val { flex: 1; min-width: 0; word-break: break-all; }
  .info-dist-title { font-size: 13px; font-weight: 600; margin: 14px 0 8px; }
  .info-dist-list { display: flex; flex-direction: column; gap: 6px; }
  .info-dist-row { display: flex; justify-content: space-between; font-size: 12px; padding: 6px 10px; border-radius: 8px; background: var(--background); }
  .share-qr-panel { margin-top: 12px; padding: 12px; border-radius: 14px; background: var(--background); display: none; flex-direction: column; align-items: center; gap: 8px; border: 1px solid var(--outline); }
  .share-qr-caption { font-size: 12px; color: var(--on-surface-variant); }

  /* ── Preview Zoom, Nav & Markdown Rendered View ── */
  .preview-counter { font-size: 12px; color: var(--on-surface-variant); padding: 2px 8px; border-radius: 999px; background: var(--background); font-variant-numeric: tabular-nums; flex-shrink: 0; }
  .preview-body.is-zoomed { overflow: auto; align-items: flex-start; justify-content: flex-start; }
  img.preview-zoom-img { max-width: 100%; max-height: 100%; object-fit: contain; cursor: zoom-in; transition: transform .15s; }
  img.preview-zoom-img.zoomed { max-width: none; max-height: none; cursor: zoom-out; }
  .markdown-preview { flex: 1; min-height: 0; overflow: auto; padding: 20px 24px; line-height: 1.7; font-size: 14px; color: var(--on-surface); text-align: left; }
  .markdown-preview h1, .markdown-preview h2, .markdown-preview h3 { margin: 16px 0 8px; font-weight: 600; }
  .markdown-preview p { margin: 6px 0; }
  .markdown-preview ul { margin: 8px 0 8px 20px; }
  .markdown-preview li { margin: 4px 0; }
  .markdown-preview blockquote { margin: 8px 0; padding: 6px 12px; border-left: 3px solid var(--primary); background: var(--background); color: var(--on-surface-variant); }
  .markdown-preview pre.md-pre { padding: 12px; border-radius: 10px; background: var(--background); border: 1px solid var(--outline); overflow-x: auto; font: 13px/1.5 ui-monospace, monospace; margin: 10px 0; }
  .markdown-preview code.md-inline-code { padding: 2px 6px; border-radius: 5px; background: var(--background); font: 13px ui-monospace, monospace; }
  .markdown-preview a { color: var(--primary); }
  .markdown-preview hr { border: 0; border-top: 1px solid var(--outline); margin: 14px 0; }
  .md-spacer { height: 6px; }
  body.theme-hollow .dir-search-input, body.theme-hollow .dir-type-select, body.theme-hollow .upload-mini-bar { background: var(--glass-bg-strong); backdrop-filter: var(--glass-blur); border-color: var(--glass-border); }
  @media (max-width: 768px) {
    .dir-filter-bar { order: 3; max-width: 100%; flex: 1 1 100%; }
    .toolbar-right { margin-left: auto; }
    .sort-control-group .dir-type-select { max-width: 96px; }
  }

  /* ── Client-Side Office Preview ── */
  .office-viewer { width: 100%; height: 100%; display: flex; flex-direction: column; background: var(--surface); min-height: 0; }
  .office-topbar { display: flex; align-items: center; gap: 10px; padding: 8px 14px; border-bottom: 1px solid var(--outline); background: var(--background); flex-wrap: wrap; flex-shrink: 0; }
  .office-slide-counter { font-size: 12px; color: var(--on-surface-variant); font-weight: 500; }
  .office-sheet-tabs { display: flex; align-items: center; gap: 6px; overflow-x: auto; flex: 1; min-width: 0; }
  .office-sheet-tab { padding: 5px 12px; border: 1px solid var(--outline); border-radius: 999px; background: var(--surface); color: var(--on-surface); font-size: 12px; cursor: pointer; white-space: nowrap; transition: background .15s, border-color .15s; }
  .office-sheet-tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
  .office-sheet-wrap { flex: 1; min-height: 0; overflow: auto; padding: 12px; background: var(--surface); }
  .office-table { border-collapse: collapse; width: max-content; min-width: 100%; font-size: 13px; color: var(--on-surface); }
  .office-table th, .office-table td { border: 1px solid var(--outline); padding: 6px 10px; text-align: left; max-width: 360px; word-break: break-word; }
  .office-table th { background: var(--background); font-weight: 600; position: sticky; top: 0; z-index: 1; }
  .office-table tr:nth-child(even) td { background: rgba(128,128,128,.04); }
  .office-trunc-note { padding: 10px; font-size: 12px; color: var(--on-surface-variant); text-align: center; }
  .office-docx-frame { flex: 1; min-height: 0; width: 100%; border: 0; background: #e8eaed; }
  .office-slides-wrap { flex: 1; min-height: 0; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; background: var(--background); align-items: center; }
  .office-slide-card { width: min(860px, 100%); background: var(--surface); border: 1px solid var(--outline); border-radius: 14px; padding: 24px 28px; box-shadow: var(--shadow-1); position: relative; text-align: left; }
  .office-slide-num { position: absolute; top: 12px; right: 16px; font-size: 11px; font-weight: 600; color: var(--on-surface-variant); background: var(--background); padding: 2px 8px; border-radius: 999px; }
  .office-slide-title { font-size: 18px; font-weight: 600; margin-bottom: 10px; color: var(--on-surface); padding-right: 48px; }
  .office-slide-text { font-size: 14px; line-height: 1.65; margin: 6px 0; color: var(--on-surface); }
  .office-slide-img { display: block; max-width: 100%; max-height: 420px; margin: 12px auto 4px; border-radius: 8px; border: 1px solid var(--outline); object-fit: contain; }

  /* ── Zip Viewer, Code Gutter/Wrap, Speed Select, Batch Rename, Special List ── */
  .preview-speed-select { height: 32px; border: 1px solid var(--outline); border-radius: 8px; background: var(--surface); color: var(--on-surface); font-size: 12px; font-weight: 600; padding: 0 6px; cursor: pointer; }
  .zip-viewer { width: 100%; height: 100%; display: flex; flex-direction: column; background: var(--surface); min-height: 0; }
  .zip-viewer-header { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--outline); background: var(--background); flex-shrink: 0; font-size: 13px; }
  .zip-viewer-count { margin-left: auto; font-size: 12px; color: var(--on-surface-variant); }
  .zip-viewer-list { flex: 1; min-height: 0; overflow-y: auto; padding: 8px; }
  .zip-entry-row { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; font-size: 13px; }
  .zip-entry-row:hover { background: var(--background); }
  .zip-entry-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .zip-entry-size { font-size: 12px; color: var(--on-surface-variant); white-space: nowrap; }
  .zip-entry-preview { border-bottom: 1px solid var(--outline); background: var(--background); padding: 8px 12px; max-height: 340px; overflow: auto; flex-shrink: 0; }
  .zip-entry-preview-bar { font-size: 12px; margin-bottom: 6px; color: var(--on-surface-variant); }
  .zip-entry-text { font-family: monospace; font-size: 12px; white-space: pre-wrap; word-break: break-word; margin: 0; }
  .code-surface { display: flex !important; align-items: stretch; }
  .code-gutter { position: static !important; inset: auto !important; width: 46px !important; height: auto !important; flex-shrink: 0; margin: 0; padding: 16px 8px 16px 6px !important; text-align: right; font: 14px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace !important; color: var(--on-surface-variant) !important; background: rgba(128,128,128,.06) !important; border-right: 1px solid var(--outline); user-select: none; overflow: hidden !important; }
  .code-pane { position: relative; flex: 1; min-width: 0; overflow: hidden; }
  .code-pane #codeHighlight, .code-pane #codeTextarea { position: absolute; inset: 0; width: 100%; height: 100%; }
  .code-surface.wrap-enabled .code-pane #codeHighlight,
  .code-surface.wrap-enabled .code-pane #codeTextarea { white-space: pre-wrap !important; word-break: break-word !important; overflow-x: hidden !important; }
  #codeWrapBtn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
  .batch-rename-preview { max-height: 220px; overflow-y: auto; border: 1px solid var(--outline); border-radius: 10px; padding: 8px; background: var(--background); display: flex; flex-direction: column; gap: 6px; }
  .batch-rename-row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; font-size: 12px; }
  .batch-rename-old { color: var(--on-surface-variant); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .batch-rename-new { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .batch-rename-new.changed { color: var(--primary); font-weight: 600; }
  .special-list-tabs { display: flex; gap: 6px; padding: 0 20px 8px; border-bottom: 1px solid var(--outline); flex-wrap: wrap; }
  .special-tab-btn { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--outline); background: var(--surface); color: var(--on-surface); font-size: 12px; cursor: pointer; }
  .special-tab-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
  .special-tab-btn .material-icons-round { font-size: 16px; }
  .special-list-item { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; transition: background .15s; }
  .special-list-item:hover { background: var(--background); }
  .special-list-main { flex: 1; min-width: 0; cursor: pointer; }
  .special-list-name { font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .special-list-meta { font-size: 11px; color: var(--on-surface-variant); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .special-list-actions { display: flex; align-items: center; gap: 2px; }

  /* ── Version Update Badge ── */
  .version-info {
    display: inline-flex; align-items: center; gap: 6px;
    cursor: pointer; position: relative;
    text-decoration: none; color: inherit;
    transition: color .15s;
    /* Expand hover area upward so the mouse doesn't lose hover when bridging to tooltip */
    padding-top: 6px; margin-top: -6px;
  }
  .version-info:hover { color: var(--primary); }
  .version-badge {
    display: none;
    font-size: 10px; font-weight: 700;
    background: var(--error); color: #fff;
    border-radius: 10px; padding: 1px 7px;
    line-height: 1.6; white-space: nowrap;
    animation: versionPulse 2s ease-in-out infinite;
  }
  .version-badge.show { display: inline; }
  @keyframes versionPulse {
    0%, 100% { opacity: 1; }
    50% { opacity: .65; }
  }
  /* Transparent hover bridge — keeps :hover active while cursor crosses the gap */
  .version-info::before {
    content: ''; position: absolute;
    bottom: 100%; left: 0; right: 0;
    height: 22px;
    background: transparent;
  }
  .version-tooltip {
    opacity: 0; visibility: hidden;
    pointer-events: none;
    position: absolute; bottom: calc(100% + 4px); left: 50%;
    transform: translateX(-50%) translateY(6px);
    background: var(--surface);
    border: 1px solid var(--outline); border-radius: var(--radius-m);
    box-shadow: var(--shadow-3); padding: 14px 18px;
    min-width: min(260px, calc(100vw - 24px));
    max-width: calc(100vw - 24px);
    width: max-content;
    z-index: 500; text-align: left; cursor: default;
    transition: opacity .2s ease, visibility .2s ease, transform .2s cubic-bezier(.4,0,.2,1);
    transition-delay: .3s; /* delay hiding — gives time to reach the link */
  }
  .version-info:hover .version-tooltip {
    opacity: 1; visibility: visible;
    pointer-events: auto;
    transform: translateX(-50%) translateY(0);
    transition-delay: 0s; /* show instantly */
  }
  .version-tooltip-title {
    font-size: 14px; font-weight: 600; color: var(--on-surface); margin-bottom: 6px;
  }
  .version-tooltip-body { font-size: 12px; color: var(--on-surface-variant); line-height: 1.6; margin-bottom: 10px; }
  .version-tooltip-link {
    font-size: 12px; color: var(--primary); text-decoration: none; font-weight: 500;
  }
  .version-tooltip-link:hover { text-decoration: underline; }
</style>
</head>
<body>
${content}

<footer class="foot-bar">
  <span class="version-info" id="versionInfo" title="${escapeAttr(t(activeLang, 'version.checkUpdate'))}">
    <span>v1.2.1</span>
    <span class="version-badge" id="versionBadge">${escapeHtml(t(activeLang, 'version.newBadge'))}</span>
    <span class="version-tooltip" id="versionTooltip">
      <div class="version-tooltip-title">${escapeHtml(t(activeLang, 'version.tooltipTitle'))}</div>
      <div class="version-tooltip-body" id="versionTooltipBody">${escapeHtml(t(activeLang, 'version.checking'))}</div>
      <a class="version-tooltip-link" id="versionTooltipLink" href="https://github.com/marker1111014/R2-Cloud-Drive" target="_blank" rel="noopener noreferrer">${escapeHtml(t(activeLang, 'version.viewGithub'))}</a>
    </span>
  </span>
  <span class="foot-bar-sep">|</span>
  <a href="https://github.com/HandsomeMJZ" target="_blank" rel="noopener noreferrer">Github@HandsomeMJZ</a>
  <span class="foot-bar-sep">|</span>
  <span>${escapeHtml(t(activeLang, 'common.footerDisclaimer'))}</span>
</footer>

<div class="snackbar" id="snackbar">
  <span id="snackbar-msg"></span>
  <button class="snackbar-action" onclick="hideSnackbar()" style="display:none" id="snackbar-action-btn"></button>
</div>

<div class="preview-overlay" id="previewOverlay" onclick="if(event.target===this)closePreview()">
  <div class="preview-modal">
    <div class="preview-header">
      <span class="material-icons-round" style="color:var(--primary)">visibility</span>
      <span class="preview-title" id="previewTitle">${escapeHtml(t(activeLang, 'preview.title'))}</span>
      <span class="preview-counter" id="previewCounter" style="display:none"></span>
      <div class="preview-header-actions">
        <button class="icon-btn" id="previewPrevBtn" style="display:none" title="${escapeAttr(t(activeLang, 'preview.prevFile'))}" onclick="navigatePreview(-1)">
          <span class="material-icons-round">chevron_left</span>
        </button>
        <button class="icon-btn" id="previewNextBtn" style="display:none" title="${escapeAttr(t(activeLang, 'preview.nextFile'))}" onclick="navigatePreview(1)">
          <span class="material-icons-round">chevron_right</span>
        </button>
        <button class="icon-btn" id="previewZoomBtn" style="display:none" title="${escapeAttr(t(activeLang, 'preview.zoomToggle'))}" onclick="togglePreviewImageZoom()">
          <span class="material-icons-round">zoom_in</span>
        </button>
        <button class="icon-btn" id="previewRotateLeftBtn" style="display:none" title="${escapeAttr(t(activeLang, 'preview.rotateLeft'))}" onclick="rotatePreviewImage(-90)">
          <span class="material-icons-round">rotate_left</span>
        </button>
        <button class="icon-btn" id="previewRotateRightBtn" style="display:none" title="${escapeAttr(t(activeLang, 'preview.rotateRight'))}" onclick="rotatePreviewImage(90)">
          <span class="material-icons-round">rotate_right</span>
        </button>
        <select class="preview-speed-select" id="previewSpeedSelect" style="display:none" title="${escapeAttr(t(activeLang, 'preview.speedLabel'))}" onchange="setPreviewMediaSpeed(this.value)">
          <option value="1">1x</option>
          <option value="1.25">1.25x</option>
          <option value="1.5">1.5x</option>
          <option value="2">2x</option>
        </select>
        <button class="icon-btn" id="previewDlBtn" title="${escapeAttr(t(activeLang, 'drive.download'))}" onclick="doPreviewDownload()">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" onclick="closePreview()" title="${escapeAttr(t(activeLang, 'common.close'))}">
          <span class="material-icons-round">close</span>
        </button>
      </div>
    </div>
    <div class="preview-body" id="previewBody">
      <div class="preview-loading">
        <span class="material-icons-round" style="font-size:48px;opacity:.4">hourglass_empty</span>
        <p>${escapeHtml(t(activeLang, 'common.loading'))}</p>
      </div>
    </div>
  </div>
</div>

<div class="context-menu" id="contextMenu">
  <div class="context-menu-item" onclick="ctxCopy()">
    <span class="material-icons-round">content_copy</span><span>${escapeHtml(t(activeLang, 'drive.copy'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxCut()">
    <span class="material-icons-round">content_cut</span><span>${escapeHtml(t(activeLang, 'drive.cut'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxPaste()">
    <span class="material-icons-round">content_paste</span><span>${escapeHtml(t(activeLang, 'drive.paste'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxMove()">
    <span class="material-icons-round">drive_file_move</span><span>${escapeHtml(t(activeLang, 'drive.moveTo'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxShare()">
    <span class="material-icons-round">ios_share</span><span>${escapeHtml(t(activeLang, 'ctx.shareSettings'))}</span>
  </div>
  <div class="context-menu-divider"></div>
  <div class="context-menu-item" onclick="ctxPreview()">
    <span class="material-icons-round">visibility</span><span>${escapeHtml(t(activeLang, 'drive.preview'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxDownload()">
    <span class="material-icons-round">download</span><span>${escapeHtml(t(activeLang, 'drive.download'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxRename()">
    <span class="material-icons-round">drive_file_rename_outline</span><span>${escapeHtml(t(activeLang, 'drive.rename'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxCopyLink()">
    <span class="material-icons-round">link</span><span>${escapeHtml(t(activeLang, 'ctx.copyLink'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxInfo()">
    <span class="material-icons-round">info</span><span>${escapeHtml(t(activeLang, 'info.modalTitle'))}</span>
  </div>
  <div class="context-menu-item" onclick="ctxStar()">
    <span class="material-icons-round" style="color:#F9AB00">star_outline</span><span>${escapeHtml(t(activeLang, 'specialList.starToggle'))}</span>
  </div>
  <div class="context-menu-divider"></div>
  <div class="context-menu-item danger" onclick="ctxDelete()">
    <span class="material-icons-round">delete_outline</span><span>${escapeHtml(t(activeLang, 'drive.delete'))}</span>
  </div>
</div>

<script>
const APP_LANG = ${safeScriptJson(activeLang)};
const I18N = ${safeScriptJson(getClientI18n(activeLang))};
function tr(key, vars) {
  let text = (I18N && Object.prototype.hasOwnProperty.call(I18N, key)) ? I18N[key] : key;
  if (vars) {
    for (const k in vars) {
      text = text.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return text;
}
function setAppLanguage(nextLang) {
  const value = nextLang === 'zh-CN' ? 'zh-CN' : 'zh-TW';
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = '${LANG_COOKIE}=' + encodeURIComponent(value) + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure;
  try { localStorage.setItem('${LANG_COOKIE}', value); } catch (_) {}
  if (window.__isDriveApp) {
    fetch('/api/ui-settings', {
      method: 'PUT',
      headers: jsonHeaders(),
      body: JSON.stringify({ lang: value })
    }).catch(() => {}).finally(() => location.reload());
    return;
  }
  location.reload();
}

// ── State ──
let viewMode = localStorage.getItem('viewMode') || 'grid';
let selectedFiles = new Set();
let ctxTarget = null;
let currentPath = '';
let sortBy = 'name';
let sortDir = 1;

// ── Helper (client-side) ──
function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
function formatDate(date) {
  if (!date) return '-';
  const isCn = APP_LANG === 'zh-CN';
  try {
    return new Date(date).toLocaleString(isCn ? 'zh-CN' : 'zh-TW', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
      timeZone: isCn ? 'Asia/Shanghai' : 'Asia/Taipei'
    });
  } catch (_) {
    return String(date);
  }
}

// ── Clipboard (Copy/Cut) ──
let clipboard = { items: [], action: null, sourcePath: '' }; // action: 'copy' or 'cut'

// ── Storage ──
const STORAGE_TOTAL = 10 * 1024 * 1024 * 1024; // 10 GB per account/node
let storageUsed = 0;
let storageExpanded = false;

// ── Snackbar ──
let snackbarTimer;
function showSnackbar(msg, action, actionCb) {
  const el = document.getElementById('snackbar');
  const msgEl = document.getElementById('snackbar-msg');
  const btnEl = document.getElementById('snackbar-action-btn');
  msgEl.textContent = msg;
  if (action && actionCb) {
    btnEl.textContent = action; btnEl.style.display = ''; btnEl.onclick = actionCb;
  } else { btnEl.style.display = 'none'; }
  el.classList.add('show');
  clearTimeout(snackbarTimer);
  snackbarTimer = setTimeout(hideSnackbar, 4000);
}
function hideSnackbar() { document.getElementById('snackbar').classList.remove('show'); }

const RANGED_DOWNLOAD_THRESHOLD = 512 * 1024 * 1024;
const RANGED_DOWNLOAD_CHUNK = 512 * 1024 * 1024;
const RANGED_DOWNLOAD_RETRIES = 3;
let activeDownloadId = 0;
let downloadProgressTimer;

function downloadUrl(path, inline = false) {
  if (window.__shareId) {
    const params = new URLSearchParams();
    params.set('id', window.__shareId);
    if (window.__shareTargetType !== 'file' && path) params.set('path', path);
    if (inline) params.set('inline', '1');
    return '/api/share-download?' + params.toString();
  }
  return '/api/download?path=' + encodeURIComponent(path) + (inline ? '&inline=1' : '');
}

const CSRF_HEADER = { 'X-R2Drive-CSRF': 'same-origin' };
function jsonHeaders(extra) {
  return Object.assign({ 'Content-Type': 'application/json' }, CSRF_HEADER, extra || {});
}

function getFileSizeByName(name) {
  for (const el of document.querySelectorAll('[data-name]')) {
    if (el.dataset.name === name) return Number(el.dataset.size || 0);
  }
  return 0;
}

function downloadProgressElements() {
  const bar = document.getElementById('actionBar');
  const panel = document.getElementById('downloadProgress');
  if (!bar || !panel) return null;
  return {
    bar,
    panel,
    name: document.getElementById('downloadProgressName'),
    stats: document.getElementById('downloadProgressStats'),
    fill: document.getElementById('downloadProgressFill')
  };
}

function showDownloadProgress(filename, size) {
  clearTimeout(downloadProgressTimer);
  const els = downloadProgressElements();
  if (!els) return false;
  els.bar.classList.add('has-download');
  els.panel.classList.add('open');
  els.panel.classList.remove('done', 'error');
  if (els.name) els.name.textContent = filename;
  if (els.stats) els.stats.textContent = '0% · 0 B / ' + formatSize(size) + ' · 0 B/s';
  if (els.fill) els.fill.style.width = '0%';
  return true;
}

function updateDownloadProgress(filename, downloaded, size, speed) {
  const els = downloadProgressElements();
  if (!els) return false;
  const pct = size > 0 ? Math.min(100, downloaded / size * 100) : 0;
  if (els.name) els.name.textContent = filename;
  if (els.stats) {
    els.stats.textContent = Math.floor(pct) + '% · ' + formatSize(downloaded) + ' / ' + formatSize(size) + ' · ' + formatSize(speed) + '/s';
  }
  if (els.fill) els.fill.style.width = pct.toFixed(2) + '%';
  return true;
}

function finishDownloadProgress(filename, size, ok) {
  const els = downloadProgressElements();
  if (!els) return false;
  els.panel.classList.toggle('done', ok);
  els.panel.classList.toggle('error', !ok);
  if (els.name) els.name.textContent = filename;
  if (els.stats) els.stats.textContent = ok ? '100% · ' + formatSize(size) + ' · ' + tr('common.done') : tr('clipboard.downloadFailed');
  if (els.fill) els.fill.style.width = ok ? '100%' : els.fill.style.width;
  downloadProgressTimer = setTimeout(() => {
    els.panel.classList.remove('open', 'done', 'error');
    els.bar.classList.remove('has-download');
  }, ok ? 2400 : 6000);
  return true;
}

function formatTransferStats(loaded, total, speed, done) {
  if (done) return '100% · ' + formatSize(total || loaded) + ' · ' + tr('common.done');
  const speedText = formatSize(speed) + '/s';
  if (total > 0) {
    const pct = Math.min(100, Math.floor(loaded / total * 100));
    return pct + '% · ' + formatSize(loaded) + ' / ' + formatSize(total) + ' · ' + speedText;
  }
  return formatSize(loaded) + ' · ' + speedText;
}

function trackTransferSpeed() {
  let lastBytes = 0;
  let lastAt = performance.now();
  let speed = 0;
  return (loaded, force) => {
    const now = performance.now();
    const elapsed = (now - lastAt) / 1000;
    if (force || elapsed >= 0.35) {
      const instant = (loaded - lastBytes) / Math.max(elapsed, 0.001);
      speed = speed ? speed * 0.65 + instant * 0.35 : instant;
      lastBytes = loaded;
      lastAt = now;
    }
    return speed;
  };
}

async function fetchDownloadRange(path, start, end) {
  let lastError;
  for (let attempt = 0; attempt < RANGED_DOWNLOAD_RETRIES; attempt++) {
    try {
      const res = await fetch(downloadUrl(path), {
        headers: { 'Range': 'bytes=' + start + '-' + end }
      });
      if (res.status !== 206 || !res.body) throw new Error('range request failed: ' + res.status);
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < RANGED_DOWNLOAD_RETRIES - 1) {
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function downloadInRanges(path, size) {
  const filename = path.split('/').pop() || 'download';
  const downloadId = ++activeDownloadId;
  let writable;
  try {
    const handle = await window.showSaveFilePicker({ suggestedName: filename });
    writable = await handle.createWritable();
    showDownloadProgress(filename, size);
    let downloaded = 0;
    let lastSpeedBytes = 0;
    let lastSpeedAt = performance.now();
    let speed = 0;
    while (downloaded < size) {
      const start = downloaded;
      const end = Math.min(size - 1, start + RANGED_DOWNLOAD_CHUNK - 1);
      const expected = end - start + 1;
      const res = await fetchDownloadRange(path, start, end);
      const reader = res.body.getReader();
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        downloaded += value.byteLength;
        await writable.write(value);
        const now = performance.now();
        const elapsed = (now - lastSpeedAt) / 1000;
        if (elapsed >= 0.4 || downloaded >= size) {
          const instantSpeed = (downloaded - lastSpeedBytes) / Math.max(elapsed, 0.001);
          speed = speed ? speed * 0.65 + instantSpeed * 0.35 : instantSpeed;
          lastSpeedBytes = downloaded;
          lastSpeedAt = now;
          if (downloadId === activeDownloadId) updateDownloadProgress(filename, downloaded, size, speed);
        }
      }
      if (received !== expected) throw new Error('range ended early');
    }
    await writable.close();
    if (downloadId === activeDownloadId) finishDownloadProgress(filename, size, true);
  } catch (err) {
    if (writable) await writable.abort().catch(() => {});
    if (err?.name !== 'AbortError') {
      console.error(err);
      if (downloadId === activeDownloadId) finishDownloadProgress(filename, size, false);
      showSnackbar(tr('clipboard.downloadFailed'));
    }
  }
}

function startDownload(path, size = 0) {
  if (size >= RANGED_DOWNLOAD_THRESHOLD && 'showSaveFilePicker' in window) {
    downloadInRanges(path, size);
    return;
  }
  window.open(downloadUrl(path));
}

// ── View Mode ──
function setView(mode) {
  viewMode = mode; localStorage.setItem('viewMode', mode);
  document.querySelectorAll('.view-toggle-btn').forEach(b => b.classList.toggle('active', b.dataset.view === mode));
  const grid = document.getElementById('fileGrid');
  const list = document.getElementById('fileList');
  const filterEmpty = document.getElementById('filterEmptyState');
  const hideForEmpty = filterEmpty && filterEmpty.style.display !== 'none';
  if (grid && list) {
    grid.style.display = !hideForEmpty && mode === 'grid' ? '' : 'none';
    list.style.display = !hideForEmpty && mode === 'list' ? '' : 'none';
  }
  syncSelectionDom();
  if (typeof observeMediaThumbnails === 'function') observeMediaThumbnails();
}

// ── Media Thumbnails ──
const IMAGE_THUMB_MAX_BYTES = 25 * 1024 * 1024;
const VIDEO_THUMB_MAX_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_CONCURRENT_VIDEO_THUMBS = 2;
const mediaThumbCache = new Map();
const pendingVideoThumbs = new Set();
const videoThumbQueue = [];
let activeVideoThumbs = 0;
let mediaThumbObserver = null;

function isMediaThumbBoxHidden(box) {
  const container = box && box.closest ? box.closest('#fileGrid, #fileList') : null;
  if (container && container.style && container.style.display === 'none') return true;
  return false;
}

function attachThumbImgToBox(box, srcUrl, onLoaded, onError) {
  if (!box) return;
  let img = box.querySelector ? box.querySelector('img.file-thumb-img') : null;
  if (!img) {
    img = document.createElement('img');
    img.className = 'file-thumb-img';
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    box.appendChild(img);
  }
  if (img.dataset && img.dataset.thumbLoadedUrl === srcUrl) {
    img.classList.add('loaded');
    box.classList.add('thumb-ready');
    return;
  }
  img.onload = function() {
    if (img.dataset) img.dataset.thumbLoadedUrl = srcUrl;
    img.classList.add('loaded');
    box.classList.add('thumb-ready');
    if (onLoaded) onLoaded();
  };
  img.onerror = function() {
    img.onload = null;
    img.onerror = null;
    if (img.parentNode) img.parentNode.removeChild(img);
    box.classList.remove('thumb-ready');
    if (onError) onError();
  };
  img.src = srcUrl;
}

function syncThumbAcrossBoxes(kind, thumbPath, srcUrl) {
  document.querySelectorAll('[data-thumb-kind][data-thumb-path]').forEach(el => {
    if (el.dataset.thumbKind === kind && el.dataset.thumbPath === thumbPath && !isMediaThumbBoxHidden(el)) {
      attachThumbImgToBox(el, srcUrl);
    }
  });
}

function captureVideoThumb(thumbPath) {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const probeCanvas = document.createElement('canvas');
    if (!video || !probeCanvas || typeof probeCanvas.getContext !== 'function') {
      mediaThumbCache.set('video:' + thumbPath, 'fail');
      resolve();
      return;
    }
    let finished = false;
    let fallbackTimer = 0;
    let hardTimer = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(fallbackTimer);
      clearTimeout(hardTimer);
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        if (typeof video.pause === 'function') video.pause();
        video.removeAttribute('src');
        if (typeof video.load === 'function') video.load();
      } catch (_) {}
      resolve();
    };
    const grabFrame = () => {
      if (finished) return;
      try {
        const vw = video.videoWidth || 0;
        const vh = video.videoHeight || 0;
        if (vw > 0 && vh > 0) {
          const scale = Math.min(1, 320 / Math.max(vw, vh));
          const w = Math.max(1, Math.round(vw * scale));
          const h = Math.max(1, Math.round(vh * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
            if (dataUrl && dataUrl.startsWith('data:image/')) {
              mediaThumbCache.set('video:' + thumbPath, dataUrl);
              syncThumbAcrossBoxes('video', thumbPath, dataUrl);
              finish();
              return;
            }
          }
        }
      } catch (_) {}
      mediaThumbCache.set('video:' + thumbPath, 'fail');
      finish();
    };
    hardTimer = setTimeout(() => {
      mediaThumbCache.set('video:' + thumbPath, 'fail');
      finish();
    }, 12000);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      if (finished) return;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      const target = dur > 0 ? Math.min(1, Math.max(0.05, dur * 0.1)) : 0;
      if (target > 0) {
        try {
          video.currentTime = target;
          fallbackTimer = setTimeout(grabFrame, 3000);
          return;
        } catch (_) {}
      }
      fallbackTimer = setTimeout(grabFrame, 500);
    };
    video.onseeked = grabFrame;
    video.onloadeddata = () => {
      if (!fallbackTimer) fallbackTimer = setTimeout(grabFrame, 1200);
    };
    video.onerror = () => {
      mediaThumbCache.set('video:' + thumbPath, 'fail');
      finish();
    };
    video.src = downloadUrl(thumbPath, true);
  });
}

function drainVideoThumbQueue() {
  while (activeVideoThumbs < MAX_CONCURRENT_VIDEO_THUMBS && videoThumbQueue.length > 0) {
    const thumbPath = videoThumbQueue.shift();
    if (!thumbPath) continue;
    activeVideoThumbs++;
    captureVideoThumb(thumbPath).finally(() => {
      activeVideoThumbs = Math.max(0, activeVideoThumbs - 1);
      pendingVideoThumbs.delete('video:' + thumbPath);
      drainVideoThumbQueue();
    });
  }
}

function loadMediaThumb(box) {
  if (!box || !box.dataset) return;
  const kind = box.dataset.thumbKind || '';
  const thumbPath = box.dataset.thumbPath || '';
  const size = Number(box.dataset.thumbSize || 0);
  if (!kind || !thumbPath || isMediaThumbBoxHidden(box)) return;
  const cacheKey = kind + ':' + thumbPath;
  const cached = mediaThumbCache.get(cacheKey);
  if (cached === 'fail') return;

  if (kind === 'image') {
    if (size > IMAGE_THUMB_MAX_BYTES) return;
    const srcUrl = downloadUrl(thumbPath, true);
    attachThumbImgToBox(
      box,
      srcUrl,
      () => {
        mediaThumbCache.set(cacheKey, srcUrl);
        syncThumbAcrossBoxes('image', thumbPath, srcUrl);
      },
      () => {
        mediaThumbCache.set(cacheKey, 'fail');
      }
    );
    return;
  }

  if (kind === 'video') {
    if (size > VIDEO_THUMB_MAX_BYTES) return;
    if (typeof cached === 'string' && cached.startsWith('data:image/')) {
      attachThumbImgToBox(box, cached);
      return;
    }
    if (!pendingVideoThumbs.has(cacheKey)) {
      pendingVideoThumbs.add(cacheKey);
      videoThumbQueue.push(thumbPath);
      drainVideoThumbQueue();
    }
  }
}

function observeMediaThumbnails() {
  const boxes = [...document.querySelectorAll('[data-thumb-kind][data-thumb-path]')];
  if (!boxes.length) return;
  if (mediaThumbObserver) {
    mediaThumbObserver.disconnect();
  }
  const visibleBoxes = boxes.filter(box => !isMediaThumbBoxHidden(box));
  if (!visibleBoxes.length) return;
  if ('IntersectionObserver' in window) {
    mediaThumbObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          mediaThumbObserver.unobserve(entry.target);
          loadMediaThumb(entry.target);
        }
      });
    }, { rootMargin: '200px 0px' });
    visibleBoxes.forEach(box => {
      const cacheKey = (box.dataset.thumbKind || '') + ':' + (box.dataset.thumbPath || '');
      if (mediaThumbCache.has(cacheKey)) loadMediaThumb(box);
      else mediaThumbObserver.observe(box);
    });
  } else {
    visibleBoxes.forEach(loadMediaThumb);
  }
}

// ── Preview ──
let previewPath = '';
let previewName = '';
let previewOriginalEtag = '';
let previewLoadSeq = 0;
let previewPlaylist = [];
let previewIndex = -1;
let previewImageZoomed = false;
let codeOriginalText = '';
let codeDirty = false;
let markdownRenderedMode = false;

function isCodeEditorDirty() {
  return !!document.getElementById('previewOverlay')?.classList.contains('open') && codeDirty;
}
function confirmDiscardDirtyCode() {
  if (!isCodeEditorDirty()) return true;
  return confirm(tr('preview.unsavedConfirm'));
}

function buildPreviewPlaylist() {
  const seen = new Set();
  const list = [];
  const prefix = window.__shareId ? '' : (currentPath === '' && location.pathname.startsWith('/shared') ? 'shared' : (location.pathname.startsWith('/shared') ? ('shared/' + currentPath) : currentPath));
  const useGrid = viewMode !== 'list' && document.getElementById('fileGrid');
  const selector = useGrid ? '#fileGrid .file-card[data-kind="file"]:not(.filter-hidden)' : '#fileList tbody tr[data-kind="file"]:not(.filter-hidden)';
  document.querySelectorAll(selector).forEach(el => {
    const name = el.dataset.name || '';
    if (!name || seen.has(name) || !getPreviewType(name)) return;
    seen.add(name);
    let itemPath = name;
    if (window.__shareId) {
      itemPath = currentPath ? (currentPath + '/' + name) : name;
    } else if (location.pathname.startsWith('/shared')) {
      const sp = new URLSearchParams(location.search).get('path') || '';
      itemPath = 'shared/' + (sp ? sp + '/' + name : name);
    } else {
      itemPath = currentPath ? (currentPath + '/' + name) : name;
    }
    list.push({ path: itemPath, name });
  });
  return list;
}

function updatePreviewNavUi() {
  const prevBtn = document.getElementById('previewPrevBtn');
  const nextBtn = document.getElementById('previewNextBtn');
  const counterEl = document.getElementById('previewCounter');
  const hasMultiple = previewPlaylist.length > 1 && previewIndex >= 0;
  if (prevBtn) {
    prevBtn.style.display = hasMultiple ? '' : 'none';
    prevBtn.disabled = !hasMultiple || previewIndex <= 0;
  }
  if (nextBtn) {
    nextBtn.style.display = hasMultiple ? '' : 'none';
    nextBtn.disabled = !hasMultiple || previewIndex >= previewPlaylist.length - 1;
  }
  if (counterEl) {
    counterEl.style.display = hasMultiple ? '' : 'none';
    counterEl.textContent = hasMultiple ? ((previewIndex + 1) + ' / ' + previewPlaylist.length) : '';
  }
}

function setPreviewImageZoom(zoomed) {
  previewImageZoomed = !!zoomed;
  const body = document.getElementById('previewBody');
  const img = body?.querySelector('img.preview-zoom-img');
  const zoomBtn = document.getElementById('previewZoomBtn');
  if (body) body.classList.toggle('is-zoomed', previewImageZoomed);
  if (img) img.classList.toggle('zoomed', previewImageZoomed);
  if (zoomBtn) {
    const icon = zoomBtn.querySelector('.material-icons-round');
    if (icon) icon.textContent = previewImageZoomed ? 'zoom_out' : 'zoom_in';
  }
}

function togglePreviewImageZoom() {
  setPreviewImageZoom(!previewImageZoomed);
}

function getPreviewType(name) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const imageExts = ['jpg','jpeg','png','gif','webp','avif','svg','bmp','ico'];
  const videoExts = ['mp4','webm','ogg','avi','mov','m4v','mkv'];
  const audioExts = ['mp3','wav','flac','aac','m4a','opus'];
  const textExts = ['txt','md','markdown','html','css','js','ts','py','java','c','cpp','h','hpp','go','rs','rb','php','json','xml','yaml','yml','log','sh','bash','sql','conf','ini','cfg','toml','env','gitignore','Makefile','Dockerfile','cmake','gradle','svelte','vue','jsx','tsx','mjs','cjs'];
  if (imageExts.includes(ext)) return 'image';
  if (videoExts.includes(ext)) return 'video';
  if (audioExts.includes(ext)) return 'audio';
  if (ext === 'pdf') return 'pdf';
  if (ext === 'zip') return 'zip';
  if (textExts.includes(ext)) return 'text';
  if (['doc','docx','xls','xlsx','csv','ppt','pptx'].includes(ext)) return 'office';
  return null;
}

function openPreview(path, name) {
  previewPath = path;
  previewName = name;
  previewPlaylist = buildPreviewPlaylist();
  previewIndex = previewPlaylist.findIndex(item => item.path === path || item.name === name);
  const overlay = document.getElementById('previewOverlay');
  document.getElementById('previewTitle').textContent = name;
  overlay.classList.add('open');
  updatePreviewNavUi();
  loadPreview(path, name);
}

function navigatePreview(delta) {
  if (!previewPlaylist.length || previewIndex < 0) return;
  const nextIdx = previewIndex + delta;
  if (nextIdx < 0 || nextIdx >= previewPlaylist.length) return;
  if (!confirmDiscardDirtyCode()) return;
  const target = previewPlaylist[nextIdx];
  previewIndex = nextIdx;
  previewPath = target.path;
  previewName = target.name;
  document.getElementById('previewTitle').textContent = target.name;
  updatePreviewNavUi();
  loadPreview(target.path, target.name);
}

let officeObjectUrls = [];
function cleanupOfficePreviewResources() {
  if (!officeObjectUrls.length) return;
  for (const u of officeObjectUrls) {
    try { URL.revokeObjectURL(u); } catch {}
  }
  officeObjectUrls = [];
}

function closePreview() {
  if (!confirmDiscardDirtyCode()) return;
  previewLoadSeq++;
  cleanupOfficePreviewResources();
  codeDirty = false;
  codeOriginalText = '';
  previewImageZoomed = false;
  const overlay = document.getElementById('previewOverlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  const body = document.getElementById('previewBody');
  if (body) {
    body.classList.remove('is-zoomed');
    body.innerHTML = '<div class="preview-loading"><span class="material-icons-round" style="font-size:48px;opacity:.4">hourglass_empty</span><p>' + escapeHtml(tr('common.loading')) + '</p></div>';
  }
  const zoomBtn = document.getElementById('previewZoomBtn');
  if (zoomBtn) zoomBtn.style.display = 'none';
  previewPath = '';
  previewName = '';
  previewOriginalEtag = '';
  previewPlaylist = [];
  previewIndex = -1;
}

function doPreviewDownload() {
  if (previewPath && previewName) {
    const size = getFileSizeByName(previewName);
    startDownload(previewPath, size || 0);
  }
}

let previewImageAngle = 0;
let previewMediaSpeed = '1';
try {
  const savedSpd = localStorage.getItem('r2drive_mediaSpeed');
  if (['1', '1.25', '1.5', '2'].includes(savedSpd)) previewMediaSpeed = savedSpd;
} catch {}

function applyPreviewImageTransform() {
  const img = document.querySelector('#previewBody img.preview-zoom-img');
  if (!img) return;
  const scale = img.classList.contains('zoomed') ? ' scale(1.6)' : '';
  img.style.transform = (previewImageAngle % 360 !== 0 ? 'rotate(' + previewImageAngle + 'deg)' : '') + scale;
}
function rotatePreviewImage(delta) {
  previewImageAngle = (previewImageAngle + delta + 360) % 360;
  applyPreviewImageTransform();
}
function setPreviewMediaSpeed(val) {
  previewMediaSpeed = String(val || '1');
  try { localStorage.setItem('r2drive_mediaSpeed', previewMediaSpeed); } catch {}
  const media = document.querySelector('#previewBody video, #previewBody audio');
  if (media) media.playbackRate = Number(previewMediaSpeed) || 1;
}

function loadPreview(path, name) {
  var body = document.getElementById('previewBody');
  if (!body) return;
  var reqSeq = ++previewLoadSeq;
  cleanupOfficePreviewResources();
  var type = getPreviewType(name);
  var url = downloadUrl(path, type === 'pdf');
  codeDirty = false;
  codeOriginalText = '';
  previewImageAngle = 0;
  setPreviewImageZoom(false);
  var zoomBtn = document.getElementById('previewZoomBtn');
  if (zoomBtn) zoomBtn.style.display = type === 'image' ? '' : 'none';
  var rotL = document.getElementById('previewRotateLeftBtn');
  var rotR = document.getElementById('previewRotateRightBtn');
  if (rotL) rotL.style.display = type === 'image' ? '' : 'none';
  if (rotR) rotR.style.display = type === 'image' ? '' : 'none';
  var spdSel = document.getElementById('previewSpeedSelect');
  if (spdSel) {
    spdSel.style.display = (type === 'video' || type === 'audio') ? '' : 'none';
    spdSel.value = previewMediaSpeed;
  }
  body.innerHTML = '';

  if (type === 'image') {
    var img = document.createElement('img');
    img.className = 'preview-zoom-img';
    img.src = url;
    img.alt = name;
    img.title = tr('preview.zoomHint');
    img.ondblclick = function() { togglePreviewImageZoom(); applyPreviewImageTransform(); };
    img.onerror = function() {
      body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">broken_image</span><h3>' + escapeHtml(tr('preview.imgFailTitle')) + '</h3><p>' + escapeHtml(tr('preview.imgFailDesc')) + '</p></div>';
    };
    body.appendChild(img);

  } else if (type === 'video') {
    var vid = document.createElement('video');
    vid.src = url;
    vid.controls = true;
    vid.autoplay = true;
    vid.playbackRate = Number(previewMediaSpeed) || 1;
    vid.style.cssText = 'max-height:100%;max-width:100%';
    body.appendChild(vid);

  } else if (type === 'audio') {
    var aud = document.createElement('audio');
    aud.src = url;
    aud.controls = true;
    aud.autoplay = true;
    aud.playbackRate = Number(previewMediaSpeed) || 1;
    aud.style.cssText = 'width:100%';
    body.appendChild(aud);

  } else if (type === 'pdf') {
    var iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.title = name;
    body.appendChild(iframe);

  } else if (type === 'text') {
    body.innerHTML = '<div class="preview-text-wrap"><pre id="previewTextContent">' + escapeHtml(tr('common.loading')) + '</pre></div>';
    var PREVIEW_TEXT_MAX = 2 * 1024 * 1024;
    fetch(url)
      .then(function(r) {
        if (!r.ok) throw new Error('Failed to load');
        var len = Number(r.headers.get('Content-Length') || 0);
        if (reqSeq === previewLoadSeq) previewOriginalEtag = r.headers.get('ETag') || '';
        if (len > PREVIEW_TEXT_MAX) throw new Error('too large');
        return r.text();
      })
      .then(function(text) {
        if (reqSeq !== previewLoadSeq) return;
        if (text.length > PREVIEW_TEXT_MAX) throw new Error('too large');
        renderCodeEditor(text, name, !!window.__shareId);
      })
      .catch(function(err) {
        if (reqSeq !== previewLoadSeq) return;
        var el = document.getElementById('previewTextContent');
        if (el) el.textContent = err && err.message === 'too large' ? tr('preview.tooLarge') : tr('preview.loadFail');
      });

  } else if (type === 'office') {
    loadOfficePreview(name, url, body, reqSeq);

  } else if (type === 'zip') {
    loadZipPreview(name, url, body, reqSeq);

  } else {
    body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">insert_drive_file</span><h3>' + escapeHtml(tr('preview.unsupportedTitle')) + '</h3><p>' + escapeHtml(tr('preview.unsupportedDesc')) + '</p><button class="fab" style="box-shadow:none;margin-top:8px" onclick="doPreviewDownload()"><span class="material-icons-round">download</span> ' + escapeHtml(tr('preview.downloadFile')) + '</button></div>';
  }
}

const previewScriptCache = new Map();
function loadPreviewScript(urls) {
  const list = Array.isArray(urls) ? urls : [urls];
  const cacheKey = list[0];
  if (previewScriptCache.has(cacheKey)) return previewScriptCache.get(cacheKey);
  const promise = (async () => {
    let lastErr = null;
    for (const src of list) {
      try {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = src;
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => { s.remove(); reject(new Error('script load failed: ' + src)); };
          document.head.appendChild(s);
        });
        return;
      } catch (err) {
        lastErr = err;
      }
    }
    previewScriptCache.delete(cacheKey);
    throw lastErr || new Error('script load failed');
  })();
  previewScriptCache.set(cacheKey, promise);
  return promise;
}

function renderOfficeFallback(body, title, desc) {
  if (!body) return;
  body.innerHTML = '<div class="preview-unavailable"><span class="material-icons-round">description</span><h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(desc) + '</p><button class="fab" style="box-shadow:none;margin-top:8px" onclick="doPreviewDownload()"><span class="material-icons-round">download</span> ' + escapeHtml(tr('preview.downloadFile')) + '</button></div>';
}

function renderOfficeSheetViewer(body, workbook) {
  const names = Array.isArray(workbook?.SheetNames) ? workbook.SheetNames : [];
  if (!names.length) {
    renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.officeEmptySheet'));
    return;
  }
  const viewer = document.createElement('div');
  viewer.className = 'office-viewer';
  const topbar = document.createElement('div');
  topbar.className = 'office-topbar';
  const tabs = document.createElement('div');
  tabs.className = 'office-sheet-tabs';
  const wrap = document.createElement('div');
  wrap.className = 'office-sheet-wrap';

  const MAX_ROWS = 5000;
  const renderSheet = (sheetName) => {
    tabs.querySelectorAll('.office-sheet-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.sheet === sheetName));
    wrap.innerHTML = '';
    const sheet = workbook.Sheets[sheetName];
    const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
    if (!rows.length) {
      wrap.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('preview.officeEmptySheet')) + '</div>';
      return;
    }
    const maxCols = rows.slice(0, MAX_ROWS).reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 0);
    const table = document.createElement('table');
    table.className = 'office-table';
    const tbody = document.createElement('tbody');
    const limit = Math.min(rows.length, MAX_ROWS);
    for (let r = 0; r < limit; r++) {
      const trEl = document.createElement('tr');
      const rowData = Array.isArray(rows[r]) ? rows[r] : [];
      for (let c = 0; c < maxCols; c++) {
        const cell = document.createElement(r === 0 ? 'th' : 'td');
        cell.textContent = rowData[c] !== undefined && rowData[c] !== null ? String(rowData[c]) : '';
        trEl.appendChild(cell);
      }
      tbody.appendChild(trEl);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    if (rows.length > MAX_ROWS) {
      const note = document.createElement('div');
      note.className = 'office-trunc-note';
      note.textContent = tr('preview.officeRowsTruncated', { shown: MAX_ROWS, total: rows.length });
      wrap.appendChild(note);
    }
  };

  names.forEach((sName, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'office-sheet-tab' + (idx === 0 ? ' active' : '');
    btn.dataset.sheet = sName;
    btn.textContent = sName;
    btn.addEventListener('click', () => renderSheet(sName));
    tabs.appendChild(btn);
  });

  topbar.appendChild(tabs);
  viewer.append(topbar, wrap);
  body.innerHTML = '';
  body.appendChild(viewer);
  renderSheet(names[0]);
}

function officeResolveZipPath(baseDir, target) {
  const cleanTarget = String(target || '').replace(/^\\/+/, '');
  if (!cleanTarget) return '';
  if (cleanTarget.startsWith('ppt/')) return cleanTarget;
  const parts = (baseDir ? baseDir.split('/') : []).concat(cleanTarget.split('/'));
  const resolved = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') resolved.pop();
    else resolved.push(p);
  }
  return resolved.join('/');
}

async function renderPptxSlidesViewer(body, buf, reqSeq) {
  const zip = await window.JSZip.loadAsync(buf);
  if (reqSeq !== previewLoadSeq) return;
  const parser = new DOMParser();

  // Resolve slide order via ppt/presentation.xml + _rels
  let slidePaths = [];
  const presFile = zip.file('ppt/presentation.xml');
  const presRelsFile = zip.file('ppt/_rels/presentation.xml.rels');
  if (presFile && presRelsFile) {
    const presXml = parser.parseFromString(await presFile.async('text'), 'application/xml');
    const relsXml = parser.parseFromString(await presRelsFile.async('text'), 'application/xml');
    const relMap = new Map();
    relsXml.querySelectorAll('Relationship').forEach(r => {
      const id = r.getAttribute('Id');
      const target = r.getAttribute('Target');
      if (id && target) relMap.set(id, officeResolveZipPath('ppt', target));
    });
    const sldIds = presXml.getElementsByTagNameNS('*', 'sldId');
    for (let i = 0; i < sldIds.length; i++) {
      const rId = sldIds[i].getAttribute('r:id') || sldIds[i].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      if (rId && relMap.has(rId)) slidePaths.push(relMap.get(rId));
    }
  }
  if (!slidePaths.length) {
    slidePaths = Object.keys(zip.files)
      .filter(k => /^ppt\\/slides\\/slide\\d+\\.xml$/i.test(k))
      .sort((a, b) => (parseInt(a.match(/\\d+/)?.[0] || '0', 10)) - (parseInt(b.match(/\\d+/)?.[0] || '0', 10)));
  }
  if (!slidePaths.length) {
    renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.officeEmptySlides'));
    return;
  }

  const viewer = document.createElement('div');
  viewer.className = 'office-viewer';
  const topbar = document.createElement('div');
  topbar.className = 'office-topbar';
  const counter = document.createElement('span');
  counter.className = 'office-slide-counter';
  counter.textContent = tr('preview.officeSlideCounter', { n: slidePaths.length });
  topbar.appendChild(counter);

  const slidesWrap = document.createElement('div');
  slidesWrap.className = 'office-slides-wrap';

  for (let idx = 0; idx < slidePaths.length; idx++) {
    const sPath = slidePaths[idx];
    const sFile = zip.file(sPath);
    if (!sFile) continue;
    const sXml = parser.parseFromString(await sFile.async('text'), 'application/xml');
    if (reqSeq !== previewLoadSeq) return;

    const card = document.createElement('div');
    card.className = 'office-slide-card';
    const numTag = document.createElement('div');
    numTag.className = 'office-slide-num';
    numTag.textContent = '#' + (idx + 1);
    card.appendChild(numTag);

    // Load slide relationships for embedded images
    const slideName = sPath.split('/').pop();
    const relsPath = 'ppt/slides/_rels/' + slideName + '.rels';
    const relMap = new Map();
    const relFile = zip.file(relsPath);
    if (relFile) {
      const rXml = parser.parseFromString(await relFile.async('text'), 'application/xml');
      rXml.querySelectorAll('Relationship').forEach(r => {
        const id = r.getAttribute('Id');
        const target = r.getAttribute('Target');
        if (id && target) relMap.set(id, officeResolveZipPath('ppt/slides', target));
      });
    }

    // Extract text paragraphs cleanly
    const paragraphs = sXml.getElementsByTagNameNS('*', 'p');
    const seenTexts = new Set();
    let pCount = 0;
    for (let p = 0; p < paragraphs.length; p++) {
      const runs = paragraphs[p].getElementsByTagNameNS('*', 't');
      let line = '';
      for (let t = 0; t < runs.length; t++) line += runs[t].textContent || '';
      line = line.trim();
      if (!line || seenTexts.has(line)) continue;
      seenTexts.add(line);
      const pEl = document.createElement(pCount === 0 ? 'h3' : 'p');
      pEl.className = pCount === 0 ? 'office-slide-title' : 'office-slide-text';
      pEl.textContent = line;
      card.appendChild(pEl);
      pCount++;
    }

    // Extract embedded images
    const blips = sXml.getElementsByTagNameNS('*', 'blip');
    const seenImgPaths = new Set();
    for (let b = 0; b < blips.length; b++) {
      const rId = blips[b].getAttribute('r:embed') || blips[b].getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
      const mediaPath = rId ? relMap.get(rId) : '';
      if (!mediaPath || seenImgPaths.has(mediaPath)) continue;
      seenImgPaths.add(mediaPath);
      const mediaFile = zip.file(mediaPath);
      if (!mediaFile) continue;
      const ext = (mediaPath.split('.').pop() || '').toLowerCase();
      const mimeMap = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
      const mime = mimeMap[ext];
      if (!mime) continue;
      const blob = new Blob([await mediaFile.async('uint8array')], { type: mime });
      if (reqSeq !== previewLoadSeq) return;
      const objUrl = URL.createObjectURL(blob);
      officeObjectUrls.push(objUrl);
      const img = document.createElement('img');
      img.className = 'office-slide-img';
      img.src = objUrl;
      img.alt = '';
      card.appendChild(img);
    }

    slidesWrap.appendChild(card);
  }

  viewer.append(topbar, slidesWrap);
  body.innerHTML = '';
  body.appendChild(viewer);
}

async function loadZipPreview(name, url, body, reqSeq) {
  const ZIP_PREVIEW_MAX = 30 * 1024 * 1024;
  body.innerHTML = '<div class="preview-loading"><span class="material-icons-round spin-subtle" style="font-size:42px;color:var(--primary)">folder_zip</span><p>' + escapeHtml(tr('preview.zipLoading')) + '</p></div>';
  try {
    const headRes = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (reqSeq !== previewLoadSeq) return;
    const headLen = Number(headRes?.headers?.get('Content-Length') || 0);
    if (headLen > ZIP_PREVIEW_MAX) {
      renderOfficeFallback(body, tr('preview.zipTitle'), tr('preview.zipTooLarge'));
      return;
    }
    await loadPreviewScript([
      'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
      'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js'
    ]);
    if (reqSeq !== previewLoadSeq) return;
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    if (reqSeq !== previewLoadSeq) return;
    if (buf.byteLength > ZIP_PREVIEW_MAX) {
      renderOfficeFallback(body, tr('preview.zipTitle'), tr('preview.zipTooLarge'));
      return;
    }
    const zip = await window.JSZip.loadAsync(buf);
    if (reqSeq !== previewLoadSeq) return;
    const entries = Object.values(zip.files).sort((a, b) => {
      if (a.dir !== b.dir) return a.dir ? -1 : 1;
      return String(a.name).localeCompare(String(b.name));
    });
    const fileCount = entries.filter(e => !e.dir).length;
    const viewer = document.createElement('div');
    viewer.className = 'zip-viewer';
    const header = document.createElement('div');
    header.className = 'zip-viewer-header';
    header.innerHTML = '<span class="material-icons-round" style="color:#F9AB00">folder_zip</span>'
      + '<strong>' + escapeHtml(name) + '</strong>'
      + '<span class="zip-viewer-count">' + escapeHtml(tr('preview.zipCount', { count: fileCount })) + '</span>';
    const list = document.createElement('div');
    list.className = 'zip-viewer-list';
    const previewPane = document.createElement('div');
    previewPane.className = 'zip-entry-preview';
    previewPane.style.display = 'none';

    if (!entries.length) {
      list.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('preview.zipEmpty')) + '</div>';
    } else {
      for (const entry of entries) {
        const row = document.createElement('div');
        row.className = 'zip-entry-row' + (entry.dir ? ' is-dir' : '');
        const icon = document.createElement('span');
        icon.className = 'material-icons-round';
        icon.style.color = entry.dir ? '#F9AB00' : 'var(--primary)';
        icon.textContent = entry.dir ? 'folder' : 'insert_drive_file';
        const nameEl = document.createElement('span');
        nameEl.className = 'zip-entry-name';
        nameEl.textContent = entry.name;
        const sizeEl = document.createElement('span');
        sizeEl.className = 'zip-entry-size';
        const rawSize = entry._data && typeof entry._data.uncompressedSize === 'number' ? entry._data.uncompressedSize : 0;
        sizeEl.textContent = entry.dir ? '' : formatSize(rawSize);
        row.append(icon, nameEl, sizeEl);

        if (!entry.dir) {
          const baseName = entry.name.split('/').pop() || entry.name;
          const subType = getPreviewType(baseName);
          if (subType === 'text' || subType === 'image') {
            const pvBtn = document.createElement('button');
            pvBtn.type = 'button';
            pvBtn.className = 'icon-btn';
            pvBtn.title = tr('drive.preview');
            pvBtn.innerHTML = '<span class="material-icons-round">visibility</span>';
            pvBtn.addEventListener('click', async () => {
              previewPane.style.display = 'block';
              previewPane.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
              try {
                if (subType === 'image') {
                  const blob = await entry.async('blob');
                  const blobUrl = URL.createObjectURL(blob);
                  officeObjectUrls.push(blobUrl);
                  previewPane.innerHTML = '<div class="zip-entry-preview-bar"><strong>' + escapeHtml(baseName) + '</strong></div><img src="' + blobUrl + '" alt="' + escapeHtml(baseName) + '" style="max-width:100%;max-height:280px;object-fit:contain;display:block;margin:8px auto">';
                } else {
                  const text = await entry.async('string');
                  const pre = document.createElement('pre');
                  pre.className = 'zip-entry-text';
                  pre.textContent = text.slice(0, 100000);
                  previewPane.innerHTML = '<div class="zip-entry-preview-bar"><strong>' + escapeHtml(baseName) + '</strong></div>';
                  previewPane.appendChild(pre);
                }
              } catch {
                previewPane.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('preview.loadFail')) + '</div>';
              }
            });
            row.appendChild(pvBtn);
          }
          const dlBtn = document.createElement('button');
          dlBtn.type = 'button';
          dlBtn.className = 'icon-btn';
          dlBtn.title = tr('drive.download');
          dlBtn.innerHTML = '<span class="material-icons-round">download</span>';
          dlBtn.addEventListener('click', async () => {
            try {
              const blob = await entry.async('blob');
              const blobUrl = URL.createObjectURL(blob);
              officeObjectUrls.push(blobUrl);
              const a = document.createElement('a');
              a.href = blobUrl;
              a.download = baseName;
              document.body.appendChild(a);
              a.click();
              a.remove();
            } catch {
              showSnackbar(tr('preview.loadFail'));
            }
          });
          row.appendChild(dlBtn);
        }
        list.appendChild(row);
      }
    }
    viewer.append(header, previewPane, list);
    body.innerHTML = '';
    body.appendChild(viewer);
  } catch (err) {
    if (reqSeq !== previewLoadSeq) return;
    renderOfficeFallback(body, tr('preview.zipTitle'), tr('preview.zipLoadFailed'));
  }
}

async function loadOfficePreview(name, url, body, reqSeq) {
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  if (ext === 'doc' || ext === 'ppt') {
    renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.officeLegacyDesc'));
    return;
  }

  const OFFICE_PREVIEW_MAX = 30 * 1024 * 1024;
  body.innerHTML = '<div class="preview-loading"><span class="material-icons-round" style="font-size:44px;opacity:.5;animation:spin 1s linear infinite">sync</span><p>' + escapeHtml(tr('preview.officeLoading')) + '</p></div>';

  try {
    const res = await fetch(url);
    if (reqSeq !== previewLoadSeq) return;
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const declaredLen = Number(res.headers.get('Content-Length') || 0);
    if (declaredLen > OFFICE_PREVIEW_MAX) {
      renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.tooLarge'));
      return;
    }
    const buf = await res.arrayBuffer();
    if (reqSeq !== previewLoadSeq) return;
    if (buf.byteLength > OFFICE_PREVIEW_MAX) {
      renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.tooLarge'));
      return;
    }

    if (ext === 'docx') {
      await loadPreviewScript([
        'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
        'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js'
      ]);
      await loadPreviewScript([
        'https://cdn.jsdelivr.net/npm/docx-preview@0.3.3/dist/docx-preview.min.js',
        'https://unpkg.com/docx-preview@0.3.3/dist/docx-preview.min.js'
      ]);
      if (reqSeq !== previewLoadSeq) return;
      const viewer = document.createElement('div');
      viewer.className = 'office-viewer';
      const frame = document.createElement('iframe');
      frame.className = 'office-docx-frame';
      frame.setAttribute('sandbox', 'allow-same-origin');
      frame.title = name;
      viewer.appendChild(frame);
      body.innerHTML = '';
      body.appendChild(viewer);

      const frameDoc = frame.contentDocument || frame.contentWindow?.document;
      if (!frameDoc) throw new Error('sandbox frame unavailable');
      frameDoc.open();
      frameDoc.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src \\'none\\'; style-src \\'unsafe-inline\\'; img-src data: blob:; font-src data:;"><style>html,body{margin:0;padding:0;background:#e8eaed;}body{font-family:sans-serif;}</style></head><body></body></html>');
      frameDoc.close();
      await window.docx.renderAsync(buf, frameDoc.body, frameDoc.head, {
        className: 'docx',
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false
      });
    } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      await loadPreviewScript([
        'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
        'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'
      ]);
      if (reqSeq !== previewLoadSeq) return;
      const workbook = ext === 'csv'
        ? window.XLSX.read(new TextDecoder('utf-8').decode(new Uint8Array(buf)), { type: 'string' })
        : window.XLSX.read(new Uint8Array(buf), { type: 'array' });
      renderOfficeSheetViewer(body, workbook);
    } else if (ext === 'pptx') {
      await loadPreviewScript([
        'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js',
        'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js'
      ]);
      if (reqSeq !== previewLoadSeq) return;
      await renderPptxSlidesViewer(body, buf, reqSeq);
    } else {
      renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.officeDesc'));
    }
  } catch (err) {
    if (reqSeq !== previewLoadSeq) return;
    console.warn('[office preview error]', err?.message || err);
    renderOfficeFallback(body, tr('preview.officeTitle'), tr('preview.officeParseFail'));
  }
}

function codeLanguage(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'markdown') return 'md';
  if (['js','ts','jsx','tsx','mjs','cjs','java','c','cpp','h','hpp','go','rs','rb','php','py','sh','bash'].includes(ext)) return 'code';
  if (['json','yaml','yml','toml','ini','cfg','conf','env'].includes(ext)) return 'config';
  if (['html','xml','svg','css','md','txt','log','sql'].includes(ext)) return ext;
  return 'text';
}
function renderMarkdownSafeHtml(rawText) {
  const safe = escapeHtml(String(rawText || '').replace(/\\r\\n?/g, '\\n'));
  const codeBlocks = [];
  const fenceToken = '\\u0000CODEBLK_';
  const withBlocks = safe.replace(/\\x60\\x60\\x60[^\\n]*\\n([\\s\\S]*?)\\x60\\x60\\x60/g, (_, body) => {
    const idx = codeBlocks.push('<pre class="md-pre"><code>' + body + '</code></pre>') - 1;
    return fenceToken + idx + '\\u0000';
  });
  const formatInline = (line) => {
    let s = line;
    s = s.replace(/\\x60([^\\x60\\n]+)\\x60/g, '<code class="md-inline-code">$1</code>');
    s = s.replace(/\\*\\*([^\\n*]+?)\\*\\*/g, '<strong>$1</strong>');
    s = s.replace(/\\*([^\\n*]+?)\\*/g, '<em>$1</em>');
    s = s.replace(/\\[([^\\]]+)\\]\\(([^)\\s]+)\\)/g, (_, label, href) => {
      const cleanHref = href.replace(/&amp;/g, '&').trim();
      const safeHref = /^(https?:\\/\\/|\\/|#)/i.test(cleanHref) ? escapeHtml(cleanHref) : '#';
      return '<a href="' + safeHref + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
    return s;
  };
  const lines = withBlocks.split('\\n');
  const html = [];
  let inList = false;
  for (const line of lines) {
    if (line.startsWith(fenceToken)) {
      if (inList) { html.push('</ul>'); inList = false; }
      const idx = parseInt(line.slice(fenceToken.length), 10);
      html.push(codeBlocks[idx] || '');
      continue;
    }
    const hMatch = line.match(/^(#{1,6})\\s+(.+)$/);
    if (hMatch) {
      if (inList) { html.push('</ul>'); inList = false; }
      const lvl = hMatch[1].length;
      html.push('<h' + lvl + '>' + formatInline(hMatch[2]) + '</h' + lvl + '>');
      continue;
    }
    if (/^\\s*([-*_])\\1{2,}\\s*$/.test(line)) {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push('<hr>');
      continue;
    }
    const bqMatch = line.match(/^&gt;\\s?(.*)$/);
    if (bqMatch) {
      if (inList) { html.push('</ul>'); inList = false; }
      html.push('<blockquote>' + formatInline(bqMatch[1]) + '</blockquote>');
      continue;
    }
    const liMatch = line.match(/^\\s*[-*+]\\s+(.+)$/);
    if (liMatch) {
      if (!inList) { html.push('<ul>'); inList = true; }
      html.push('<li>' + formatInline(liMatch[1]) + '</li>');
      continue;
    }
    if (inList) { html.push('</ul>'); inList = false; }
    if (!line.trim()) {
      html.push('<div class="md-spacer"></div>');
    } else {
      html.push('<p>' + formatInline(line) + '</p>');
    }
  }
  if (inList) html.push('</ul>');
  return html.join('');
}
function toggleMarkdownPreview() {
  const mdView = document.getElementById('markdownPreviewBody');
  const codeSurface = document.getElementById('codeSurface');
  const textarea = document.getElementById('codeTextarea');
  const toggleBtn = document.getElementById('mdToggleBtn');
  if (!mdView || !codeSurface || !textarea) return;
  markdownRenderedMode = !markdownRenderedMode;
  if (markdownRenderedMode) {
    mdView.innerHTML = renderMarkdownSafeHtml(textarea.value);
    mdView.style.display = 'block';
    codeSurface.style.display = 'none';
    if (toggleBtn) toggleBtn.textContent = tr('preview.mdSourceBtn');
  } else {
    mdView.style.display = 'none';
    codeSurface.style.display = '';
    if (toggleBtn) toggleBtn.textContent = tr('preview.mdPreviewBtn');
  }
}
function highlightCode(text, lang) {
  const source = String(text || '');
  const tokenRe = lang === 'config'
    ? /("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|(\\/\\/[^\\n]*|#[^\\n]*)|^([\\w.-]+)(?=\\s*[:=])|\\b(0x[a-fA-F0-9]+|\\d+(?:\\.\\d+)?)\\b|\\b(const|let|var|function|return|if|else|for|while|class|import|export|from|async|await|try|catch|def|None|True|False|int|float|char|void|struct|public|private|static|new|package|interface|type)\\b/gm
    : /("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*')|(\\/\\/[^\\n]*|#[^\\n]*)|\\b(0x[a-fA-F0-9]+|\\d+(?:\\.\\d+)?)\\b|\\b(const|let|var|function|return|if|else|for|while|class|import|export|from|async|await|try|catch|def|None|True|False|int|float|char|void|struct|public|private|static|new|package|interface|type)\\b/gm;
  let out = '';
  let lastIdx = 0;
  let m;
  while ((m = tokenRe.exec(source)) !== null) {
    if (m.index > lastIdx) out += escapeHtml(source.slice(lastIdx, m.index));
    lastIdx = m.index + m[0].length;
    let cls = '';
    if (m[1] !== undefined) cls = 'tok-string';
    else if (m[2] !== undefined) cls = 'tok-comment';
    else if (lang === 'config') {
      if (m[3] !== undefined) cls = 'tok-key';
      else if (m[4] !== undefined) cls = 'tok-number';
      else if (m[5] !== undefined) cls = 'tok-keyword';
    } else {
      if (m[3] !== undefined) cls = 'tok-number';
      else if (m[4] !== undefined) cls = 'tok-keyword';
    }
    out += cls ? ('<span class="' + cls + '">' + escapeHtml(m[0]) + '</span>') : escapeHtml(m[0]);
  }
  if (lastIdx < source.length) out += escapeHtml(source.slice(lastIdx));
  return out;
}
let codeWrapEnabled = false;
try { codeWrapEnabled = localStorage.getItem('r2drive_codeWrap') === '1'; } catch {}
function toggleCodeWrap() {
  codeWrapEnabled = !codeWrapEnabled;
  try { localStorage.setItem('r2drive_codeWrap', codeWrapEnabled ? '1' : '0'); } catch {}
  const surface = document.getElementById('codeSurface');
  const btn = document.getElementById('codeWrapBtn');
  if (surface) surface.classList.toggle('wrap-enabled', codeWrapEnabled);
  if (btn) btn.classList.toggle('active', codeWrapEnabled);
}
function renderCodeEditor(text, name, readonly) {
  const body = document.getElementById('previewBody');
  if (!body) return;
  const lang = codeLanguage(name);
  const isMd = lang === 'md';
  markdownRenderedMode = false;
  codeOriginalText = String(text || '');
  codeDirty = false;
  body.innerHTML = '<div class="code-editor">'
    + '<div class="code-toolbar"><span>' + escapeHtml(tr('preview.plainTextPrefix')) + escapeHtml(lang) + '</span><span class="code-status" id="codeStatus">' + escapeHtml(readonly ? tr('preview.readOnlyHint') : tr('preview.editableHint')) + '</span>'
    + '<button class="btn-outlined' + (codeWrapEnabled ? ' active' : '') + '" id="codeWrapBtn" type="button" onclick="toggleCodeWrap()"><span class="material-icons-round">wrap_text</span> ' + escapeHtml(tr('preview.wrapBtn')) + '</button>'
    + (isMd ? '<button class="btn-outlined" id="mdToggleBtn" type="button" onclick="toggleMarkdownPreview()">' + escapeHtml(tr('preview.mdPreviewBtn')) + '</button>' : '')
    + (readonly ? '' : '<button class="btn-outlined" onclick="saveCodeEditor()"><span class="material-icons-round">save</span> ' + escapeHtml(tr('common.save')) + '</button>')
    + '</div><div class="code-surface' + (codeWrapEnabled ? ' wrap-enabled' : '') + '" id="codeSurface"><pre class="code-gutter" id="codeGutter" aria-hidden="true">1</pre><div class="code-pane"><pre id="codeHighlight"></pre><textarea id="codeTextarea" spellcheck="false" ' + (readonly ? 'readonly' : '') + '></textarea></div></div>'
    + (isMd ? '<div class="markdown-preview" id="markdownPreviewBody" style="display:none"></div>' : '')
    + '</div>';
  const textarea = document.getElementById('codeTextarea');
  const pre = document.getElementById('codeHighlight');
  const gutter = document.getElementById('codeGutter');
  const status = document.getElementById('codeStatus');
  let lastLineCount = 0;
  const sync = () => {
    codeDirty = !readonly && textarea.value !== codeOriginalText;
    if (status && !readonly && codeDirty) status.textContent = tr('preview.unsavedBadge');
    const lines = textarea.value.split('\\n').length;
    if (gutter && lines !== lastLineCount) {
      lastLineCount = lines;
      const nums = [];
      for (let i = 1; i <= lines; i++) nums.push(i);
      gutter.textContent = nums.join('\\n');
    }
    pre.innerHTML = highlightCode(textarea.value, lang) + '\\n';
    pre.scrollTop = textarea.scrollTop;
    pre.scrollLeft = textarea.scrollLeft;
    if (gutter) gutter.scrollTop = textarea.scrollTop;
  };
  textarea.value = text;
  textarea.addEventListener('input', sync);
  textarea.addEventListener('scroll', sync);
  textarea.addEventListener('keydown', e => { if (!readonly && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveCodeEditor(); } });
  sync();
}
async function saveCodeEditor() {
  const textarea = document.getElementById('codeTextarea');
  const status = document.getElementById('codeStatus');
  if (!textarea || !previewPath || window.__shareId) return;
  status.textContent = tr('preview.saving');
  try {
    const res = await fetch('/api/text-file?path=' + encodeURIComponent(previewPath), {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'text/plain;charset=UTF-8', 'If-Match': previewOriginalEtag || '' }, CSRF_HEADER),
      body: textarea.value
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || tr('preview.saveFailed'));
    previewOriginalEtag = data.etag || '';
    codeOriginalText = textarea.value;
    codeDirty = false;
    status.textContent = tr('preview.savedAt', { time: new Date().toLocaleTimeString() });
    showSnackbar(tr('preview.fileSaved'));
  } catch (err) {
    status.textContent = tr('preview.saveFailedPrefix', { msg: err.message || tr('common.unknownError') });
    showSnackbar(status.textContent);
  }
}

// ── Selection & Touch Navigation ──
function isTouchPrimary() {
  try {
    return Boolean((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints > 0 && window.innerWidth <= 1024));
  } catch { return false; }
}

// ── File Click: single click selects (or opens on touch when nothing selected), double click previews/downloads
function handleFileClick(event, name) {
  if (event.target.closest('.row-check, .icon-btn, button, a')) return;
  if (!event.ctrlKey && !event.metaKey && selectedFiles.size === 0 && isTouchPrimary()) {
    const path = currentPath ? currentPath + '/' + name : name;
    if (getPreviewType(name)) {
      openPreview(path, name);
    } else {
      const size = Number(event.currentTarget?.dataset.size || getFileSizeByName(name) || 0);
      startDownload(path, size);
    }
    return;
  }
  if (event.detail === 1) {
    toggleSelect(name, event.currentTarget);
  } else if (event.detail === 2) {
    const path = currentPath ? currentPath + '/' + name : name;
    const type = getPreviewType(name);
    if (type) {
      openPreview(path, name);
    } else {
      const size = Number(event.currentTarget?.dataset.size || getFileSizeByName(name) || 0);
      startDownload(path, size);
    }
  }
}

// ── Folder Click: single click selects on desktop (opens directly on touch when nothing selected), double click navigates
function handleFolderClick(event, name, href) {
  if (event.target.closest('.row-check, .icon-btn, button, a')) return;
  if (event.ctrlKey || event.metaKey) {
    toggleSelect(name, event.currentTarget);
    return;
  }
  if (selectedFiles.size === 0 && isTouchPrimary()) {
    location.href = href;
    return;
  }
  // Check if this is a single click or part of a double click
  if (event.detail === 1) {
    // Single click: toggle select (to allow rename, copy, etc.)
    toggleSelect(name, event.currentTarget);
  } else if (event.detail === 2) {
    // Double click: navigate into folder
    location.href = href;
  }
}

function toggleSelect(name, el) {
  if (selectedFiles.has(name)) selectedFiles.delete(name);
  else selectedFiles.add(name);
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function syncSelectionDom() {
  document.querySelectorAll('.file-card[data-name], .file-list tr[data-name]').forEach(el => {
    const isSel = selectedFiles.has(el.dataset.name);
    el.classList.toggle('selected', isSel);
    el.classList.toggle('cut', clipboard.action === 'cut' && clipboard.sourcePath === currentPath && clipboard.items.includes(el.dataset.name));
    el.querySelectorAll('.row-check:not(.all)').forEach(btn => btn.classList.toggle('on', isSel));
  });
  updateSelectAllState();
}
function selectableItems() {
  const names = new Set();
  document.querySelectorAll('.file-card[data-name], .file-list tr[data-name]').forEach(el => {
    if (el.dataset.name && !el.classList.contains('filter-hidden')) names.add(el.dataset.name);
  });
  return [...names];
}
function toggleSelectAll() {
  const items = selectableItems();
  const allSelected = items.length > 0 && items.every(name => selectedFiles.has(name));
  if (allSelected) selectedFiles.clear(); else items.forEach(name => selectedFiles.add(name));
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function updateSelectAllState() {
  const items = selectableItems();
  const selectedCount = items.filter(name => selectedFiles.has(name)).length;
  document.querySelectorAll('.row-check.all').forEach(btn => {
    btn.classList.toggle('on', items.length > 0 && selectedCount === items.length);
    btn.classList.toggle('partial', selectedCount > 0 && selectedCount < items.length);
  });
}
function clearSelection() {
  selectedFiles.clear();
  syncSelectionDom();
  updateSelectionBar();
  updateActionBar();
}
function updateSelectionBar() {
  const bar = document.getElementById('selectionBar');
  if (!bar) return;
  const n = selectedFiles.size;
  bar.classList.toggle('open', n > 0);
  const countEl = document.getElementById('selectionCount');
  if (countEl) countEl.textContent = tr('drive.selectedBarCount', { n });
  const renameBtn = document.getElementById('selectionRenameBtn');
  if (renameBtn) renameBtn.disabled = n !== 1;
  const batchRenameBtn = document.getElementById('selectionBatchRenameBtn');
  if (batchRenameBtn) batchRenameBtn.style.display = n >= 2 ? '' : 'none';
  updateSelectAllState();
}
function setPasteButtonsDisabled(disabled) {
  document.querySelectorAll('#pasteBtn, #pasteBtnIsland').forEach(btn => { btn.disabled = !!disabled; });
}
function updateClipboardPill() {
  const pill = document.getElementById('clipboardPill');
  if (!pill) return;
  const n = Array.isArray(clipboard?.items) ? clipboard.items.length : 0;
  if (!n) {
    pill.style.display = 'none';
    return;
  }
  pill.style.display = 'inline-flex';
  const icon = document.getElementById('clipboardPillIcon');
  const text = document.getElementById('clipboardPillText');
  if (icon) icon.textContent = clipboard.action === 'cut' ? 'content_cut' : 'content_copy';
  if (text) {
    const key = clipboard.action === 'cut' ? 'clipboard.pillCut' : 'clipboard.pillCopy';
    text.textContent = tr(key, { n, src: '/' + (clipboard.sourcePath || '') });
  }
}
function updateActionBar() {
  const bar = document.getElementById('actionBar');
  if (!bar) return;
  const countEl = document.getElementById('actionBarCount');
  const n = selectedFiles.size;
  if (countEl) countEl.textContent = n > 0 ? tr('drive.actionSelectedCount', { n }) : tr('drive.unselected');
  // Update paste button state (check clipboard in memory)
  setPasteButtonsDisabled(!clipboard.items.length);
  updateClipboardPill();
  syncSelectionDom();
}

// ── Async check clipboard from metadata store on load ──
async function checkClipboardFromStore() {
  try {
    const res = await fetch('/api/clipboard?id=' + getClipboardId());
    const data = await res.json();
    if (data && Array.isArray(data.items) && data.items.length > 0) {
      clipboard = { items: data.items, action: data.action || null, sourcePath: data.sourcePath || '' };
      setPasteButtonsDisabled(false);
      updateClipboardPill();
      syncSelectionDom();
    }
  } catch(e) { /* ignore */ }
}

// ── Dark Mode ──
function applyDarkMode(isDark) {
  const html = document.documentElement;
  if (isDark) html.setAttribute('data-theme', 'dark');
  else html.removeAttribute('data-theme');
  localStorage.setItem('theme', isDark ? 'dark' : '');
  document.querySelectorAll('#darkModeToggle .material-icons-round').forEach(icon => {
    icon.textContent = isDark ? 'light_mode' : 'dark_mode';
  });
}

function getThemeRipplePoint(event) {
  if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
    return { x: event.clientX, y: event.clientY };
  }
  return { x: window.innerWidth - 48, y: 48 };
}

function getThemeRippleRadius(x, y) {
  return Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );
}

function animateThemeRipple(event, toDark, applyTheme) {
  const { x, y } = getThemeRipplePoint(event);
  const radius = getThemeRippleRadius(x, y);

  if (document.startViewTransition) {
    const transition = document.startViewTransition(applyTheme);
    transition.ready.then(() => {
      document.documentElement.animate({
        clipPath: [
          'circle(0px at ' + x + 'px ' + y + 'px)',
          'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'
        ]
      }, {
        duration: 550,
        easing: 'cubic-bezier(.4, 0, .2, 1)',
        pseudoElement: '::view-transition-new(root)'
      });
    });
    return;
  }

  const ripple = document.createElement('span');
  const diameter = radius * 2;
  ripple.className = 'theme-ripple';
  ripple.style.left = x + 'px';
  ripple.style.top = y + 'px';
  ripple.style.width = diameter + 'px';
  ripple.style.height = diameter + 'px';
  ripple.style.background = toDark ? '#121212' : '#F1F3F4';
  document.body.appendChild(ripple);

  requestAnimationFrame(() => {
    ripple.style.transform = 'translate(-50%, -50%) scale(1)';
  });
  window.setTimeout(applyTheme, 500);
  window.setTimeout(() => ripple.remove(), 620);
}

function toggleDarkMode(event) {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const toDark = !isDark;
  animateThemeRipple(event, toDark, () => applyDarkMode(toDark));
}
function initDarkMode() {
  applyDarkMode(localStorage.getItem('theme') === 'dark');
}

// ── Clipboard ID (random per browser session, survives navigation) ──
function getClipboardId() {
  let id = sessionStorage.getItem('r2clipboardId');
  if (!id) {
    id = 'cb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('r2clipboardId', id);
  }
  return id;
}

// ── Clipboard Persistence via metadata API (survives page navigation) ──
async function saveClipboard() {
  try {
    await fetch('/api/clipboard?id=' + getClipboardId(), {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(clipboard)
    });
  } catch(e) { /* ignore */ }
}
async function loadClipboard() {
  try {
    const res = await fetch('/api/clipboard?id=' + getClipboardId());
    const data = await res.json();
    if (data && Array.isArray(data.items)) {
      clipboard = { items: data.items, action: data.action || null, sourcePath: data.sourcePath || '' };
    } else {
      clipboard = { items: [], action: null, sourcePath: '' };
    }
  } catch(e) { clipboard = { items: [], action: null, sourcePath: '' }; }
}
async function clearClipboard() {
  clipboard = { items: [], action: null, sourcePath: '' };
  try {
    await fetch('/api/clipboard?id=' + getClipboardId(), { method: 'DELETE', headers: CSRF_HEADER });
  } catch(e) { /* ignore */ }
  updateActionBar();
}

// ── Clipboard Operations ──
async function copySelected() {
  if (!selectedFiles.size) { showSnackbar(tr('clipboard.selectCopy')); return; }
  clipboard.items = [...selectedFiles];
  clipboard.action = 'copy';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar(tr('clipboard.copied', { n: clipboard.items.length }), tr('clipboard.clear'), () => clearClipboard());
  updateActionBar();
}
async function cutSelected() {
  if (!selectedFiles.size) { showSnackbar(tr('clipboard.selectCut')); return; }
  clipboard.items = [...selectedFiles];
  clipboard.action = 'cut';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar(tr('clipboard.cut', { n: clipboard.items.length }), tr('clipboard.clear'), () => clearClipboard());
  updateActionBar();
}
async function pasteFiles() {
  // Reload clipboard from metadata store in case of page navigation
  await loadClipboard();
  if (!clipboard.items.length) { showSnackbar(tr('clipboard.empty')); setPasteButtonsDisabled(true); return; }
  const action = clipboard.action || 'copy';
  setPasteButtonsDisabled(true);
  showSnackbar(tr('clipboard.pasting', { n: clipboard.items.length }));

  try {
    const res = await fetch('/api/clipboard/paste', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({
        action,
        items: clipboard.items,
        sourcePath: clipboard.sourcePath || '',
        targetPath: currentPath || ''
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'paste failed');

    const results = Array.isArray(data.results) ? data.results : [];
    const failed = results.filter(item => !item.ok);
    if (failed.length) {
      clipboard.items = failed.map(item => item.name).filter(Boolean);
      await saveClipboard();
      showSnackbar(tr('clipboard.pastePartial', { n: failed.length }));
      if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
      else location.reload();
    } else {
      if (action === 'cut') await clearClipboard();
      else updateActionBar();
      showSnackbar(tr('clipboard.pasteDone'));
      if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
      else location.reload();
    }
  } catch(e) {
    showSnackbar(tr('clipboard.pasteFailed'));
    updateActionBar();
  }
}

// ── Rename Selected ──
let renameTargetName = '';
let renameInFlight = false;
function openRenameModal(name) {
  if (!name) return;
  renameTargetName = name;
  renameInFlight = false;
  const modal = document.getElementById('renameModal');
  const origEl = document.getElementById('renameOriginalName');
  const input = document.getElementById('renameNameInput');
  const errEl = document.getElementById('renameModalError');
  const btn = document.getElementById('renameSubmitBtn');
  const btnText = document.getElementById('renameSubmitBtnText');
  if (origEl) origEl.textContent = name;
  if (errEl) errEl.textContent = '';
  if (btn) btn.disabled = false;
  if (btnText) btnText.textContent = tr('clipboard.renameSubmitBtn');
  if (input) input.value = name;
  modal?.classList.add('open');
  setTimeout(() => {
    if (!input) return;
    input.focus();
    input.select();
  }, 80);
}
function closeRenameModal() {
  if (renameInFlight) return;
  document.getElementById('renameModal')?.classList.remove('open');
  renameTargetName = '';
}
async function submitRenameModal() {
  if (renameInFlight || !renameTargetName) return;
  const input = document.getElementById('renameNameInput');
  const errEl = document.getElementById('renameModalError');
  const btn = document.getElementById('renameSubmitBtn');
  const btnText = document.getElementById('renameSubmitBtnText');
  const newName = (input?.value || '').trim();
  if (!newName) { input?.focus(); return; }
  if (newName === renameTargetName) { closeRenameModal(); return; }
  if (newName.includes('/') || newName.includes('\\\\')) {
    if (errEl) errEl.textContent = tr('clipboard.renameInvalidSlash');
    input?.focus();
    return;
  }
  if (newName === '.' || newName === '..') {
    if (errEl) errEl.textContent = tr('clipboard.renameInvalidDot');
    input?.focus();
    return;
  }
  const oldPath = currentPath ? currentPath + '/' + renameTargetName : renameTargetName;
  const newPath = currentPath ? currentPath + '/' + newName : newName;
  renameInFlight = true;
  if (errEl) errEl.textContent = '';
  if (btn) btn.disabled = true;
  if (btnText) btnText.textContent = tr('clipboard.renameSavingBtn');
  try {
    const res = await fetch('/api/rename', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ from: oldPath, to: newPath })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      const msg = data.error || tr('clipboard.renameFailed');
      if (errEl) errEl.textContent = msg;
      showSnackbar(tr('clipboard.renameFailedPrefix', { msg }));
      return;
    }
    await syncClipboardAfterMutation({
      renameFromPath: oldPath,
      renameToPath: newPath,
      renameOldName: renameTargetName,
      renameNewName: newName
    });
    renameInFlight = false;
    closeRenameModal();
    showSnackbar(tr('clipboard.renamed'));
    if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
    else location.reload();
  } catch (err) {
    const msg = err?.message || tr('clipboard.renameFailed');
    if (errEl) errEl.textContent = msg;
    showSnackbar(tr('clipboard.renameFailedPrefix', { msg }));
  } finally {
    renameInFlight = false;
    if (btn) btn.disabled = false;
    if (btnText) btnText.textContent = tr('clipboard.renameSubmitBtn');
  }
}
async function syncClipboardAfterMutation(opts = {}) {
  if (!clipboard || !Array.isArray(clipboard.items) || !clipboard.items.length) return;
  const src = clipboard.sourcePath || '';
  if (Array.isArray(opts.deletedPaths) && opts.deletedPaths.length) {
    const dels = opts.deletedPaths.filter(Boolean);
    if (dels.some(dp => src === dp || src.startsWith(dp + '/'))) {
      await clearClipboard();
      return;
    }
    const nextItems = clipboard.items.filter(name => {
      const full = src ? src + '/' + name : name;
      return !dels.some(dp => full === dp || full.startsWith(dp + '/'));
    });
    if (nextItems.length !== clipboard.items.length) {
      if (!nextItems.length) {
        await clearClipboard();
      } else {
        clipboard.items = nextItems;
        await saveClipboard();
        updateActionBar();
      }
      return;
    }
  }
  if (opts.renameFromPath && opts.renameToPath) {
    if (src === currentPath && opts.renameOldName && opts.renameNewName && clipboard.items.includes(opts.renameOldName)) {
      clipboard.items = [...new Set(clipboard.items.map(item => item === opts.renameOldName ? opts.renameNewName : item))];
      await saveClipboard();
      updateActionBar();
    } else if (src === opts.renameFromPath || src.startsWith(opts.renameFromPath + '/')) {
      clipboard.sourcePath = opts.renameToPath + src.slice(opts.renameFromPath.length);
      await saveClipboard();
      updateActionBar();
    }
  }
}
function renameSelected() {
  if (selectedFiles.size !== 1) { showSnackbar(tr('clipboard.selectOneRename')); return; }
  openRenameModal([...selectedFiles][0]);
}

function isFolderItemName(name) {
  for (const el of document.querySelectorAll('[data-name]')) {
    if (el.dataset.name === name) return el.dataset.kind === 'folder';
  }
  return false;
}
function triggerBrowserDownload(path) {
  const a = document.createElement('a');
  a.href = downloadUrl(path);
  a.download = path.split('/').pop() || 'download';
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

let zipCrcTable = null;
function computeCrc32(u8) {
  if (!zipCrcTable) {
    zipCrcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      zipCrcTable[i] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) crc = zipCrcTable[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildZipBlob(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);

  for (const entry of entries) {
    const nameBytes = enc.encode(String(entry.name || 'file'));
    const data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data || 0);
    const crc = computeCrc32(data);

    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.byteLength, true);
    lv.setUint32(22, data.byteLength, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(lh, 30).set(nameBytes);

    const cd = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(cd);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.byteLength, true);
    cv.setUint32(24, data.byteLength, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(cd, 46).set(nameBytes);

    localParts.push(new Uint8Array(lh), data);
    centralParts.push(new Uint8Array(cd));
    offset += 30 + nameBytes.length + data.byteLength;
  }

  let cdSize = 0;
  for (const part of centralParts) cdSize += part.byteLength;
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], { type: 'application/zip' });
}

async function collectRecursiveListForZip(folderPath, zipPrefix) {
  const collected = [];
  const res = await fetch('/api/list?path=' + encodeURIComponent(folderPath));
  if (!res.ok) return collected;
  const data = await res.json().catch(() => ({}));
  const files = Array.isArray(data.files) ? data.files : [];
  const folders = Array.isArray(data.folders) ? data.folders : [];
  for (const f of files) {
    const full = folderPath ? folderPath + '/' + f.name : f.name;
    const rel = zipPrefix ? zipPrefix + '/' + f.name : f.name;
    collected.push({ path: full, zipName: rel, size: Number(f.size || 0) });
  }
  for (const sub of folders) {
    const subPath = folderPath ? folderPath + '/' + sub : sub;
    const subZip = zipPrefix ? zipPrefix + '/' + sub : sub;
    const nested = await collectRecursiveListForZip(subPath, subZip);
    collected.push(...nested);
  }
  return collected;
}

let zipDownloadPending = false;
async function downloadAsZip(names, archiveTitle = '') {
  if (zipDownloadPending || !Array.isArray(names) || !names.length) return;
  zipDownloadPending = true;
  try {
    const manifest = [];
    for (const name of names) {
      const fullPath = currentPath ? currentPath + '/' + name : name;
      if (isFolderItemName(name)) {
        const subEntries = await collectRecursiveListForZip(fullPath, name).catch(() => []);
        manifest.push(...subEntries);
      } else {
        manifest.push({ path: fullPath, zipName: name, size: getFileSizeByName(name) });
      }
    }
    if (!manifest.length) {
      showSnackbar(tr('clipboard.skipFoldersDownload'));
      return;
    }
    const zipName = archiveTitle || (names.length === 1 ? (names[0] + '.zip') : ('R2Drive_' + names.length + '.zip'));
    const totalExpected = manifest.reduce((s, item) => s + Math.max(1, item.size || 0), 0);
    showDownloadProgress(zipName, totalExpected);
    const speedOf = trackTransferSpeed();
    let fetchedBytes = 0;
    const zipEntries = [];
    for (const item of manifest) {
      const res = await fetch(downloadUrl(item.path));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = new Uint8Array(await res.arrayBuffer());
      zipEntries.push({ name: item.zipName, data: buf });
      fetchedBytes += Math.max(1, item.size || buf.byteLength);
      updateDownloadProgress(zipName, Math.min(totalExpected, fetchedBytes), totalExpected, speedOf(fetchedBytes, fetchedBytes >= totalExpected));
    }
    const blob = buildZipBlob(zipEntries);
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = zipName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    finishDownloadProgress(zipName, blob.size, true);
    showSnackbar(tr('download.zipReady', { count: zipEntries.length }));
  } catch (err) {
    finishDownloadProgress(archiveTitle || 'archive.zip', 0, false);
    showSnackbar(tr('clipboard.downloadFailed'));
  } finally {
    zipDownloadPending = false;
  }
}

// ── Download Selected ──
function downloadSelected() {
  if (!selectedFiles.size) { showSnackbar(tr('clipboard.selectDownload')); return; }
  const allNames = [...selectedFiles];
  const fileNames = allNames.filter(name => !isFolderItemName(name));
  const skippedFolders = allNames.length - fileNames.length;
  if (!fileNames.length) {
    showSnackbar(tr('download.preparingZip'));
    downloadAsZip(allNames);
    return;
  }
  if (skippedFolders > 0) {
    showSnackbar(tr('clipboard.skipFoldersDownload'));
  }
  if (fileNames.length === 1) {
    const path = currentPath ? currentPath + '/' + fileNames[0] : fileNames[0];
    startDownload(path, getFileSizeByName(fileNames[0]));
    return;
  }
  fileNames.forEach((name, idx) => {
    const path = currentPath ? currentPath + '/' + name : name;
    const size = getFileSizeByName(name);
    setTimeout(() => {
      if (size >= RANGED_DOWNLOAD_THRESHOLD && 'showSaveFilePicker' in window) {
        startDownload(path, size);
      } else {
        triggerBrowserDownload(path);
      }
    }, idx * 250);
  });
}

// ── Storage Calculation ──
async function updateStorageInfo() {
  try {
    const res = await fetch('/api/storage');
    const data = await res.json();
    storageUsed = data.used || 0;
    const storageTotal = data.total || STORAGE_TOTAL;
    const fillEl = document.getElementById('storageFill');
    const textEl = document.getElementById('storageText');
    if (fillEl) {
      const pct = Math.min(100, (storageUsed / storageTotal) * 100);
      fillEl.style.width = pct + '%';
      if (pct > 85) fillEl.style.background = 'var(--error)';
      else if (pct > 60) fillEl.style.background = 'var(--warning)';
    }
    if (textEl) {
      textEl.textContent = tr('storage.usedTotal', { used: formatSize(storageUsed), total: formatSize(storageTotal) });
    }
    window.storageInfoData = data;
    renderStorageDetails(data.nodes || []);
  } catch(e) {
    const textEl = document.getElementById('storageText');
    if (textEl) textEl.textContent = tr('storage.fetchFailed');
  }
}

function toggleStorageDetails() {
  storageExpanded = !storageExpanded;
  const info = document.getElementById('storageInfo');
  if (info) info.classList.toggle('expanded', storageExpanded);
  if (storageExpanded && !window.storageInfoData) updateStorageInfo();
}

function renderStorageDetails(nodes) {
  const list = document.getElementById('storageDetails');
  if (!list) return;
  if (!nodes.length) {
    list.innerHTML = '<div class="storage-node-meta">' + escapeHtml(tr('storage.noNodeData')) + '</div>';
    return;
  }
  list.innerHTML = nodes.map(node => {
    const used = node.used || 0;
    const total = node.total || STORAGE_TOTAL;
    const pct = total > 0 ? Math.min(100, Math.round(used / total * 100)) : 0;
    const statusText = node.online === false ? tr('storage.offline') : (node.storageAvailable === false ? tr('storage.usageUnavailable') : '');
    const displayName = node.id === 'main' ? tr('common.mainAccount') : (node.name || node.id);
    return '<div>' +
      '<div class="storage-node-name"><span>' + escapeHtml(displayName) + '</span><span>' + pct + '%</span></div>' +
      '<div class="storage-bar"><div class="storage-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="storage-node-meta">' + formatSize(used) + ' / ' + formatSize(total) + statusText + '</div>' +
    '</div>';
  }).join('');
}
let deleteSelectedPending = false;
async function deleteSelected() {
  if (!selectedFiles.size) {
    openOrphanCleanup();
    return;
  }
  if (deleteSelectedPending) return;
  if (!confirm(tr('clipboard.confirmTrashBatch', { n: selectedFiles.size }))) return;
  const paths = [...selectedFiles].map(name => currentPath ? currentPath + '/' + name : name);
  deleteSelectedPending = true;
  try {
    const res = await fetch('/api/trash/move', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ paths })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showSnackbar(data.error || tr('clipboard.deleteFailed'));
      return;
    }
    await syncClipboardAfterMutation({ deletedPaths: paths });
    const ids = (data.trashed || []).map(x => x.id).filter(Boolean);
    showSnackbar(tr('trash.movedUndoMsg', { n: data.count || paths.length }), ids.length ? tr('trash.undoBtn') : '', ids.length ? () => restoreTrashIds(ids) : null);
    await refreshDriveView({ silent: true });
  } catch (err) {
    showSnackbar(err?.message || tr('clipboard.deleteFailed'));
  } finally {
    deleteSelectedPending = false;
  }
}

// ── Orphan File Cleanup ──
let orphanScanResults = [];

function openOrphanCleanup() {
  document.getElementById('orphanModal')?.classList.add('open');
  const list = document.getElementById('orphanList');
  const btn = document.getElementById('orphanScanBtn');
  if (list) list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center">' + escapeHtml(tr('orphan.prompt')) + '</div>';
  if (btn) { btn.disabled = false; btn.textContent = tr('orphan.startScan'); }
  orphanScanResults = [];
  updateOrphanSelectAll();
}
function closeOrphanCleanup() {
  document.getElementById('orphanModal')?.classList.remove('open');
}
async function scanOrphans() {
  const list = document.getElementById('orphanList');
  const btn = document.getElementById('orphanScanBtn');
  const stats = document.getElementById('orphanStats');
  if (list) list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center"><span class="material-icons-round" style="animation:spin 1s linear infinite;display:block;margin:0 auto 8px">sync</span>' + escapeHtml(tr('orphan.scanning')) + '</div>';
  if (btn) { btn.disabled = true; btn.textContent = tr('orphan.scanningBtn'); }
  if (stats) stats.textContent = '';

  try {
    const res = await fetch('/api/orphan-cleanup', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ action: 'scan' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'scan failed');

    orphanScanResults = data.orphans || [];
    if (stats) {
      const totalSize = formatSize(data.totalSize || 0);
      stats.textContent = tr('orphan.scanSummary', { total: data.totalObjects || 0, count: orphanScanResults.length, size: totalSize });
    }

    if (!orphanScanResults.length) {
      if (list) list.innerHTML = '<div style="padding:24px;color:var(--success);text-align:center"><span class="material-icons-round" style="font-size:48px;display:block;margin:0 auto 8px">check_circle</span>' + escapeHtml(tr('orphan.noneFound')) + '</div>';
    } else {
      if (list) {
        list.innerHTML = orphanScanResults.map((o, i) =>
          '<label class="orphan-row" data-index="' + i + '">' +
          '<input type="checkbox" class="orphan-check" onchange="updateOrphanSelectAll()" data-index="' + i + '">' +
          '<span class="orphan-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
          '<span class="orphan-size">' + formatSize(o.size) + '</span>' +
          '</label>'
        ).join('');
      }
    }
    updateOrphanSelectAll();
  } catch (err) {
    if (list) list.innerHTML = '<div style="padding:16px;color:var(--error);text-align:center">' + escapeHtml(tr('orphan.scanFailed', { msg: err.message || tr('common.unknownError') })) + '</div>';
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = tr('orphan.rescan'); }
  }
}

function updateOrphanSelectAll() {
  const checkAll = document.getElementById('orphanCheckAll');
  const checks = document.querySelectorAll('.orphan-check');
  const delBtn = document.getElementById('orphanDeleteBtn');
  const label = document.getElementById('orphanSelectAllLabel');
  if (checkAll) checkAll.checked = checks.length > 0 && [...checks].every(c => c.checked);
  if (delBtn) delBtn.disabled = ![...checks].some(c => c.checked);
  if (label) label.style.display = checks.length > 0 ? '' : 'none';
}

function toggleOrphanSelectAll() {
  const checkAll = document.getElementById('orphanCheckAll');
  const checks = document.querySelectorAll('.orphan-check');
  const checked = checkAll?.checked || false;
  checks.forEach(c => { c.checked = checked; });
  updateOrphanSelectAll();
}

async function deleteSelectedOrphans() {
  const checks = document.querySelectorAll('.orphan-check:checked');
  if (!checks.length) return;
  const keys = [...checks].map(c => orphanScanResults[parseInt(c.dataset.index)]?.key).filter(Boolean);
  if (!keys.length) return;
  if (!confirm(tr('orphan.confirmDelete', { n: keys.length }))) return;

  const delBtn = document.getElementById('orphanDeleteBtn');
  const list = document.getElementById('orphanList');
  if (delBtn) { delBtn.disabled = true; delBtn.textContent = tr('orphan.deleting'); }

  try {
    const res = await fetch('/api/orphan-cleanup', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ action: 'clean', keys })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'delete failed');

    showSnackbar(tr('orphan.deletedSummary', { deleted: data.deleted || 0, size: formatSize(data.freedBytes || 0) }) +
      (data.failed ? tr('orphan.deletedFailedPart', { n: data.failed }) : ''));

    // Remove deleted items from the list
    const deletedKeys = new Set(keys);
    orphanScanResults = orphanScanResults.filter(o => !deletedKeys.has(o.key));
    if (list) {
      // Re-render remaining
      if (!orphanScanResults.length) {
        list.innerHTML = '<div style="padding:24px;color:var(--success);text-align:center"><span class="material-icons-round" style="font-size:48px;display:block;margin:0 auto 8px">check_circle</span>' + escapeHtml(tr('orphan.allCleared')) + '</div>';
      } else {
        list.innerHTML = orphanScanResults.map((o, i) =>
          '<label class="orphan-row" data-index="' + i + '">' +
          '<input type="checkbox" class="orphan-check" onchange="updateOrphanSelectAll()" data-index="' + i + '">' +
          '<span class="orphan-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
          '<span class="orphan-size">' + formatSize(o.size) + '</span>' +
          '</label>'
        ).join('');
      }
      const stats = document.getElementById('orphanStats');
      if (stats) {
        const remainingSize = orphanScanResults.reduce((s, o) => s + o.size, 0);
        stats.textContent = tr('orphan.remainingSummary', { count: orphanScanResults.length, size: formatSize(remainingSize) });
      }
    }
    updateOrphanSelectAll();
  } catch (err) {
    showSnackbar(tr('orphan.deleteFailedPrefix', { msg: err.message || tr('common.unknownError') }));
  } finally {
    if (delBtn) { delBtn.disabled = false; delBtn.textContent = tr('orphan.deleteSelected'); }
  }
}

// ── Context Menu ──
function showCtxMenu(e, name) {
  e.preventDefault(); e.stopPropagation();
  ctxTarget = name;
  const menu = document.getElementById('contextMenu');
  if (!menu) return;

  // 先让菜单可见并移到屏幕外，以便测量真实尺寸
  menu.classList.add('open');
  menu.style.left = '-9999px';
  menu.style.top = '-9999px';

  // 强制重排以获取准确尺寸
  const menuW = menu.offsetWidth;
  const menuH = menu.offsetHeight;

  // 计算菜单位置，确保不超出屏幕边界（留 8px 安全边距）
  const MARGIN = 8;
  let x = e.clientX;
  let y = e.clientY;

  // 右侧溢出：向左偏移
  if (x + menuW > window.innerWidth - MARGIN) {
    x = Math.max(MARGIN, window.innerWidth - menuW - MARGIN);
  }
  // 底部溢出：向上偏移
  if (y + menuH > window.innerHeight - MARGIN) {
    y = Math.max(MARGIN, window.innerHeight - menuH - MARGIN);
  }
  // 确保不超出左/上边界
  x = Math.max(MARGIN, x);
  y = Math.max(MARGIN, y);

  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}
document.addEventListener('click', () => document.getElementById('contextMenu')?.classList.remove('open'));

function ctxItems() {
  if (!ctxTarget) return [];
  if (selectedFiles.has(ctxTarget) && selectedFiles.size > 1) return [...selectedFiles];
  return [ctxTarget];
}
async function ctxCopy() {
  const items = ctxItems();
  if (!items.length) return;
  clipboard.items = items;
  clipboard.action = 'copy';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar(tr('clipboard.copied', { n: clipboard.items.length }), tr('clipboard.clear'), () => clearClipboard());
  updateActionBar();
}
async function ctxCut() {
  const items = ctxItems();
  if (!items.length) return;
  clipboard.items = items;
  clipboard.action = 'cut';
  clipboard.sourcePath = currentPath;
  await saveClipboard();
  showSnackbar(tr('clipboard.cut', { n: clipboard.items.length }), tr('clipboard.clear'), () => clearClipboard());
  updateActionBar();
}
function ctxPaste() {
  pasteFiles();
}
function ctxPreview() {
  if (!ctxTarget) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  openPreview(path, ctxTarget);
}
function previewSelected() {
  if (selectedFiles.size !== 1) { showSnackbar(tr('clipboard.selectOnePreview')); return; }
  const name = [...selectedFiles][0];
  const path = currentPath ? currentPath + '/' + name : name;
  openPreview(path, name);
}
function ctxDownload() {
  if (!ctxTarget) return;
  if (isFolderItemName(ctxTarget)) {
    downloadAsZip([ctxTarget]);
    return;
  }
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  startDownload(path, getFileSizeByName(ctxTarget));
}
function ctxRename() {
  if (!ctxTarget) return;
  openRenameModal(ctxTarget);
}
async function copyTextToClipboard(text, okMsg, promptMsg, options = {}) {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext !== false && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      if (okMsg) showSnackbar(okMsg);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand && document.execCommand('copy');
    ta.remove();
    if (copied) {
      if (okMsg) showSnackbar(okMsg);
      return true;
    }
  } catch {}
  if (!options.silentFallback) {
    window.prompt(promptMsg || tr('clipboard.manualCopyPrompt'), text);
  }
  return false;
}
function ctxCopyLink() {
  if (!ctxTarget) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  const url = location.origin + '/api/download?path=' + encodeURIComponent(path);
  copyTextToClipboard(url, tr('clipboard.linkCopied'), tr('clipboard.manualCopyPrompt'));
}
let shareTargetPathValue = '';
let createdShareLink = '';
let shareEditId = '';
let shareRecordsCache = [];
let shareManagerMode = false;
let shareLoadSequence = 0;
function openShareManager() {
  openShareModal('');
}
function openShareModal(path) {
  shareManagerMode = !path;
  shareTargetPathValue = path || '';
  createdShareLink = '';
  shareEditId = '';
  shareRecordsCache = [];
  const modal = document.getElementById('shareModal');
  const target = document.getElementById('shareTargetPath');
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const result = document.getElementById('shareResult');
  const linkInput = document.getElementById('shareLinkInput');
  if (target) target.textContent = path || tr('share.allTargets');
  document.getElementById('shareModalTitle').textContent = shareManagerMode ? tr('share.modalManageTitle') : tr('share.modalSettingsTitle');
  const searchInput = document.getElementById('shareSearchInput');
  if (searchInput) {
    searchInput.value = '';
    searchInput.style.display = shareManagerMode ? '' : 'none';
  }
  if (result) result.classList.remove('open');
  if (linkInput) linkInput.value = '';
  modal?.classList.add('open');
  resetShareForm();
  loadSharesForTarget(path);
  setTimeout(() => (shareManagerMode ? searchInput : password)?.focus(), 100);
}
function closeShareModal() {
  shareLoadSequence++;
  document.getElementById('shareModal')?.classList.remove('open');
}
function resetShareForm() {
  shareEditId = '';
  createdShareLink = '';
  document.getElementById('shareSuffixInput').value = '';
  document.getElementById('shareFormGrid').style.display = shareManagerMode ? 'none' : '';
  document.getElementById('shareCreateBtn').style.display = shareManagerMode ? 'none' : '';
  if (shareManagerMode) {
    shareTargetPathValue = '';
    document.getElementById('shareTargetPath').textContent = tr('share.allTargets');
  }
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const clearPassword = document.getElementById('shareClearPasswordInput');
  const clearLabel = document.getElementById('shareClearPasswordLabel');
  const hint = document.getElementById('sharePasswordHint');
  const result = document.getElementById('shareResult');
  const linkInput = document.getElementById('shareLinkInput');
  const btn = document.getElementById('shareCreateBtn');
  const newBtn = document.getElementById('shareNewBtn');
  if (password) {
    password.value = '';
    password.placeholder = tr('share.pwdPlaceholderDefault');
  }
  if (days) days.value = '';
  if (maxAccess) maxAccess.value = '';
  if (clearPassword) clearPassword.checked = false;
  if (clearLabel) clearLabel.style.display = 'none';
  if (hint) hint.textContent = tr('share.pwdHintCreate');
  if (result) result.classList.remove('open');
  const qrPanel = document.getElementById('shareQrPanel');
  if (qrPanel) { qrPanel.style.display = 'none'; qrPanel.innerHTML = ''; }
  if (linkInput) linkInput.value = '';
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '<span class="material-icons-round">ios_share</span> ' + escapeHtml(tr('share.createBtn'));
  }
  if (newBtn) newBtn.style.display = 'none';
  renderShareRecords(shareRecordsCache);
}
function daysFromExpiresAt(expiresAt) {
  if (!expiresAt) return '';
  const diff = Date.parse(expiresAt) - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '0';
  return String(Math.max(1, Math.ceil(diff / 86400000)));
}
async function submitShareForm() {
  if (!shareTargetPathValue) return;
  const password = document.getElementById('sharePasswordInput')?.value || '';
  const daysRaw = document.getElementById('shareDaysInput')?.value || '';
  const maxRaw = document.getElementById('shareMaxAccessInput')?.value || '';
  const clearPassword = !!document.getElementById('shareClearPasswordInput')?.checked;
  const days = Number(String(daysRaw).trim() || 0);
  const maxAccesses = Number(String(maxRaw).trim() || 0);
  if (!Number.isFinite(days) || days < 0 || days > 36500) { showSnackbar(tr('share.invalidDays')); return; }
  if (!Number.isInteger(maxAccesses) || maxAccesses < 0) { showSnackbar(tr('share.invalidMaxAccess')); return; }

  const btn = document.getElementById('shareCreateBtn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="material-icons-round">sync</span> ' + escapeHtml(shareEditId ? tr('share.saving') : tr('share.creating'));
  }
  try {
    const body = {
      path: shareTargetPathValue,
      suffix: document.getElementById('shareSuffixInput').value.trim(),
      ttlSeconds: days > 0 ? Math.round(days * 86400) : 0,
      maxAccesses
    };
    if (shareEditId) {
      const original = shareRecordsCache.find(item => item.id === shareEditId);
      if (original && daysRaw === daysFromExpiresAt(original.expiresAt)) {
        delete body.ttlSeconds;
      }
      body.id = shareEditId;
      body.passwordMode = clearPassword ? 'clear' : (password ? 'set' : 'keep');
      if (password) body.password = password;
    } else {
      body.password = password;
    }
    const res = await fetch(shareEditId ? '/api/shares?id=' + encodeURIComponent(shareEditId) : '/api/shares', {
      method: shareEditId ? 'PUT' : 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.share?.url) throw new Error(data.error || 'share failed');
    createdShareLink = location.origin + data.share.url;
    const linkInput = document.getElementById('shareLinkInput');
    const result = document.getElementById('shareResult');
    if (linkInput) {
      linkInput.value = createdShareLink;
      linkInput.select();
    }
    result?.classList.add('open');
    updateShareQrPanel(createdShareLink);
    await copyTextToClipboard(createdShareLink, '', null, { silentFallback: true });
    showSnackbar(shareEditId ? tr('share.updated') : tr('share.createdAndCopied'));
    await loadSharesForTarget(shareTargetPathValue, data.share.id);
  } catch (err) {
    showSnackbar((shareEditId ? tr('share.updateFailed') : tr('share.createFailed')) + (err.message || tr('common.unknownError')));
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = shareEditId
        ? '<span class="material-icons-round">save</span> ' + escapeHtml(tr('share.saveChanges'))
        : '<span class="material-icons-round">ios_share</span> ' + escapeHtml(tr('share.createBtn'));
    }
  }
}

// ── Self-Contained ISO-18004 Pure-JS QR Code SVG Generator (ECC L, V1-V9 Byte Mode) ──
const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
(function initQrGalois() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_EXP[i + 255] = x;
    QR_GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
})();
function qrGfMul(a, b) {
  return (a === 0 || b === 0) ? 0 : QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
}
function qrRsEcBytes(data, ecLen) {
  let poly = [1];
  for (let i = 0; i < ecLen; i++) {
    const root = QR_GF_EXP[i];
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= qrGfMul(poly[j], root);
    }
    poly = next;
  }
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= qrGfMul(poly[j + 1], factor);
      }
    }
  }
  return rem;
}
function generateQrSvg(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  const specs = [
    null,
    { ver: 1, size: 21, data: 19, ec: 7, blocks: 1, align: [] },
    { ver: 2, size: 25, data: 34, ec: 10, blocks: 1, align: [6, 18] },
    { ver: 3, size: 29, data: 55, ec: 15, blocks: 1, align: [6, 22] },
    { ver: 4, size: 33, data: 80, ec: 20, blocks: 1, align: [6, 26] },
    { ver: 5, size: 37, data: 108, ec: 26, blocks: 1, align: [6, 30] },
    { ver: 6, size: 41, data: 136, ec: 18, blocks: 2, align: [6, 34] },
    { ver: 7, size: 45, data: 156, ec: 20, blocks: 2, align: [6, 22, 38] },
    { ver: 8, size: 49, data: 194, ec: 24, blocks: 2, align: [6, 24, 42] },
    { ver: 9, size: 53, data: 232, ec: 30, blocks: 2, align: [6, 26, 46] }
  ];
  let spec = null;
  for (let v = 1; v < specs.length; v++) {
    if (bytes.length + 2 <= specs[v].data) { spec = specs[v]; break; }
  }
  if (!spec) return '<div class="share-hint">' + escapeHtml(tr('share.qrTooLong')) + '</div>';

  // Build bit stream: 0100 (Byte), 8-bit len, bytes, terminator <= 4 bits, pad 0s, 0xEC/0x11
  const bits = [];
  const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxDataBits = spec.data * 8;
  for (let i = 0; i < 4 && bits.length < maxDataBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const dataBytes = new Uint8Array(spec.data);
  for (let i = 0; i < dataBytes.length; i++) {
    if (i * 8 < bits.length) {
      let val = 0;
      for (let b = 0; b < 8; b++) val = (val << 1) | (bits[i * 8 + b] || 0);
      dataBytes[i] = val;
    } else {
      dataBytes[i] = (i - Math.ceil(bits.length / 8)) % 2 === 0 ? 0xEC : 0x11;
    }
  }

  // RS error correction & block interleaving
  const blkSize = spec.data / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataBytes.slice(b * blkSize, (b + 1) * blkSize);
    dataBlocks.push(slice);
    ecBlocks.push(qrRsEcBytes(slice, spec.ec));
  }
  const codewords = [];
  for (let i = 0; i < blkSize; i++) for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
  for (let i = 0; i < spec.ec; i++) for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i]);

  const N = spec.size;
  const grid = Array.from({ length: N }, () => new Uint8Array(N));
  const reserved = Array.from({ length: N }, () => new Uint8Array(N));
  const setMod = (r, c, val, res = true) => {
    if (r >= 0 && r < N && c >= 0 && c < N) {
      grid[r][c] = val ? 1 : 0;
      if (res) reserved[r][c] = 1;
    }
  };
  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= N || c < 0 || c >= N) continue;
        const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setMod(r, c, on, true);
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, N - 7);
  placeFinder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) {
    setMod(6, i, i % 2 === 0, true);
    setMod(i, 6, i % 2 === 0, true);
  }
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if ((ar <= 8 && ac <= 8) || (ar <= 8 && ac >= N - 8) || (ar >= N - 8 && ac <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setMod(ar + dr, ac + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0), true);
        }
      }
    }
  }
  setMod(N - 8, 8, true, true);
  // Reserve format info spots
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { reserved[8][i] = 1; reserved[i][8] = 1; }
  }
  for (let i = 0; i < 8; i++) reserved[8][N - 1 - i] = 1;
  for (let i = 0; i < 7; i++) reserved[N - 1 - i][8] = 1;
  // Version info for >= 7
  if (spec.ver >= 7) {
    let rem = spec.ver;
    let vInfo = spec.ver << 12;
    let d = vInfo;
    for (let i = 17; i >= 12; i--) if ((d >> i) & 1) d ^= (0x1f25 << (i - 12));
    vInfo |= d;
    for (let i = 0; i < 18; i++) {
      const bit = (vInfo >> i) & 1;
      const r = Math.floor(i / 3), c = N - 11 + (i % 3);
      setMod(r, c, bit, true);
      setMod(c, r, bit, true);
    }
  }
  // Place codewords in upward/downward zigzag
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let dirUp = true;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < N; step++) {
      const r = dirUp ? (N - 1 - step) : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (!reserved[r][c]) {
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          grid[r][c] = bit;
        }
      }
    }
    dirUp = !dirUp;
  }

  const maskFn = (m, r, c) => {
    if (m === 0) return (r + c) % 2 === 0;
    if (m === 1) return r % 2 === 0;
    if (m === 2) return c % 3 === 0;
    if (m === 3) return (r + c) % 3 === 0;
    if (m === 4) return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    if (m === 5) return ((r * c) % 2) + ((r * c) % 3) === 0;
    if (m === 6) return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  };
  const applyFormat = (mat, m) => {
    let f = (1 << 3) | m; // ECC L = 01
    let d = f << 10;
    for (let i = 14; i >= 10; i--) if ((d >> i) & 1) d ^= (0x537 << (i - 10));
    const fmt = ((f << 10) | d) ^ 0x5412;
    for (let i = 0; i <= 5; i++) { mat[8][i] = (fmt >> (14 - i)) & 1; mat[N - 1 - i][8] = (fmt >> i) & 1; }
    mat[8][7] = (fmt >> 8) & 1;
    mat[8][8] = (fmt >> 7) & 1;
    mat[7][8] = (fmt >> 6) & 1;
    for (let i = 9; i <= 14; i++) mat[14 - i][8] = (fmt >> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) mat[8][N - 1 - i] = (fmt >> (14 - i)) & 1;
    mat[N - 7][8] = (fmt >> 6) & 1;
  };
  const penalty = (mat) => {
    let p = 0;
    for (let r = 0; r < N; r++) {
      let runR = 1, runC = 1;
      for (let c = 1; c < N; c++) {
        if (mat[r][c] === mat[r][c - 1]) runR++; else { if (runR >= 5) p += 3 + (runR - 5); runR = 1; }
        if (mat[c][r] === mat[c - 1][r]) runC++; else { if (runC >= 5) p += 3 + (runC - 5); runC = 1; }
      }
      if (runR >= 5) p += 3 + (runR - 5);
      if (runC >= 5) p += 3 + (runC - 5);
    }
    return p;
  };

  let bestGrid = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const candidate = grid.map((row, r) => row.map((v, c) => reserved[r][c] ? v : (maskFn(m, r, c) ? (v ^ 1) : v)));
    applyFormat(candidate, m);
    const sc = penalty(candidate);
    if (sc < bestScore) { bestScore = sc; bestGrid = candidate; }
  }

  const margin = 2;
  const vb = N + margin * 2;
  let paths = '';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (bestGrid[r][c]) paths += 'M' + (c + margin) + ',' + (r + margin) + 'h1v1h-1z';
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + vb + ' ' + vb + '" width="180" height="180" role="img" aria-label="QR Code"><rect width="' + vb + '" height="' + vb + '" fill="#ffffff" rx="2"/><path d="' + paths + '" fill="#111111"/></svg>';
}

function updateShareQrPanel(link) {
  const panel = document.getElementById('shareQrPanel');
  if (!panel || panel.style.display === 'none') return;
  const target = link || createdShareLink || document.getElementById('shareLinkInput')?.value || '';
  if (!target) { panel.innerHTML = ''; return; }
  panel.innerHTML = generateQrSvg(target) + '<div class="share-qr-caption">' + escapeHtml(tr('share.qrCaption')) + '</div>';
}

function toggleShareQrPanel(explicitLink = '') {
  const panel = document.getElementById('shareQrPanel');
  if (!panel) return;
  const target = explicitLink || createdShareLink || document.getElementById('shareLinkInput')?.value || '';
  if (!target) return;
  if (explicitLink) {
    panel.style.display = 'flex';
    panel.innerHTML = generateQrSvg(target) + '<div class="share-qr-caption">' + escapeHtml(tr('share.qrCaption')) + '</div>';
    return;
  }
  const hidden = panel.style.display === 'none' || !panel.style.display;
  panel.style.display = hidden ? 'flex' : 'none';
  if (hidden) {
    panel.innerHTML = generateQrSvg(target) + '<div class="share-qr-caption">' + escapeHtml(tr('share.qrCaption')) + '</div>';
  }
}

function copyCreatedShareLink() {
  const link = createdShareLink || document.getElementById('shareLinkInput')?.value || '';
  if (!link) return;
  copyTextToClipboard(link, tr('share.linkCopied'), tr('clipboard.manualCopyPrompt'));
}
function shareAbsoluteUrl(share) {
  return location.origin + (share?.url || ('/s/' + share?.id));
}
async function copyDownloadLink(url) {
  const absUrl = new URL(url, location.origin).href;
  await copyTextToClipboard(absUrl, tr('share.directLinkCopied'), tr('share.manualCopyDirectLink'));
}
function shareMetaText(share) {
  const expires = share.expiresAt ? tr('share.expiresAt', { date: formatDate(share.expiresAt) }) : tr('share.permanent');
  const limit = share.maxAccesses
    ? tr('share.metaLimit', { count: share.accessCount || 0, max: share.maxAccesses })
    : tr('share.accessCount', { count: share.accessCount || 0 });
  const pwd = share.hasPassword ? tr('share.needPwd') : tr('share.noPwd');
  const reasons = { expired: tr('share.reasonExpired'), access_limit: tr('share.reasonLimit'), not_found: tr('share.reasonNotFound') };
  const inactive = share.inactiveReason ? (tr('share.inactivePrefix') + (reasons[share.inactiveReason] || share.inactiveReason)) : '';
  return pwd + ' · ' + expires + ' · ' + limit + inactive;
}
function renderShareRecords(shares = []) {
  const list = document.getElementById('shareRecords');
  if (!list) return;
  if (!list.dataset.delegated) {
    list.dataset.delegated = '1';
    list.addEventListener('click', function(e) {
      const btn = e.target.closest('[data-share-action]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.shareId || '';
      const action = btn.dataset.shareAction || '';
      if (action === 'copy') copyShareRecordLink(id);
      else if (action === 'qr') {
        const share = shareRecordsCache.find(item => item.id === id);
        if (share) {
          createdShareLink = shareAbsoluteUrl(share);
          const linkInput = document.getElementById('shareLinkInput');
          if (linkInput) linkInput.value = createdShareLink;
          document.getElementById('shareResult')?.classList.add('open');
          toggleShareQrPanel(createdShareLink);
        }
      } else if (action === 'download') {
        const share = shareRecordsCache.find(item => item.id === id);
        if (share?.downloadUrl) copyDownloadLink(share.downloadUrl);
      } else if (action === 'edit') editShareRecord(id);
      else if (action === 'refresh') refreshShareRecord(id);
      else if (action === 'delete') deleteShareRecord(id);
    });
  }
  const query = document.getElementById('shareSearchInput')?.value.trim().toLowerCase() || '';
  if (shareManagerMode && query) shares = shares.filter(share => (share.path + ' ' + share.id).toLowerCase().includes(query));
  if (!shares.length) {
    list.innerHTML = '<div class="share-record-empty">' + escapeHtml(tr('share.noRecords')) + '</div>';
    return;
  }
  list.innerHTML = '';
  shares.forEach(share => {
    const row = document.createElement('div');
    row.className = 'share-record-row' + (share.id === shareEditId ? ' editing' : '');

    const top = document.createElement('div');
    top.className = 'share-record-top';
    const icon = document.createElement('span');
    icon.className = 'material-icons-round';
    icon.textContent = share.hasPassword ? 'lock' : 'link';
    const url = document.createElement('div');
    url.className = 'share-record-url';
    url.title = shareAbsoluteUrl(share);
    url.textContent = shareAbsoluteUrl(share);
    top.append(icon, url);

    const meta = document.createElement('div');
    meta.className = 'share-record-meta';
    meta.textContent = (share.targetType === 'folder' ? tr('share.typeFolder') : tr('share.typeFile')) + share.path + ' · ' + shareMetaText(share);

    const actions = document.createElement('div');
    actions.className = 'share-record-actions';
    const actionDefs = [
      ['content_copy', tr('common.copy'), 'copy'],
      ['qr_code_2', 'QR', 'qr'],
      ['edit', tr('common.edit'), 'edit'],
      ['refresh', tr('share.refreshLink'), 'refresh'],
      ['link_off', tr('share.cancelShare'), 'delete']
    ];
    if (share.downloadUrl) actionDefs.splice(2, 0, ['download', tr('share.copyDirectLink'), 'download']);
    actionDefs.forEach(([iconName, label, action]) => {
      const btn = document.createElement('button');
      btn.className = 'btn-outlined';
      btn.type = 'button';
      btn.dataset.shareAction = action;
      btn.dataset.shareId = share.id;
      btn.innerHTML = '<span class="material-icons-round">' + iconName + '</span> ' + escapeHtml(label);
      actions.appendChild(btn);
    });

    row.append(top, meta, actions);
    list.appendChild(row);
  });
}
async function loadSharesForTarget(path, highlightId = '') {
  const sequence = ++shareLoadSequence;
  const list = document.getElementById('shareRecords');
  if (list) list.innerHTML = '<div class="share-record-empty">' + escapeHtml(tr('share.loadingRecords')) + '</div>';
  try {
    const res = await fetch('/api/shares?path=' + encodeURIComponent(shareManagerMode ? '' : (path || '')));
    const data = await res.json().catch(() => ({}));
    if (sequence !== shareLoadSequence) return;
    if (!res.ok) throw new Error(data.error || 'load shares failed');
    shareRecordsCache = Array.isArray(data.shares) ? data.shares : [];
    if (highlightId) editShareRecord(highlightId);
    else renderShareRecords(shareRecordsCache);
  } catch (err) {
    if (sequence !== shareLoadSequence) return;
    if (list) list.innerHTML = '<div class="share-record-empty">' + escapeHtml(tr('share.loadRecordsFailed')) + '</div>';
  }
}
function copyShareRecordLink(id) {
  const share = shareRecordsCache.find(item => item.id === id);
  if (!share) return;
  copyTextToClipboard(shareAbsoluteUrl(share), tr('share.linkCopied'), tr('clipboard.manualCopyPrompt'));
}
function editShareRecord(id) {
  const share = shareRecordsCache.find(item => item.id === id);
  if (!share) return;
  shareEditId = id;
  shareTargetPathValue = share.path;
  document.getElementById('shareTargetPath').textContent = share.path;
  document.getElementById('shareSuffixInput').value = share.id;
  document.getElementById('shareFormGrid').style.display = '';
  document.getElementById('shareCreateBtn').style.display = '';
  createdShareLink = shareAbsoluteUrl(share);
  const password = document.getElementById('sharePasswordInput');
  const days = document.getElementById('shareDaysInput');
  const maxAccess = document.getElementById('shareMaxAccessInput');
  const clearPassword = document.getElementById('shareClearPasswordInput');
  const clearLabel = document.getElementById('shareClearPasswordLabel');
  const hint = document.getElementById('sharePasswordHint');
  const linkInput = document.getElementById('shareLinkInput');
  const result = document.getElementById('shareResult');
  const btn = document.getElementById('shareCreateBtn');
  const newBtn = document.getElementById('shareNewBtn');
  if (password) {
    password.value = '';
    password.placeholder = share.hasPassword ? tr('share.pwdKeepHint') : tr('share.pwdNewPlaceholder');
  }
  if (days) days.value = daysFromExpiresAt(share.expiresAt);
  if (maxAccess) maxAccess.value = share.maxAccesses || '';
  if (clearPassword) clearPassword.checked = false;
  if (clearLabel) clearLabel.style.display = share.hasPassword ? 'flex' : 'none';
  if (hint) hint.textContent = tr('share.pwdEditHint');
  if (linkInput) linkInput.value = createdShareLink;
  result?.classList.add('open');
  updateShareQrPanel(createdShareLink);
  if (btn) btn.innerHTML = '<span class="material-icons-round">save</span> ' + escapeHtml(tr('share.saveChanges'));
  if (newBtn) {
    newBtn.style.display = '';
    newBtn.textContent = shareManagerMode ? tr('share.backToAll') : tr('share.newBtn');
  }
  renderShareRecords(shareRecordsCache);
}
async function deleteShareRecord(id) {
  const btnShare = shareRecordsCache.find(item => item.id === id);
  if (!btnShare) return;
  try {
    const res = await fetch('/api/shares?id=' + encodeURIComponent(id), { method: 'DELETE', headers: CSRF_HEADER });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'delete failed');
    if (shareEditId === id) resetShareForm();
    showSnackbar(tr('share.cancelled'));
    await loadSharesForTarget(shareTargetPathValue);
  } catch (err) {
    showSnackbar(tr('share.cancelFailed') + (err.message || tr('common.unknownError')));
  }
}
async function refreshShareRecord(id) {
  try {
    const res = await fetch('/api/shares/refresh', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ id })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.share?.url) throw new Error(data.error || 'refresh failed');
    createdShareLink = shareAbsoluteUrl(data.share);
    const linkInput = document.getElementById('shareLinkInput');
    const result = document.getElementById('shareResult');
    if (linkInput) linkInput.value = createdShareLink;
    result?.classList.add('open');
    updateShareQrPanel(createdShareLink);
    await navigator.clipboard.writeText(createdShareLink).catch(() => {});
    shareEditId = data.share.id;
    showSnackbar(tr('share.refreshedAndCopied'));
    await loadSharesForTarget(shareTargetPathValue, data.share.id);
  } catch (err) {
    showSnackbar(tr('share.refreshFailed') + (err.message || tr('common.unknownError')));
  }
}
function selectedPathFromName(name) {
  return currentPath ? currentPath + '/' + name : name;
}
async function createShareForPath(path) {
  openShareModal(path);
}
function shareSelected() {
  if (selectedFiles.size !== 1) { showSnackbar(tr('share.selectOneToShare')); return; }
  createShareForPath(selectedPathFromName([...selectedFiles][0]));
}
function ctxShare() {
  if (!ctxTarget) return;
  createShareForPath(selectedPathFromName(ctxTarget));
}
function ctxMove() {
  if (!ctxTarget) return;
  openMoveModal([ctxTarget]);
}
function ctxInfo() {
  if (!ctxTarget) return;
  openInfoModal(selectedPathFromName(ctxTarget));
}
function ctxStar() {
  if (!ctxTarget) return;
  const isDir = isFolderItemName(ctxTarget);
  toggleStarPath(selectedPathFromName(ctxTarget), isDir);
}

// ── Smooth Partial DOM Refresh (preserves thumbnails & scroll) ──
let refreshViewPending = false;
async function refreshDriveView(options = {}) {
  if (!window.__isDriveApp || refreshViewPending) {
    if (!window.__isDriveApp) location.reload();
    return;
  }
  refreshViewPending = true;
  try {
    const res = await fetch(location.pathname + location.search, {
      headers: { 'X-Requested-With': 'fetch' },
      cache: 'no-store'
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const newMain = doc.querySelector('main.main');
    const curMain = document.querySelector('main.main');
    const newStats = doc.querySelector('#storageInfo .storage-text');
    const curStats = document.querySelector('#storageInfo .storage-text');
    if (!newMain || !curMain) throw new Error('DOM structure mismatch');

    const prevQuery = document.getElementById('dirSearchInput')?.value || '';
    const prevType = document.getElementById('typeFilterSelect')?.value || 'all';
    const scrollY = window.scrollY;

    const curOverlay = curMain.querySelector('#globalDropOverlay');
    const children = [...newMain.children];
    curMain.innerHTML = '';
    if (curOverlay) curMain.appendChild(curOverlay);
    for (const child of children) {
      if (child.id === 'globalDropOverlay' && curOverlay) continue;
      curMain.appendChild(document.importNode(child, true));
    }
    if (newStats && curStats) curStats.textContent = newStats.textContent;

    selectedFiles.clear();
    setView(viewMode);
    applySavedSort();
    const searchEl = document.getElementById('dirSearchInput');
    const typeEl = document.getElementById('typeFilterSelect');
    if (searchEl) searchEl.value = prevQuery;
    if (typeEl) typeEl.value = prevType;
    filterCurrentView();
    updateSelectionBar();
    updateActionBar();
    updateStorageInfo();
    observeMediaThumbnails();
    window.scrollTo(0, scrollY);
    if (options.silent === false) showSnackbar(tr('common.refreshed'));
  } catch (err) {
    console.warn('refreshDriveView fallback reload:', err?.message || err);
    location.reload();
  } finally {
    refreshViewPending = false;
  }
}

// ── Move / Copy Folder Picker Modal & Drag-to-Folder ──
let moveTargetItems = [];
let movePickerPath = '';
let moveOperationPending = false;

function openMoveModal(explicitItems = null) {
  const items = Array.isArray(explicitItems) && explicitItems.length
    ? explicitItems
    : [...selectedFiles];
  if (!items.length) {
    showSnackbar(tr('move.selectItemsFirst'));
    return;
  }
  moveTargetItems = items;
  movePickerPath = currentPath || '';
  const summary = document.getElementById('moveSummary');
  if (summary) summary.textContent = tr('move.summaryCount', { n: items.length });
  document.getElementById('moveModal')?.classList.add('open');
  loadMovePickerFolder(movePickerPath);
}

function closeMoveModal() {
  document.getElementById('moveModal')?.classList.remove('open');
  moveTargetItems = [];
}

async function loadMovePickerFolder(targetPath) {
  movePickerPath = String(targetPath || '');
  const pathEl = document.getElementById('moveCurrentPath');
  const upBtn = document.getElementById('moveUpBtn');
  const listEl = document.getElementById('moveFolderList');
  if (pathEl) pathEl.textContent = '/' + movePickerPath;
  if (upBtn) upBtn.disabled = !movePickerPath;
  if (listEl) listEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
  try {
    const res = await fetch('/api/list?path=' + encodeURIComponent(movePickerPath));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'list failed');
    const folders = Array.isArray(data.folders) ? data.folders : [];
    if (!listEl) return;
    if (!folders.length) {
      listEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('move.noSubfolders')) + '</div>';
      return;
    }
    listEl.innerHTML = '';
    const movingFullPaths = new Set(moveTargetItems.map(n => currentPath ? currentPath + '/' + n : n));
    folders.forEach(name => {
      const fullPath = movePickerPath ? movePickerPath + '/' + name : name;
      const isSelf = movingFullPaths.has(fullPath) || [...movingFullPaths].some(src => fullPath.startsWith(src + '/'));
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'move-folder-row' + (isSelf ? ' disabled' : '');
      row.disabled = isSelf;
      row.innerHTML = '<span class="material-icons-round" style="color:#F9AB00">folder</span><span>' + escapeHtml(name) + '</span><span class="material-icons-round move-arrow">chevron_right</span>';
      if (!isSelf) {
        row.addEventListener('click', () => loadMovePickerFolder(fullPath));
      }
      listEl.appendChild(row);
    });
  } catch (err) {
    if (listEl) listEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(err?.message || tr('common.unknownError')) + '</div>';
  }
}

function navigateMovePickerUp() {
  if (!movePickerPath) return;
  const parts = movePickerPath.split('/').filter(Boolean);
  parts.pop();
  loadMovePickerFolder(parts.join('/'));
}

async function createFolderInMovePicker() {
  const name = (window.prompt(tr('folderModal.nameLabel'), '') || '').trim();
  if (!name || name.includes('/') || name.includes('\\\\') || name === '.' || name === '..') return;
  const newPath = movePickerPath ? movePickerPath + '/' + name : name;
  try {
    const res = await fetch('/api/mkdir', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path: newPath })
    });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, tr('folderModal.createFailed')));
    await loadMovePickerFolder(newPath);
  } catch (err) {
    showSnackbar(err?.message || tr('folderModal.createFailed'));
  }
}

async function submitMoveModal(action) {
  if (moveOperationPending || !moveTargetItems.length) return;
  if (movePickerPath === currentPath && action === 'cut') {
    showSnackbar(tr('move.sameFolderHint'));
    return;
  }
  const items = [...moveTargetItems];
  const dest = movePickerPath;
  moveOperationPending = true;
  try {
    await executeTransferToFolder(action, items, currentPath || '', dest);
    closeMoveModal();
  } finally {
    moveOperationPending = false;
  }
}

async function executeTransferToFolder(action, items, sourcePath, targetPath) {
  showSnackbar(action === 'copy' ? tr('clipboard.copyingProgress', { n: items.length }) : tr('move.movingProgress', { n: items.length }));
  const res = await fetch('/api/clipboard/paste', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ action, items, sourcePath, targetPath })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    showSnackbar(data.error || tr('move.failed'));
    return false;
  }
  const failed = (data.results || []).filter(r => !r.ok);
  if (failed.length) {
    showSnackbar(tr('move.partialFailed', { n: failed.length, msg: failed[0]?.error || '' }));
  } else {
    showSnackbar(action === 'copy' ? tr('clipboard.pasteDone') : tr('move.success', { target: targetPath || '/' }));
  }
  await refreshDriveView({ silent: true });
  return true;
}

function handleItemDragStart(e, name) {
  if (!window.__isDriveApp) return;
  if (selectedFiles.has(name) && selectedFiles.size > 0) {
    internalDragNames = [...selectedFiles];
  } else {
    internalDragNames = [name];
  }
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('application/x-r2drive-items', JSON.stringify(internalDragNames)); } catch {}
    try { e.dataTransfer.setData('text/plain', internalDragNames.join(',')); } catch {}
  }
}

function handleItemDragEnd() {
  internalDragNames = [];
  document.querySelectorAll('.drop-target-hover').forEach(el => el.classList.remove('drop-target-hover'));
}

function handleFolderDragOver(e) {
  if (!internalDragNames.length) return;
  const targetFolder = e.currentTarget?.dataset?.dropFolder ?? '';
  const draggedFullPaths = internalDragNames.map(n => currentPath ? currentPath + '/' + n : n);
  if (draggedFullPaths.some(src => targetFolder === src || targetFolder.startsWith(src + '/'))) return;
  if (targetFolder === currentPath) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  e.currentTarget?.classList.add('drop-target-hover');
}

function handleFolderDragLeave(e) {
  e.currentTarget?.classList.remove('drop-target-hover');
}

async function handleFolderDrop(e) {
  e.currentTarget?.classList.remove('drop-target-hover');
  if (!internalDragNames.length) return;
  e.preventDefault();
  e.stopPropagation();
  const targetFolder = e.currentTarget?.dataset?.dropFolder ?? '';
  const items = [...internalDragNames];
  internalDragNames = [];
  if (targetFolder === currentPath) return;
  const draggedFullPaths = items.map(n => currentPath ? currentPath + '/' + n : n);
  if (draggedFullPaths.some(src => targetFolder === src || targetFolder.startsWith(src + '/'))) return;
  await executeTransferToFolder('cut', items, currentPath || '', targetFolder);
}

// ── Recycle Bin (Trash) Modal & Undo ──
let trashItemsCache = [];
async function openTrashModal() {
  document.getElementById('trashModal')?.classList.add('open');
  await loadTrashItems();
}
function closeTrashModal() {
  document.getElementById('trashModal')?.classList.remove('open');
}
async function loadTrashItems() {
  const list = document.getElementById('trashList');
  const restoreAllBtn = document.getElementById('trashRestoreAllBtn');
  const emptyBtn = document.getElementById('trashEmptyBtn');
  if (list) list.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
  try {
    const res = await fetch('/api/trash');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'load trash failed');
    trashItemsCache = Array.isArray(data.items) ? data.items : [];
    if (restoreAllBtn) restoreAllBtn.style.display = trashItemsCache.length ? '' : 'none';
    if (emptyBtn) emptyBtn.style.display = trashItemsCache.length ? '' : 'none';
    if (!list) return;
    if (!trashItemsCache.length) {
      list.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('trash.emptyDesc')) + '</div>';
      return;
    }
    list.innerHTML = '';
    trashItemsCache.forEach(item => {
      const row = document.createElement('div');
      row.className = 'trash-row';
      const iconName = item.kind === 'folder' ? 'folder' : 'insert_drive_file';
      const iconColor = item.kind === 'folder' ? '#F9AB00' : 'var(--primary)';
      const info = document.createElement('div');
      info.className = 'trash-row-main';
      info.innerHTML = '<div class="trash-row-title"><span class="material-icons-round" style="color:' + iconColor + ';font-size:20px">' + iconName + '</span> ' + escapeHtml(item.name) + '</div>'
        + '<div class="trash-row-meta">' + escapeHtml(item.originalPath) + ' · ' + formatSize(item.totalSize || 0) + ' · ' + escapeHtml(formatDate(item.deletedAt)) + '</div>';
      const actions = document.createElement('div');
      actions.className = 'trash-row-actions';
      const restoreBtn = document.createElement('button');
      restoreBtn.className = 'btn-outlined';
      restoreBtn.type = 'button';
      restoreBtn.innerHTML = '<span class="material-icons-round">restore</span> ' + escapeHtml(tr('trash.restoreBtn'));
      restoreBtn.addEventListener('click', () => restoreTrashIds([item.id], true));
      const purgeBtn = document.createElement('button');
      purgeBtn.className = 'icon-btn';
      purgeBtn.type = 'button';
      purgeBtn.title = tr('trash.purgeOne');
      purgeBtn.style.color = 'var(--error)';
      purgeBtn.innerHTML = '<span class="material-icons-round">delete_forever</span>';
      purgeBtn.addEventListener('click', () => purgeTrashIds([item.id]));
      actions.append(restoreBtn, purgeBtn);
      row.append(info, actions);
      list.appendChild(row);
    });
  } catch (err) {
    if (list) list.innerHTML = '<div class="search-empty-hint">' + escapeHtml(err?.message || tr('common.unknownError')) + '</div>';
  }
}

async function restoreTrashIds(ids, fromModal = false) {
  if (!Array.isArray(ids) || !ids.length) return;
  try {
    const res = await fetch('/api/trash/restore', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ ids })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'restore failed');
    showSnackbar(tr('trash.restoredCount', { n: data.count || ids.length }));
    if (fromModal) await loadTrashItems();
    await refreshDriveView({ silent: true });
  } catch (err) {
    showSnackbar(err?.message || tr('trash.restoreFailed'));
  }
}

async function restoreAllTrash() {
  if (!trashItemsCache.length) return;
  await restoreTrashIds(trashItemsCache.map(i => i.id), true);
}

async function purgeTrashIds(ids) {
  if (!ids.length || !confirm(tr('trash.confirmPurgeOne'))) return;
  try {
    const res = await fetch('/api/trash', {
      method: 'DELETE',
      headers: jsonHeaders(),
      body: JSON.stringify({ ids })
    });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, 'purge failed'));
    showSnackbar(tr('trash.purgedMsg'));
    await loadTrashItems();
    updateStorageInfo();
  } catch (err) {
    showSnackbar(err?.message || tr('trash.purgeFailed'));
  }
}

async function emptyTrash() {
  if (!trashItemsCache.length || !confirm(tr('trash.confirmEmptyAll'))) return;
  try {
    const res = await fetch('/api/trash?all=1', { method: 'DELETE', headers: CSRF_HEADER });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, 'empty trash failed'));
    showSnackbar(tr('trash.emptiedMsg'));
    await loadTrashItems();
    updateStorageInfo();
  } catch (err) {
    showSnackbar(err?.message || tr('trash.purgeFailed'));
  }
}

// ── Global Search Modal ──
let globalSearchTimer = null;
let globalSearchSeq = 0;
function openGlobalSearch(initialQuery = '') {
  const modal = document.getElementById('searchModal');
  const input = document.getElementById('globalSearchInput');
  const typeEl = document.getElementById('globalSearchType');
  const scopeEl = document.getElementById('globalSearchScopeCurrent');
  modal?.classList.add('open');
  if (input && typeof initialQuery === 'string' && initialQuery.trim()) input.value = initialQuery.trim();
  if (scopeEl) scopeEl.checked = false;
  if (typeEl && document.getElementById('typeFilterSelect')) {
    typeEl.value = document.getElementById('typeFilterSelect').value || 'all';
  }
  setTimeout(() => { input?.focus(); input?.select(); }, 80);
  if ((input?.value || '').trim() || (typeEl?.value && typeEl.value !== 'all')) {
    runGlobalSearch();
  }
}
function closeGlobalSearch() {
  document.getElementById('searchModal')?.classList.remove('open');
}
function scheduleGlobalSearch() {
  clearTimeout(globalSearchTimer);
  globalSearchTimer = setTimeout(runGlobalSearch, 240);
}
async function runGlobalSearch() {
  const input = document.getElementById('globalSearchInput');
  const typeEl = document.getElementById('globalSearchType');
  const scopeEl = document.getElementById('globalSearchScopeCurrent');
  const resultsEl = document.getElementById('globalSearchResults');
  if (!resultsEl) return;
  const q = String(input?.value || '').trim();
  const type = String(typeEl?.value || 'all');
  const scope = scopeEl?.checked ? (currentPath || '') : '';
  if (!q && type === 'all') {
    resultsEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('search.typePrompt')) + '</div>';
    return;
  }
  const seq = ++globalSearchSeq;
  resultsEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
  try {
    const params = new URLSearchParams();
    params.set('q', q);
    params.set('type', type);
    if (scope) params.set('scope', scope);
    const res = await fetch('/api/search?' + params.toString());
    const data = await res.json().catch(() => ({}));
    if (seq !== globalSearchSeq) return;
    if (!res.ok) throw new Error(data.error || 'search failed');
    const items = Array.isArray(data.results) ? data.results : [];
    if (!items.length) {
      resultsEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('search.noResults')) + '</div>';
      return;
    }
    resultsEl.innerHTML = '';
    items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'search-result-row';
      const isFolder = item.kind === 'folder';
      const iconName = isFolder ? 'folder' : 'insert_drive_file';
      const iconColor = isFolder ? '#F9AB00' : 'var(--primary)';
      const main = document.createElement('div');
      main.className = 'search-result-main';
      main.innerHTML = '<div class="search-result-title"><span class="material-icons-round" style="color:' + iconColor + ';font-size:20px">' + iconName + '</span> ' + escapeHtml(item.name) + '</div>'
        + '<div class="search-result-path">/' + escapeHtml(item.parent || '') + (isFolder ? '' : (' · ' + formatSize(item.size || 0))) + '</div>';
      main.addEventListener('click', () => {
        if (isFolder) {
          location.href = '/?path=' + encodeURIComponent(item.path);
        } else if (getPreviewType(item.name)) {
          closeGlobalSearch();
          openPreview(item.path, item.name);
        } else {
          location.href = '/?path=' + encodeURIComponent(item.parent || '');
        }
      });
      const openDirBtn = document.createElement('button');
      openDirBtn.className = 'icon-btn';
      openDirBtn.type = 'button';
      openDirBtn.title = tr('search.openParentDir');
      openDirBtn.innerHTML = '<span class="material-icons-round">folder_open</span>';
      openDirBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        location.href = '/?path=' + encodeURIComponent(isFolder ? item.path : (item.parent || ''));
      });
      row.append(main, openDirBtn);
      resultsEl.appendChild(row);
    });
  } catch (err) {
    if (seq !== globalSearchSeq) return;
    resultsEl.innerHTML = '<div class="search-empty-hint">' + escapeHtml(err?.message || tr('common.unknownError')) + '</div>';
  }
}

// ── File / Folder Details Modal ──
async function openInfoModal(targetPath) {
  const modal = document.getElementById('infoModal');
  const body = document.getElementById('infoModalBody');
  if (!modal || !body) return;
  body.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
  modal.classList.add('open');
  try {
    const res = await fetch('/api/file-info?path=' + encodeURIComponent(targetPath));
    const info = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(info.error || 'load failed');
    const isFolder = info.kind === 'folder';
    const rows = [
      [tr('info.nameLabel'), info.name || ''],
      [tr('info.pathLabel'), '/' + (info.path || '')],
      [tr('info.kindLabel'), isFolder ? tr('common.folder') : (info.contentType || 'application/octet-stream')],
      [tr('info.sizeLabel'), formatSize(isFolder ? (info.totalSize || 0) : (info.size || 0))]
    ];
    if (isFolder) {
      rows.push([tr('info.contentsLabel'), tr('info.contentsValue', { files: info.totalFiles || 0, folders: info.totalFolders || 0 })]);
      if (info.createdAt) rows.push([tr('info.createdAtLabel'), formatDate(info.createdAt)]);
    } else {
      rows.push([tr('info.storageModeLabel'), info.storageType === 'distributed' ? tr('info.storageDistributed') : tr('info.storageMainR2')]);
      if (info.storageKey) rows.push([tr('info.storageKeyLabel'), info.storageKey]);
      if (info.uploaded) rows.push([tr('info.uploadedAtLabel'), formatDate(info.uploaded)]);
      if (info.etag) rows.push(['ETag', info.etag]);
    }
    let html = '<div class="info-kv-list">' + rows.map(([k, v]) =>
      '<div class="info-kv-row"><span class="info-kv-key">' + escapeHtml(k) + '</span><span class="info-kv-val">' + escapeHtml(String(v)) + '</span></div>'
    ).join('') + '</div>';
    if (Array.isArray(info.nodeDistribution) && info.nodeDistribution.length) {
      html += '<div class="info-dist-title">' + escapeHtml(tr('info.nodeDistTitle', { parts: info.partsCount || 0 })) + '</div>'
        + '<div class="info-dist-list">' + info.nodeDistribution.map(d =>
          '<div class="info-dist-row"><span>' + escapeHtml(d.nodeName || d.nodeId) + '</span><span>' + escapeHtml(String(d.parts)) + tr('upload.partsLog') + ' · ' + escapeHtml(formatSize(d.bytes || 0)) + '</span></div>'
        ).join('') + '</div>';
    }
    body.innerHTML = html;
  } catch (err) {
    body.innerHTML = '<div class="search-empty-hint">' + escapeHtml(err?.message || tr('common.unknownError')) + '</div>';
  }
}
function closeInfoModal() {
  document.getElementById('infoModal')?.classList.remove('open');
}

let ctxDeletePending = false;
async function ctxDelete() {
  if (!ctxTarget || ctxDeletePending) return;
  if (!confirm(tr('clipboard.confirmTrashOne', { name: ctxTarget }))) return;
  const path = currentPath ? currentPath + '/' + ctxTarget : ctxTarget;
  ctxDeletePending = true;
  try {
    const res = await fetch('/api/trash/move', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ paths: [path] })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showSnackbar(data.error || tr('clipboard.deleteFailed'));
      return;
    }
    await syncClipboardAfterMutation({ deletedPaths: [path] });
    const ids = (data.trashed || []).map(x => x.id).filter(Boolean);
    showSnackbar(tr('trash.movedUndoMsg', { n: data.count || 1 }), ids.length ? tr('trash.undoBtn') : '', ids.length ? () => restoreTrashIds(ids) : null);
    await refreshDriveView({ silent: true });
  } catch (err) {
    showSnackbar(err?.message || tr('clipboard.deleteFailed'));
  } finally {
    ctxDeletePending = false;
  }
}

// ── Upload ──
let activeUploadCount = 0;
let uploadQueueChain = Promise.resolve();
let activeUploadJobs = [];
let globalDragDepth = 0;
let internalDragNames = [];

function openUpload() {
  document.getElementById('uploadModal')?.classList.add('open');
  updateUploadUiState();
}
function closeUpload() {
  document.getElementById('uploadModal')?.classList.remove('open');
  updateUploadUiState();
}
function openNewFolder() {
  document.getElementById('newFolderModal')?.classList.add('open');
  setTimeout(() => document.getElementById('folderNameInput')?.focus(), 100);
}
function closeNewFolder() {
  document.getElementById('newFolderModal')?.classList.remove('open');
}

// ── New Note / Text File ──
let createNewFilePending = false;
function openNewFileModal() {
  const input = document.getElementById('newFileNameInput');
  if (input && !input.value.trim()) input.value = 'note.md';
  document.getElementById('newFileModal')?.classList.add('open');
  setTimeout(() => {
    if (!input) return;
    input.focus();
    const dotIdx = input.value.lastIndexOf('.');
    if (dotIdx > 0) input.setSelectionRange(0, dotIdx);
    else input.select();
  }, 80);
}
function closeNewFileModal() {
  document.getElementById('newFileModal')?.classList.remove('open');
}
function applyNewFilePreset(presetName) {
  const input = document.getElementById('newFileNameInput');
  if (!input) return;
  input.value = presetName;
  input.focus();
  const dotIdx = presetName.lastIndexOf('.');
  if (dotIdx > 0) input.setSelectionRange(0, dotIdx);
}
async function createNewTextFile() {
  if (createNewFilePending) return;
  const input = document.getElementById('newFileNameInput');
  const name = input?.value?.trim();
  if (!name) return;
  if (name.includes('/') || name.includes('\\\\')) {
    showSnackbar(tr('clipboard.renameInvalidSlash'));
    return;
  }
  if (name === '.' || name === '..') {
    showSnackbar(tr('clipboard.renameInvalidDot'));
    return;
  }
  const targetPath = currentPath ? currentPath + '/' + name : name;
  const initialContent = name.toLowerCase().endsWith('.json') ? '{\\n}\\n' : (name.toLowerCase().endsWith('.md') ? '# ' + name.replace(/\\.md$/i, '') + '\\n\\n' : '');
  createNewFilePending = true;
  try {
    const res = await fetch('/api/text-file?path=' + encodeURIComponent(targetPath) + '&create=1', {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'text/plain;charset=UTF-8' }, CSRF_HEADER),
      body: initialContent
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || tr('newFile.createFailed'));
    closeNewFileModal();
    if (input) input.value = '';
    showSnackbar(tr('newFile.created'));
    if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
    openPreview(targetPath, name);
  } catch (err) {
    showSnackbar(err?.message || tr('newFile.createFailed'));
  } finally {
    createNewFilePending = false;
  }
}

// ── Batch Rename ──
let batchRenameItems = [];
let batchRenamePending = false;
function openBatchRenameModal() {
  const names = [...selectedFiles];
  if (names.length < 2) {
    showSnackbar(tr('batchRename.needTwo'));
    return;
  }
  batchRenameItems = names.map(name => {
    const isDir = isFolderItemName(name);
    return { name, isDir, path: selectedPathFromName(name) };
  });
  document.getElementById('batchRenameModal')?.classList.add('open');
  updateBatchRenamePreview();
  setTimeout(() => document.getElementById('batchPrefixInput')?.focus(), 80);
}
function closeBatchRenameModal() {
  document.getElementById('batchRenameModal')?.classList.remove('open');
}
function computeBatchRenameTarget(name, isDir, idx, mode) {
  const dot = !isDir ? name.lastIndexOf('.') : -1;
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  if (mode === 'replace') {
    const findVal = document.getElementById('batchFindInput')?.value || '';
    const replVal = document.getElementById('batchReplaceInput')?.value || '';
    if (!findVal) return name;
    return name.split(findVal).join(replVal);
  }
  if (mode === 'sequence') {
    const base = (document.getElementById('batchSeqBaseInput')?.value || 'file').trim() || 'file';
    const startNum = parseInt(document.getElementById('batchSeqStartInput')?.value || '1', 10);
    const num = (Number.isFinite(startNum) ? startNum : 1) + idx;
    const width = Math.max(3, String((Number.isFinite(startNum) ? startNum : 1) + batchRenameItems.length).length);
    return base + '_' + String(num).padStart(width, '0') + ext;
  }
  const prefix = document.getElementById('batchPrefixInput')?.value || '';
  const suffix = document.getElementById('batchSuffixInput')?.value || '';
  return prefix + stem + suffix + ext;
}
function updateBatchRenamePreview() {
  const mode = document.getElementById('batchRenameMode')?.value || 'prefix_suffix';
  const pFields = document.getElementById('batchRenamePrefixFields');
  const rFields = document.getElementById('batchRenameReplaceFields');
  const sFields = document.getElementById('batchRenameSeqFields');
  if (pFields) pFields.style.display = mode === 'prefix_suffix' ? 'grid' : 'none';
  if (rFields) rFields.style.display = mode === 'replace' ? 'grid' : 'none';
  if (sFields) sFields.style.display = mode === 'sequence' ? 'grid' : 'none';
  const previewEl = document.getElementById('batchRenamePreview');
  if (!previewEl) return;
  previewEl.innerHTML = batchRenameItems.map((item, idx) => {
    const nextName = computeBatchRenameTarget(item.name, item.isDir, idx, mode);
    const changed = nextName && nextName !== item.name;
    return '<div class="batch-rename-row">'
      + '<span class="batch-rename-old">' + escapeHtml(item.name) + '</span>'
      + '<span class="material-icons-round" style="font-size:16px;opacity:.55">arrow_forward</span>'
      + '<span class="batch-rename-new' + (changed ? ' changed' : '') + '">' + escapeHtml(nextName || item.name) + '</span>'
      + '</div>';
  }).join('');
}
async function submitBatchRename() {
  if (batchRenamePending || !batchRenameItems.length) return;
  const mode = document.getElementById('batchRenameMode')?.value || 'prefix_suffix';
  const ops = [];
  for (let i = 0; i < batchRenameItems.length; i++) {
    const item = batchRenameItems[i];
    const nextName = computeBatchRenameTarget(item.name, item.isDir, i, mode).trim();
    if (!nextName || nextName === item.name) continue;
    if (nextName.includes('/') || nextName.includes('\\\\')) {
      showSnackbar(tr('clipboard.renameInvalidSlash'));
      return;
    }
    const newPath = currentPath ? currentPath + '/' + nextName : nextName;
    ops.push({ oldPath: item.path, newPath, isDir: item.isDir });
  }
  if (!ops.length) {
    closeBatchRenameModal();
    return;
  }
  batchRenamePending = true;
  const btn = document.getElementById('batchRenameSubmitBtn');
  if (btn) btn.disabled = true;
  let okCount = 0;
  let lastErr = '';
  try {
    for (const op of ops) {
      const res = await fetch('/api/rename', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(op)
      });
      if (res.ok) okCount++;
      else lastErr = await fetchErrorMessage(res, tr('batchRename.failed'));
    }
    closeBatchRenameModal();
    clearSelection();
    if (okCount === ops.length) {
      showSnackbar(tr('batchRename.done', { count: okCount }));
    } else {
      showSnackbar(tr('batchRename.partial', { ok: okCount, total: ops.length, msg: lastErr }));
    }
    if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
    else location.reload();
  } finally {
    batchRenamePending = false;
    if (btn) btn.disabled = false;
  }
}

// ── Special List (Recent / Large / Starred) ──
let activeSpecialMode = 'recent';
async function openSpecialListModal(mode = 'recent') {
  activeSpecialMode = mode;
  const modal = document.getElementById('specialListModal');
  const titleEl = document.getElementById('specialListTitle');
  const iconEl = document.getElementById('specialListIcon');
  const body = document.getElementById('specialListBody');
  if (!modal || !body) return;
  const metaMap = {
    recent: { icon: 'schedule', title: tr('specialList.recentTitle') },
    large: { icon: 'bar_chart', title: tr('specialList.largeTitle') },
    starred: { icon: 'star', title: tr('specialList.starredTitle') }
  };
  const meta = metaMap[mode] || metaMap.recent;
  if (iconEl) iconEl.textContent = meta.icon;
  if (titleEl) titleEl.textContent = meta.title;
  document.getElementById('specialTabRecent')?.classList.toggle('active', mode === 'recent');
  document.getElementById('specialTabLarge')?.classList.toggle('active', mode === 'large');
  document.getElementById('specialTabStarred')?.classList.toggle('active', mode === 'starred');
  modal.classList.add('open');
  body.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr('common.loading')) + '</div>';
  try {
    const endpoint = mode === 'starred' ? '/api/starred' : '/api/special-list?mode=' + encodeURIComponent(mode) + '&limit=60';
    const res = await fetch(endpoint);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || tr('common.unknownError'));
    const items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) {
      const emptyKey = mode === 'starred' ? 'specialList.emptyStarred' : 'specialList.emptyFiles';
      body.innerHTML = '<div class="search-empty-hint">' + escapeHtml(tr(emptyKey)) + '</div>';
      return;
    }
    body.innerHTML = items.map(item => {
      const isDir = item.kind === 'folder' || item.isDir;
      const safePath = escapeHtml(item.path || '');
      const safeName = escapeHtml(item.name || '');
      const safeParent = escapeHtml(item.parent || '');
      const parentText = item.parent ? '/' + item.parent : '/';
      const sizeText = isDir ? tr('drive.folderKind') : formatSize(Number(item.size || 0));
      const dateText = item.uploaded ? String(item.uploaded).slice(0, 10) : '';
      const iconName = isDir ? 'folder' : 'insert_drive_file';
      const iconColor = isDir ? 'color:#F9AB00' : 'color:var(--primary)';
      return '<div class="special-list-item">'
        + '<span class="material-icons-round" style="' + iconColor + '">' + iconName + '</span>'
        + '<div class="special-list-main" data-path="' + safePath + '" data-name="' + safeName + '" data-isdir="' + (isDir ? '1' : '0') + '">'
        + '  <div class="special-list-name">' + escapeHtml(item.name || item.path) + '</div>'
        + '  <div class="special-list-meta">' + escapeHtml(parentText) + ' · ' + escapeHtml(sizeText) + (dateText ? ' · ' + escapeHtml(dateText) : '') + '</div>'
        + '</div>'
        + '<div class="special-list-actions">'
        + (mode === 'starred'
            ? '<button type="button" class="icon-btn special-unstar-btn" data-path="' + safePath + '" title="' + escapeHtml(tr('specialList.unstar')) + '"><span class="material-icons-round" style="color:#F9AB00">star</span></button>'
            : '')
        + '<button type="button" class="icon-btn special-jump-btn" data-parent="' + safeParent + '" title="' + escapeHtml(tr('specialList.openFolder')) + '"><span class="material-icons-round">folder_open</span></button>'
        + '</div>'
        + '</div>';
    }).join('');
    body.querySelectorAll('.special-list-main').forEach(el => {
      el.addEventListener('click', () => {
        const p = el.dataset.path || '';
        const n = el.dataset.name || '';
        const isDir = el.dataset.isdir === '1';
        closeSpecialListModal();
        if (isDir) {
          jumpToFolder(p);
        } else {
          openPreview(p, n);
        }
      });
    });
    body.querySelectorAll('.special-unstar-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        unstarFromModal(btn.dataset.path || '');
      });
    });
    body.querySelectorAll('.special-jump-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        jumpToFolder(btn.dataset.parent || '');
      });
    });
  } catch (err) {
    body.innerHTML = '<div class="search-empty-hint">' + escapeHtml(err?.message || tr('common.unknownError')) + '</div>';
  }
}
function closeSpecialListModal() {
  document.getElementById('specialListModal')?.classList.remove('open');
}
function jumpToFolder(folderPath) {
  closeSpecialListModal();
  const url = folderPath ? '/?path=' + encodeURIComponent(folderPath) : '/';
  location.href = url;
}
async function toggleStarPath(targetPath, isDir = false) {
  try {
    const res = await fetch('/api/starred', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path: targetPath, isDir: !!isDir })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || tr('common.unknownError'));
    showSnackbar(data.starred ? tr('specialList.starredToast') : tr('specialList.unstarredToast'));
  } catch (err) {
    showSnackbar(err?.message || tr('common.unknownError'));
  }
}
async function unstarFromModal(targetPath) {
  await toggleStarPath(targetPath, false);
  openSpecialListModal('starred');
}

function isExternalFileDragEvent(e) {
  if (internalDragNames.length > 0) return false;
  const dt = e?.dataTransfer;
  if (!dt || !dt.types) return false;
  const types = Array.from(dt.types);
  if (types.includes('application/x-r2drive-items')) return false;
  return types.includes('Files');
}

function showGlobalDropOverlay(show) {
  const el = document.getElementById('globalDropOverlay');
  if (el) el.classList.toggle('open', !!show);
}

function initGlobalDropListeners() {
  if (window.__globalDropBound) return;
  window.__globalDropBound = true;
  document.addEventListener('dragenter', e => {
    if (!window.__isDriveApp || !isExternalFileDragEvent(e)) return;
    if (document.getElementById('uploadModal')?.classList.contains('open')) return;
    globalDragDepth++;
    showGlobalDropOverlay(true);
  });
  document.addEventListener('dragover', e => {
    if (!window.__isDriveApp || !isExternalFileDragEvent(e)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });
  document.addEventListener('dragleave', e => {
    if (!window.__isDriveApp || !isExternalFileDragEvent(e)) return;
    globalDragDepth = Math.max(0, globalDragDepth - 1);
    if (globalDragDepth === 0) showGlobalDropOverlay(false);
  });
  document.addEventListener('drop', async e => {
    if (!window.__isDriveApp) return;
    const isExternal = isExternalFileDragEvent(e);
    globalDragDepth = 0;
    showGlobalDropOverlay(false);
    if (!isExternal) return;
    if (e.target && e.target.closest && e.target.closest('.upload-zone')) return;
    e.preventDefault();
    const entries = await collectDataTransferEntries(e.dataTransfer);
    if (entries.length) uploadUploadEntries(entries);
  });
}

function readAllDirectoryEntries(dirReader) {
  return new Promise((resolve, reject) => {
    const out = [];
    const readNext = () => {
      dirReader.readEntries(batch => {
        if (!batch || !batch.length) { resolve(out); return; }
        out.push(...batch);
        readNext();
      }, reject);
    };
    readNext();
  });
}

function readFileFromFileEntry(fileEntry) {
  return new Promise((resolve, reject) => fileEntry.file(resolve, reject));
}

async function traverseWebkitEntry(entry, prefix = '') {
  if (!entry) return [];
  if (entry.isFile) {
    const file = await readFileFromFileEntry(entry).catch(() => null);
    if (!file) return [];
    const relPath = prefix ? prefix + '/' + file.name : file.name;
    return [{ file, relPath }];
  }
  if (entry.isDirectory) {
    const nextPrefix = prefix ? prefix + '/' + entry.name : entry.name;
    const reader = entry.createReader();
    const children = await readAllDirectoryEntries(reader).catch(() => []);
    const nested = [];
    for (const child of children) {
      const sub = await traverseWebkitEntry(child, nextPrefix);
      nested.push(...sub);
    }
    return nested;
  }
  return [];
}

async function collectDataTransferEntries(dt) {
  if (!dt) return [];
  const items = dt.items ? Array.from(dt.items) : [];
  if (items.length && typeof items[0].webkitGetAsEntry === 'function') {
    const roots = items.map(it => it.webkitGetAsEntry()).filter(Boolean);
    if (roots.length) {
      const results = [];
      for (const entry of roots) {
        const list = await traverseWebkitEntry(entry, '');
        results.push(...list);
      }
      if (results.length) return results;
    }
  }
  return Array.from(dt.files || []).map(file => ({
    file,
    relPath: (file.webkitRelativePath || file.name || '').replace(/^\\/+/, '')
  })).filter(e => e.file && e.relPath);
}

async function handleDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  globalDragDepth = 0;
  showGlobalDropOverlay(false);
  document.querySelector('.upload-zone')?.classList.remove('drag-over');
  const entries = await collectDataTransferEntries(e.dataTransfer);
  if (entries.length) uploadUploadEntries(entries);
}
function handleDragOver(e) {
  e.preventDefault();
  e.stopPropagation();
  document.querySelector('.upload-zone')?.classList.add('drag-over');
}
function handleDragLeave() {
  document.querySelector('.upload-zone')?.classList.remove('drag-over');
}
function handleFileInput(e) {
  uploadFiles(e.target.files);
  e.target.value = '';
}
function handleFolderInput(e) {
  const files = Array.from(e.target.files || []);
  const entries = files.map(file => ({
    file,
    relPath: (file.webkitRelativePath || file.name || '').replace(/^\\/+/, '')
  })).filter(item => item.file && item.relPath);
  if (entries.length) uploadUploadEntries(entries);
  e.target.value = '';
}

const DIRECT_UPLOAD_LIMIT = 512 * 1024; // 512 KB - 小于此大小的文件直传主 R2，大于则走分布式存储
const MULTIPART_DEFAULT_CHUNK = 32 * 1024 * 1024;
const MULTIPART_MAX_CHUNK = 90 * 1024 * 1024;
const MULTIPART_MAX_PARTS = 10000;

function updateUploadUiState() {
  const modalOpen = !!document.getElementById('uploadModal')?.classList.contains('open');
  const miniBar = document.getElementById('uploadMiniBar');
  const miniText = document.getElementById('uploadMiniText');
  const miniFill = document.getElementById('uploadMiniFill');
  const cancelAllBtn = document.getElementById('uploadCancelAllBtn');

  const inFlight = activeUploadJobs.filter(j => !j.done && !j.cancelled);
  if (cancelAllBtn) cancelAllBtn.style.display = inFlight.length > 0 ? '' : 'none';

  if (inFlight.length > 0 || activeUploadCount > 0) {
    const totalBytes = activeUploadJobs.reduce((s, j) => s + Math.max(1, j.total || 0), 0);
    const loadedBytes = activeUploadJobs.reduce((s, j) => s + (j.done ? Math.max(1, j.total || 0) : Math.min(j.loaded || 0, j.total || 0)), 0);
    const pct = totalBytes > 0 ? Math.min(100, Math.round(loadedBytes / totalBytes * 100)) : 0;
    if (miniText) miniText.textContent = tr('upload.miniProgress', { active: Math.max(1, inFlight.length), pct });
    if (miniFill) miniFill.style.width = pct + '%';
    if (miniBar) miniBar.classList.toggle('open', !modalOpen);
  } else {
    if (miniBar) miniBar.classList.remove('open');
  }
}

function makeUploadCanceledError() {
  const err = new Error(tr('upload.cancelled'));
  err.isCancelled = true;
  return err;
}

async function cancelUploadJob(job) {
  if (!job || job.done || job.cancelled) return;
  job.cancelled = true;
  if (job.xhr) {
    try { job.xhr.abort(); } catch {}
  }
  if (job.multipart) {
    fetch('/api/multipart/abort', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(job.multipart)
    }).catch(() => {});
  }
  if (job.distributedSessionId) {
    fetch('/api/distributed/abort', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ sessionId: job.distributedSessionId })
    }).catch(() => {});
  }
  if (job.cancelBtn) job.cancelBtn.style.display = 'none';
  if (job.fill) {
    job.fill.classList.remove('done');
    job.fill.classList.add('error');
  }
  if (job.pctSpan) job.pctSpan.textContent = tr('upload.cancelled');
  updateUploadUiState();
}

function cancelAllUploads() {
  for (const job of activeUploadJobs) {
    if (!job.done && !job.cancelled) cancelUploadJob(job);
  }
  updateUploadUiState();
}

function uploadRenamedCandidate(baseName, takenNamesSet) {
  const dot = baseName.lastIndexOf('.');
  const stem = dot > 0 ? baseName.slice(0, dot) : baseName;
  const ext = dot > 0 ? baseName.slice(dot) : '';
  for (let i = 1; i <= 999; i++) {
    const candidate = stem + ' (' + i + ')' + ext;
    if (!takenNamesSet.has(candidate)) {
      takenNamesSet.add(candidate);
      return candidate;
    }
  }
  const fallback = stem + ' (' + Date.now() + ')' + ext;
  takenNamesSet.add(fallback);
  return fallback;
}

async function resolveUploadEntriesAndFolders(entries) {
  const policy = document.getElementById('uploadConflictPolicy')?.value || 'ask';
  const normalized = entries.map(item => {
    const cleanRel = String(item.relPath || item.file?.name || '').split('/').filter(seg => seg && seg !== '.' && seg !== '..').join('/');
    return { file: item.file, relPath: cleanRel };
  }).filter(item => item.file && item.relPath);

  if (!normalized.length) return { finalEntries: [], skippedCount: 0, folderPaths: [] };

  // Group parent directories to check existing items accurately
  const parentDirs = [...new Set(normalized.map(item => {
    const idx = item.relPath.lastIndexOf('/');
    const relParent = idx >= 0 ? item.relPath.slice(0, idx) : '';
    return currentPath ? (relParent ? currentPath + '/' + relParent : currentPath) : relParent;
  }))];

  const existingByDir = new Map();
  for (const dir of parentDirs) {
    const set = new Set();
    try {
      const res = await fetch('/api/list?path=' + encodeURIComponent(dir));
      if (res.ok) {
        const data = await res.json();
        (data.folders || []).forEach(n => set.add(n));
        (data.files || []).forEach(f => set.add(f.name));
      }
    } catch {}
    existingByDir.set(dir, set);
  }

  let effectivePolicy = policy;
  const conflicts = normalized.filter(item => {
    const idx = item.relPath.lastIndexOf('/');
    const relParent = idx >= 0 ? item.relPath.slice(0, idx) : '';
    const name = idx >= 0 ? item.relPath.slice(idx + 1) : item.relPath;
    const targetDir = currentPath ? (relParent ? currentPath + '/' + relParent : currentPath) : relParent;
    return existingByDir.get(targetDir)?.has(name);
  });

  if (conflicts.length && effectivePolicy === 'ask') {
    const sample = conflicts.slice(0, 3).map(c => c.relPath).join(', ');
    const overwrite = confirm(tr('upload.confirmOverwriteBatch', { n: conflicts.length, sample }));
    effectivePolicy = overwrite ? 'overwrite' : 'skip';
  }

  const finalEntries = [];
  let skippedCount = 0;
  const folderSet = new Set();

  for (const item of normalized) {
    const idx = item.relPath.lastIndexOf('/');
    const relParent = idx >= 0 ? item.relPath.slice(0, idx) : '';
    const origName = idx >= 0 ? item.relPath.slice(idx + 1) : item.relPath;
    const targetDir = currentPath ? (relParent ? currentPath + '/' + relParent : currentPath) : relParent;
    const taken = existingByDir.get(targetDir) || new Set();
    let finalName = origName;

    if (taken.has(origName)) {
      if (effectivePolicy === 'skip') {
        skippedCount++;
        continue;
      } else if (effectivePolicy === 'rename') {
        finalName = uploadRenamedCandidate(origName, taken);
      }
    } else {
      taken.add(origName);
    }

    if (relParent) {
      const parts = relParent.split('/').filter(Boolean);
      let cur = currentPath || '';
      for (const seg of parts) {
        cur = cur ? cur + '/' + seg : seg;
        folderSet.add(cur);
      }
    }
    const finalPath = targetDir ? targetDir + '/' + finalName : finalName;
    finalEntries.push({
      file: item.file,
      displayPath: relParent ? relParent + '/' + finalName : finalName,
      path: finalPath
    });
  }

  const folderPaths = [...folderSet].sort((a, b) => a.length - b.length);
  return { finalEntries, skippedCount, folderPaths };
}

function uploadFiles(files) {
  const selected = [...(files || [])].map(file => ({
    file,
    relPath: (file.webkitRelativePath || file.name || '').replace(/^\\/+/, '')
  })).filter(item => item.file && item.relPath);
  return uploadUploadEntries(selected);
}

function uploadUploadEntries(entries) {
  const listEntries = Array.isArray(entries) ? entries : [];
  if (!listEntries.length) return Promise.resolve();

  const batchPromise = uploadQueueChain.then(async () => {
    const { finalEntries, skippedCount, folderPaths } = await resolveUploadEntriesAndFolders(listEntries);
    if (skippedCount > 0) {
      showSnackbar(tr('upload.skippedConflicts', { n: skippedCount }));
    }
    if (!finalEntries.length) return;

    for (const folderPath of folderPaths) {
      await fetch('/api/mkdir', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ path: folderPath })
      }).catch(() => {});
    }

    const list = document.getElementById('progressList');
    if (list && activeUploadCount === 0) {
      list.innerHTML = '';
      activeUploadJobs = [];
    }

    const jobs = finalEntries.map(entry => {
      const item = document.createElement('div');
      item.className = 'progress-item';
      const nameRow = document.createElement('div');
      nameRow.className = 'progress-item-name';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = entry.displayPath;
      nameSpan.title = entry.displayPath;
      const rightBox = document.createElement('div');
      rightBox.className = 'progress-item-right';
      const pctSpan = document.createElement('span');
      pctSpan.textContent = tr('upload.queued');
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'icon-btn progress-cancel-btn';
      cancelBtn.title = tr('upload.cancelItem');
      cancelBtn.innerHTML = '<span class="material-icons-round">close</span>';
      rightBox.append(pctSpan, cancelBtn);
      nameRow.append(nameSpan, rightBox);
      const bar = document.createElement('div');
      bar.className = 'progress-bar';
      const fill = document.createElement('div');
      fill.className = 'progress-fill';
      fill.style.width = '0%';
      bar.append(fill);
      item.append(nameRow, bar);
      if (list) list.append(item);

      const job = {
        file: entry.file,
        path: entry.path,
        fill,
        pctSpan,
        cancelBtn,
        xhr: null,
        multipart: null,
        distributedSessionId: '',
        cancelled: false,
        done: false,
        loaded: 0,
        total: entry.file.size || 0
      };
      cancelBtn.addEventListener('click', () => cancelUploadJob(job));
      return job;
    });

    activeUploadJobs.push(...jobs);
    activeUploadCount += jobs.length;
    updateUploadUiState();

    const failed = [];
    let succeeded = 0;
    let cancelledCount = 0;
    for (const job of jobs) {
      if (job.cancelled) {
        cancelledCount++;
        activeUploadCount = Math.max(0, activeUploadCount - 1);
        updateUploadUiState();
        continue;
      }
      job.pctSpan.textContent = '0%';
      try {
        await uploadSingleFile(job.file, job.path, job.fill, job.pctSpan, job);
        job.done = true;
        job.loaded = job.total;
        job.cancelBtn.style.display = 'none';
        succeeded++;
      } catch (err) {
        if (err?.isCancelled || job.cancelled) {
          cancelledCount++;
        } else {
          failed.push(err);
        }
        job.cancelBtn.style.display = 'none';
      } finally {
        activeUploadCount = Math.max(0, activeUploadCount - 1);
        updateUploadUiState();
      }
    }

    if (failed.length) {
      const message = failed[0]?.message || tr('upload.failed');
      showSnackbar(tr('upload.batchFailed', { n: failed.length, msg: message }));
      if (succeeded > 0 && typeof refreshDriveView === 'function') {
        await refreshDriveView({ silent: true });
      }
      return;
    }
    if (succeeded > 0) {
      const msg = cancelledCount > 0 ? tr('upload.completedWithCancel', { ok: succeeded, cancel: cancelledCount }) : tr('upload.completed');
      showSnackbar(msg);
      if (typeof refreshDriveView === 'function') {
        await refreshDriveView({ silent: true });
      }
    } else if (cancelledCount > 0) {
      showSnackbar(tr('upload.cancelled'));
    }
  });
  uploadQueueChain = batchPromise.catch(() => {});
  return batchPromise;
}

function uploadSingleFile(file, path, fill, pctSpan, job = null) {
  if (job?.cancelled) return Promise.reject(makeUploadCanceledError());
  if (file.size <= DIRECT_UPLOAD_LIMIT) {
    return uploadDirect(file, path, fill, pctSpan, job);
  }
  return uploadDistributed(file, path, fill, pctSpan, job)
    .catch(err => {
      if (err?.isCancelled || job?.cancelled) throw err;
      console.warn('[distributed upload fallback]', err?.message || err);
      fill.classList.remove('error', 'done');
      fill.style.width = '0%';
      pctSpan.textContent = '0%';
      showSnackbar(tr('upload.distributedFallback'), '', null);
      return uploadMultipart(file, path, fill, pctSpan, job);
    });
}

function uploadErrorMessage(xhr, fallback = 'upload failed') {
  const text = xhr.responseText || '';
  if (!text) return fallback;
  try {
    const data = JSON.parse(text);
    return data.error || data.message || fallback;
  } catch {
    return text.slice(0, 200) || fallback;
  }
}

async function fetchErrorMessage(res, fallback) {
  const text = await res.text().catch(() => '');
  if (!text) return fallback;
  try {
    const data = JSON.parse(text);
    return data.error || data.message || fallback;
  } catch {
    return text.slice(0, 200) || fallback;
  }
}

function uploadDirect(file, path, fill, pctSpan, job = null) {
  return new Promise((resolve, reject) => {
    if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
    const speedOf = trackTransferSpeed();
    const xhr = new XMLHttpRequest();
    if (job) job.xhr = xhr;
    xhr.open('POST', '/api/upload?path=' + encodeURIComponent(path));
    xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        if (job) { job.loaded = e.loaded; updateUploadUiState(); }
        const pct = Math.round(e.loaded / e.total * 100);
        fill.style.width = pct + '%'; pctSpan.textContent = formatTransferStats(e.loaded, e.total, speedOf(e.loaded, e.loaded >= e.total), false);
      }
    };
    xhr.onload = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
      if (xhr.status === 200) {
        fill.style.width = '100%';
        fill.classList.add('done'); pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true); resolve();
      } else {
        fill.classList.add('error'); pctSpan.textContent = '✗'; reject(new Error(uploadErrorMessage(xhr)));
      }
    };
    xhr.onabort = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      reject(makeUploadCanceledError());
    };
    xhr.onerror = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      fill.classList.add('error'); pctSpan.textContent = '✗'; reject(new Error('upload failed'));
    };
    xhr.send(file);
  });
}

async function uploadMultipart(file, path, fill, pctSpan, job = null) {
  if (job?.cancelled) throw makeUploadCanceledError();
  const chunkSize = Math.min(MULTIPART_MAX_CHUNK, Math.max(MULTIPART_DEFAULT_CHUNK, Math.ceil(file.size / MULTIPART_MAX_PARTS)));
  const totalParts = Math.ceil(file.size / chunkSize);
  if (totalParts > MULTIPART_MAX_PARTS) {
    fill.classList.add('error'); pctSpan.textContent = tr('upload.fileTooLarge');
    throw new Error('too many multipart chunks');
  }

  let uploadId = '';
  const parts = [];
  let uploadedBytes = 0;
  const speedOf = trackTransferSpeed();

  try {
    const initRes = await fetch('/api/multipart/init', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path, contentType: file.type || '' })
    });
    if (!initRes.ok) throw new Error(await fetchErrorMessage(initRes, 'multipart init failed'));
    const initData = await initRes.json();
    uploadId = initData.uploadId;
    if (job) job.multipart = { path, uploadId };

    for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
      if (job?.cancelled) throw makeUploadCanceledError();
      const start = (partNumber - 1) * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);
      const part = await uploadMultipartPart(path, uploadId, partNumber, chunk, loaded => {
        const current = uploadedBytes + loaded;
        if (job) { job.loaded = current; updateUploadUiState(); }
        const pct = Math.min(99, Math.round(current / file.size * 100));
        fill.style.width = pct + '%';
        pctSpan.textContent = formatTransferStats(current, file.size, speedOf(current, current >= file.size), false);
      }, job);
      uploadedBytes += chunk.size;
      parts.push(part);
    }

    if (job?.cancelled) throw makeUploadCanceledError();
    const completeRes = await fetch('/api/multipart/complete', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ path, uploadId, parts })
    });
    if (!completeRes.ok) throw new Error(await fetchErrorMessage(completeRes, 'multipart complete failed'));
    if (job) job.multipart = null;
    fill.style.width = '100%';
    fill.classList.add('done');
    pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true);
  } catch (err) {
    if (uploadId) {
      fetch('/api/multipart/abort', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ path, uploadId })
      }).catch(() => {});
    }
    if (job) job.multipart = null;
    fill.classList.add('error');
    pctSpan.textContent = err?.isCancelled ? tr('upload.cancelled') : '✗';
    throw err;
  }
}

function uploadMultipartPart(path, uploadId, partNumber, chunk, onProgress, job = null) {
  return new Promise((resolve, reject) => {
    if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
    const xhr = new XMLHttpRequest();
    if (job) job.xhr = xhr;
    const url = '/api/multipart/part?path=' + encodeURIComponent(path)
      + '&uploadId=' + encodeURIComponent(uploadId)
      + '&partNumber=' + partNumber;
    xhr.open('POST', url);
    xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
      if (xhr.status !== 200) {
        reject(new Error(uploadErrorMessage(xhr, 'multipart part failed')));
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch (err) {
        reject(err);
      }
    };
    xhr.onabort = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      reject(makeUploadCanceledError());
    };
    xhr.onerror = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      reject(new Error('multipart part failed'));
    };
    xhr.send(chunk);
  });
}

async function uploadDistributed(file, path, fill, pctSpan, job = null) {
  if (job?.cancelled) throw makeUploadCanceledError();
  const chunkSize = Math.min(MULTIPART_MAX_CHUNK, Math.max(MULTIPART_DEFAULT_CHUNK, Math.ceil(file.size / MULTIPART_MAX_PARTS)));
  const totalParts = Math.ceil(file.size / chunkSize);
  if (totalParts > MULTIPART_MAX_PARTS) throw new Error('too many distributed chunks');

  const initRes = await fetch('/api/distributed/init', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      path,
      size: file.size,
      contentType: file.type || '',
      chunkSize,
      parts: totalParts
    })
  });
  if (!initRes.ok) {
    const errMsg = await fetchErrorMessage(initRes, tr('upload.distributedUnavailable'));
    throw new Error(errMsg + (initRes.status === 409 ? tr('upload.fileTooSmallSuffix') : ''));
  }
  const session = await initRes.json();
  const sessionId = session.sessionId;
  if (job) job.distributedSessionId = sessionId;
  const speedOf = trackTransferSpeed();

  if (session.distribution && session.distribution.length > 0) {
    const totalBytes = session.distribution.reduce((s, d) => s + d.bytes, 0);
    console.log('[distributed] (' + formatSize(totalBytes) + '):',
      session.distribution.map(d => d.nodeName + ': ' + d.parts + tr('upload.partsLog') + ', ' + formatSize(d.bytes)).join(' | '));
  }

  let uploadedBytes = 0;
  try {
    for (let index = 0; index < totalParts; index++) {
      if (job?.cancelled) throw makeUploadCanceledError();
      const partInfo = session.parts[index];
      const start = index * chunkSize;
      const end = Math.min(file.size, start + chunkSize);
      const chunk = file.slice(start, end);
      await uploadDistributedPart(partInfo, chunk, loaded => {
        const current = uploadedBytes + loaded;
        if (job) { job.loaded = current; updateUploadUiState(); }
        const pct = Math.min(99, Math.round(current / file.size * 100));
        fill.style.width = pct + '%';
        pctSpan.textContent = formatTransferStats(current, file.size, speedOf(current, current >= file.size), false);
      }, job);
      uploadedBytes += chunk.size;
    }

    if (job?.cancelled) throw makeUploadCanceledError();
    const completeRes = await fetch('/api/distributed/complete', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ sessionId })
    });
    if (!completeRes.ok) throw new Error(await fetchErrorMessage(completeRes, 'distributed complete failed'));
    if (job) job.distributedSessionId = '';
    fill.style.width = '100%';
    fill.classList.add('done');
    pctSpan.textContent = formatTransferStats(file.size, file.size, 0, true);
  } catch (err) {
    if (sessionId) {
      await fetch('/api/distributed/abort', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ sessionId })
      }).catch(() => {});
    }
    if (job) job.distributedSessionId = '';
    throw err;
  }
}

function uploadDistributedPart(partInfo, chunk, onProgress, job = null) {
  return new Promise((resolve, reject) => {
    if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
    const xhr = new XMLHttpRequest();
    if (job) job.xhr = xhr;
    xhr.open('PUT', partInfo.uploadUrl);
    if (String(partInfo.uploadUrl || '').startsWith('/')) xhr.setRequestHeader('X-R2Drive-CSRF', 'same-origin');
    if (partInfo.token) xhr.setRequestHeader('Authorization', 'Bearer ' + partInfo.token);
    xhr.upload.onprogress = e => {
      if (e.lengthComputable) onProgress(e.loaded);
    };
    xhr.onload = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      if (job?.cancelled) { reject(makeUploadCanceledError()); return; }
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(tr('upload.partFailed', { n: partInfo.partNumber || '?', status: xhr.status, detail: (xhr.responseText || '').slice(0, 120) })));
    };
    xhr.onabort = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      reject(makeUploadCanceledError());
    };
    xhr.onerror = () => {
      if (job && job.xhr === xhr) job.xhr = null;
      reject(new Error(tr('upload.partNetworkError', { n: partInfo.partNumber || '?', url: partInfo.uploadUrl })));
    };
    xhr.send(chunk);
  });
}

let editingStorageNodeId = '';
let cachedStorageNodes = [];

function openStorageNodes() {
  document.getElementById('storageNodesModal')?.classList.add('open');
  backToNodeList();
  resetStorageNodeForm();
  loadStorageNodes();
}
function closeStorageNodes() {
  document.getElementById('storageNodesModal')?.classList.remove('open');
  // Reset R2 file viewer state
  backToNodeList();
  resetStorageNodeForm();
}
function resetStorageNodeForm() {
  editingStorageNodeId = '';
  const nameEl = document.getElementById('nodeNameInput');
  const urlEl = document.getElementById('nodeUrlInput');
  const tokenEl = document.getElementById('nodeTokenInput');
  const weightEl = document.getElementById('nodeWeightInput');
  const enabledEl = document.getElementById('nodeEnabledInput');
  const tokenHint = document.getElementById('nodeTokenHint');
  const cancelBtn = document.getElementById('cancelNodeEditBtn');
  const saveBtnText = document.getElementById('saveNodeBtnText');
  if (nameEl) nameEl.value = '';
  if (urlEl) urlEl.value = '';
  if (tokenEl) tokenEl.value = '';
  if (weightEl) weightEl.value = '1';
  if (enabledEl) enabledEl.checked = true;
  if (tokenHint) tokenHint.style.display = 'none';
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (saveBtnText) saveBtnText.textContent = tr('nodes.addNodeBtn');
}
function editStorageNode(id) {
  const node = cachedStorageNodes.find(item => item.id === id);
  if (!node || node.id === 'main') return;
  editingStorageNodeId = node.id;
  const nameEl = document.getElementById('nodeNameInput');
  const urlEl = document.getElementById('nodeUrlInput');
  const tokenEl = document.getElementById('nodeTokenInput');
  const weightEl = document.getElementById('nodeWeightInput');
  const enabledEl = document.getElementById('nodeEnabledInput');
  const tokenHint = document.getElementById('nodeTokenHint');
  const cancelBtn = document.getElementById('cancelNodeEditBtn');
  const saveBtnText = document.getElementById('saveNodeBtnText');
  if (nameEl) nameEl.value = node.name || '';
  if (urlEl) urlEl.value = node.url || '';
  if (tokenEl) tokenEl.value = '';
  if (weightEl) weightEl.value = String(node.weight || 1);
  if (enabledEl) enabledEl.checked = node.enabled !== false;
  if (tokenHint) tokenHint.style.display = '';
  if (cancelBtn) cancelBtn.style.display = '';
  if (saveBtnText) saveBtnText.textContent = tr('common.save');
  nameEl?.focus();
}
async function loadStorageNodes() {
  const list = document.getElementById('storageNodeList');
  if (!list) return;
  list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">' + escapeHtml(tr('common.loading')) + '</div></div></div>';
  try {
    const res = await fetch('/api/storage-nodes');
    let data;
    try {
      data = await res.json();
    } catch {
      if (list) list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">' + escapeHtml(tr('nodes.invalidResponse')) + '</div></div></div>';
      return;
    }
    if (!res.ok) {
      throw new Error(data?.error || 'HTTP ' + res.status);
    }
    const externalNodes = Array.isArray(data?.nodes) ? data.nodes : [];
    const allNodes = [
      { id: 'main', name: tr('common.mainAccount'), url: tr('common.localBucket'), enabled: true },
      ...externalNodes
    ];
    renderStorageNodes(allNodes);
  } catch (err) {
    console.warn('loadStorageNodes failed:', err?.message || err);
    if (list) list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">' + escapeHtml(tr('nodes.loadFailedPrefix', { msg: (err?.message || tr('nodes.networkError')).slice(0, 40) })) + '</div></div></div>';
  }
}
function renderStorageNodes(nodes) {
  cachedStorageNodes = Array.isArray(nodes) ? nodes : [];
  const list = document.getElementById('storageNodeList');
  if (!list) return;
  if (!nodes.length) {
    list.innerHTML = '<div class="node-row"><div class="node-row-main"><div class="node-row-sub">' + escapeHtml(tr('nodes.emptyNodes')) + '</div></div></div>';
    return;
  }
  list.innerHTML = '';
  nodes.forEach(node => {
    const isMain = node.id === 'main';
    const displayName = isMain ? tr('common.mainAccount') : (node.name || node.id || '');
    const row = document.createElement('div');
    row.className = 'node-row';
    const main = document.createElement('div');
    main.className = 'node-row-main';
    const title = document.createElement('div');
    title.className = 'node-row-title';
    title.textContent = displayName;
    const sub = document.createElement('div');
    sub.className = 'node-row-sub';
    sub.textContent = isMain
      ? tr('common.localBucket')
      : ((node.url || '') + ' \u00B7 ' + (node.enabled !== false ? tr('nodes.enabled') : tr('nodes.disabled')) + ' \u00B7 ' + tr('nodes.weightPrefix', { w: node.weight || 1 }));
    main.append(title, sub);

    const viewBtn = document.createElement('button');
    viewBtn.className = 'icon-btn';
    viewBtn.title = tr('nodes.viewR2Files');
    viewBtn.innerHTML = '<span class="material-icons-round">folder_open</span>';
    viewBtn.addEventListener('click', function() {
      viewNodeR2Files(node.id, displayName);
    });

    row.append(main, viewBtn);

    if (!isMain) {
      const editBtn = document.createElement('button');
      editBtn.className = 'icon-btn';
      editBtn.title = tr('nodes.editBtn');
      editBtn.innerHTML = '<span class="material-icons-round">edit</span>';
      editBtn.addEventListener('click', function() {
        editStorageNode(node.id);
      });

      const testBtn = document.createElement('button');
      testBtn.className = 'icon-btn';
      testBtn.title = tr('nodes.test');
      testBtn.innerHTML = '<span class="material-icons-round">network_check</span>';
      testBtn.addEventListener('click', function() {
        testStorageNode(node.id);
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'icon-btn';
      delBtn.title = tr('common.delete');
      delBtn.innerHTML = '<span class="material-icons-round">delete_outline</span>';
      delBtn.addEventListener('click', function() {
        deleteStorageNode(node.id);
      });

      row.append(editBtn, testBtn, delBtn);
    }

    list.appendChild(row);
  });
  if (!nodes.some(node => node.id !== 'main')) {
    const emptyRow = document.createElement('div');
    emptyRow.className = 'node-row';
    const main = document.createElement('div');
    main.className = 'node-row-main';
    const sub = document.createElement('div');
    sub.className = 'node-row-sub';
    sub.textContent = tr('nodes.emptyNodes');
    main.append(sub);
    emptyRow.append(main);
    list.appendChild(emptyRow);
  }
}
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
async function saveStorageNode() {
  const name = document.getElementById('nodeNameInput')?.value?.trim();
  const url = document.getElementById('nodeUrlInput')?.value?.trim();
  const token = document.getElementById('nodeTokenInput')?.value?.trim();
  const weight = Math.max(1, parseInt(document.getElementById('nodeWeightInput')?.value || '1', 10) || 1);
  const enabled = document.getElementById('nodeEnabledInput')?.checked !== false;
  if (!name || !url || (!editingStorageNodeId && !token)) { showSnackbar(tr('nodes.missingFields')); return; }
  const payload = { name, url, weight, enabled };
  if (editingStorageNodeId) payload.id = editingStorageNodeId;
  if (token) payload.token = token;
  try {
    const res = await fetch('/api/storage-nodes', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      showSnackbar(await fetchErrorMessage(res, tr('nodes.saveFailed')));
      return;
    }
    resetStorageNodeForm();
    showSnackbar(tr('nodes.saved'));
    loadStorageNodes();
  } catch (err) {
    showSnackbar(err?.message || tr('nodes.saveFailed'));
  }
}
async function deleteStorageNode(id) {
  if (!confirm(tr('nodes.confirmDelete'))) return;
  try {
    const res = await fetch('/api/storage-nodes?id=' + encodeURIComponent(id), { method: 'DELETE', headers: CSRF_HEADER });
    if (!res.ok) {
      showSnackbar(await fetchErrorMessage(res, tr('nodes.deleteFailed')));
      return;
    }
    showSnackbar(tr('nodes.deleted'));
    loadStorageNodes();
  } catch (err) {
    showSnackbar(err?.message || tr('nodes.deleteFailed'));
  }
}
async function testStorageNode(id) {
  try {
    const res = await fetch('/api/storage-nodes/test?id=' + encodeURIComponent(id), { method: 'POST', headers: CSRF_HEADER });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      showSnackbar(tr('nodes.testOk', { used: formatSize(data.used || 0), total: formatSize(data.total || STORAGE_TOTAL) }));
    } else if (data.ping && data.storage === false) {
      showSnackbar(tr('nodes.testNoStorage'));
    } else {
      showSnackbar(tr('nodes.testFail'));
    }
  } catch (err) {
    showSnackbar(tr('nodes.testFail'));
  }
}

// ── R2 File Viewer ──
let r2fileViewNodeId = '';
let r2fileViewNodeName = '';
let r2fileCursor = null;
let r2fileTruncated = false;
let r2fileAllObjects = [];
let r2fileReqSeq = 0;

function viewNodeR2Files(nodeId, nodeName) {
  r2fileReqSeq++;
  r2fileViewNodeId = nodeId;
  r2fileViewNodeName = nodeName;
  r2fileCursor = null;
  r2fileTruncated = false;
  r2fileAllObjects = [];

  // Show R2 file view, hide node list and form
  const nodeList = document.getElementById('storageNodeList');
  const nodeForm = document.querySelector('.node-form-grid');
  const r2fileView = document.getElementById('r2fileView');
  const r2fileTitle = document.getElementById('r2fileTitle');

  if (nodeList) nodeList.style.display = 'none';
  if (nodeForm) nodeForm.style.display = 'none';
  if (r2fileView) r2fileView.classList.add('open');
  if (r2fileTitle) r2fileTitle.textContent = tr('nodes.r2TitlePrefix') + nodeName;

  document.getElementById('r2fileList').innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center">' + escapeHtml(tr('common.loading')) + '</div>';
  document.getElementById('r2fileStats').textContent = '';
  document.getElementById('r2fileLoadMore').style.display = 'none';

  loadNodeR2Files();
}

function backToNodeList() {
  r2fileReqSeq++;
  const nodeList = document.getElementById('storageNodeList');
  const nodeForm = document.querySelector('.node-form-grid');
  const r2fileView = document.getElementById('r2fileView');

  if (nodeList) nodeList.style.display = '';
  if (nodeForm) nodeForm.style.display = '';
  if (r2fileView) r2fileView.classList.remove('open');

  r2fileViewNodeId = '';
  r2fileViewNodeName = '';
  r2fileCursor = null;
  r2fileAllObjects = [];
}

async function loadNodeR2Files() {
  const list = document.getElementById('r2fileList');
  const stats = document.getElementById('r2fileStats');
  const loadMore = document.getElementById('r2fileLoadMore');
  const loadBtn = document.getElementById('r2fileLoadBtn');
  if (!list) return;

  const reqSeq = ++r2fileReqSeq;
  const reqNodeId = r2fileViewNodeId;
  const isLoadMore = Boolean(r2fileCursor);

  if (!isLoadMore) {
    list.innerHTML = '<div style="padding:16px;color:var(--on-surface-variant);text-align:center"><span class="material-icons-round" style="animation:spin 1s linear infinite;display:block;margin:0 auto 8px">sync</span>' + escapeHtml(tr('common.loading')) + '</div>';
  } else {
    if (loadBtn) { loadBtn.disabled = true; loadBtn.textContent = tr('common.loading'); }
  }

  try {
    const params = new URLSearchParams();
    params.set('id', reqNodeId);
    params.set('limit', '100');
    if (r2fileCursor) params.set('cursor', r2fileCursor);
    const res = await fetch('/api/storage-nodes/r2-files?' + params.toString());
    const data = await res.json().catch(() => ({}));
    if (reqSeq !== r2fileReqSeq || reqNodeId !== r2fileViewNodeId) return;
    if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);

    const objects = Array.isArray(data.objects) ? data.objects : [];
    r2fileTruncated = !!data.truncated;
    r2fileCursor = data.cursor || null;

    if (!r2fileAllObjects.length) {
      r2fileAllObjects = objects;
    } else {
      r2fileAllObjects = r2fileAllObjects.concat(objects);
    }

    const totalSize = r2fileAllObjects.reduce((sum, o) => sum + (o.size || 0), 0);
    if (stats) {
      stats.textContent = tr('nodes.r2Stats', { count: r2fileAllObjects.length, size: formatSize(totalSize) }) +
        (r2fileTruncated ? tr('nodes.r2More') : '');
    }

    renderNodeR2Files(r2fileAllObjects);

    if (loadMore) {
      loadMore.style.display = r2fileTruncated ? '' : 'none';
    }
  } catch (err) {
    if (reqSeq !== r2fileReqSeq || reqNodeId !== r2fileViewNodeId) return;
    const errMsg = tr('nodes.loadFailedPrefix', { msg: err.message || tr('common.unknownError') });
    if (isLoadMore && r2fileAllObjects.length > 0) {
      showSnackbar(errMsg);
    } else if (list) {
      list.innerHTML = '<div style="padding:16px;color:var(--error);text-align:center">' + escapeHtml(errMsg) + '</div>';
    }
  } finally {
    if (reqSeq === r2fileReqSeq && loadBtn) {
      loadBtn.disabled = false;
      loadBtn.textContent = tr('nodes.loadMore');
    }
  }
}

function renderNodeR2Files(objects) {
  const list = document.getElementById('r2fileList');
  if (!list) return;

  if (!objects.length) {
    list.innerHTML = '<div style="padding:24px;color:var(--on-surface-variant);text-align:center">' + escapeHtml(tr('nodes.r2Empty')) + '</div>';
    return;
  }

  list.innerHTML = objects.map(function(o) {
    return '<div class="r2file-row">' +
      '<span class="r2file-key" title="' + escapeHtml(o.key) + '">' + escapeHtml(o.key) + '</span>' +
      '<span class="r2file-size">' + formatSize(o.size) + '</span>' +
      '</div>';
  }).join('');
}

function toggleSidebar(forceOpen) {
  const sidebar = document.getElementById('driveSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const btn = document.getElementById('mobileMenuBtn');
  if (!sidebar) return;
  const next = typeof forceOpen === 'boolean' ? forceOpen : !sidebar.classList.contains('mobile-open');
  sidebar.classList.toggle('mobile-open', next);
  if (backdrop) backdrop.classList.toggle('open', next);
  if (btn) btn.setAttribute('aria-expanded', next ? 'true' : 'false');
}

let createFolderPending = false;
async function createFolder() {
  if (createFolderPending) return;
  const name = document.getElementById('folderNameInput')?.value?.trim();
  if (!name) return;
  if (name.includes('/') || name.includes('\\\\')) {
    showSnackbar(tr('clipboard.renameInvalidSlash'));
    return;
  }
  if (name === '.' || name === '..') {
    showSnackbar(tr('clipboard.renameInvalidDot'));
    return;
  }
  const path = currentPath ? currentPath + '/' + name : name;
  createFolderPending = true;
  try {
    const res = await fetch('/api/mkdir', { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ path }) });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, tr('folderModal.createFailed')));
    closeNewFolder();
    const nameInput = document.getElementById('folderNameInput');
    if (nameInput) nameInput.value = '';
    showSnackbar(tr('folderModal.created'));
    if (typeof refreshDriveView === 'function') await refreshDriveView({ silent: true });
    else location.reload();
  } catch (err) {
    showSnackbar(err?.message || tr('folderModal.createFailed'));
  } finally {
    createFolderPending = false;
  }
}

// ── Sort & Filter ──
function updateSortIndicators() {
  const select = document.getElementById('gridSortSelect');
  if (select && ['name', 'size', 'date'].includes(sortBy)) select.value = sortBy;
  const dirIcon = document.querySelector('#sortDirBtn .material-icons-round');
  if (dirIcon) dirIcon.textContent = sortDir === 1 ? 'arrow_upward' : 'arrow_downward';
  document.querySelectorAll('.sort-th').forEach(th => {
    const col = th.dataset.sort;
    const isActive = col === sortBy;
    th.classList.toggle('active-sort', isActive);
    const arrow = th.querySelector('.sort-arrow');
    if (arrow) arrow.textContent = isActive ? (sortDir === 1 ? 'arrow_upward' : 'arrow_downward') : 'unfold_more';
  });
}

function applySortToDom() {
  const locale = APP_LANG === 'zh-CN' ? 'zh-CN' : 'zh-TW';
  const compareItems = (a, b) => {
    const aFolder = a.dataset.kind === 'folder';
    const bFolder = b.dataset.kind === 'folder';
    if (aFolder !== bFolder) return aFolder ? -1 : 1;
    const aVal = a.dataset[sortBy] || '';
    const bVal = b.dataset[sortBy] || '';
    if (sortBy === 'size') return ((parseInt(aVal, 10) || 0) - (parseInt(bVal, 10) || 0)) * sortDir;
    return aVal.localeCompare(bVal, locale) * sortDir;
  };
  const tbody = document.querySelector('.file-list tbody');
  if (tbody) {
    const rows = [...tbody.querySelectorAll('tr')];
    rows.sort(compareItems);
    rows.forEach(r => tbody.append(r));
  }
  const grid = document.getElementById('fileGrid');
  if (grid) {
    const cards = [...grid.querySelectorAll('.file-card')];
    cards.sort(compareItems);
    cards.forEach(c => grid.append(c));
  }
  updateSortIndicators();
}

function persistSortPrefs() {
  try {
    localStorage.setItem('r2drive_sortBy', sortBy);
    localStorage.setItem('r2drive_sortDir', String(sortDir));
  } catch {}
}

function sortTable(by) {
  if (sortBy === by) sortDir *= -1;
  else { sortBy = by; sortDir = 1; }
  persistSortPrefs();
  applySortToDom();
}

function changeSortColumn(by) {
  if (!['name', 'size', 'date'].includes(by)) return;
  sortBy = by;
  sortDir = 1;
  persistSortPrefs();
  applySortToDom();
}

function toggleSortDirection() {
  sortDir *= -1;
  persistSortPrefs();
  applySortToDom();
}

function applySavedSort() {
  try {
    const savedBy = localStorage.getItem('r2drive_sortBy');
    const savedDir = localStorage.getItem('r2drive_sortDir');
    if (['name', 'size', 'date'].includes(savedBy)) sortBy = savedBy;
    if (savedDir === '-1' || savedDir === '1') sortDir = parseInt(savedDir, 10);
  } catch {}
  if (document.getElementById('fileGrid') || document.querySelector('.file-list tbody')) {
    applySortToDom();
  } else {
    updateSortIndicators();
  }
}

function filterCurrentView() {
  const input = document.getElementById('dirSearchInput');
  const select = document.getElementById('typeFilterSelect');
  const q = String(input?.value || '').trim().toLowerCase();
  const type = String(select?.value || 'all').toLowerCase();

  let totalCount = 0;
  let visibleCount = 0;
  const matchElement = (el) => {
    const name = String(el.dataset.name || '').toLowerCase();
    const kind = el.dataset.kind || '';
    const cat = el.dataset.category || (kind === 'folder' ? 'folder' : 'other');
    const textOk = !q || name.includes(q);
    const typeOk = type === 'all' || (type === 'folder' ? kind === 'folder' : (kind === 'file' && cat === type));
    return textOk && typeOk;
  };

  document.querySelectorAll('#fileGrid .file-card').forEach(card => {
    totalCount++;
    const show = matchElement(card);
    card.classList.toggle('filter-hidden', !show);
    if (show) visibleCount++;
  });
  document.querySelectorAll('#fileList tbody tr').forEach(row => {
    const show = matchElement(row);
    row.classList.toggle('filter-hidden', !show);
  });

  const emptyEl = document.getElementById('filterEmptyState');
  const grid = document.getElementById('fileGrid');
  const list = document.getElementById('fileList');
  const hasMatches = visibleCount > 0 || totalCount === 0;
  if (emptyEl) emptyEl.style.display = hasMatches ? 'none' : '';
  if (grid) grid.style.display = hasMatches && viewMode === 'grid' ? 'grid' : 'none';
  if (list) list.style.display = hasMatches && viewMode === 'list' ? 'block' : 'none';
  observeMediaThumbnails();
}

function clearCurrentFilter() {
  const input = document.getElementById('dirSearchInput');
  const select = document.getElementById('typeFilterSelect');
  if (input) input.value = '';
  if (select) select.value = 'all';
  filterCurrentView();
}

// ── UI Settings / Custom Background ──
function applyUiTheme(theme) {
  const value = theme === 'hollow' ? 'hollow' : 'default';
  document.body.classList.toggle('theme-hollow', value === 'hollow');
  localStorage.setItem('uiTheme', value);
  const select = document.getElementById('uiThemeSelect');
  if (select) select.value = value;
}
function openSettings() {
  const langSelect = document.getElementById('uiLangSelect');
  if (langSelect) langSelect.value = APP_LANG;
  document.getElementById('settingsModal')?.classList.add('open');
  refreshBgPreview();
}
function closeSettings() { document.getElementById('settingsModal')?.classList.remove('open'); }
async function saveUiTheme(theme) {
  applyUiTheme(theme);
  try {
    const res = await fetch('/api/ui-settings', { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify({ theme: theme === 'hollow' ? 'hollow' : 'default' }) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    showSnackbar(tr('settings.themeChanged'));
  } catch (_) { showSnackbar(tr('settings.themeSavedLocalOnly')); }
}
function applyDriveBackgroundUrl(url) {
  if (window.__driveBgObjectUrl && window.__driveBgObjectUrl !== url) { URL.revokeObjectURL(window.__driveBgObjectUrl); window.__driveBgObjectUrl = ''; }
  if (!url) {
    document.body.classList.remove('has-custom-bg');
    document.documentElement.style.removeProperty('--drive-bg-image');
    return;
  }
  document.documentElement.style.setProperty('--drive-bg-image', 'url(' + JSON.stringify(url) + ')');
  document.body.classList.add('has-custom-bg');
}
async function clearCachedDriveBackground() {
  localStorage.removeItem('driveBgCacheUrl');
  if ('caches' in window) await caches.delete('r2drive-ui-bg').catch(() => {});
}
async function applyCachedDriveBackground(url) {
  if (!url) { await clearCachedDriveBackground(); applyDriveBackgroundUrl(''); return; }
  const cacheName = 'r2drive-ui-bg';
  const cachedUrl = localStorage.getItem('driveBgCacheUrl');
  try {
    if ('caches' in window) {
      const cache = await caches.open(cacheName);
      let res = cachedUrl === url ? await cache.match(url) : null;
      if (!res) {
        await cache.delete(cachedUrl || url).catch(() => {});
        res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error('background fetch failed');
        await cache.put(url, res.clone());
        localStorage.setItem('driveBgCacheUrl', url);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      applyDriveBackgroundUrl(objectUrl);
      window.__driveBgObjectUrl = objectUrl;
      return;
    }
  } catch (_) {}
  localStorage.setItem('driveBgCacheUrl', url);
  applyDriveBackgroundUrl(url);
}
function refreshBgPreview() {
  const preview = document.getElementById('bgPreview');
  if (!preview) return;
  let src = getComputedStyle(document.documentElement).getPropertyValue('--drive-bg-image').trim();
  if (src.toLowerCase().startsWith('url(') && src.endsWith(')')) src = src.slice(4, -1).trim().replace(/^['"]|['"]$/g, '');
  else src = '';
  if (src && document.body.classList.contains('has-custom-bg')) {
    preview.classList.remove('empty'); preview.style.backgroundImage = 'url(' + JSON.stringify(src) + ')'; preview.textContent = '';
  } else {
    preview.classList.add('empty'); preview.style.backgroundImage = ''; preview.textContent = tr('settings.noBg');
  }
}
async function loadUiSettings() {
  applyUiTheme(localStorage.getItem('uiTheme') || 'default');
  const langSelect = document.getElementById('uiLangSelect');
  if (langSelect) langSelect.value = APP_LANG;
  try {
    const res = await fetch('/api/ui-settings');
    if (!res.ok) return;
    const data = await res.json();
    if (data.theme) applyUiTheme(data.theme);
    if (data.driveBackgroundUrl) await applyCachedDriveBackground(data.driveBackgroundUrl + (data.driveBackgroundUrl.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(data.updatedAt || '1'));
    else await applyCachedDriveBackground('');
  } catch (_) {}
}
async function handleBgFileInput(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const bgMime = String(file.type || '').toLowerCase();
  if ((bgMime && !['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(bgMime)) || /\\.svg$/i.test(file.name || '')) {
    showSnackbar(tr('settings.chooseImgFile'));
    return;
  }
  if (file.size > 8 * 1024 * 1024) { showSnackbar(tr('settings.imgTooLarge')); return; }
  showSnackbar(tr('settings.uploadingBg'));
  try {
    const res = await fetch('/api/ui-background', { method: 'PUT', headers: Object.assign({ 'Content-Type': file.type || 'image/jpeg' }, CSRF_HEADER), body: file });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, tr('settings.bgUploadFailed')));
    const data = await res.json().catch(() => ({}));
    await clearCachedDriveBackground();
    const url = data.url || '/api/ui-background';
    await applyCachedDriveBackground(url + (url.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(data.updatedAt || Date.now()));
    refreshBgPreview();
    showSnackbar(tr('settings.bgUpdated'));
  } catch (err) { showSnackbar(tr('settings.setBgFailed', { msg: err.message || tr('common.unknownError') })); }
}
async function clearDriveBackground() {
  if (!confirm(tr('settings.confirmClearBg'))) return;
  try {
    const res = await fetch('/api/ui-background', { method: 'DELETE', headers: CSRF_HEADER });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, tr('settings.clearBgFailed')));
    await clearCachedDriveBackground(); applyDriveBackgroundUrl(''); refreshBgPreview(); showSnackbar(tr('settings.restoredDefaultBg'));
  } catch (err) { showSnackbar(tr('settings.clearBgFailedPrefix', { msg: err.message || tr('common.unknownError') })); }
}

// ── Logout ──
async function logout() {
  try {
    const res = await fetch('/api/logout', { method: 'POST', headers: CSRF_HEADER });
    if (!res.ok) throw new Error(await fetchErrorMessage(res, tr('common.requestFailed', { status: res.status })));
    location.href = '/login';
  } catch (err) {
    showSnackbar(err?.message || tr('common.unknownError'));
  }
}

// ── Version Check ──
const CURRENT_VERSION = '1.2.1';
const CURRENT_VERSION_CODE = 121;
const VERSION_CHECK_URL = 'https://raw.githubusercontent.com/marker1111014/R2-Cloud-Drive/refs/heads/main/version.json';
const VERSION_CHECK_INTERVAL = 30 * 60 * 1000; // 30 minutes between auto checks

async function checkVersionUpdate(force = false) {
  const badge = document.getElementById('versionBadge');
  const tooltipBody = document.getElementById('versionTooltipBody');
  if (!badge || !tooltipBody) return;

  // Skip check if we already checked recently (unless forced)
  const lastCheck = sessionStorage.getItem('r2versionLastCheck');
  if (!force && lastCheck && Date.now() - parseInt(lastCheck) < VERSION_CHECK_INTERVAL) {
    const cached = sessionStorage.getItem('r2versionCached');
    if (cached) {
      try { applyVersionResult(JSON.parse(cached), parseInt(lastCheck)); } catch {/* ignore */}
      return;
    }
  }

  if (tooltipBody) tooltipBody.textContent = tr('version.checkingFull');

  try {
    const res = await fetch(VERSION_CHECK_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const now = Date.now();
    sessionStorage.setItem('r2versionLastCheck', String(now));
    sessionStorage.setItem('r2versionCached', JSON.stringify(data));
    applyVersionResult(data, now);
  } catch (err) {
    console.warn('[versionCheck] fetch failed:', err.message || err);
    if (tooltipBody) tooltipBody.textContent = tr('version.fetchFailed');
  }
}

function applyVersionResult(data, checkedAt) {
  const badge = document.getElementById('versionBadge');
  const tooltipBody = document.getElementById('versionTooltipBody');
  const tooltipLink = document.getElementById('versionTooltipLink');

  const latestVersion = data.version || '?';
  const latestCode = Number(data.versionCode || 0);
  const releaseDate = data.releaseDate || '';
  const releaseNotes = data.releaseNotes || tr('version.noReleaseNotes');
  const rawDownloadUrl = typeof data.downloadUrl === 'string' ? data.downloadUrl.trim() : '';
  const fallbackDownloadUrl = 'https://github.com/marker1111014/R2-Cloud-Drive';
  const downloadUrl = /^https:\\/\\//i.test(rawDownloadUrl) ? rawDownloadUrl : fallbackDownloadUrl;

  const agoMin = checkedAt ? Math.max(0, Math.floor((Date.now() - checkedAt) / 60000)) : 0;
  const agoStr = agoMin < 1 ? tr('version.justNow') : tr('version.minutesAgo', { n: agoMin });

  if (latestCode > CURRENT_VERSION_CODE) {
    if (badge) badge.classList.add('show');
    if (tooltipBody) {
      tooltipBody.innerHTML =
        '<span style="color:var(--error);font-weight:600">' + escapeHtml(tr('version.foundNew', { version: latestVersion })) + '</span><br>' +
        escapeHtml(tr('version.currentVersion', { version: CURRENT_VERSION })) + '<br>' +
        escapeHtml(tr('version.releaseDate', { date: releaseDate || tr('version.unknown') })) + '<br>' +
        '<span style="display:block;margin-top:6px;padding-top:6px;border-top:1px solid var(--outline)">' + escapeHtml(releaseNotes) + '</span>' +
        '<span style="display:block;margin-top:8px;font-size:11px;color:var(--on-surface-variant)">' + escapeHtml(tr('version.lastCheck', { ago: agoStr })) + '</span>';
    }
    if (tooltipLink) {
      tooltipLink.href = downloadUrl;
      tooltipLink.textContent = tr('version.goDownload');
    }
  } else {
    if (badge) badge.classList.remove('show');
    if (tooltipBody) {
      tooltipBody.innerHTML =
        '<span style="color:var(--success);font-weight:600">' + escapeHtml(tr('version.upToDate')) + '</span><br>' +
        escapeHtml(tr('version.currentVersion', { version: CURRENT_VERSION })) + '<br>' +
        escapeHtml(tr('version.remoteVersion', { version: latestVersion })) +
        '<span style="display:block;margin-top:6px;font-size:11px;color:var(--on-surface-variant)">' + escapeHtml(tr('version.lastCheck', { ago: agoStr })) + '</span>';
    }
    if (tooltipLink) {
      tooltipLink.href = downloadUrl;
      tooltipLink.textContent = tr('version.viewGithub');
    }
  }
}

function handleGlobalBeforeUnload(e) {
  if (activeUploadCount > 0 || (typeof isCodeEditorDirty === 'function' && isCodeEditorDirty())) {
    e.preventDefault();
    e.returnValue = '';
    return '';
  }
}

function closeTopOpenModal() {
  const ctxMenu = document.getElementById('contextMenu');
  if (ctxMenu && ctxMenu.classList.contains('open')) {
    ctxMenu.classList.remove('open');
    return true;
  }
  const preview = document.getElementById('previewOverlay');
  if (preview && preview.classList.contains('open')) {
    closePreview();
    return true;
  }
  const stack = [
    ['infoModal', closeInfoModal],
    ['specialListModal', closeSpecialListModal],
    ['batchRenameModal', closeBatchRenameModal],
    ['newFileModal', closeNewFileModal],
    ['searchModal', closeGlobalSearch],
    ['trashModal', closeTrashModal],
    ['moveModal', closeMoveModal],
    ['renameModal', closeRenameModal],
    ['newFolderModal', closeNewFolder],
    ['shareModal', closeShareModal],
    ['storageNodesModal', closeStorageNodes],
    ['orphanModal', closeOrphanCleanup],
    ['settingsModal', closeSettings],
    ['uploadModal', closeUpload]
  ];
  for (const [id, fn] of stack) {
    const el = document.getElementById(id);
    if (el && el.classList.contains('open')) {
      fn();
      return true;
    }
  }
  return false;
}

// ── Init ──
document.addEventListener('DOMContentLoaded', () => {
  setView(viewMode);
  currentPath = new URLSearchParams(location.search).get('path') || '';
  initDarkMode();
  loadUiSettings();
  applySavedSort();
  observeMediaThumbnails();
  document.getElementById('driveSidebar')?.addEventListener('click', (e) => {
    if (e.target.closest('.sidebar-item') && window.innerWidth <= 768) toggleSidebar(false);
  });
  if (window.__isDriveApp) {
    checkClipboardFromStore();
    updateStorageInfo();
    updateActionBar();
    initGlobalDropListeners();
    if (typeof window.addEventListener === 'function') window.addEventListener('beforeunload', handleGlobalBeforeUnload);
    checkVersionUpdate();
    // Click version info to force re-check
    document.getElementById('versionInfo')?.addEventListener('click', (e) => {
      e.stopPropagation();
      checkVersionUpdate(true);
    });
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!closeTopOpenModal()) {
      const sb = document.getElementById('driveSidebar');
      if (sb && sb.classList.contains('open')) toggleSidebar(false);
      else { toggleSidebar(false); clearSelection(); }
    }
    return;
  }
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
  const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
  const previewOpen = document.getElementById('previewOverlay')?.classList.contains('open');
  if (previewOpen && !inInput) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); navigatePreview(-1); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); navigatePreview(1); return; }
  }
  if (!window.__isDriveApp || inInput || previewOpen) return;
  if (document.querySelector('.modal-overlay.open')) return;
  const k = (e.key || '').toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'a') { e.preventDefault(); toggleSelectAll(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'c') { e.preventDefault(); copySelected(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'x') { e.preventDefault(); cutSelected(); }
  else if ((e.ctrlKey || e.metaKey) && k === 'v') { e.preventDefault(); pasteFiles(); }
  else if (e.key === 'F2' && selectedFiles.size === 1) { e.preventDefault(); renameSelected(); }
  else if (e.key === 'Delete' && selectedFiles.size > 0) { e.preventDefault(); deleteSelected(); }
});
</script>
</body>
</html>`;
}

function renderLoginPage(error = '', siteTitle = '', cloudIconUrl = '', loginBackgroundUrl = '', lang = DEFAULT_LANG) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  const bgUrl = String(loginBackgroundUrl || '').trim();
  const loginBg = bgUrl
    ? `<img class="login-bg-image" src="${escapeAttr(bgUrl)}" alt="" aria-hidden="true">`
    : '';
  return renderHTML(`
<div class="login-wrap">
  ${loginBg}
  <div class="login-top-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
  </div>
  <div class="login-card">
    <div class="login-logo">
      ${renderLogoIcon(cloudIconUrl)}
      <h1 class="login-title">${escapeHtml(effectiveSiteTitle)}</h1>
      <p class="login-sub">${escapeHtml(t(lang, 'login.subtitle'))}</p>
    </div>
    <label class="field-label" for="pwd">${escapeHtml(t(lang, 'login.pwdLabel'))}</label>
    <input class="text-field" id="pwd" type="password" placeholder="${escapeAttr(t(lang, 'login.pwdPlaceholder'))}" autofocus
      onkeydown="if(event.key==='Enter')login()">
        <p class="login-error" id="loginError">${escapeHtml(error)}</p>
    <button class="login-btn" onclick="login()">${escapeHtml(t(lang, 'login.submit'))}</button>
    <div style="margin-top:24px;font-size:13px;color:var(--on-surface-variant)">
      <a href="/shared" style="color:var(--primary);text-decoration:none;display:flex;align-items:center;justify-content:center;gap:4px">
        <span class="material-icons-round" style="font-size:16px">folder_shared</span> ${escapeHtml(t(lang, 'login.visitShared'))}
      </a>
    </div>
  </div>
</div>
<script>
function login() {
  const pwd = document.getElementById('pwd').value;
  const errEl = document.getElementById('loginError');
  errEl.textContent = '';
  fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json','X-R2Drive-CSRF':'same-origin'}, body: JSON.stringify({password: pwd}) })
    .then(r => r.json().catch(() => ({})))
    .then(d => {
      if (d && d.ok) location.href = '/';
      else errEl.textContent = (d && d.error) || ${jsString(t(lang, 'login.invalidPwd'))};
    })
    .catch(() => {
      errEl.textContent = ${jsString(t(lang, 'login.invalidPwd'))};
    });
}
</script>
`, `${effectiveSiteTitle} - ${t(lang, 'login.titleSuffix')}`, lang);
}

// ── Shared Folder Page (public, download only) ──
function renderSharedPage(folders, files, currentPath, siteTitle = '', cloudIconUrl = '', lang = DEFAULT_LANG) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const sharedBase = '/shared';
  const sharedPrefix = SHARED_PREFIX;

  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="${sharedBase}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">folder_shared</span> ${escapeHtml(t(lang, 'shared.folder'))}
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const href = sharedBase + '/?path=' + encodeURIComponent(pathParts.slice(0, i + 1).join('/'));
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;

  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<header class="app-bar">
  <a class="app-bar-logo" href="${sharedBase}">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${escapeHtml(effectiveSiteTitle)} - ${escapeHtml(t(lang, 'shared.titleSuffix'))}</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'shared.loginManage'))}" onclick="location.href='/'">
      <span class="material-icons-round">login</span>
    </button>
  </div>
</header>

<div class="layout">
  <nav class="sidebar">
    <div class="sidebar-section">
      <a class="sidebar-item active" href="${sharedBase}">
        <span class="material-icons-round">folder_shared</span> ${escapeHtml(t(lang, 'shared.folder'))}
      </a>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">${escapeHtml(t(lang, 'shared.tipLabel'))}</div>
      <div class="sidebar-item" style="cursor:default;color:var(--on-surface-variant);font-weight:400;font-size:13px;line-height:1.5;padding:8px 16px;height:auto;border-radius:8px;">
        ${escapeHtml(t(lang, 'shared.notice'))}
      </div>
    </div>
  </nav>

  <main class="main">
    ${breadcrumb}

    <div class="toolbar">
      <div class="dir-filter-bar">
        <div class="dir-search-wrap">
          <span class="material-icons-round">search</span>
          <input class="dir-search-input" id="dirSearchInput" type="search" placeholder="${escapeAttr(t(lang, 'search.currentPlaceholder'))}" oninput="filterCurrentView()">
        </div>
        <select class="dir-type-select" id="typeFilterSelect" onchange="filterCurrentView()" aria-label="${escapeAttr(t(lang, 'filter.typeLabel'))}">
          <option value="all">${escapeHtml(t(lang, 'filter.all'))}</option>
          <option value="folder">${escapeHtml(t(lang, 'filter.folder'))}</option>
          <option value="image">${escapeHtml(t(lang, 'filter.image'))}</option>
          <option value="video">${escapeHtml(t(lang, 'filter.video'))}</option>
          <option value="audio">${escapeHtml(t(lang, 'filter.audio'))}</option>
          <option value="doc">${escapeHtml(t(lang, 'filter.doc'))}</option>
          <option value="archive">${escapeHtml(t(lang, 'filter.archive'))}</option>
        </select>
      </div>
      <div class="toolbar-right">
        <div class="sort-control-group">
          <select class="dir-type-select" id="gridSortSelect" onchange="changeSortColumn(this.value)" aria-label="${escapeAttr(t(lang, 'sort.label'))}">
            <option value="name">${escapeHtml(t(lang, 'drive.colName'))}</option>
            <option value="size">${escapeHtml(t(lang, 'drive.colSize'))}</option>
            <option value="date">${escapeHtml(t(lang, 'drive.colDate'))}</option>
          </select>
          <button class="icon-btn" id="sortDirBtn" type="button" onclick="toggleSortDirection()" title="${escapeAttr(t(lang, 'sort.toggleDir'))}">
            <span class="material-icons-round">arrow_upward</span>
          </button>
        </div>
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="${escapeAttr(t(lang, 'drive.gridView'))}">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="${escapeAttr(t(lang, 'drive.listView'))}">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
    </div>

    <div class="action-bar download-only" id="actionBar">
      <div class="download-progress" id="downloadProgress" aria-live="polite">
        <span class="material-icons-round">downloading</span>
        <div class="download-progress-main">
          <div class="download-progress-top">
            <span class="download-progress-name" id="downloadProgressName"></span>
            <span class="download-progress-stats" id="downloadProgressStats"></span>
          </div>
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="downloadProgressFill"></div>
          </div>
        </div>
      </div>
    </div>

    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">folder_shared</span>
      <h3>${escapeHtml(t(lang, 'shared.emptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'shared.emptyDesc'))}</p>
    </div>
    ` : `
    <!-- Grid View -->
    <div id="fileGrid" class="file-grid">
      ${folders.map(name => {
        const href = sharedBase + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
        return `<div class="file-card" data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
          <div class="file-card-icon" style="background:#FFF8E1">
            <span class="material-icons-round" style="color:#F9AB00;font-size:32px">folder</span>
          </div>
          <div class="file-card-name" title="${escapeAttr(name)}">${escapeHtml(name)}</div>
          <div class="file-card-meta"><span>${escapeHtml(t(lang, 'common.folder'))}</span></div>
          <div class="file-card-actions">
            <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`event.stopPropagation();location.href=${jsString(href)}`)}">
              <span class="material-icons-round">folder_open</span>
            </button>
          </div>
        </div>`;
      }).join('')}
      ${files.map(file => {
        const { icon, color } = getFileIcon(file.name);
        const dlPath = sharedPrefix + '/' + (currentPath ? currentPath + '/' + file.name : file.name);
        const size = Number(file.size) || 0;
        const canPreview = isPreviewableFilename(file.name);
        const cat = classifySearchFileCategory(file.name);
        return `<div class="file-card" data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">
          ${renderCardMediaBox(file.name, dlPath, size, icon, color)}
          <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
          <div class="file-card-meta">
            <span>${formatSize(size)}</span>
            <span>${formatDate(file.uploaded, lang)}</span>
          </div>
          ${canPreview ? `<div class="file-card-actions">
            <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.preview'))}" onclick="${jsAttr(`event.stopPropagation();openPreview(${jsString(dlPath)}, ${jsString(file.name)})`)}">
              <span class="material-icons-round">visibility</span>
            </button>
          </div>` : ''}
        </div>`;
      }).join('')}
    </div>

    <!-- List View -->
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th class="sort-th" data-sort="name" onclick="sortTable('name')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colName'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="size" onclick="sortTable('size')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colSize'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="date" onclick="sortTable('date')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colDate'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th style="width:96px"></th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(name => {
            const href = sharedBase + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
            return `<tr data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="">
              <td><div class="file-row-icon">
                <span class="material-icons-round" style="color:#F9AB00;font-size:22px">folder</span>
                <span class="file-row-name" onclick="${jsAttr(`location.href=${jsString(href)}`)}">${escapeHtml(name)}</span>
              </div></td>
              <td class="file-row-meta">—</td>
              <td class="file-row-meta">—</td>
              <td><button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
                <span class="material-icons-round">folder_open</span>
              </button></td>
            </tr>`;
          }).join('')}
          ${files.map(file => {
            const { icon, color } = getFileIcon(file.name);
            const dlPath = sharedPrefix + '/' + (currentPath ? currentPath + '/' + file.name : file.name);
            const size = Number(file.size) || 0;
            const canPreview = isPreviewableFilename(file.name);
            const cat = classifySearchFileCategory(file.name);
            return `<tr data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}">
              <td><div class="file-row-icon">
                ${renderRowMediaThumb(file.name, dlPath, size, icon, color)}
                <span class="file-row-name" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">${escapeHtml(file.name)}</span>
              </div></td>
              <td class="file-row-meta">${formatSize(size)}</td>
              <td class="file-row-meta">${formatDate(file.uploaded, lang)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  ${canPreview ? `<button class="icon-btn" title="${escapeAttr(t(lang, 'drive.preview'))}" onclick="${jsAttr(`openPreview(${jsString(dlPath)}, ${jsString(file.name)})`)}">
                    <span class="material-icons-round">visibility</span>
                  </button>` : ''}
                  <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`startDownload(${jsString(dlPath)}, ${size})`)}">
                    <span class="material-icons-round">download</span>
                  </button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="empty-state filter-empty-state" id="filterEmptyState" style="display:none">
      <span class="material-icons-round">search_off</span>
      <h3>${escapeHtml(t(lang, 'filter.emptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'filter.emptyDesc'))}</p>
      <button class="btn-outlined" onclick="clearCurrentFilter()">
        <span class="material-icons-round">filter_alt_off</span> ${escapeHtml(t(lang, 'filter.clearBtn'))}
      </button>
    </div>
    `}
  </main>
</div>

`, `${effectiveSiteTitle} - ${t(lang, 'shared.titleSuffix')}`, lang);
}

function renderShareMessagePage(title, message, siteTitle = '', cloudIconUrl = '', lang = DEFAULT_LANG) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  return renderHTML(`
<header class="app-bar">
  <a class="app-bar-logo" href="/shared">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${escapeHtml(effectiveSiteTitle)} - ${escapeHtml(t(lang, 'share.titleSuffix'))}</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
  </div>
</header>
<main class="main" style="max-width:720px;margin:0 auto;padding-top:48px">
  <div class="empty-state">
    <span class="material-icons-round">link_off</span>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(message)}</p>
  </div>
</main>
`, `${effectiveSiteTitle} - ${t(lang, 'share.titleSuffix')}`, lang);
}

function renderSharePasswordPage(share, siteTitle = '', cloudIconUrl = '', error = '', lang = DEFAULT_LANG) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  return renderHTML(`
<div class="login-wrap">
  <div class="login-top-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
  </div>
  <div class="login-card">
    <div class="login-logo">
      ${renderLogoIcon(cloudIconUrl, 'lock')}
      <h1 class="login-title">${escapeHtml(t(lang, 'share.protectedTitle'))}</h1>
      <p class="login-sub">${escapeHtml(virtualPathName(share.path) || share.path)}</p>
    </div>
    <label class="field-label" for="sharePwd">${escapeHtml(t(lang, 'share.pwdLabel'))}</label>
    <input class="text-field" id="sharePwd" type="password" placeholder="${escapeAttr(t(lang, 'share.pwdPlaceholder'))}" autofocus
      onkeydown="if(event.key==='Enter')unlockShare()">
    <p class="login-error" id="shareError">${escapeHtml(error)}</p>
    <button class="login-btn" onclick="unlockShare()">${escapeHtml(t(lang, 'share.unlockBtn'))}</button>
  </div>
</div>
<script>
function unlockShare() {
  const password = document.getElementById('sharePwd').value;
  fetch('/api/share-access', {
    method: 'POST',
    headers: {'Content-Type':'application/json','X-R2Drive-CSRF':'same-origin'},
    body: JSON.stringify({id:${jsString(share.id)}, password})
  }).then(r => r.json().then(d => ({ok:r.ok, data:d}))).then(({ok, data}) => {
    if (ok && data.ok) location.reload();
    else document.getElementById('shareError').textContent = data.error || ${jsString(t(lang, 'share.unlockInvalid'))};
  }).catch(() => {
    document.getElementById('shareError').textContent = ${jsString(t(lang, 'share.unlockFailed'))};
  });
}
</script>
`, `${effectiveSiteTitle} - ${t(lang, 'share.accessTitleSuffix')}`, lang);
}

function shareDownloadHref(share, relativePath = '') {
  const params = new URLSearchParams();
  params.set('id', share.id);
  if (relativePath) params.set('path', relativePath);
  return '/api/share-download?' + params.toString();
}

function renderConditionalSharePage(share, options = {}, siteTitle = '', cloudIconUrl = '', lang = DEFAULT_LANG) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  const currentPath = options.currentPath || '';
  const displayName = virtualPathName(share.path) || share.path;
  const expiresText = share.expiresAt
    ? t(lang, 'share.expiresAt', { date: formatDate(share.expiresAt, lang) })
    : t(lang, 'share.permanent');
  const limitText = share.maxAccesses
    ? t(lang, 'share.accessCountLimit', { count: share.accessCount, max: share.maxAccesses })
    : t(lang, 'share.accessCount', { count: share.accessCount });

  if (share.targetType === 'file') {
    const file = options.file;
    const size = Number(file?.size || 0);
    const { icon, color } = getFileIcon(file?.name || displayName);
    const href = shareDownloadHref(share);
    return renderHTML(`
<script>window.__shareId=${jsString(share.id)};window.__shareTargetType=${jsString(share.targetType)};</script>
<header class="app-bar">
  <a class="app-bar-logo" href="/s/${escapeAttr(share.id)}">
    ${renderLogoIcon(cloudIconUrl, 'ios_share')}
    <span class="app-bar-title">${escapeHtml(effectiveSiteTitle)} - ${escapeHtml(t(lang, 'share.titleSuffix'))}</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
  </div>
</header>
<main class="main" style="max-width:760px;margin:0 auto;padding-top:40px">
  <nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="/s/${escapeAttr(share.id)}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">ios_share</span> ${escapeHtml(t(lang, 'share.fileBreadcrumb'))}
      </a>
    </div>
  </nav>
  <div class="action-bar download-only" id="actionBar" style="max-width:420px">
    <div class="download-progress" id="downloadProgress" aria-live="polite">
      <span class="material-icons-round">downloading</span>
      <div class="download-progress-main">
        <div class="download-progress-top">
          <span class="download-progress-name" id="downloadProgressName"></span>
          <span class="download-progress-stats" id="downloadProgressStats"></span>
        </div>
        <div class="download-progress-bar">
          <div class="download-progress-fill" id="downloadProgressFill"></div>
        </div>
      </div>
    </div>
  </div>
  <div class="file-card" data-kind="file" data-name="${escapeAttr(file?.name || displayName)}" data-size="${size}" style="max-width:420px;cursor:pointer" onclick="${jsAttr(`openPreview(${jsString(file?.name || displayName)}, ${jsString(file?.name || displayName)})`)}">
    ${renderCardMediaBox(file?.name || displayName, file?.name || displayName, size, icon, color, true)}
    <div class="file-card-name" title="${escapeAttr(file?.name || displayName)}">${escapeHtml(file?.name || displayName)}</div>
    <div class="file-card-meta">
      <span>${formatSize(size)}</span>
      <span>${formatDate(file?.uploaded, lang)}</span>
    </div>
    <div class="file-card-actions">
      <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(file?.name || displayName)}, ${size})`)}">
        <span class="material-icons-round">download</span>
      </button>
    </div>
  </div>
  <p style="margin-top:16px;color:var(--on-surface-variant);font-size:13px">${escapeHtml(expiresText)} · ${escapeHtml(limitText)}</p>
  ${!shareNeedsPassword(share) ? `<button class="btn-outlined" onclick="${jsAttr(`copyDownloadLink(${jsString(href)})`)}"><span class="material-icons-round">content_copy</span> ${escapeHtml(t(lang, 'share.copyDirectLink'))}</button>
  <p class="share-hint">${escapeHtml(t(lang, 'share.directLinkHint'))}</p>` : ''}
</main>
`, `${effectiveSiteTitle} - ${t(lang, 'share.fileTitleSuffix')}`, lang);
  }

  const folders = options.folders || [];
  const files = options.files || [];
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const base = '/s/' + share.id;
  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="${escapeAttr(base)}">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">ios_share</span> ${escapeHtml(displayName)}
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const href = base + '/?path=' + encodeURIComponent(pathParts.slice(0, i + 1).join('/'));
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;
  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<script>window.__shareId=${jsString(share.id)};window.__shareTargetType=${jsString(share.targetType)};</script>
<header class="app-bar">
  <button class="icon-btn mobile-menu-btn" id="mobileMenuBtn" type="button" title="${escapeAttr(t(lang, 'drive.menu'))}" aria-controls="driveSidebar" aria-expanded="false" onclick="toggleSidebar()">
    <span class="material-icons-round">menu</span>
  </button>
  <a class="app-bar-logo" href="${escapeAttr(base)}">
    ${renderLogoIcon(cloudIconUrl, 'ios_share')}
    <span class="app-bar-title">${escapeHtml(effectiveSiteTitle)} - ${escapeHtml(t(lang, 'share.titleSuffix'))}</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
  </div>
</header>
<div class="layout">
  <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="toggleSidebar(false)"></div>
  <nav class="sidebar" id="driveSidebar">
    <div class="sidebar-section">
      <a class="sidebar-item active" href="${escapeAttr(base)}">
        <span class="material-icons-round">ios_share</span> ${escapeHtml(t(lang, 'share.folderSidebar'))}
      </a>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">${escapeHtml(t(lang, 'share.ruleLabel'))}</div>
      <div class="sidebar-item" style="cursor:default;color:var(--on-surface-variant);font-weight:400;font-size:13px;line-height:1.5;padding:8px 16px;height:auto;border-radius:8px;">
        ${escapeHtml(expiresText)}<br>${escapeHtml(limitText)}
      </div>
    </div>
  </nav>
  <main class="main">
    ${breadcrumb}
    <div class="toolbar">
      <div class="dir-filter-bar">
        <div class="dir-search-wrap">
          <span class="material-icons-round">search</span>
          <input class="dir-search-input" id="dirSearchInput" type="search" placeholder="${escapeAttr(t(lang, 'search.currentPlaceholder'))}" oninput="filterCurrentView()">
        </div>
        <select class="dir-type-select" id="typeFilterSelect" onchange="filterCurrentView()" aria-label="${escapeAttr(t(lang, 'filter.typeLabel'))}">
          <option value="all">${escapeHtml(t(lang, 'filter.all'))}</option>
          <option value="folder">${escapeHtml(t(lang, 'filter.folder'))}</option>
          <option value="image">${escapeHtml(t(lang, 'filter.image'))}</option>
          <option value="video">${escapeHtml(t(lang, 'filter.video'))}</option>
          <option value="audio">${escapeHtml(t(lang, 'filter.audio'))}</option>
          <option value="doc">${escapeHtml(t(lang, 'filter.doc'))}</option>
          <option value="archive">${escapeHtml(t(lang, 'filter.archive'))}</option>
        </select>
      </div>
      <div class="toolbar-right">
        <div class="sort-control-group">
          <select class="dir-type-select" id="gridSortSelect" onchange="changeSortColumn(this.value)" aria-label="${escapeAttr(t(lang, 'sort.label'))}">
            <option value="name">${escapeHtml(t(lang, 'drive.colName'))}</option>
            <option value="size">${escapeHtml(t(lang, 'drive.colSize'))}</option>
            <option value="date">${escapeHtml(t(lang, 'drive.colDate'))}</option>
          </select>
          <button class="icon-btn" id="sortDirBtn" type="button" onclick="toggleSortDirection()" title="${escapeAttr(t(lang, 'sort.toggleDir'))}">
            <span class="material-icons-round">arrow_upward</span>
          </button>
        </div>
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="${escapeAttr(t(lang, 'drive.gridView'))}">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="${escapeAttr(t(lang, 'drive.listView'))}">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
    </div>
    <div class="action-bar download-only" id="actionBar">
      <div class="download-progress" id="downloadProgress" aria-live="polite">
        <span class="material-icons-round">downloading</span>
        <div class="download-progress-main">
          <div class="download-progress-top">
            <span class="download-progress-name" id="downloadProgressName"></span>
            <span class="download-progress-stats" id="downloadProgressStats"></span>
          </div>
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="downloadProgressFill"></div>
          </div>
        </div>
      </div>
    </div>
    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">folder_open</span>
      <h3>${escapeHtml(t(lang, 'share.dirEmptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'share.dirEmptyDesc'))}</p>
    </div>
    ` : `
    <div id="fileGrid" class="file-grid">
      ${folders.map(name => {
        const href = base + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
        return `<div class="file-card" data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
          <div class="file-card-icon" style="background:#FFF8E1">
            <span class="material-icons-round" style="color:#F9AB00;font-size:32px">folder</span>
          </div>
          <div class="file-card-name" title="${escapeAttr(name)}">${escapeHtml(name)}</div>
          <div class="file-card-meta"><span>${escapeHtml(t(lang, 'common.folder'))}</span></div>
          <div class="file-card-actions">
            <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`event.stopPropagation();location.href=${jsString(href)}`)}">
              <span class="material-icons-round">folder_open</span>
            </button>
          </div>
        </div>`;
      }).join('')}
      ${files.map(file => {
        const { icon, color } = getFileIcon(file.name);
        const relative = currentPath ? currentPath + '/' + file.name : file.name;
        const size = Number(file.size) || 0;
        const cat = classifySearchFileCategory(file.name);
        return `<div class="file-card" data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}" onclick="${jsAttr(`openPreview(${jsString(relative)}, ${jsString(file.name)})`)}">
          ${renderCardMediaBox(file.name, relative, size, icon, color)}
          <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
          <div class="file-card-meta">
            <span>${formatSize(size)}</span>
            <span>${formatDate(file.uploaded, lang)}</span>
          </div>
          <div class="file-card-actions">
            <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(relative)}, ${size})`)}">
              <span class="material-icons-round">download</span>
            </button>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th class="sort-th" data-sort="name" onclick="sortTable('name')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colName'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="size" onclick="sortTable('size')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colSize'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="date" onclick="sortTable('date')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colDate'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th style="width:80px">${escapeHtml(t(lang, 'drive.colAction'))}</th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(name => {
            const href = base + '/?path=' + encodeURIComponent(currentPath ? currentPath + '/' + name : name);
            return `<tr data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="" onclick="${jsAttr(`location.href=${jsString(href)}`)}">
              <td><div class="file-row-icon">
                <span class="material-icons-round" style="color:#F9AB00;font-size:22px">folder</span>
                <span class="file-row-name">${escapeHtml(name)}</span>
              </div></td>
              <td class="file-row-meta">-</td>
              <td class="file-row-meta">-</td>
              <td><button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`event.stopPropagation();location.href=${jsString(href)}`)}">
                <span class="material-icons-round">folder_open</span>
              </button></td>
            </tr>`;
          }).join('')}
          ${files.map(file => {
            const { icon, color } = getFileIcon(file.name);
            const relative = currentPath ? currentPath + '/' + file.name : file.name;
            const size = Number(file.size) || 0;
            const cat = classifySearchFileCategory(file.name);
            return `<tr data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}" onclick="${jsAttr(`openPreview(${jsString(relative)}, ${jsString(file.name)})`)}">
              <td><div class="file-row-icon">
                ${renderRowMediaThumb(file.name, relative, size, icon, color)}
                <span class="file-row-name">${escapeHtml(file.name)}</span>
              </div></td>
              <td class="file-row-meta">${formatSize(size)}</td>
              <td class="file-row-meta">${formatDate(file.uploaded, lang)}</td>
              <td>
                <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(relative)}, ${size})`)}">
                  <span class="material-icons-round">download</span>
                </button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <div class="empty-state filter-empty-state" id="filterEmptyState" style="display:none">
      <span class="material-icons-round">search_off</span>
      <h3>${escapeHtml(t(lang, 'filter.emptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'filter.emptyDesc'))}</p>
      <button class="btn-outlined" onclick="clearCurrentFilter()">
        <span class="material-icons-round">filter_alt_off</span> ${escapeHtml(t(lang, 'filter.clearBtn'))}
      </button>
    </div>
    `}
  </main>
</div>
`, `${effectiveSiteTitle} - ${t(lang, 'share.folderTitleSuffix')}`, lang);
}

function renderDrivePage(folders, files, currentPath, siteTitle = '', cloudIconUrl = '', lang = DEFAULT_LANG, options = {}) {
  const effectiveSiteTitle = siteTitle || t(lang, 'common.siteTitle');
  const pathParts = currentPath ? currentPath.split('/').filter(Boolean) : [];
  const noAuthBanner = options.hasPassword ? '' : `<div class="no-auth-banner" role="alert">
      <span class="material-icons-round">warning_amber</span>
      <span>${escapeHtml(t(lang, 'drive.noPasswordWarning'))}</span>
    </div>`;

  const breadcrumb = `<nav class="breadcrumb">
    <div class="breadcrumb-item">
      <a class="breadcrumb-link" href="/" data-drop-folder="" ondragover="handleFolderDragOver(event)" ondragleave="handleFolderDragLeave(event)" ondrop="handleFolderDrop(event)">
        <span class="material-icons-round" style="font-size:18px;vertical-align:middle">cloud</span> ${escapeHtml(t(lang, 'drive.myDrive'))}
      </a>
    </div>
    ${pathParts.map((part, i) => {
      const folderTarget = pathParts.slice(0, i + 1).join('/');
      const href = '/?path=' + encodeURIComponent(folderTarget);
      const isLast = i === pathParts.length - 1;
      return `<div class="breadcrumb-item">
        <span class="material-icons-round breadcrumb-sep">chevron_right</span>
        ${isLast ? `<span class="breadcrumb-current">${escapeHtml(part)}</span>` : `<a class="breadcrumb-link" href="${escapeAttr(href)}" data-drop-folder="${escapeAttr(folderTarget)}" ondragover="handleFolderDragOver(event)" ondragleave="handleFolderDragLeave(event)" ondrop="handleFolderDrop(event)">${escapeHtml(part)}</a>`}
      </div>`;
    }).join('')}
  </nav>`;

  const renderFolderCard = (name) => {
    const folderPath = currentPath ? currentPath + '/' + name : name;
    const href = '/?path=' + encodeURIComponent(folderPath);
    return `<div class="file-card" draggable="true" data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="" data-drop-folder="${escapeAttr(folderPath)}"
        ondragstart="${jsAttr(`handleItemDragStart(event, ${jsString(name)})`)}" ondragend="handleItemDragEnd()"
        ondragover="handleFolderDragOver(event)" ondragleave="handleFolderDragLeave(event)" ondrop="handleFolderDrop(event)"
        onclick="${jsAttr(`handleFolderClick(event, ${jsString(name)}, ${jsString(href)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(name)})`)}">
      <div class="file-card-top">
        <button class="row-check" type="button" title="${escapeAttr(t(lang, 'drive.select'))}" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(name)})`)}"><span class="material-icons-round">check</span></button>
      </div>
      <div class="file-card-icon" style="background:#FFF8E1">
        <span class="material-icons-round" style="color:#F9AB00;font-size:32px">folder</span>
      </div>
      <div class="file-card-name" title="${escapeAttr(name)}">${escapeHtml(name)}</div>
      <div class="file-card-meta"><span>${escapeHtml(t(lang, 'common.folder'))}</span></div>
      <div class="file-card-actions">
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`event.stopPropagation();location.href=${jsString(href)}`)}">
          <span class="material-icons-round">folder_open</span>
        </button>
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.more'))}" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div>
    </div>`;
  };

  const renderFileCard = (file) => {
    const { icon, color } = getFileIcon(file.name);
    const path = currentPath ? currentPath + '/' + file.name : file.name;
    const size = Number(file.size) || 0;
    const canPreview = isPreviewableFilename(file.name);
    const cat = classifySearchFileCategory(file.name);
    return `<div class="file-card" draggable="true" data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}"
        ondragstart="${jsAttr(`handleItemDragStart(event, ${jsString(file.name)})`)}" ondragend="handleItemDragEnd()"
        onclick="${jsAttr(`handleFileClick(event, ${jsString(file.name)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(file.name)})`)}">
      <div class="file-card-top">
        <button class="row-check" type="button" title="${escapeAttr(t(lang, 'drive.select'))}" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(file.name)})`)}"><span class="material-icons-round">check</span></button>
      </div>
      ${renderCardMediaBox(file.name, path, size, icon, color)}
      <div class="file-card-name" title="${escapeAttr(file.name)}">${escapeHtml(file.name)}</div>
      <div class="file-card-meta">
        <span>${formatSize(size)}</span>
        <span>${formatDate(file.uploaded, lang)}</span>
      </div>
      <div class="file-card-actions">
        ${canPreview ? `<button class="icon-btn" title="${escapeAttr(t(lang, 'drive.preview'))}" onclick="${jsAttr(`event.stopPropagation();openPreview(${jsString(path)}, ${jsString(file.name)})`)}">
          <span class="material-icons-round">visibility</span>
        </button>` : ''}
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(path)}, ${size})`)}">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.more'))}" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(file.name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div>
    </div>`;
  };

  const renderFolderRow = (name) => {
    const folderPath = currentPath ? currentPath + '/' + name : name;
    const href = '/?path=' + encodeURIComponent(folderPath);
    return `<tr draggable="true" data-kind="folder" data-category="folder" data-name="${escapeAttr(name)}" data-size="0" data-date="" data-drop-folder="${escapeAttr(folderPath)}"
        ondragstart="${jsAttr(`handleItemDragStart(event, ${jsString(name)})`)}" ondragend="handleItemDragEnd()"
        ondragover="handleFolderDragOver(event)" ondragleave="handleFolderDragLeave(event)" ondrop="handleFolderDrop(event)"
        onclick="${jsAttr(`handleFolderClick(event, ${jsString(name)}, ${jsString(href)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(name)})`)}">
      <td class="file-row-checkcell"><button class="row-check" type="button" title="${escapeAttr(t(lang, 'drive.select'))}" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(name)})`)}"><span class="material-icons-round">check</span></button></td>
      <td><div class="file-row-icon">
        <span class="material-icons-round" style="color:#F9AB00;font-size:22px">folder</span>
        <span class="file-row-name">${escapeHtml(name)}</span>
      </div></td>
      <td class="file-row-meta">—</td>
      <td class="file-row-meta">—</td>
      <td><div class="file-row-actions">
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.openFolder'))}" onclick="${jsAttr(`event.stopPropagation();location.href=${jsString(href)}`)}">
          <span class="material-icons-round">folder_open</span>
        </button>
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.more'))}" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div></td>
    </tr>`;
  };

  const renderFileRow = (file) => {
    const { icon, color } = getFileIcon(file.name);
    const path = currentPath ? currentPath + '/' + file.name : file.name;
    const size = Number(file.size) || 0;
    const canPreview = isPreviewableFilename(file.name);
    const cat = classifySearchFileCategory(file.name);
    return `<tr draggable="true" data-kind="file" data-category="${escapeAttr(cat)}" data-name="${escapeAttr(file.name)}" data-size="${size}" data-date="${escapeAttr(file.uploaded || '')}"
        ondragstart="${jsAttr(`handleItemDragStart(event, ${jsString(file.name)})`)}" ondragend="handleItemDragEnd()"
        onclick="${jsAttr(`handleFileClick(event, ${jsString(file.name)})`)}"
        oncontextmenu="${jsAttr(`showCtxMenu(event, ${jsString(file.name)})`)}">
      <td class="file-row-checkcell"><button class="row-check" type="button" title="${escapeAttr(t(lang, 'drive.select'))}" onclick="${jsAttr(`event.stopPropagation();toggleSelect(${jsString(file.name)})`)}"><span class="material-icons-round">check</span></button></td>
      <td><div class="file-row-icon">
        ${renderRowMediaThumb(file.name, path, size, icon, color)}
        <span class="file-row-name">${escapeHtml(file.name)}</span>
      </div></td>
      <td class="file-row-meta">${formatSize(size)}</td>
      <td class="file-row-meta">${formatDate(file.uploaded, lang)}</td>
      <td><div class="file-row-actions">
        ${canPreview ? `<button class="icon-btn" title="${escapeAttr(t(lang, 'drive.preview'))}" onclick="${jsAttr(`event.stopPropagation();openPreview(${jsString(path)}, ${jsString(file.name)})`)}">
          <span class="material-icons-round">visibility</span>
        </button>` : ''}
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.download'))}" onclick="${jsAttr(`event.stopPropagation();startDownload(${jsString(path)}, ${size})`)}">
          <span class="material-icons-round">download</span>
        </button>
        <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.more'))}" onclick="${jsAttr(`event.stopPropagation();showCtxMenu(event, ${jsString(file.name)})`)}">
          <span class="material-icons-round">more_vert</span>
        </button>
      </div></td>
    </tr>`;
  };

  const isEmpty = folders.length === 0 && files.length === 0;

  return renderHTML(`
<script>window.__isDriveApp=true;</script>
<header class="app-bar">
  <button class="icon-btn mobile-menu-btn" id="mobileMenuBtn" type="button" title="${escapeAttr(t(lang, 'drive.menu'))}" aria-controls="driveSidebar" aria-expanded="false" onclick="toggleSidebar()">
    <span class="material-icons-round">menu</span>
  </button>
  <a class="app-bar-logo" href="/">
    ${renderLogoIcon(cloudIconUrl)}
    <span class="app-bar-title">${escapeHtml(effectiveSiteTitle)}</span>
  </a>
  <div class="app-bar-spacer"></div>
  <div class="app-bar-actions">
    <button class="icon-btn" title="${escapeAttr(t(lang, 'search.globalTitle'))}" onclick="openGlobalSearch()">
      <span class="material-icons-round">search</span>
    </button>
    ${renderLangToggleButton(lang)}
    <button class="icon-btn" id="darkModeToggle" title="${escapeAttr(t(lang, 'drive.darkMode'))}" onclick="toggleDarkMode(event)">
      <span class="material-icons-round">dark_mode</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.storageNodes'))}" onclick="openStorageNodes()">
      <span class="material-icons-round">hub</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.shareManager'))}" onclick="openShareManager()">
      <span class="material-icons-round">ios_share</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.uiSettings'))}" onclick="openSettings()">
      <span class="material-icons-round">palette</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'common.refresh'))}" onclick="refreshDriveView({ silent: false })">
      <span class="material-icons-round">refresh</span>
    </button>
    <button class="icon-btn" title="${escapeAttr(t(lang, 'drive.logout'))}" onclick="logout()">
      <span class="material-icons-round">logout</span>
    </button>
  </div>
</header>

<div class="layout">
  <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="toggleSidebar(false)"></div>
  <nav class="sidebar" id="driveSidebar">
    <div class="sidebar-section">
      <a class="sidebar-item active" href="/">
        <span class="material-icons-round">cloud</span> ${escapeHtml(t(lang, 'drive.myDrive'))}
      </a>
      <button class="sidebar-item" onclick="openUpload()">
        <span class="material-icons-round">cloud_upload</span> ${escapeHtml(t(lang, 'drive.uploadFile'))}
      </button>
      <button class="sidebar-item" onclick="openStorageNodes()">
        <span class="material-icons-round">hub</span> ${escapeHtml(t(lang, 'drive.storageNodes'))}
      </button>
      <button class="sidebar-item" onclick="openShareManager()">
        <span class="material-icons-round">ios_share</span> ${escapeHtml(t(lang, 'drive.shareManager'))}
      </button>
      <button class="sidebar-item" onclick="openSettings()">
        <span class="material-icons-round">palette</span> ${escapeHtml(t(lang, 'drive.uiSettings'))}
      </button>
    </div>
    <div class="sidebar-divider"></div>
    <div class="sidebar-section">
      <div class="sidebar-label">${escapeHtml(t(lang, 'drive.quickAccess'))}</div>
      <a class="sidebar-item" href="/?path=">
        <span class="material-icons-round">home</span> ${escapeHtml(t(lang, 'drive.rootDir'))}
      </a>
      <a class="sidebar-item" href="/?path=shared">
        <span class="material-icons-round">folder_shared</span> ${escapeHtml(t(lang, 'shared.folder'))}
      </a>
      <button class="sidebar-item" onclick="openSpecialListModal('starred')">
        <span class="material-icons-round">star_outline</span> ${escapeHtml(t(lang, 'specialList.starredMenu'))}
      </button>
      <button class="sidebar-item" onclick="openSpecialListModal('recent')">
        <span class="material-icons-round">schedule</span> ${escapeHtml(t(lang, 'specialList.recentMenu'))}
      </button>
      <button class="sidebar-item" onclick="openSpecialListModal('large')">
        <span class="material-icons-round">bar_chart</span> ${escapeHtml(t(lang, 'specialList.largeMenu'))}
      </button>
      <button class="sidebar-item" onclick="openTrashModal()">
        <span class="material-icons-round">delete_outline</span> ${escapeHtml(t(lang, 'trash.sidebarMenu'))}
      </button>
      <button class="sidebar-item" onclick="openOrphanCleanup()">
        <span class="material-icons-round">cleaning_services</span> ${escapeHtml(t(lang, 'drive.cleanupMenu'))}
      </button>
    </div>
    <button class="storage-info" id="storageInfo" onclick="toggleStorageDetails()" title="${escapeAttr(t(lang, 'drive.viewStorageDetails'))}">
      <div class="storage-text">
        <span>${escapeHtml(t(lang, 'drive.dirStats', { files: files.length, folders: folders.length }))}</span>
      </div>
      <div class="storage-bar">
        <div class="storage-fill" id="storageFill" style="width:0%"></div>
      </div>
      <div class="storage-text" id="storageText">${escapeHtml(t(lang, 'drive.calculating'))}</div>
      <div class="storage-details" id="storageDetails"></div>
    </button>
  </nav>

  <main class="main">
    <div class="global-drop-overlay" id="globalDropOverlay">
      <div class="global-drop-card">
        <span class="material-icons-round">cloud_upload</span>
        <h3>${escapeHtml(t(lang, 'upload.dropTitle'))}</h3>
        <p>${escapeHtml(t(lang, 'upload.dropDescFolder'))}</p>
      </div>
    </div>
    ${breadcrumb}
    ${noAuthBanner}

    <div class="toolbar">
      <button class="fab" onclick="openUpload()">
        <span class="material-icons-round">upload</span> ${escapeHtml(t(lang, 'drive.upload'))}
      </button>
      <button class="btn-outlined" onclick="openNewFolder()">
        <span class="material-icons-round">create_new_folder</span> ${escapeHtml(t(lang, 'drive.newFolder'))}
      </button>
      <button class="btn-outlined" onclick="openNewFileModal()">
        <span class="material-icons-round">note_add</span> ${escapeHtml(t(lang, 'newFile.toolbarBtn'))}
      </button>
      <div class="dir-filter-bar">
        <div class="dir-search-wrap">
          <span class="material-icons-round">search</span>
          <input class="dir-search-input" id="dirSearchInput" type="search" placeholder="${escapeAttr(t(lang, 'search.currentPlaceholder'))}" oninput="filterCurrentView()">
        </div>
        <select class="dir-type-select" id="typeFilterSelect" onchange="filterCurrentView()" aria-label="${escapeAttr(t(lang, 'filter.typeLabel'))}">
          <option value="all">${escapeHtml(t(lang, 'filter.all'))}</option>
          <option value="folder">${escapeHtml(t(lang, 'filter.folder'))}</option>
          <option value="image">${escapeHtml(t(lang, 'filter.image'))}</option>
          <option value="video">${escapeHtml(t(lang, 'filter.video'))}</option>
          <option value="audio">${escapeHtml(t(lang, 'filter.audio'))}</option>
          <option value="doc">${escapeHtml(t(lang, 'filter.doc'))}</option>
          <option value="archive">${escapeHtml(t(lang, 'filter.archive'))}</option>
        </select>
        <button class="icon-btn" id="globalSearchBtn" type="button" onclick="openGlobalSearch(document.getElementById('dirSearchInput')?.value || '')" title="${escapeAttr(t(lang, 'search.globalTitle'))}">
          <span class="material-icons-round">manage_search</span>
        </button>
      </div>
      <div class="toolbar-right">
        <div class="sort-control-group">
          <select class="dir-type-select" id="gridSortSelect" onchange="changeSortColumn(this.value)" aria-label="${escapeAttr(t(lang, 'sort.label'))}">
            <option value="name">${escapeHtml(t(lang, 'drive.colName'))}</option>
            <option value="size">${escapeHtml(t(lang, 'drive.colSize'))}</option>
            <option value="date">${escapeHtml(t(lang, 'drive.colDate'))}</option>
          </select>
          <button class="icon-btn" id="sortDirBtn" type="button" onclick="toggleSortDirection()" title="${escapeAttr(t(lang, 'sort.toggleDir'))}">
            <span class="material-icons-round">arrow_upward</span>
          </button>
        </div>
        <div class="view-toggle">
          <button class="view-toggle-btn" data-view="grid" onclick="setView('grid')" title="${escapeAttr(t(lang, 'drive.gridView'))}">
            <span class="material-icons-round">grid_view</span>
          </button>
          <button class="view-toggle-btn" data-view="list" onclick="setView('list')" title="${escapeAttr(t(lang, 'drive.listView'))}">
            <span class="material-icons-round">view_list</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ── Horizontal Action Bar ── -->
    <div class="action-bar" id="actionBar">
      <button class="action-btn" onclick="toggleSelectAll()" title="${escapeAttr(t(lang, 'drive.selectAllToggle'))}">
        <span class="material-icons-round">select_all</span><span>${escapeHtml(t(lang, 'drive.selectAll'))}</span>
      </button>
      <div class="action-bar-divider"></div>
      <span class="action-bar-count" id="actionBarCount">${escapeHtml(t(lang, 'drive.unselected'))}</span>
      <div class="action-bar-divider"></div>
      <button class="action-btn" onclick="copySelected()" title="${escapeAttr(t(lang, 'drive.copy'))}">
        <span class="material-icons-round">content_copy</span><span>${escapeHtml(t(lang, 'drive.copy'))}</span>
      </button>
      <button class="action-btn" onclick="cutSelected()" title="${escapeAttr(t(lang, 'drive.cut'))}">
        <span class="material-icons-round">content_cut</span><span>${escapeHtml(t(lang, 'drive.cut'))}</span>
      </button>
      <button class="action-btn" onclick="pasteFiles()" title="${escapeAttr(t(lang, 'drive.paste'))}" id="pasteBtn" disabled>
        <span class="material-icons-round">content_paste</span><span>${escapeHtml(t(lang, 'drive.paste'))}</span>
      </button>
      <button class="action-btn" onclick="openMoveModal()" title="${escapeAttr(t(lang, 'drive.moveTo'))}">
        <span class="material-icons-round">drive_file_move</span><span>${escapeHtml(t(lang, 'drive.moveTo'))}</span>
      </button>
      <div class="clipboard-pill" id="clipboardPill" style="display:none">
        <span class="material-icons-round" id="clipboardPillIcon">content_copy</span>
        <span class="clipboard-pill-text" id="clipboardPillText"></span>
        <button class="clipboard-pill-clear" type="button" onclick="clearClipboard()" title="${escapeAttr(t(lang, 'clipboard.clear'))}">
          <span class="material-icons-round">close</span>
        </button>
      </div>
      <div class="action-bar-divider"></div>
      <button class="action-btn" onclick="previewSelected()" title="${escapeAttr(t(lang, 'drive.preview'))}">
        <span class="material-icons-round">visibility</span><span>${escapeHtml(t(lang, 'drive.preview'))}</span>
      </button>
      <button class="action-btn" onclick="renameSelected()" title="${escapeAttr(t(lang, 'drive.rename'))}">
        <span class="material-icons-round">drive_file_rename_outline</span><span>${escapeHtml(t(lang, 'drive.rename'))}</span>
      </button>
      <button class="action-btn" onclick="downloadSelected()" title="${escapeAttr(t(lang, 'drive.download'))}">
        <span class="material-icons-round">download</span><span>${escapeHtml(t(lang, 'drive.download'))}</span>
      </button>
      <button class="action-btn danger" onclick="deleteSelected()" title="${escapeAttr(t(lang, 'drive.delete'))}">
        <span class="material-icons-round">delete_outline</span><span>${escapeHtml(t(lang, 'drive.delete'))}</span>
      </button>
      <div class="download-progress" id="downloadProgress" aria-live="polite">
        <span class="material-icons-round">downloading</span>
        <div class="download-progress-main">
          <div class="download-progress-top">
            <span class="download-progress-name" id="downloadProgressName"></span>
            <span class="download-progress-stats" id="downloadProgressStats"></span>
          </div>
          <div class="download-progress-bar">
            <div class="download-progress-fill" id="downloadProgressFill"></div>
          </div>
        </div>
      </div>
    </div>

    ${isEmpty ? `
    <div class="empty-state">
      <span class="material-icons-round">cloud_upload</span>
      <h3>${escapeHtml(t(lang, 'drive.emptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'drive.emptyDesc'))}</p>
      <button class="fab" onclick="openUpload()" style="margin-top:8px">
        <span class="material-icons-round">upload</span> ${escapeHtml(t(lang, 'drive.uploadNow'))}
      </button>
    </div>
    ` : `
    <!-- Grid View -->
    <div id="fileGrid" class="file-grid">
      ${folders.map(renderFolderCard).join('')}
      ${files.map(renderFileCard).join('')}
    </div>

    <!-- List View -->
    <div id="fileList" style="display:none">
      <table class="file-list">
        <thead>
          <tr>
            <th class="file-row-checkcell"><button class="row-check all" type="button" title="${escapeAttr(t(lang, 'drive.selectAll'))}" onclick="event.stopPropagation();toggleSelectAll()"><span class="material-icons-round">check</span></button></th>
            <th class="sort-th" data-sort="name" onclick="sortTable('name')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colName'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="size" onclick="sortTable('size')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colSize'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th class="sort-th" data-sort="date" onclick="sortTable('date')"><div class="th-inner">${escapeHtml(t(lang, 'drive.colDate'))} <span class="material-icons-round sort-arrow" style="font-size:14px">unfold_more</span></div></th>
            <th style="width:96px"></th>
          </tr>
        </thead>
        <tbody>
          ${folders.map(renderFolderRow).join('')}
          ${files.map(renderFileRow).join('')}
        </tbody>
      </table>
    </div>
    <div class="empty-state filter-empty-state" id="filterEmptyState" style="display:none">
      <span class="material-icons-round">search_off</span>
      <h3>${escapeHtml(t(lang, 'filter.emptyTitle'))}</h3>
      <p>${escapeHtml(t(lang, 'filter.emptyDesc'))}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:8px">
        <button class="btn-outlined" id="clearFilterBtn" onclick="clearCurrentFilter()">
          <span class="material-icons-round">filter_alt_off</span> ${escapeHtml(t(lang, 'filter.clearBtn'))}
        </button>
        <button class="fab" style="box-shadow:none" onclick="openGlobalSearch(document.getElementById('dirSearchInput')?.value || '')">
          <span class="material-icons-round">manage_search</span> ${escapeHtml(t(lang, 'search.searchWholeDrive'))}
        </button>
      </div>
    </div>
    `}
  </main>
</div>

<!-- Selection Bar -->
<div class="selection-bar" id="selectionBar">
  <button class="icon-btn" onclick="clearSelection()" title="${escapeAttr(t(lang, 'drive.clearSelection'))}">
    <span class="material-icons-round">close</span>
  </button>
  <button class="icon-btn" onclick="toggleSelectAll()" title="${escapeAttr(t(lang, 'drive.selectAllToggle'))}">
    <span class="material-icons-round">select_all</span>
  </button>
  <span class="selection-bar-count" id="selectionCount">${escapeHtml(t(lang, 'drive.selectedBarCount', { n: 0 }))}</span>
  <button class="icon-btn" onclick="copySelected()" title="${escapeAttr(t(lang, 'drive.copy'))}">
    <span class="material-icons-round">content_copy</span>
  </button>
  <button class="icon-btn" onclick="cutSelected()" title="${escapeAttr(t(lang, 'drive.cut'))}">
    <span class="material-icons-round">content_cut</span>
  </button>
  <button class="icon-btn" onclick="pasteFiles()" title="${escapeAttr(t(lang, 'drive.paste'))}" id="pasteBtnIsland" disabled>
    <span class="material-icons-round">content_paste</span>
  </button>
  <button class="icon-btn" onclick="openMoveModal()" title="${escapeAttr(t(lang, 'drive.moveTo'))}">
    <span class="material-icons-round">drive_file_move</span>
  </button>
  <button class="icon-btn" id="selectionRenameBtn" onclick="renameSelected()" title="${escapeAttr(t(lang, 'drive.rename'))}" disabled>
    <span class="material-icons-round">drive_file_rename_outline</span>
  </button>
  <button class="icon-btn" id="selectionBatchRenameBtn" onclick="openBatchRenameModal()" title="${escapeAttr(t(lang, 'batchRename.btnTitle'))}" style="display:none">
    <span class="material-icons-round">format_list_numbered</span>
  </button>
  <button class="icon-btn" onclick="downloadSelected()" title="${escapeAttr(t(lang, 'drive.download'))}">
    <span class="material-icons-round">download</span>
  </button>
  <button class="icon-btn" onclick="deleteSelected()" title="${escapeAttr(t(lang, 'drive.delete'))}">
    <span class="material-icons-round">delete_outline</span>
  </button>
</div>

<!-- Floating Upload Mini Progress Bar -->
<div class="upload-mini-bar" id="uploadMiniBar" onclick="openUpload()">
  <span class="material-icons-round spin-subtle" id="uploadMiniIcon">cloud_upload</span>
  <div class="upload-mini-main">
    <div class="upload-mini-text" id="uploadMiniText">${escapeHtml(t(lang, 'upload.modalTitle'))}</div>
    <div class="upload-mini-track"><div class="upload-mini-fill" id="uploadMiniFill"></div></div>
  </div>
  <button class="icon-btn" type="button" title="${escapeAttr(t(lang, 'upload.cancelAll'))}" onclick="event.stopPropagation();cancelAllUploads()">
    <span class="material-icons-round">close</span>
  </button>
</div>

<!-- Upload Modal -->
<div class="modal-overlay" id="uploadModal" onclick="if(event.target===this)closeUpload()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">cloud_upload</span>
      <span class="modal-title">${escapeHtml(t(lang, 'upload.modalTitle'))}</span>
    </div>
    <div class="modal-body">
      <div class="upload-zone" onclick="document.getElementById('fileInput').click()"
        ondrop="handleDrop(event)" ondragover="handleDragOver(event)" ondragleave="handleDragLeave()">
        <span class="material-icons-round">upload_file</span>
        <h4>${escapeHtml(t(lang, 'upload.dropTitle'))}</h4>
        <p>${escapeHtml(t(lang, 'upload.dropDescFolder'))}</p>
      </div>
      <div class="upload-policy-row">
        <label class="field-label" for="uploadConflictPolicy" style="margin:0">${escapeHtml(t(lang, 'upload.conflictPolicyLabel'))}</label>
        <select class="text-field upload-policy-select" id="uploadConflictPolicy">
          <option value="ask">${escapeHtml(t(lang, 'upload.conflictAsk'))}</option>
          <option value="rename">${escapeHtml(t(lang, 'upload.conflictRename'))}</option>
          <option value="overwrite">${escapeHtml(t(lang, 'upload.conflictOverwrite'))}</option>
          <option value="skip">${escapeHtml(t(lang, 'upload.conflictSkip'))}</option>
        </select>
      </div>
      <input type="file" id="fileInput" multiple style="display:none" onchange="handleFileInput(event)">
      <input type="file" id="folderInput" webkitdirectory directory multiple style="display:none" onchange="handleFolderInput(event)">
      <div class="progress-list" id="progressList"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" id="uploadCancelAllBtn" onclick="cancelAllUploads()" style="display:none;color:var(--error);border-color:var(--error)">
        <span class="material-icons-round">cancel</span> ${escapeHtml(t(lang, 'upload.cancelAll'))}
      </button>
      <button class="btn-outlined" onclick="closeUpload()">${escapeHtml(t(lang, 'common.close'))}</button>
      <button class="btn-outlined" onclick="document.getElementById('folderInput').click()">
        <span class="material-icons-round">drive_folder_upload</span> ${escapeHtml(t(lang, 'upload.chooseFolder'))}
      </button>
      <button class="fab" style="box-shadow:none" onclick="document.getElementById('fileInput').click()">
        <span class="material-icons-round">folder_open</span> ${escapeHtml(t(lang, 'upload.chooseFiles'))}
      </button>
    </div>
  </div>
</div>

<!-- New Folder Modal -->
<div class="modal-overlay" id="newFolderModal" onclick="if(event.target===this)closeNewFolder()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:#F9AB00">create_new_folder</span>
      <span class="modal-title">${escapeHtml(t(lang, 'folderModal.title'))}</span>
    </div>
    <div class="modal-body">
      <label class="field-label" for="folderNameInput">${escapeHtml(t(lang, 'folderModal.nameLabel'))}</label>
      <input class="text-field" id="folderNameInput" type="text" placeholder="${escapeAttr(t(lang, 'folderModal.namePlaceholder'))}"
        onkeydown="if(event.key==='Enter')createFolder()">
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeNewFolder()">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="fab" style="box-shadow:none" onclick="createFolder()">
        <span class="material-icons-round">check</span> ${escapeHtml(t(lang, 'folderModal.createBtn'))}
      </button>
    </div>
  </div>
</div>

<!-- New Note / Text File Modal -->
<div class="modal-overlay" id="newFileModal" onclick="if(event.target===this)closeNewFileModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">note_add</span>
      <span class="modal-title">${escapeHtml(t(lang, 'newFile.title'))}</span>
    </div>
    <div class="modal-body">
      <label class="field-label" for="newFileNameInput">${escapeHtml(t(lang, 'newFile.nameLabel'))}</label>
      <input class="text-field" id="newFileNameInput" type="text" placeholder="${escapeAttr(t(lang, 'newFile.namePlaceholder'))}"
        onkeydown="if(event.key==='Enter')createNewTextFile()">
      <div class="new-file-presets" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        <button type="button" class="btn-outlined" style="height:28px;font-size:12px;padding:0 10px" onclick="applyNewFilePreset('note.md')">Markdown (.md)</button>
        <button type="button" class="btn-outlined" style="height:28px;font-size:12px;padding:0 10px" onclick="applyNewFilePreset('readme.txt')">Text (.txt)</button>
        <button type="button" class="btn-outlined" style="height:28px;font-size:12px;padding:0 10px" onclick="applyNewFilePreset('config.json')">JSON (.json)</button>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeNewFileModal()">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="fab" style="box-shadow:none" onclick="createNewTextFile()">
        <span class="material-icons-round">check</span> ${escapeHtml(t(lang, 'newFile.createBtn'))}
      </button>
    </div>
  </div>
</div>

<!-- Batch Rename Modal -->
<div class="modal-overlay" id="batchRenameModal" onclick="if(event.target===this)closeBatchRenameModal()">
  <div class="modal" style="max-width:560px">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">drive_file_rename_outline</span>
      <span class="modal-title">${escapeHtml(t(lang, 'batchRename.title'))}</span>
    </div>
    <div class="modal-body">
      <label class="field-label" for="batchRenameMode">${escapeHtml(t(lang, 'batchRename.modeLabel'))}</label>
      <select class="text-field" id="batchRenameMode" onchange="updateBatchRenamePreview()" style="margin-bottom:10px">
        <option value="prefix_suffix">${escapeHtml(t(lang, 'batchRename.modePrefixSuffix'))}</option>
        <option value="replace">${escapeHtml(t(lang, 'batchRename.modeReplace'))}</option>
        <option value="sequence">${escapeHtml(t(lang, 'batchRename.modeSequence'))}</option>
      </select>
      <div id="batchRenamePrefixFields" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div>
          <label class="field-label" for="batchPrefixInput">${escapeHtml(t(lang, 'batchRename.prefixLabel'))}</label>
          <input class="text-field" id="batchPrefixInput" type="text" oninput="updateBatchRenamePreview()" placeholder="2026_">
        </div>
        <div>
          <label class="field-label" for="batchSuffixInput">${escapeHtml(t(lang, 'batchRename.suffixLabel'))}</label>
          <input class="text-field" id="batchSuffixInput" type="text" oninput="updateBatchRenamePreview()" placeholder="_final">
        </div>
      </div>
      <div id="batchRenameReplaceFields" style="display:none;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div>
          <label class="field-label" for="batchFindInput">${escapeHtml(t(lang, 'batchRename.findLabel'))}</label>
          <input class="text-field" id="batchFindInput" type="text" oninput="updateBatchRenamePreview()">
        </div>
        <div>
          <label class="field-label" for="batchReplaceInput">${escapeHtml(t(lang, 'batchRename.replaceLabel'))}</label>
          <input class="text-field" id="batchReplaceInput" type="text" oninput="updateBatchRenamePreview()">
        </div>
      </div>
      <div id="batchRenameSeqFields" style="display:none;grid-template-columns:2fr 1fr;gap:8px;margin-bottom:10px">
        <div>
          <label class="field-label" for="batchSeqBaseInput">${escapeHtml(t(lang, 'batchRename.seqBaseLabel'))}</label>
          <input class="text-field" id="batchSeqBaseInput" type="text" oninput="updateBatchRenamePreview()" placeholder="photo">
        </div>
        <div>
          <label class="field-label" for="batchSeqStartInput">${escapeHtml(t(lang, 'batchRename.seqStartLabel'))}</label>
          <input class="text-field" id="batchSeqStartInput" type="number" min="0" value="1" oninput="updateBatchRenamePreview()">
        </div>
      </div>
      <div class="field-label">${escapeHtml(t(lang, 'batchRename.previewLabel'))}</div>
      <div class="batch-rename-preview" id="batchRenamePreview"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeBatchRenameModal()">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="fab" style="box-shadow:none" id="batchRenameSubmitBtn" onclick="submitBatchRename()">
        <span class="material-icons-round">check</span> ${escapeHtml(t(lang, 'batchRename.applyBtn'))}
      </button>
    </div>
  </div>
</div>

<!-- Special List Modal (Recent / Large / Starred) -->
<div class="modal-overlay" id="specialListModal" onclick="if(event.target===this)closeSpecialListModal()">
  <div class="modal" style="max-width:680px">
    <div class="modal-header">
      <span class="material-icons-round" id="specialListIcon" style="color:var(--primary)">schedule</span>
      <span class="modal-title" id="specialListTitle">${escapeHtml(t(lang, 'specialList.recentTitle'))}</span>
      <button class="icon-btn" style="margin-left:auto" onclick="closeSpecialListModal()" title="${escapeAttr(t(lang, 'common.close'))}">
        <span class="material-icons-round">close</span>
      </button>
    </div>
    <div class="special-list-tabs">
      <button type="button" class="special-tab-btn" id="specialTabRecent" onclick="openSpecialListModal('recent')">
        <span class="material-icons-round">schedule</span> ${escapeHtml(t(lang, 'specialList.recentTab'))}
      </button>
      <button type="button" class="special-tab-btn" id="specialTabLarge" onclick="openSpecialListModal('large')">
        <span class="material-icons-round">bar_chart</span> ${escapeHtml(t(lang, 'specialList.largeTab'))}
      </button>
      <button type="button" class="special-tab-btn" id="specialTabStarred" onclick="openSpecialListModal('starred')">
        <span class="material-icons-round">star</span> ${escapeHtml(t(lang, 'specialList.starredTab'))}
      </button>
    </div>
    <div class="modal-body" id="specialListBody" style="max-height:58vh;overflow:auto;padding-top:8px"></div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeSpecialListModal()">${escapeHtml(t(lang, 'common.close'))}</button>
    </div>
  </div>
</div>

<!-- Rename Modal -->
<div class="modal-overlay" id="renameModal" onclick="if(event.target===this)closeRenameModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">drive_file_rename_outline</span>
      <span class="modal-title">${escapeHtml(t(lang, 'clipboard.renameModalTitle'))}</span>
    </div>
    <div class="modal-body">
      <label class="field-label">${escapeHtml(t(lang, 'clipboard.renameCurrentLabel'))}</label>
      <div class="text-field" id="renameOriginalName" style="background:var(--background);color:var(--on-surface-variant);margin-bottom:12px;word-break:break-all"></div>
      <label class="field-label" for="renameNameInput">${escapeHtml(t(lang, 'clipboard.renameNameLabel'))}</label>
      <input class="text-field" id="renameNameInput" type="text" placeholder="${escapeAttr(t(lang, 'clipboard.renamePlaceholder'))}"
        onkeydown="if(event.key==='Enter')submitRenameModal()">
      <p class="login-error" id="renameModalError" style="min-height:18px;margin-top:8px;text-align:left"></p>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeRenameModal()">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="fab" id="renameSubmitBtn" style="box-shadow:none" onclick="submitRenameModal()">
        <span class="material-icons-round">check</span> <span id="renameSubmitBtnText">${escapeHtml(t(lang, 'clipboard.renameSubmitBtn'))}</span>
      </button>
    </div>
  </div>
</div>

<!-- Move / Copy Target Folder Picker Modal -->
<div class="modal-overlay" id="moveModal" onclick="if(event.target===this)closeMoveModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">drive_file_move</span>
      <span class="modal-title">${escapeHtml(t(lang, 'move.modalTitle'))}</span>
    </div>
    <div class="modal-body">
      <div class="move-summary" id="moveSummary"></div>
      <div class="move-path-bar">
        <button class="icon-btn" id="moveUpBtn" type="button" onclick="navigateMovePickerUp()" title="${escapeAttr(t(lang, 'move.parentDir'))}">
          <span class="material-icons-round">arrow_upward</span>
        </button>
        <div class="move-current-path" id="moveCurrentPath">/</div>
        <button class="btn-outlined move-mkdir-btn" type="button" onclick="createFolderInMovePicker()">
          <span class="material-icons-round">create_new_folder</span> ${escapeHtml(t(lang, 'drive.newFolder'))}
        </button>
      </div>
      <div class="move-folder-list" id="moveFolderList"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeMoveModal()">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="btn-outlined" id="copyHereBtn" onclick="submitMoveModal('copy')">
        <span class="material-icons-round">content_copy</span> ${escapeHtml(t(lang, 'move.copyHere'))}
      </button>
      <button class="fab" style="box-shadow:none" id="moveHereBtn" onclick="submitMoveModal('cut')">
        <span class="material-icons-round">drive_file_move</span> ${escapeHtml(t(lang, 'move.moveHere'))}
      </button>
    </div>
  </div>
</div>

<!-- Recycle Bin (Trash) Modal -->
<div class="modal-overlay" id="trashModal" onclick="if(event.target===this)closeTrashModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--error)">delete_sweep</span>
      <span class="modal-title">${escapeHtml(t(lang, 'trash.modalTitle'))}</span>
    </div>
    <div class="modal-body">
      <p class="share-hint" style="margin-bottom:10px">${escapeHtml(t(lang, 'trash.desc'))}</p>
      <div class="trash-list" id="trashList"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeTrashModal()">${escapeHtml(t(lang, 'common.close'))}</button>
      <button class="btn-outlined" id="trashRestoreAllBtn" onclick="restoreAllTrash()" style="display:none">
        <span class="material-icons-round">restore</span> ${escapeHtml(t(lang, 'trash.restoreAll'))}
      </button>
      <button class="fab" style="box-shadow:none;background:var(--error);display:none" id="trashEmptyBtn" onclick="emptyTrash()">
        <span class="material-icons-round">delete_forever</span> ${escapeHtml(t(lang, 'trash.emptyBtn'))}
      </button>
    </div>
  </div>
</div>

<!-- Global Search Modal -->
<div class="modal-overlay" id="searchModal" onclick="if(event.target===this)closeGlobalSearch()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">manage_search</span>
      <span class="modal-title">${escapeHtml(t(lang, 'search.globalTitle'))}</span>
    </div>
    <div class="modal-body">
      <div class="global-search-controls">
        <input class="text-field" id="globalSearchInput" type="search" placeholder="${escapeAttr(t(lang, 'search.globalPlaceholder'))}"
          oninput="scheduleGlobalSearch()" onkeydown="if(event.key==='Enter')runGlobalSearch()">
        <select class="text-field" id="globalSearchType" onchange="runGlobalSearch()" style="width:auto;min-width:110px">
          <option value="all">${escapeHtml(t(lang, 'filter.all'))}</option>
          <option value="folder">${escapeHtml(t(lang, 'filter.folder'))}</option>
          <option value="image">${escapeHtml(t(lang, 'filter.image'))}</option>
          <option value="video">${escapeHtml(t(lang, 'filter.video'))}</option>
          <option value="audio">${escapeHtml(t(lang, 'filter.audio'))}</option>
          <option value="doc">${escapeHtml(t(lang, 'filter.doc'))}</option>
          <option value="archive">${escapeHtml(t(lang, 'filter.archive'))}</option>
        </select>
        <label class="search-scope-check">
          <input type="checkbox" id="globalSearchScopeCurrent" onchange="runGlobalSearch()">
          <span>${escapeHtml(t(lang, 'search.currentScopeOnly'))}</span>
        </label>
      </div>
      <div class="search-results-list" id="globalSearchResults">
        <div class="search-empty-hint">${escapeHtml(t(lang, 'search.typePrompt'))}</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeGlobalSearch()">${escapeHtml(t(lang, 'common.close'))}</button>
    </div>
  </div>
</div>

<!-- File / Folder Details Modal -->
<div class="modal-overlay" id="infoModal" onclick="if(event.target===this)closeInfoModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">info</span>
      <span class="modal-title">${escapeHtml(t(lang, 'info.modalTitle'))}</span>
    </div>
    <div class="modal-body" id="infoModalBody">
      <div class="search-empty-hint">${escapeHtml(t(lang, 'common.loading'))}</div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeInfoModal()">${escapeHtml(t(lang, 'common.close'))}</button>
    </div>
  </div>
</div>

<!-- Share Modal -->
<div class="modal-overlay" id="shareModal" onclick="if(event.target===this)closeShareModal()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">ios_share</span>
      <span class="modal-title" id="shareModalTitle">${escapeHtml(t(lang, 'share.modalSettingsTitle'))}</span>
    </div>
    <div class="modal-body">
      <div class="share-summary">
        <span class="material-icons-round">insert_drive_file</span>
        <div class="share-summary-main">
          <div class="share-summary-label">${escapeHtml(t(lang, 'share.targetLabel'))}</div>
          <div class="share-summary-path" id="shareTargetPath"></div>
        </div>
      </div>
      <input class="text-field" id="shareSearchInput" type="search" placeholder="${escapeAttr(t(lang, 'share.searchPlaceholder'))}" aria-label="${escapeAttr(t(lang, 'share.searchAria'))}" style="display:none;margin-bottom:14px" oninput="renderShareRecords(shareRecordsCache)">
      <div class="share-form-grid" id="shareFormGrid">
        <div class="full">
          <label class="field-label" for="shareSuffixInput">${escapeHtml(t(lang, 'share.suffixLabel'))}</label>
          <input class="text-field" id="shareSuffixInput" type="text" maxlength="64" placeholder="${escapeAttr(t(lang, 'share.suffixPlaceholder'))}" autocomplete="off" spellcheck="false">
          <div class="share-hint">${escapeHtml(t(lang, 'share.suffixHint'))}</div>
        </div>
        <div class="full">
          <label class="field-label" for="sharePasswordInput">${escapeHtml(t(lang, 'login.pwdLabel'))}</label>
          <input class="text-field" id="sharePasswordInput" type="password" placeholder="${escapeAttr(t(lang, 'share.pwdPlaceholderDefault'))}">
          <div class="share-hint" id="sharePasswordHint">${escapeHtml(t(lang, 'share.pwdHintCreate'))}</div>
          <label class="share-hint" id="shareClearPasswordLabel" style="display:none;align-items:center;gap:6px">
            <input type="checkbox" id="shareClearPasswordInput"> ${escapeHtml(t(lang, 'share.clearPwd'))}
          </label>
        </div>
        <div>
          <label class="field-label" for="shareDaysInput">${escapeHtml(t(lang, 'share.daysLabel'))}</label>
          <input class="text-field" id="shareDaysInput" type="number" min="0" step="1" placeholder="0">
          <div class="share-hint">${escapeHtml(t(lang, 'share.daysHint'))}</div>
        </div>
        <div>
          <label class="field-label" for="shareMaxAccessInput">${escapeHtml(t(lang, 'share.maxAccessLabel'))}</label>
          <input class="text-field" id="shareMaxAccessInput" type="number" min="0" step="1" placeholder="0">
          <div class="share-hint">${escapeHtml(t(lang, 'share.maxAccessHint'))}</div>
        </div>
      </div>
      <div class="share-result" id="shareResult">
        <div class="share-hint">${escapeHtml(t(lang, 'share.createdHint'))}</div>
        <div class="share-link-row">
          <input class="text-field" id="shareLinkInput" type="text" readonly>
          <button class="btn-outlined" onclick="copyCreatedShareLink()">
            <span class="material-icons-round">content_copy</span> ${escapeHtml(t(lang, 'common.copy'))}
          </button>
          <button class="btn-outlined" type="button" onclick="toggleShareQrPanel()">
            <span class="material-icons-round">qr_code_2</span> QR
          </button>
        </div>
        <div class="share-qr-panel" id="shareQrPanel" style="display:none"></div>
      </div>
      <div class="share-records" id="shareRecords">
        <div class="share-record-empty">${escapeHtml(t(lang, 'share.loadingRecords'))}</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" id="shareNewBtn" onclick="resetShareForm()" style="display:none">${escapeHtml(t(lang, 'share.newBtn'))}</button>
      <button class="btn-outlined" onclick="closeShareModal()">${escapeHtml(t(lang, 'common.close'))}</button>
      <button class="fab" style="box-shadow:none" id="shareCreateBtn" onclick="submitShareForm()">
        <span class="material-icons-round">ios_share</span> ${escapeHtml(t(lang, 'share.createBtn'))}
      </button>
    </div>
  </div>
</div>

<!-- Storage Nodes Modal -->
<div class="modal-overlay" id="storageNodesModal" onclick="if(event.target===this)closeStorageNodes()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">hub</span>
      <span class="modal-title">${escapeHtml(t(lang, 'nodes.modalTitle'))}</span>
    </div>
    <div class="modal-body">
      <div class="node-list" id="storageNodeList"></div>
      <!-- R2 File Viewer (hidden by default) -->
      <div class="r2file-view" id="r2fileView">
        <div class="r2file-toolbar">
          <button class="icon-btn" title="${escapeAttr(t(lang, 'nodes.backToList'))}" onclick="backToNodeList()">
            <span class="material-icons-round">arrow_back</span>
          </button>
          <span class="node-row-title" id="r2fileTitle">${escapeHtml(t(lang, 'nodes.r2FilesTitle'))}</span>
        </div>
        <div class="r2file-stats" id="r2fileStats"></div>
        <div class="r2file-list" id="r2fileList"></div>
        <div class="r2file-load-more" id="r2fileLoadMore" style="display:none">
          <button id="r2fileLoadBtn" onclick="loadNodeR2Files()">${escapeHtml(t(lang, 'nodes.loadMore'))}</button>
        </div>
      </div>
      <!-- End R2 File Viewer -->
      <div class="node-form-grid">
        <div>
          <label class="field-label" for="nodeNameInput">${escapeHtml(t(lang, 'nodes.nameLabel'))}</label>
          <input class="text-field" id="nodeNameInput" type="text" placeholder="${escapeAttr(t(lang, 'nodes.namePlaceholder'))}">
        </div>
        <div>
          <label class="field-label" for="nodeWeightInput">${escapeHtml(t(lang, 'nodes.weightLabel'))}</label>
          <input class="text-field" id="nodeWeightInput" type="number" min="1" max="100" value="1">
        </div>
        <div class="full">
          <label class="field-label" for="nodeUrlInput">${escapeHtml(t(lang, 'nodes.urlLabel'))}</label>
          <input class="text-field" id="nodeUrlInput" type="url" placeholder="https://node.example.workers.dev">
        </div>
        <div class="full">
          <label class="field-label" for="nodeTokenInput">${escapeHtml(t(lang, 'nodes.tokenLabel'))}</label>
          <input class="text-field" id="nodeTokenInput" type="password" placeholder="STORAGE_NODE_TOKEN">
          <div class="share-hint" id="nodeTokenHint" style="display:none">${escapeHtml(t(lang, 'nodes.tokenKeepHint'))}</div>
        </div>
        <div class="full">
          <label class="share-hint" style="display:flex;align-items:center;gap:8px;margin-top:0">
            <input type="checkbox" id="nodeEnabledInput" checked> ${escapeHtml(t(lang, 'nodes.enabled'))}
          </label>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" id="cancelNodeEditBtn" onclick="resetStorageNodeForm()" style="display:none">${escapeHtml(t(lang, 'common.cancel'))}</button>
      <button class="btn-outlined" onclick="closeStorageNodes()">${escapeHtml(t(lang, 'common.close'))}</button>
      <button class="fab" id="saveNodeBtn" style="box-shadow:none" onclick="saveStorageNode()">
        <span class="material-icons-round">add</span> <span id="saveNodeBtnText">${escapeHtml(t(lang, 'nodes.addNodeBtn'))}</span>
      </button>
    </div>
  </div>
</div>

<!-- UI Settings Modal -->
<div class="modal-overlay" id="settingsModal" onclick="if(event.target===this)closeSettings()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--primary)">palette</span>
      <span class="modal-title">${escapeHtml(t(lang, 'settings.title'))}</span>
    </div>
    <div class="modal-body">
      <label class="field-label" for="uiLangSelect">${escapeHtml(t(lang, 'settings.langLabel'))}</label>
      <select class="text-field" id="uiLangSelect" onchange="setAppLanguage(this.value)">
        <option value="zh-TW"${lang === 'zh-TW' ? ' selected' : ''}>${escapeHtml(t(lang, 'settings.langZhTW'))}</option>
        <option value="zh-CN"${lang === 'zh-CN' ? ' selected' : ''}>${escapeHtml(t(lang, 'settings.langZhCN'))}</option>
      </select>
      <div class="share-hint" style="margin-bottom:16px">${escapeHtml(t(lang, 'settings.langHint'))}</div>
      <label class="field-label" for="uiThemeSelect">${escapeHtml(t(lang, 'settings.themeLabel'))}</label>
      <select class="text-field" id="uiThemeSelect" onchange="saveUiTheme(this.value)">
        <option value="default">${escapeHtml(t(lang, 'settings.themeDefault'))}</option>
        <option value="hollow">By Hollow_Lie</option>
      </select>
      <div class="share-hint" style="margin-bottom:16px">${escapeHtml(t(lang, 'settings.themeHint'))}</div>
      <label class="field-label">${escapeHtml(t(lang, 'settings.bgLabel'))}</label>
      <div class="bg-preview empty" id="bgPreview">${escapeHtml(t(lang, 'settings.noBg'))}</div>
      <input type="file" id="bgFileInput" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" style="display:none" onchange="handleBgFileInput(event)">
      <div class="settings-actions">
        <button class="btn-outlined" onclick="document.getElementById('bgFileInput').click()"><span class="material-icons-round">image</span> ${escapeHtml(t(lang, 'settings.chooseImg'))}</button>
        <button class="btn-outlined" onclick="clearDriveBackground()"><span class="material-icons-round">hide_image</span> ${escapeHtml(t(lang, 'settings.clearBg'))}</button>
      </div>
      <div class="share-hint">${escapeHtml(t(lang, 'settings.bgHint'))}</div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeSettings()">${escapeHtml(t(lang, 'common.close'))}</button>
    </div>
  </div>
</div>

<!-- Orphan File Cleanup Modal -->
<div class="modal-overlay" id="orphanModal" onclick="if(event.target===this)closeOrphanCleanup()">
  <div class="modal">
    <div class="modal-header">
      <span class="material-icons-round" style="color:var(--warning)">cleaning_services</span>
      <span class="modal-title">${escapeHtml(t(lang, 'orphan.title'))}</span>
    </div>
    <div class="modal-body">
      <p style="font-size:13px;color:var(--on-surface-variant);margin-bottom:12px">
        ${escapeHtml(t(lang, 'orphan.desc'))}
      </p>
      <div class="orphan-stats" id="orphanStats"></div>
      <label class="orphan-select-all" id="orphanSelectAllLabel" style="display:none">
        <input type="checkbox" id="orphanCheckAll" onchange="toggleOrphanSelectAll()">
        <span>${escapeHtml(t(lang, 'drive.selectAllToggle'))}</span>
      </label>
      <div class="orphan-list" id="orphanList">
        <div style="padding:16px;color:var(--on-surface-variant);text-align:center">${escapeHtml(t(lang, 'orphan.prompt'))}</div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-outlined" onclick="closeOrphanCleanup()">${escapeHtml(t(lang, 'common.close'))}</button>
      <button class="btn-outlined" id="orphanScanBtn" onclick="scanOrphans()" style="color:var(--warning);border-color:var(--warning)">
        <span class="material-icons-round">search</span> ${escapeHtml(t(lang, 'orphan.startScan'))}
      </button>
      <button class="fab" style="box-shadow:none;background:var(--error)" id="orphanDeleteBtn" onclick="deleteSelectedOrphans()" disabled>
        <span class="material-icons-round">delete_forever</span> ${escapeHtml(t(lang, 'orphan.deleteSelected'))}
      </button>
    </div>
  </div>
</div>`, effectiveSiteTitle, lang);
}

// ── Session (Cookie-based) ──
// ── Shared Folder Config ──
const SHARED_PREFIX = 'shared'; // Shared folder name - accessible without login
const STORAGE_TOTAL_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB per account/node

const SESSION_COOKIE = 'r2drive_session';
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;
const STORAGE_NODES_KV_KEY = 'storage_nodes';
const MULTIPART_SESSION_PREFIX = 'multipart_session_';
const R2_MULTIPART_SESSION_PREFIX = 'r2multipart_session_';
const D1_KV_TABLE = 'r2drive_kv';
const MAIN_STORAGE_NODE_ID = 'main';
const FS_FILE_PREFIX = 'r2drive:fs:file:';
const FS_FOLDER_PREFIX = 'r2drive:fs:folder:';
const FS_DIR_PREFIX = 'r2drive:fs:dir:';
const TRASH_ITEM_PREFIX = 'r2drive:trash:';
const NODE_PART_PREFIX = 'r2drive_node_part_';
const STORAGE_NODE_USAGE_PREFIX = 'storage_node_usage:';
const SHARE_LINK_PREFIX = 'share_link:';
const SHARE_AUTH_COOKIE_PREFIX = 'r2drive_share_';
const UI_SETTINGS_KV_KEY = 'ui_settings';
const UI_DRIVE_BG_R2_KEY = 'r2drive_ui_background.jpg';
const MANIFEST_CONTENT_TYPE = 'application/vnd.r2drive.manifest+json';
const MANIFEST_VERSION = 1;
const DOWNLOAD_RANGE_SIZE_BYTES = 32 * 1024 * 1024;
const DOWNLOAD_OUTPUT_CHUNK_BYTES = 256 * 1024;
const DOWNLOAD_NODE_FETCH_RETRIES = 3;
const DISTRIBUTED_UPLOAD_THRESHOLD_BYTES = 512 * 1024; // 512 KB - 超过此大小的文件使用分布式存储
const BACKUP_DIRS_PREFIX = 'backup_dirs:'; // 备份目录同步 - 跨设备保留同步目录

const SESSION_FUTURE_SKEW_MS = 5 * 60 * 1000;

function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a = '', b = '') {
  const left = String(a || '');
  const right = String(b || '');
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

async function hmacHex(secret, data) {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret || '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', keyMaterial, encoder.encode(String(data || '')));
  return bytesToHex(sig);
}

const REVOKED_SESSION_PREFIX = 'revoked_session:';

async function deriveDomainSecret(rawSecret, domain) {
  return sha256Hex(`${domain}\n${String(rawSecret || '')}`);
}

async function sha256Hex(data) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(data || '')));
  return bytesToHex(digest);
}

function parseTokenPayload(token = '') {
  try {
    if (!token) return null;
    const parsed = JSON.parse(atob(token));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function generateToken(password, secret) {
  const t = Date.now();
  const n = crypto.randomUUID().replace(/-/g, '');
  const signingKey = await deriveDomainSecret(secret, 'r2drive:admin-session:v2');
  const s = await hmacHex(signingKey, `session:v2:${t}:${n}`);
  return btoa(JSON.stringify({ v: 2, t, n, s }));
}

async function verifyToken(token, secret) {
  try {
    if (!token || !secret) return false;
    const parsed = parseTokenPayload(token);
    if (!parsed) return false;
    const { v, t, n, s } = parsed;
    const issuedAt = Number(t);
    const now = Date.now();
    if (v !== 2) return false;
    if (!Number.isFinite(issuedAt)) return false;
    if (issuedAt > now + SESSION_FUTURE_SKEW_MS) return false;
    if (now - issuedAt > SESSION_DURATION) return false;
    if (!/^[a-f0-9]{64}$/i.test(String(s || ''))) return false;
    if (!/^[a-f0-9]{32,64}$/i.test(String(n || ''))) return false;
    const signingKey = await deriveDomainSecret(secret, 'r2drive:admin-session:v2');
    const expected = await hmacHex(signingKey, `session:v2:${issuedAt}:${n}`);
    return constantTimeEqual(String(s).toLowerCase(), expected);
  } catch { return false; }
}

async function revokeSessionToken(env, token, secret) {
  if (!token || !secret || !hasMetadataStore(env)) return;
  if (!await verifyToken(token, secret)) return;
  const parsed = parseTokenPayload(token);
  if (!parsed?.n) return;
  const issuedAt = Number(parsed.t || 0);
  const expiresAtMs = issuedAt + SESSION_DURATION;
  const remainingSec = Math.max(60, Math.ceil((expiresAtMs - Date.now()) / 1000));
  await kvPutRaw(env, REVOKED_SESSION_PREFIX + parsed.n, '1', { expirationTtl: remainingSec });
}

function getCookie(request, name) {
  const cookie = request.headers.get('Cookie') || '';
  const escaped = String(name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function isUnsafeMethod(method = '') {
  return !['GET', 'HEAD', 'OPTIONS'].includes(String(method || '').toUpperCase());
}

function isSameOriginRequest(request) {
  const explicit = request.headers.get('X-R2Drive-CSRF') || '';
  if (explicit === 'same-origin') return true;

  const url = new URL(request.url);
  const origin = request.headers.get('Origin') || '';
  if (origin) {
    try {
      return new URL(origin).origin === url.origin;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get('Referer') || '';
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch {
      return false;
    }
  }

  return false;
}

function csrfErrorResponse() {
  return jsonResponse({ ok: false, error: 'CSRF check failed' }, 403);
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json;charset=UTF-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function mapWithConcurrency(items, limit, mapper) {
  const list = Array.from(items || []);
  const concurrency = Math.max(1, Math.min(Number(limit) || 1, list.length || 1));
  let next = 0;
  const results = new Array(list.length);
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < list.length) {
      const index = next++;
      results[index] = await mapper(list[index], index);
    }
  }));
  return results;
}

function getDownloadRangeSize(env) {
  const configuredMb = Number(env.DOWNLOAD_RANGE_SIZE_MB || 0);
  const configured = configuredMb > 0 ? configuredMb * 1024 * 1024 : DOWNLOAD_RANGE_SIZE_BYTES;
  return Math.min(32 * 1024 * 1024, Math.max(1024 * 1024, Math.floor(configured)));
}

const SAFE_RASTER_BG_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif'
]);

function detectRasterImageMime(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || 0);
  if (bytes.byteLength < 12) return '';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47
      && bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A) {
    return 'image/png';
  }
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'image/jpeg';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38
      && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
    return 'image/gif';
  }
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
      && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return 'image/webp';
  }
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70
      && bytes[8] === 0x61 && bytes[9] === 0x76 && bytes[10] === 0x69
      && (bytes[11] === 0x66 || bytes[11] === 0x73)) {
    return 'image/avif';
  }
  return '';
}

async function executeD1StatementsChunked(DB, stmts, chunkSize = 500) {
  if (!stmts.length) return [];
  if (stmts.length <= chunkSize) return DB.batch(stmts);
  const allResults = [];
  for (let i = 0; i < stmts.length; i += chunkSize) {
    const chunk = stmts.slice(i, i + chunkSize);
    const res = await DB.batch(chunk);
    allResults.push(...res);
  }
  return allResults;
}

function isPrivateOrBlockedIpv4(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const parts = m.slice(1).map(n => Number(n));
  if (parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrBlockedHost(hostname = '') {
  const clean = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  if (clean === 'localhost' || clean.endsWith('.localhost') || clean.endsWith('.local')
      || clean.endsWith('.internal') || clean.endsWith('.home.arpa')) {
    return true;
  }
  if (/^\d+$/.test(clean) || /^0x[0-9a-f]+$/i.test(clean)) return true;
  if (isPrivateOrBlockedIpv4(clean)) return true;
  if (clean.includes(':')) {
    if (clean === '::' || clean === '::1') return true;
    const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(clean);
    if (mapped && isPrivateOrBlockedIpv4(mapped[1])) return true;
    if (/^(fc|fd|fe8|fe9|fea|feb)/i.test(clean)) return true;
    return true;
  }
  if (!clean.includes('.')) return true;
  return false;
}

function validateNodeUrl(rawUrl = '', requestUrl = '', lang = DEFAULT_LANG) {
  const trimmed = String(rawUrl || '').trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(t(lang, 'backend.invalidNodeUrl'));
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(t(lang, 'backend.invalidNodeUrl'));
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error(t(lang, 'backend.invalidNodeUrl'));
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error(t(lang, 'backend.invalidNodeUrl'));
  }
  if (requestUrl) {
    try {
      const reqOrigin = new URL(requestUrl).origin;
      if (parsed.origin === reqOrigin) {
        throw new Error(t(lang, 'backend.invalidNodeUrl'));
      }
    } catch (err) {
      if (err?.message === t(lang, 'backend.invalidNodeUrl')) throw err;
    }
  }
  return (parsed.origin + parsed.pathname).replace(/\/+$/, '');
}

async function fetchWithTimeout(resource, options = {}, timeoutMs = 15000) {
  if (options?.signal) return fetch(resource, options);
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return fetch(resource, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(resource, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeNodeUrl(url = '') {
  return String(url || '').trim().replace(/\/+$/, '');
}

function sanitizeNode(node = {}) {
  return {
    id: String(node.id || '').trim(),
    name: String(node.name || '').trim(),
    url: normalizeNodeUrl(node.url),
    token: String(node.token || '').trim(),
    enabled: node.enabled !== false,
    weight: Math.max(1, parseInt(node.weight || '1', 10) || 1),
    createdAt: String(node.createdAt || '').trim()
  };
}

function publicNode(node) {
  return {
    id: node.id,
    name: node.name,
    url: node.url,
    enabled: node.enabled !== false,
    weight: node.weight || 1,
    createdAt: node.createdAt || ''
  };
}

function mainStorageNode(lang = DEFAULT_LANG) {
  return {
    id: MAIN_STORAGE_NODE_ID,
    name: t(lang, 'common.mainAccount'),
    url: '',
    token: '',
    enabled: true,
    createdAt: '1970-01-01T00:00:00.000Z',
    storageType: 'r2'
  };
}

async function getStorageNodes(env, includeDisabled = false) {
  if (!hasMetadataStore(env)) return [];
  const raw = await requireFsKv(env).get(STORAGE_NODES_KV_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const nodes = parsed.map(sanitizeNode).filter(node => node.id && node.url && node.token);
    return includeDisabled ? nodes : nodes.filter(node => node.enabled !== false);
  } catch {
    return [];
  }
}

async function saveStorageNodes(env, nodes) {
  await requireFsKv(env).put(STORAGE_NODES_KV_KEY, JSON.stringify(nodes.map(sanitizeNode)));
}

async function calculateR2Usage(R2) {
  let totalUsed = 0;
  let cursor;
  let safety = 0;
  do {
    const listed = await R2.list({ cursor, limit: 1000, include: ['customMetadata'] });
    for (const obj of listed.objects) {
      totalUsed += obj.size;
    }
    cursor = listed.cursor;
    safety++;
    if (safety > 100) break;
  } while (cursor);
  return totalUsed;
}

function publicFileEntry(entry) {
  return {
    name: entry.name || virtualPathName(entry.path),
    size: Number(entry.size || 0),
    uploaded: entry.uploaded || entry.updatedAt || '',
    etag: entry.etag || ''
  };
}

const d1SchemaReady = new WeakMap();

function hasMetadataStore(env) {
  return !!(env.DB || env.CLIPBOARD_KV);
}

async function ensureD1KvSchema(DB) {
  if (d1SchemaReady.get(DB)) return;
  await DB.prepare(`
    CREATE TABLE IF NOT EXISTS ${D1_KV_TABLE} (
      "key" TEXT PRIMARY KEY,
      "value" TEXT NOT NULL,
      expires_at INTEGER
    )
  `).run();
  await DB.prepare(`
    CREATE INDEX IF NOT EXISTS idx_${D1_KV_TABLE}_expires_at
      ON ${D1_KV_TABLE} (expires_at)
  `).run();
  d1SchemaReady.set(DB, true);
}

function prefixUpperBound(prefix) {
  return prefix ? prefix + '\uffff' : '\uffff';
}

function d1KvStore(DB) {
  return {
    async get(key) {
      await ensureD1KvSchema(DB);
      const row = await DB.prepare(`SELECT "value", expires_at FROM ${D1_KV_TABLE} WHERE "key" = ?`)
        .bind(key)
        .first();
      if (!row) return null;
      const expiresAt = Number(row.expires_at || 0);
      if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000)) {
        await this.delete(key);
        return null;
      }
      return row.value;
    },
    async put(key, value, options = {}) {
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const expiresAt = options.expiration
        ? Number(options.expiration)
        : (options.expirationTtl ? now + Number(options.expirationTtl) : null);
      await DB.prepare(`
        INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at)
        VALUES (?, ?, ?)
        ON CONFLICT("key") DO UPDATE SET "value" = excluded."value", expires_at = excluded.expires_at
      `).bind(key, String(value), Number.isFinite(expiresAt) ? expiresAt : null).run();
    },
    async putIfAbsent(key, value, options = {}) {
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const expiresAt = options.expiration
        ? Number(options.expiration)
        : (options.expirationTtl ? now + Number(options.expirationTtl) : null);
      const res = await DB.prepare(`
        INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at)
        VALUES (?, ?, ?)
        ON CONFLICT("key") DO NOTHING
      `).bind(key, String(value), Number.isFinite(expiresAt) ? expiresAt : null).run();
      return (res?.meta?.changes || 0) > 0;
    },
    async compareAndSwap(key, expectedValue, newValue, options = {}) {
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const expiresAt = options.expiration
        ? Number(options.expiration)
        : (options.expirationTtl ? now + Number(options.expirationTtl) : null);
      const res = await DB.prepare(`
        UPDATE ${D1_KV_TABLE}
        SET "value" = ?, expires_at = ?
        WHERE "key" = ? AND "value" = ?
      `).bind(
        String(newValue),
        Number.isFinite(expiresAt) ? expiresAt : null,
        key,
        String(expectedValue)
      ).run();
      return (res?.meta?.changes || 0) > 0;
    },
    async delete(key) {
      await ensureD1KvSchema(DB);
      await DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(key).run();
    },
    async batchDelete(keys) {
      const unique = [...new Set(keys.filter(Boolean))];
      if (!unique.length) return;
      await ensureD1KvSchema(DB);
      const BATCH_SIZE = 100;
      for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const chunk = unique.slice(i, i + BATCH_SIZE);
        const stmts = chunk.map(k =>
          DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(k)
        );
        await DB.batch(stmts);
      }
    },
    async batchGetJson(keys) {
      const unique = [...new Set(keys.filter(Boolean))];
      if (!unique.length) return new Map();
      await ensureD1KvSchema(DB);
      const now = Math.floor(Date.now() / 1000);
      const BATCH_SIZE = 100;
      const result = new Map();
      for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const chunk = unique.slice(i, i + BATCH_SIZE);
        const stmts = chunk.map(k =>
          DB.prepare(`SELECT "value", expires_at FROM ${D1_KV_TABLE} WHERE "key" = ? AND (expires_at IS NULL OR expires_at > ?)`).bind(k, now)
        );
        const results = await DB.batch(stmts);
        results.forEach((res, idx) => {
          if (res.results && res.results.length > 0) {
            try { result.set(chunk[idx], JSON.parse(res.results[0].value)); } catch {}
          }
        });
      }
      return result;
    },
    async list({ prefix = '', cursor = '', limit = 1000 } = {}) {
      await ensureD1KvSchema(DB);
      const pageSize = Math.max(1, Math.min(1000, Number(limit || 1000)));
      const offset = Math.max(0, parseInt(cursor || '0', 10) || 0);
      const now = Math.floor(Date.now() / 1000);
      const result = await DB.prepare(`
        SELECT "key" AS name
        FROM ${D1_KV_TABLE}
        WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)
        ORDER BY "key"
        LIMIT ? OFFSET ?
      `).bind(prefix, prefixUpperBound(prefix), now, pageSize + 1, offset).all();
      const rows = result.results || [];
      return {
        keys: rows.slice(0, pageSize).map(row => ({ name: row.name })),
        cursor: rows.length > pageSize ? String(offset + pageSize) : undefined
      };
    }
  };
}

function requireFsKv(env) {
  if (env.DB) return d1KvStore(env.DB);
  if (!env.CLIPBOARD_KV) throw new Error('DB binding is required for file path mapping');
  return env.CLIPBOARD_KV;
}

const UNSAFE_SERVE_MIME_TYPES = new Set([
  'text/html',
  'application/xhtml+xml',
  'image/svg+xml',
  'text/javascript',
  'application/javascript',
  'application/x-javascript',
  'text/ecmascript',
  'application/ecmascript',
  'application/xml',
  'text/xml'
]);

function normalizeSafeContentType(rawType, fallback = 'application/octet-stream') {
  const pickSafe = (candidate) => {
    const str = String(candidate || '');
    if (!str || /[\r\n\0]/.test(str)) return '';
    const trimmed = str.trim();
    const bare = trimmed.split(';')[0].trim().toLowerCase();
    if (!/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(bare)) return '';
    if (UNSAFE_SERVE_MIME_TYPES.has(bare)) return '';
    return trimmed.length <= 160 ? trimmed : bare;
  };
  return pickSafe(rawType) || pickSafe(fallback) || 'application/octet-stream';
}

function normalizeClipboardId(id) {
  const val = String(id || '').trim();
  return /^[a-zA-Z0-9_-]{1,64}$/.test(val) ? val : '';
}

function normalizeBackupClientId(id) {
  const val = String(id || '').trim();
  return /^[a-zA-Z0-9._:-]{1,128}$/.test(val) ? val : '';
}

const MAX_BACKUP_DIRS = 200;

function sanitizeBackupDirList(dirs) {
  if (!Array.isArray(dirs)) return [];
  const seen = new Set();
  const out = [];
  for (const item of dirs) {
    const clean = String(item || '').trim();
    if (!clean || clean.length > 1024 || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= MAX_BACKUP_DIRS) break;
  }
  return out;
}

// ── Backup Directory Sync ──
// 备份目录同步：用户独立客户端的备份目录保存，用于跨设备保留同步目录

/**
 * 获取指定客户端的备份目录列表
 * @param {object} env - Worker 环境变量
 * @param {string} clientId - 客户端唯一标识
 * @returns {Promise<string[]>} 备份目录路径数组
 */
async function getBackupDirs(env, clientId) {
  const cleanId = normalizeBackupClientId(clientId);
  if (!cleanId || !hasMetadataStore(env)) return [];
  const raw = await requireFsKv(env).get(BACKUP_DIRS_PREFIX + cleanId);
  if (!raw) return [];
  try {
    return sanitizeBackupDirList(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * 保存客户端备份目录列表（全量替换）
 * @param {object} env - Worker 环境变量
 * @param {string} clientId - 客户端唯一标识
 * @param {string[]} dirs - 备份目录路径数组
 */
async function saveBackupDirs(env, clientId, dirs) {
  const cleanId = normalizeBackupClientId(clientId);
  if (!cleanId || !hasMetadataStore(env)) return;
  const cleanDirs = sanitizeBackupDirList(dirs);
  await requireFsKv(env).put(BACKUP_DIRS_PREFIX + cleanId, JSON.stringify(cleanDirs));
}

async function mutateBackupDirsCas(env, clientId, mutator) {
  const cleanId = normalizeBackupClientId(clientId);
  if (!cleanId || !hasMetadataStore(env)) return [];
  const kv = requireFsKv(env);
  const key = BACKUP_DIRS_PREFIX + cleanId;
  const supportsCas = typeof kv.compareAndSwap === 'function' && typeof kv.putIfAbsent === 'function';
  for (let attempt = 0; attempt < 24; attempt++) {
    const raw = await kv.get(key);
    let parsed = [];
    if (raw) {
      try { parsed = sanitizeBackupDirList(JSON.parse(raw)); } catch { parsed = []; }
    }
    const { dirs: nextDirs, changed } = mutator(parsed);
    const cleanNext = sanitizeBackupDirList(nextDirs);
    if (!changed) return cleanNext;
    const serialized = JSON.stringify(cleanNext);
    if (!supportsCas) {
      await kv.put(key, serialized);
      return cleanNext;
    }
    const ok = (raw === null || raw === undefined)
      ? await kv.putIfAbsent(key, serialized)
      : await kv.compareAndSwap(key, raw, serialized);
    if (ok) return cleanNext;
  }
  throw new Error('concurrent backup dirs update conflict');
}

/**
 * 添加单个备份目录到客户端列表
 * @param {object} env
 * @param {string} clientId
 * @param {string} dirPath
 * @returns {Promise<string[]>} 更新后的目录列表
 */
async function addBackupDir(env, clientId, dirPath) {
  const cleanPath = String(dirPath || '').trim();
  if (!cleanPath || cleanPath.length > 1024) throw new Error('invalid path');
  return mutateBackupDirsCas(env, clientId, (dirs) => {
    if (dirs.includes(cleanPath)) return { dirs, changed: false };
    if (dirs.length >= MAX_BACKUP_DIRS) throw new Error('backup dir limit reached');
    return { dirs: [...dirs, cleanPath], changed: true };
  });
}

/**
 * 移除客户端备份目录中的一个路径
 * @param {object} env
 * @param {string} clientId
 * @param {string} dirPath
 * @returns {Promise<string[]>} 更新后的目录列表
 */
async function removeBackupDir(env, clientId, dirPath) {
  const cleanPath = String(dirPath || '').trim();
  return mutateBackupDirsCas(env, clientId, (dirs) => {
    const nextDirs = dirs.filter(d => d !== cleanPath);
    return { dirs: nextDirs, changed: nextDirs.length !== dirs.length };
  });
}

/**
 * 清空客户端所有备份目录
 * @param {object} env
 * @param {string} clientId
 */
async function clearBackupDirs(env, clientId) {
  const cleanId = normalizeBackupClientId(clientId);
  if (!cleanId || !hasMetadataStore(env)) return;
  await requireFsKv(env).delete(BACKUP_DIRS_PREFIX + cleanId);
}

function normalizeVirtualPath(path = '') {
  return String(path || '')
    .replace(/\\/g, '/')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\/+$/, '')
    .split('/')
    .filter(Boolean)
    .join('/');
}

function assertVirtualPath(path = '', options = {}) {
  const clean = normalizeVirtualPath(path);
  if (!clean && !options.allowRoot) throw new Error('invalid path');
  if (/[\u0000-\u001F]/.test(clean)) throw new Error('invalid path');
  const parts = clean.split('/').filter(Boolean);
  if (parts.some(part => part === '.' || part === '..')) throw new Error('invalid path');
  return clean;
}

function virtualPathName(path = '') {
  return normalizeVirtualPath(path).split('/').filter(Boolean).pop() || '';
}

function virtualParentPath(path = '') {
  const parts = normalizeVirtualPath(path).split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}

function joinVirtualPath(base, name) {
  const cleanBase = normalizeVirtualPath(base);
  const cleanName = normalizeVirtualPath(name);
  if (!cleanBase) return cleanName;
  if (!cleanName) return cleanBase;
  return cleanBase + '/' + cleanName;
}

function isVirtualChildPath(path, parent) {
  const cleanPath = normalizeVirtualPath(path);
  const cleanParent = normalizeVirtualPath(parent);
  return !!cleanParent && cleanPath.startsWith(cleanParent + '/');
}

function fileEntryKey(path = '') {
  return FS_FILE_PREFIX + normalizeVirtualPath(path);
}

function folderEntryKey(path = '') {
  return FS_FOLDER_PREFIX + normalizeVirtualPath(path);
}

function directoryIndexKey(path = '') {
  return FS_DIR_PREFIX + normalizeVirtualPath(path);
}

async function kvGetJson(env, key) {
  const raw = await requireFsKv(env).get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function kvPutJson(env, key, data, options) {
  await requireFsKv(env).put(key, JSON.stringify(data), options);
}

async function kvGetRaw(env, key) {
  return requireFsKv(env).get(key);
}

async function kvPutRaw(env, key, value, options) {
  await requireFsKv(env).put(key, value, options);
}

async function kvDelete(env, key) {
  await requireFsKv(env).delete(key);
}

async function kvListKeys(env, prefix) {
  const keys = [];
  let cursor;
  let safety = 0;
  do {
    const listed = await requireFsKv(env).list({ prefix, cursor, limit: 1000 });
    keys.push(...(listed.keys || []).map(item => item.name));
    cursor = listed.cursor;
    safety++;
    if (safety > 1000) throw new Error('too many metadata list pages');
  } while (cursor);
  return keys;
}

function shareEntryKey(id = '') {
  return SHARE_LINK_PREFIX + String(id || '').trim();
}

function normalizeShareId(id = '') {
  const clean = String(id || '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(clean) ? clean : '';
}

function requestedShareId(value, lang = DEFAULT_LANG) {
  if (!String(value || '').trim()) return crypto.randomUUID().replace(/-/g, '');
  const id = normalizeShareId(value);
  if (!id) throw new Error(t(lang, 'share.suffixInvalid'));
  return id;
}

// D1's primary key makes suffix reservation atomic, including concurrent creates.
async function insertShare(env, share, previousId = '', lang = DEFAULT_LANG) {
  const normalized = normalizeShareRecord({ ...share, updatedAt: new Date().toISOString() });
  if (!normalized) throw new Error('invalid share');
  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const insert = env.DB.prepare(`INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at) VALUES (?, ?, NULL)`)
      .bind(shareEntryKey(normalized.id), JSON.stringify(normalized));
    try {
      if (previousId) {
        await env.DB.batch([insert, env.DB.prepare(`DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`).bind(shareEntryKey(previousId))]);
      } else {
        await insert.run();
      }
    } catch (err) {
      if (await getShare(env, normalized.id)) throw new Error(t(lang, 'share.suffixTaken'));
      throw err;
    }
  } else {
    if (await getShare(env, normalized.id)) throw new Error(t(lang, 'share.suffixTaken'));
    await saveShare(env, normalized);
    if (previousId) await deleteShare(env, previousId);
  }
}

function shareAuthCookieName(id = '') {
  return SHARE_AUTH_COOKIE_PREFIX + normalizeShareId(id);
}

function shareNeedsPassword(share) {
  return !!share?.passwordHash;
}

const MAX_SHARE_TTL_SECONDS = 100 * 365 * 86400;

function parseShareExpiresAt(value, ttlSeconds) {
  if (value) {
    const ts = Date.parse(value);
    if (!Number.isFinite(ts) || ts - Date.now() > MAX_SHARE_TTL_SECONDS * 1000) {
      throw new Error('invalid expiresAt');
    }
    return new Date(ts).toISOString();
  }
  const ttl = Number(ttlSeconds || 0);
  if (ttl < 0 || ttl > MAX_SHARE_TTL_SECONDS) throw new Error('invalid expiresAt');
  if (ttl > 0) return new Date(Date.now() + ttl * 1000).toISOString();
  return '';
}

function parseShareMaxAccesses(value) {
  const max = Number(value || 0);
  if (!max) return 0;
  if (!Number.isInteger(max) || max < 1) throw new Error('invalid maxAccesses');
  return max;
}

function normalizeShareRecord(data) {
  if (!data || data.type !== 'share') return null;
  const id = normalizeShareId(data.id);
  const path = normalizeVirtualPath(data.path || '');
  const targetType = data.targetType === 'folder' ? 'folder' : 'file';
  if (!id || !path) return null;
  return {
    type: 'share',
    id,
    path,
    targetType,
    passwordHash: String(data.passwordHash || ''),
    expiresAt: String(data.expiresAt || ''),
    maxAccesses: Math.max(0, Number(data.maxAccesses || 0) || 0),
    accessCount: Math.max(0, Number(data.accessCount || 0) || 0),
    passwordSalt: String(data.passwordSalt || id),
    authVersion: String(data.authVersion || ''),
    createdAt: String(data.createdAt || ''),
    updatedAt: String(data.updatedAt || '')
  };
}

function publicShare(share) {
  const normalized = normalizeShareRecord(share);
  if (!normalized) return null;
  return {
    id: normalized.id,
    path: normalized.path,
    targetType: normalized.targetType,
    hasPassword: shareNeedsPassword(normalized),
    expiresAt: normalized.expiresAt,
    maxAccesses: normalized.maxAccesses,
    accessCount: normalized.accessCount,
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
    url: '/s/' + normalized.id,
    downloadUrl: normalized.targetType === 'file' && !shareNeedsPassword(normalized) ? shareDownloadHref(normalized) : '',
    inactiveReason: shareInactiveReason(normalized)
  };
}

async function getShare(env, id) {
  const cleanId = normalizeShareId(id);
  if (!cleanId) return null;
  return normalizeShareRecord(await kvGetJson(env, shareEntryKey(cleanId)));
}

async function saveShare(env, share) {
  const normalized = normalizeShareRecord(share);
  if (!normalized) throw new Error('invalid share');
  await kvPutJson(env, shareEntryKey(normalized.id), {
    ...normalized,
    updatedAt: new Date().toISOString()
  });
}

async function deleteShare(env, id) {
  const cleanId = normalizeShareId(id);
  if (!cleanId) return false;
  await kvDelete(env, shareEntryKey(cleanId));
  return true;
}

async function listShares(env, filterPath = '') {
  let rawEntries = [];
  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const now = Math.floor(Date.now() / 1000);
    const bound = prefixUpperBound(SHARE_LINK_PREFIX);
    const PAGE = 500;
    let lastKey = '';
    for (let page = 0; page < 1000; page++) {
      const result = lastKey
        ? await env.DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(lastKey, bound, now, PAGE).all()
        : await env.DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(SHARE_LINK_PREFIX, bound, now, PAGE).all();
      const rows = result.results || [];
      if (!rows.length) break;
      for (const row of rows) {
        const parsed = parseKvJsonSafe(row.value);
        if (parsed) rawEntries.push(parsed);
      }
      lastKey = rows[rows.length - 1].key;
      if (rows.length < PAGE) break;
    }
  } else {
    const keys = await kvListKeys(env, SHARE_LINK_PREFIX);
    const map = await batchGetKvJson(env, keys);
    rawEntries = [...map.values()];
  }
  const shares = rawEntries.map(normalizeShareRecord).filter(Boolean);
  const cleanFilter = normalizeVirtualPath(filterPath || '');
  return shares
    .filter(share => !cleanFilter || share.path === cleanFilter)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

async function getShareTargetType(env, path) {
  const clean = assertVirtualPath(path);
  if (await getFileEntry(env, clean)) return 'file';
  if (await getFolderEntry(env, clean)) return 'folder';
  throw new Error('not found');
}

async function hashSharePasswordPbkdf2(password, saltId, env) {
  const rawSecret = env.ACCESS_PASSWORD || env.STORAGE_NODE_TOKEN || '';
  const pepper = await deriveDomainSecret(rawSecret, 'r2drive:share-password-pepper:v2');
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(String(password || '')),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const salt = encoder.encode(`r2drive:spw:v2:${saltId}:${pepper}`);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return 'pbkdf2$' + bytesToHex(bits);
}

async function hashSharePasswordLegacy(password, id, env) {
  const secret = env.ACCESS_PASSWORD || env.STORAGE_NODE_TOKEN || '';
  const payload = `share-password:v1:${id}:${String(password || '')}`;
  return secret ? hmacHex(secret, payload) : sha256Hex(payload);
}

async function hashSharePassword(password, id, env) {
  return hashSharePasswordPbkdf2(password, id, env);
}

async function verifySharePassword(share, password, env) {
  if (!shareNeedsPassword(share)) return true;
  const storedHash = String(share.passwordHash || '');
  const saltId = share.passwordSalt || share.id;
  if (storedHash.startsWith('pbkdf2$')) {
    const expected = await hashSharePasswordPbkdf2(password, saltId, env);
    return constantTimeEqual(expected, storedHash);
  }
  const legacyExpected = await hashSharePasswordLegacy(password, saltId, env);
  return constantTimeEqual(legacyExpected, storedHash);
}

async function createShare(env, body = {}, lang = DEFAULT_LANG) {
  const cleanPath = assertVirtualPath(body.path || '');
  const targetType = await getShareTargetType(env, cleanPath);
  const id = requestedShareId(body.suffix, lang);
  const now = new Date().toISOString();
  const password = String(body.password || '');
  const expiresAt = parseShareExpiresAt(body.expiresAt, body.ttlSeconds);
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new Error('expiresAt must be in the future');
  const share = {
    type: 'share',
    id,
    path: cleanPath,
    targetType,
    passwordHash: password ? await hashSharePassword(password, id, env) : '',
    passwordSalt: id,
    authVersion: crypto.randomUUID().replace(/-/g, '').slice(0, 16),
    expiresAt,
    maxAccesses: parseShareMaxAccesses(body.maxAccesses),
    accessCount: 0,
    createdAt: now,
    updatedAt: now
  };
  await insertShare(env, share, '', lang);
  return normalizeShareRecord(share);
}

async function updateShare(env, id, body = {}, lang = DEFAULT_LANG) {
  const share = await getShare(env, id);
  if (!share) throw new Error('not found');
  const updated = { ...share };
  let rotateAuthVersion = false;
  if (Object.prototype.hasOwnProperty.call(body, 'suffix')) {
    updated.id = requestedShareId(body.suffix, lang);
    if (updated.id !== share.id) rotateAuthVersion = true;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'expiresAt') || Object.prototype.hasOwnProperty.call(body, 'ttlSeconds')) {
    const expiresAt = parseShareExpiresAt(body.expiresAt, body.ttlSeconds);
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new Error('expiresAt must be in the future');
    updated.expiresAt = expiresAt;
  }

  if (Object.prototype.hasOwnProperty.call(body, 'maxAccesses')) {
    updated.maxAccesses = parseShareMaxAccesses(body.maxAccesses);
  }

  if (body.passwordMode === 'clear') {
    updated.passwordHash = '';
    rotateAuthVersion = true;
  } else if (body.passwordMode === 'set' || String(body.password || '')) {
    const password = String(body.password || '');
    if (!password) throw new Error('missing password');
    updated.passwordSalt = updated.passwordSalt || updated.id;
    updated.passwordHash = await hashSharePassword(password, updated.passwordSalt, env);
    rotateAuthVersion = true;
  }

  if (rotateAuthVersion) {
    updated.authVersion = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  if (body.resetAccessCount === true) updated.accessCount = 0;
  if (updated.id !== share.id) await insertShare(env, updated, share.id, lang);
  else await saveShare(env, updated);
  return getShare(env, updated.id);
}

async function refreshShareLink(env, id, lang = DEFAULT_LANG) {
  const share = await getShare(env, id);
  if (!share) throw new Error('not found');
  const now = new Date().toISOString();
  const refreshed = {
    ...share,
    id: crypto.randomUUID().replace(/-/g, ''),
    passwordSalt: share.passwordSalt || share.id,
    authVersion: crypto.randomUUID().replace(/-/g, '').slice(0, 16),
    accessCount: 0,
    createdAt: now,
    updatedAt: now
  };
  await insertShare(env, refreshed, share.id, lang);
  return getShare(env, refreshed.id);
}

function shareInactiveReason(share) {
  if (!share) return 'not_found';
  if (share.expiresAt) {
    const expiresAt = Date.parse(share.expiresAt);
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) return 'expired';
  }
  if (share.maxAccesses && share.accessCount >= share.maxAccesses) return 'access_limit';
  return '';
}

async function consumeShareAccess(env, share) {
  const id = normalizeShareId(share?.id);
  if (!id) throw new Error('not found');
  const key = shareEntryKey(id);
  const kv = requireFsKv(env);

  if (typeof kv.compareAndSwap === 'function') {
    const maxRetries = 32;
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const raw = await kv.get(key);
      if (!raw) throw new Error('not found');
      let current = null;
      try { current = normalizeShareRecord(JSON.parse(raw)); } catch { current = null; }
      if (!current) throw new Error('not found');
      const reason = shareInactiveReason(current);
      if (reason) throw new Error(reason);
      const updated = {
        ...current,
        accessCount: Math.max(0, Number(current.accessCount || 0)) + 1,
        updatedAt: new Date().toISOString()
      };
      if (await kv.compareAndSwap(key, raw, JSON.stringify(updated))) {
        return normalizeShareRecord(updated);
      }
      await delay(10 + Math.floor(Math.random() * 30));
    }
    throw new Error('concurrent share access conflict');
  }

  const reason = shareInactiveReason(share);
  if (reason) throw new Error(reason);
  const updated = {
    ...share,
    accessCount: Math.max(0, Number(share.accessCount || 0)) + 1,
    updatedAt: new Date().toISOString()
  };
  await saveShare(env, updated);
  return normalizeShareRecord(updated);
}

async function shareTokenSecret(env, share) {
  const material = `${env.ACCESS_PASSWORD || env.STORAGE_NODE_TOKEN || ''}|${share.passwordHash || share.id}`;
  return deriveDomainSecret(material, 'r2drive:share-auth-token:v1');
}

async function generateShareAccessToken(share, env) {
  const t = Date.now();
  const n = crypto.randomUUID().replace(/-/g, '');
  const version = share.authVersion || share.createdAt || '';
  const payload = `share-auth:v1:${share.id}:${version}:${t}:${n}`;
  const s = await hmacHex(await shareTokenSecret(env, share), payload);
  return btoa(JSON.stringify({ v: 1, id: share.id, t, n, s }));
}

async function verifyShareAccessToken(token, share, env) {
  try {
    if (!token || (!shareNeedsPassword(share) && !(share?.maxAccesses > 0))) return false;
    const { v, id, t, n, s } = JSON.parse(atob(token));
    const issuedAt = Number(t);
    const now = Date.now();
    if (v !== 1 || id !== share.id) return false;
    if (!Number.isFinite(issuedAt) || issuedAt > now + SESSION_FUTURE_SKEW_MS) return false;
    if (now - issuedAt > SESSION_DURATION) return false;
    if (!/^[a-f0-9]{64}$/i.test(String(s || ''))) return false;
    if (!/^[a-f0-9]{32,64}$/i.test(String(n || ''))) return false;
    const version = share.authVersion || share.createdAt || '';
    const payload = `share-auth:v1:${share.id}:${version}:${issuedAt}:${n}`;
    const expected = await hmacHex(await shareTokenSecret(env, share), payload);
    return constantTimeEqual(String(s).toLowerCase(), expected);
  } catch {
    return false;
  }
}

async function hasShareAccess(request, env, share) {
  if (!share) return false;
  if (!shareNeedsPassword(share) && !(share.maxAccesses > 0)) return true;
  return verifyShareAccessToken(getCookie(request, shareAuthCookieName(share.id)), share, env);
}

function shareCookieMaxAge(share) {
  let seconds = Math.floor(SESSION_DURATION / 1000);
  if (share?.expiresAt) {
    const expiresAt = Date.parse(share.expiresAt);
    if (Number.isFinite(expiresAt)) seconds = Math.min(seconds, Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
  }
  return Math.max(0, seconds);
}

function shareTargetPath(share, subPath = '') {
  const relative = assertVirtualPath(subPath || '', { allowRoot: true });
  if (share.targetType === 'file') {
    if (relative) throw new Error('invalid share path');
    return share.path;
  }
  return joinVirtualPath(share.path, relative);
}

function normalizeDirectoryIndex(index, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const folderNames = new Set(Array.isArray(index?.folders) ? index.folders.map(normalizeVirtualPath).filter(name => name && !name.includes('/')) : []);
  const fileMap = new Map();
  if (Array.isArray(index?.files)) {
    for (const file of index.files) {
      const name = normalizeVirtualPath(file?.name || '');
      if (!name || name.includes('/')) continue;
      fileMap.set(name, {
        name,
        size: Number(file.size || 0),
        uploaded: file.uploaded || '',
        etag: file.etag || ''
      });
    }
  }
  return {
    version: 1,
    path: clean,
    folders: [...folderNames].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    files: [...fileMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
    updatedAt: index?.updatedAt || new Date().toISOString()
  };
}

async function putDirectoryIndex(env, path, index) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  await kvPutJson(env, directoryIndexKey(clean), normalizeDirectoryIndex({
    ...index,
    updatedAt: new Date().toISOString()
  }, clean));
}

async function buildDirectoryIndexSnapshotFromKv(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const folderPrefix = FS_FOLDER_PREFIX + (clean ? clean + '/' : '');
  const filePrefix = FS_FILE_PREFIX + (clean ? clean + '/' : '');

  const folderNames = new Set();
  for (const key of await kvListKeys(env, folderPrefix)) {
    const relative = key.slice(folderPrefix.length);
    if (relative && !relative.includes('/')) folderNames.add(relative);
  }

  const fileKeys = [];
  for (const key of await kvListKeys(env, filePrefix)) {
    const relative = key.slice(filePrefix.length);
    if (relative && !relative.includes('/')) fileKeys.push(key);
  }

  const fileEntryMap = await batchGetKvJson(env, fileKeys);
  const files = [...fileEntryMap.values()]
    .filter(entry => entry?.type === 'file')
    .map(publicFileEntry);

  return normalizeDirectoryIndex({ folders: [...folderNames], files }, clean);
}

async function rebuildDirectoryIndexFromKv(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const key = directoryIndexKey(clean);
  const kv = requireFsKv(env);
  const index = await buildDirectoryIndexSnapshotFromKv(env, clean);
  if (typeof kv.putIfAbsent === 'function' && typeof kv.compareAndSwap === 'function') {
    const existingRaw = await kv.get(key);
    const json = JSON.stringify(index);
    const ok = existingRaw
      ? await kv.compareAndSwap(key, existingRaw, json)
      : await kv.putIfAbsent(key, json);
    if (!ok) {
      const concurrent = await kvGetJson(env, key);
      if (concurrent?.version === 1) return normalizeDirectoryIndex(concurrent, clean);
    }
    return index;
  }
  await putDirectoryIndex(env, clean, index);
  return index;
}

async function getDirectoryIndex(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const index = await kvGetJson(env, directoryIndexKey(clean));
  if (index?.version === 1) return normalizeDirectoryIndex(index, clean);
  return rebuildDirectoryIndexFromKv(env, clean);
}

async function mutateDirectoryIndex(env, path, mutator) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const key = directoryIndexKey(clean);
  const kv = requireFsKv(env);

  if (typeof kv.compareAndSwap !== 'function' || typeof kv.putIfAbsent !== 'function') {
    const index = await getDirectoryIndex(env, clean);
    mutator(index);
    await putDirectoryIndex(env, clean, index);
    return;
  }

  const maxRetries = 20;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const raw = await kv.get(key);
    let parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch { parsed = null; }
    }

    if (raw && parsed?.version === 1) {
      const index = normalizeDirectoryIndex(parsed, clean);
      mutator(index);
      const nextJson = JSON.stringify(normalizeDirectoryIndex({
        ...index,
        updatedAt: new Date().toISOString()
      }, clean));
      if (await kv.compareAndSwap(key, raw, nextJson)) return;
    } else {
      const index = await buildDirectoryIndexSnapshotFromKv(env, clean);
      mutator(index);
      const nextJson = JSON.stringify(normalizeDirectoryIndex({
        ...index,
        updatedAt: new Date().toISOString()
      }, clean));
      const ok = raw
        ? await kv.compareAndSwap(key, raw, nextJson)
        : await kv.putIfAbsent(key, nextJson);
      if (ok) return;
    }

    await delay(10 + Math.floor(Math.random() * 35));
  }

  const rebuilt = await buildDirectoryIndexSnapshotFromKv(env, clean);
  mutator(rebuilt);
  await putDirectoryIndex(env, clean, rebuilt);
}

async function addFolderToDirectoryIndex(env, folderPath) {
  const clean = assertVirtualPath(folderPath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    if (!index.folders.includes(name)) index.folders.push(name);
  });
  const kv = requireFsKv(env);
  const emptyIndex = normalizeDirectoryIndex({ folders: [], files: [] }, clean);
  if (typeof kv.putIfAbsent === 'function') {
    await kv.putIfAbsent(directoryIndexKey(clean), JSON.stringify(emptyIndex));
  } else if (!await kvGetJson(env, directoryIndexKey(clean))) {
    await putDirectoryIndex(env, clean, emptyIndex);
  }
}

async function removeFolderFromDirectoryIndex(env, folderPath) {
  const clean = assertVirtualPath(folderPath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    index.folders = index.folders.filter(item => item !== name);
  });
}

async function addFileToDirectoryIndex(env, entry) {
  const clean = assertVirtualPath(entry.path);
  const parent = virtualParentPath(clean);
  const file = publicFileEntry({ ...entry, path: clean });
  await mutateDirectoryIndex(env, parent, index => {
    index.files = index.files.filter(item => item.name !== file.name);
    index.files.push(file);
  });
}

async function removeFileFromDirectoryIndex(env, filePath) {
  const clean = assertVirtualPath(filePath);
  const parent = virtualParentPath(clean);
  const name = virtualPathName(clean);
  await mutateDirectoryIndex(env, parent, index => {
    index.files = index.files.filter(item => item.name !== name);
  });
}

async function deleteDirectoryIndex(env, path) {
  const clean = assertVirtualPath(path);
  await requireFsKv(env).delete(directoryIndexKey(clean));
}

async function removeDeletedItemsFromParentIndexes(env, filePaths = [], folderPaths = []) {
  const updates = new Map();
  const getUpdate = path => {
    const clean = assertVirtualPath(path, { allowRoot: true });
    if (!updates.has(clean)) updates.set(clean, { files: new Set(), folders: new Set() });
    return updates.get(clean);
  };

  for (const filePath of filePaths) {
    const clean = assertVirtualPath(filePath);
    getUpdate(virtualParentPath(clean)).files.add(virtualPathName(clean));
  }

  const folderSet = new Set(folderPaths.map(path => assertVirtualPath(path)));
  for (const folderPath of folderSet) {
    const parent = virtualParentPath(folderPath);
    if (folderSet.has(parent)) continue;
    getUpdate(parent).folders.add(virtualPathName(folderPath));
  }

  await mapWithConcurrency([...updates.entries()], 8, async ([parent, change]) => {
    await mutateDirectoryIndex(env, parent, index => {
      if (change.files.size) index.files = index.files.filter(item => !change.files.has(item.name));
      if (change.folders.size) index.folders = index.folders.filter(item => !change.folders.has(item));
    });
  });
}

async function getFileEntry(env, path) {
  const clean = assertVirtualPath(path);
  const entry = await kvGetJson(env, fileEntryKey(clean));
  return entry?.type === 'file' && entry.storageKey ? { ...entry, path: clean, name: entry.name || virtualPathName(clean) } : null;
}

async function getFolderEntry(env, path) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  if (!clean) return { type: 'folder', path: '', name: '', createdAt: '' };
  const entry = await kvGetJson(env, folderEntryKey(clean));
  return entry?.type === 'folder' ? { ...entry, path: clean, name: entry.name || virtualPathName(clean) } : null;
}

async function ensureFolderHierarchy(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  if (!clean) return;
  const parts = clean.split('/').filter(Boolean);
  let current = '';
  for (const part of parts) {
    current = current ? current + '/' + part : part;
    if (await getFileEntry(env, current)) throw new Error('parent path is a file');
    const existing = await getFolderEntry(env, current);
    if (!existing) {
      const now = new Date().toISOString();
      await kvPutJson(env, folderEntryKey(current), {
        type: 'folder',
        path: current,
        name: virtualPathName(current),
        createdAt: now,
        updatedAt: now
      });
      await addFolderToDirectoryIndex(env, current);
    }
  }
}

async function putFolderEntry(env, path) {
  const clean = assertVirtualPath(path);
  if (await getFileEntry(env, clean)) throw new Error('path exists as file');
  await ensureFolderHierarchy(env, virtualParentPath(clean));
  const now = new Date().toISOString();
  const existing = await getFolderEntry(env, clean);
  await kvPutJson(env, folderEntryKey(clean), {
    type: 'folder',
    path: clean,
    name: virtualPathName(clean),
    createdAt: existing?.createdAt || now,
    updatedAt: now
  });
  await addFolderToDirectoryIndex(env, clean);
}

function manifestSizeFromMetadata(meta) {
  const manifestSize = meta?.customMetadata?.r2driveSize ? parseInt(meta.customMetadata.r2driveSize, 10) : null;
  return Number.isFinite(manifestSize) ? manifestSize : null;
}

function fileEntryFromR2Meta(path, storageKey, meta, overrides = {}) {
  const clean = assertVirtualPath(path);
  const size = Number.isFinite(Number(overrides.size))
    ? Number(overrides.size)
    : (manifestSizeFromMetadata(meta) ?? Number(meta?.size || 0));
  const uploaded = overrides.uploaded || (meta?.uploaded ? new Date(meta.uploaded).toISOString() : new Date().toISOString());
  return {
    type: 'file',
    path: clean,
    name: virtualPathName(clean),
    storageKey,
    size,
    uploaded,
    contentType: overrides.contentType || meta?.httpMetadata?.contentType || getMimeType(clean),
    etag: overrides.etag || meta?.etag || '',
    storageType: overrides.storageType || (hasManifestMetadata(meta) ? 'distributed' : 'r2'),
    createdAt: overrides.createdAt || uploaded,
    updatedAt: new Date().toISOString()
  };
}

async function putFileEntry(env, entry) {
  const clean = assertVirtualPath(entry.path);
  if (await getFolderEntry(env, clean)) throw new Error('path exists as folder');
  await ensureFolderHierarchy(env, virtualParentPath(clean));
  const stored = {
    ...entry,
    type: 'file',
    path: clean,
    name: virtualPathName(clean),
    updatedAt: new Date().toISOString()
  };
  await kvPutJson(env, fileEntryKey(clean), stored);
  await addFileToDirectoryIndex(env, stored);
}

function safeStorageName(name = 'file') {
  const clean = String(name || 'file')
    .replace(/[\/\\\u0000-\u001F]/g, '_')
    .replace(/^\.{1,2}$/, '_')
    .trim();
  return (clean || 'file').slice(0, 160);
}

async function hasStorageReference(env, storageKey, excludingPaths = new Set()) {
  if (!storageKey) return false;
  const DB = env.DB;
  if (DB) {
    await ensureD1KvSchema(DB);
    const now = Math.floor(Date.now() / 1000);
    const bound = prefixUpperBound(FS_FILE_PREFIX);
    if (excludingPaths.size === 0) {
      const row = await DB.prepare(
        `SELECT 1 FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND json_extract("value", '$.storageKey') = ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1`
      ).bind(FS_FILE_PREFIX, bound, storageKey, now).first();
      if (row) return true;
    } else {
      const result = await DB.prepare(
        `SELECT "key" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND json_extract("value", '$.storageKey') = ? AND (expires_at IS NULL OR expires_at > ?)`
      ).bind(FS_FILE_PREFIX, bound, storageKey, now).all();
      for (const row of (result.results || [])) {
        const path = row.key.startsWith(FS_FILE_PREFIX) ? row.key.slice(FS_FILE_PREFIX.length) : '';
        if (path && !excludingPaths.has(normalizeVirtualPath(path))) return true;
      }
    }
    const trashRes = await DB.prepare(
      `SELECT "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1000`
    ).bind(TRASH_ITEM_PREFIX, prefixUpperBound(TRASH_ITEM_PREFIX), now).all();
    for (const row of (trashRes.results || [])) {
      const rec = parseKvJsonSafe(row.value);
      if ((rec?.files || []).some(f => f?.storageKey === storageKey)) return true;
    }
    return false;
  }
  const entries = await listAllFileEntries(env, '');
  for (const entry of entries) {
    if (entry?.storageKey === storageKey && !excludingPaths.has(normalizeVirtualPath(entry.path))) {
      return true;
    }
  }
  const trashKeys = await kvListKeys(env, TRASH_ITEM_PREFIX);
  const trashMap = await batchGetKvJson(env, trashKeys);
  for (const rec of trashMap.values()) {
    if ((rec?.files || []).some(f => f?.storageKey === storageKey)) return true;
  }
  return false;
}

async function findReferencedStorageKeysD1(env, storageKeys) {
  if (!storageKeys.length) return new Set();
  const uniqueKeys = [...new Set(storageKeys.filter(Boolean))];
  if (!uniqueKeys.length) return new Set();
  const DB = env.DB;
  if (!DB) {
    const allEntries = await listAllFileEntries(env, '');
    const referenced = new Set();
    const keySet = new Set(uniqueKeys);
    for (const entry of allEntries) {
      if (entry?.storageKey && keySet.has(entry.storageKey)) referenced.add(entry.storageKey);
    }
    const trashKeys = await kvListKeys(env, TRASH_ITEM_PREFIX);
    const trashMap = await batchGetKvJson(env, trashKeys);
    for (const rec of trashMap.values()) {
      for (const f of (rec?.files || [])) {
        if (f?.storageKey && keySet.has(f.storageKey)) referenced.add(f.storageKey);
      }
    }
    return referenced;
  }
  await ensureD1KvSchema(DB);
  const now = Math.floor(Date.now() / 1000);
  const bound = prefixUpperBound(FS_FILE_PREFIX);
  const referenced = new Set();
  const BATCH_SIZE = 50;
  for (let i = 0; i < uniqueKeys.length; i += BATCH_SIZE) {
    const chunk = uniqueKeys.slice(i, i + BATCH_SIZE);
    const placeholders = chunk.map(() => '?').join(', ');
    const result = await DB.prepare(
      `SELECT DISTINCT json_extract("value", '$.storageKey') AS sk FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) AND json_extract("value", '$.storageKey') IN (${placeholders})`
    ).bind(FS_FILE_PREFIX, bound, now, ...chunk).all();
    for (const row of (result.results || [])) {
      if (row.sk) referenced.add(row.sk);
    }
  }
  if (referenced.size < uniqueKeys.length) {
    const keySet = new Set(uniqueKeys);
    const trashRes = await DB.prepare(
      `SELECT "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) LIMIT 1000`
    ).bind(TRASH_ITEM_PREFIX, prefixUpperBound(TRASH_ITEM_PREFIX), now).all();
    for (const row of (trashRes.results || [])) {
      const rec = parseKvJsonSafe(row.value);
      for (const f of (rec?.files || [])) {
        if (f?.storageKey && keySet.has(f.storageKey)) referenced.add(f.storageKey);
      }
    }
  }
  return referenced;
}

async function createStorageKeyForPath(env, R2, logicalPath, prefix = 'file') {
  const baseName = safeStorageName(virtualPathName(logicalPath) || prefix);
  if (!await R2.head(baseName) && !await hasStorageReference(env, baseName)) return baseName;

  for (let i = 0; i < 10; i++) {
    const id = crypto.randomUUID().replace(/-/g, '');
    const key = safeStorageName(prefix + '_' + id + '_' + baseName);
    if (!await R2.head(key) && !await hasStorageReference(env, key)) return key;
  }
  return safeStorageName(prefix + '_' + Date.now() + '_' + baseName);
}

async function cleanupUnreferencedStorage(env, R2, entry) {
  if (!entry?.storageKey) return;
  if (await hasStorageReference(env, entry.storageKey)) return;
  await cleanupStorageEntry(env, R2, entry);
}

async function cleanupStorageEntry(env, R2, entry) {
  if (!entry?.storageKey) return;
  const obj = await R2.get(entry.storageKey);
  const manifest = await readManifestObject(obj);
  if (isManifestFile(manifest)) await deleteManifestParts(manifest, env);
  await R2.delete(entry.storageKey);
}

async function replaceFileEntry(env, R2, entry) {
  const clean = assertVirtualPath(entry.path);
  const existing = await getFileEntry(env, clean);
  await putFileEntry(env, entry);
  if (existing && existing.storageKey !== entry.storageKey) {
    await cleanupUnreferencedStorage(env, R2, existing);
  }
}

async function listDirectory(env, path = '') {
  const clean = assertVirtualPath(path, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  return {
    folders: index.folders,
    files: index.files
  };
}

async function listAllFileEntries(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  const fileKeys = index.files.map(file => fileEntryKey(joinVirtualPath(clean, file.name)));
  const directMap = fileKeys.length ? await batchGetKvJson(env, fileKeys) : new Map();
  const directFiles = [...directMap.values()].filter(entry => entry?.type === 'file' && entry.storageKey);
  const nestedGroups = await mapWithConcurrency(index.folders, 8, folder => listAllFileEntries(env, joinVirtualPath(clean, folder)));
  const nestedFiles = nestedGroups.flat();
  return [
    ...directFiles,
    ...nestedFiles
  ].map(entry => ({ ...entry, path: normalizeVirtualPath(entry.path), name: entry.name || virtualPathName(entry.path) }));
}

async function listFolderPaths(env, folderPath = '') {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);
  const folderGroups = await mapWithConcurrency(index.folders, 8, async folder => {
    const childPath = joinVirtualPath(clean, folder);
    return [childPath, ...await listFolderPaths(env, childPath)];
  });
  return folderGroups.flat();
}

async function getVirtualPathSource(env, path, allowMissing = false) {
  const clean = assertVirtualPath(path, { allowRoot: true });
  if (!clean) {
    if (allowMissing) return { type: 'missing', path: '', files: [], folders: [] };
    throw new Error('invalid path');
  }

  const file = await getFileEntry(env, clean);
  if (file) return { type: 'file', path: clean, file, files: [file], folders: [] };

  const folder = await getFolderEntry(env, clean);
  const files = await listAllFileEntries(env, clean);
  const childFolders = await listFolderPaths(env, clean);
  if (folder || files.length || childFolders.length) {
    return { type: 'folder', path: clean, folders: [clean, ...childFolders], files };
  }

  if (allowMissing) return { type: 'missing', path: clean, files: [], folders: [] };
  throw new Error('not found');
}

function assertVirtualOperationAllowed(source, to) {
  const cleanTo = assertVirtualPath(to);
  if (cleanTo === source.path) throw new Error('source and destination are the same');
  if (source.type === 'folder' && isVirtualChildPath(cleanTo, source.path)) {
    throw new Error('cannot copy or move a folder into itself');
  }
  return cleanTo;
}

function rebaseVirtualPath(path, fromRoot, toRoot) {
  const cleanPath = normalizeVirtualPath(path);
  const cleanFrom = normalizeVirtualPath(fromRoot);
  const cleanTo = normalizeVirtualPath(toRoot);
  const relative = cleanPath === cleanFrom ? '' : cleanPath.slice(cleanFrom.length + 1);
  return joinVirtualPath(cleanTo, relative);
}

async function copyVirtualPathD1(env, R2, cleanFrom, cleanTo, options = {}) {
  const DB = env.DB;
  const lang = normalizeLang(options.lang || DEFAULT_LANG);
  await ensureD1KvSchema(DB);
  const nowSec = Math.floor(Date.now() / 1000);
  const now = new Date().toISOString();

  if (cleanFrom === cleanTo) throw new Error('source and destination are the same');

  const toParent = virtualParentPath(cleanTo);
  const toAncestors = [];
  if (toParent) {
    const parts = toParent.split('/').filter(Boolean);
    let cur = '';
    for (const part of parts) {
      cur = cur ? cur + '/' + part : part;
      toAncestors.push(cur);
    }
  }

  const selectExactSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" = ? AND (expires_at IS NULL OR expires_at > ?)`;
  const selectPrefixSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`;

  const srcFilePrefix = FS_FILE_PREFIX + cleanFrom + '/';
  const srcFolderPrefix = FS_FOLDER_PREFIX + cleanFrom + '/';
  const srcDirSubPrefix = FS_DIR_PREFIX + cleanFrom + '/';
  const destFilePrefix = FS_FILE_PREFIX + cleanTo + '/';
  const destFolderPrefix = FS_FOLDER_PREFIX + cleanTo + '/';
  const destDirSubPrefix = FS_DIR_PREFIX + cleanTo + '/';

  const readStmts = [
    DB.prepare(selectExactSql).bind(fileEntryKey(cleanFrom), nowSec),
    DB.prepare(selectExactSql).bind(folderEntryKey(cleanFrom), nowSec),
    DB.prepare(selectPrefixSql).bind(srcFolderPrefix, prefixUpperBound(srcFolderPrefix), nowSec),
    DB.prepare(selectPrefixSql).bind(srcFilePrefix, prefixUpperBound(srcFilePrefix), nowSec),
    DB.prepare(selectExactSql).bind(directoryIndexKey(cleanFrom), nowSec),
    DB.prepare(selectPrefixSql).bind(srcDirSubPrefix, prefixUpperBound(srcDirSubPrefix), nowSec),
    DB.prepare(selectExactSql).bind(fileEntryKey(cleanTo), nowSec),
    DB.prepare(selectExactSql).bind(folderEntryKey(cleanTo), nowSec),
    DB.prepare(selectPrefixSql).bind(destFolderPrefix, prefixUpperBound(destFolderPrefix), nowSec),
    DB.prepare(selectPrefixSql).bind(destFilePrefix, prefixUpperBound(destFilePrefix), nowSec),
    DB.prepare(selectExactSql).bind(directoryIndexKey(cleanTo), nowSec),
    DB.prepare(selectPrefixSql).bind(destDirSubPrefix, prefixUpperBound(destDirSubPrefix), nowSec),
    DB.prepare(selectExactSql).bind(directoryIndexKey(toParent), nowSec),
    DB.prepare(selectExactSql).bind(directoryIndexKey(''), nowSec),
    ...toAncestors.flatMap(anc => [
      DB.prepare(selectExactSql).bind(fileEntryKey(anc), nowSec),
      DB.prepare(selectExactSql).bind(folderEntryKey(anc), nowSec),
      DB.prepare(selectExactSql).bind(directoryIndexKey(anc), nowSec)
    ])
  ];

  const readResults = await DB.batch(readStmts);
  const srcFileEntry = parseKvJsonSafe(readResults[0]?.results?.[0]?.value);
  const srcFolderEntry = parseKvJsonSafe(readResults[1]?.results?.[0]?.value);
  const srcSubFolderRows = readResults[2]?.results || [];
  const srcSubFileRows = readResults[3]?.results || [];
  const srcDirExact = parseKvJsonSafe(readResults[4]?.results?.[0]?.value);
  const srcSubDirRows = readResults[5]?.results || [];

  const destFileEntry = parseKvJsonSafe(readResults[6]?.results?.[0]?.value);
  const destFolderEntry = parseKvJsonSafe(readResults[7]?.results?.[0]?.value);
  const destSubFolderRows = readResults[8]?.results || [];
  const destSubFileRows = readResults[9]?.results || [];
  const destDirExact = parseKvJsonSafe(readResults[10]?.results?.[0]?.value);
  const destSubDirRows = readResults[11]?.results || [];

  const toParentRow = readResults[12]?.results?.[0] || null;
  const toParentRaw = toParentRow ? String(toParentRow.value) : null;
  const rootDirRow = readResults[13]?.results?.[0] || null;
  const rootDirRaw = rootDirRow ? String(rootDirRow.value) : null;

  const ancData = new Map();
  let cursor = 14;
  for (const anc of toAncestors) {
    const fileRow = parseKvJsonSafe(readResults[cursor++]?.results?.[0]?.value);
    const folderRow = parseKvJsonSafe(readResults[cursor++]?.results?.[0]?.value);
    const dirRow = readResults[cursor++]?.results?.[0] || null;
    ancData.set(anc, {
      fileEntry: fileRow?.type === 'file' ? fileRow : null,
      folderEntry: folderRow?.type === 'folder' ? folderRow : null,
      dirRaw: dirRow ? String(dirRow.value) : null,
      dirIndex: parseKvJsonSafe(dirRow?.value)
    });
  }

  for (const anc of toAncestors) {
    if (ancData.get(anc)?.fileEntry) throw new Error('parent path is a file');
  }

  const isSrcFile = !!(srcFileEntry?.type === 'file' && srcFileEntry.storageKey);
  const hasSrcFolder = !!(
    (srcFolderEntry?.type === 'folder')
    || srcSubFolderRows.length
    || srcSubFileRows.length
    || srcDirExact
    || srcSubDirRows.length
  );

  if (!isSrcFile && !hasSrcFolder) throw new Error('not found');
  if (!isSrcFile && isVirtualChildPath(cleanTo, cleanFrom)) {
    throw new Error(t(lang, 'backend.invalidMoveTarget'));
  }

  const destFolderSet = new Set();
  if (destFolderEntry?.type === 'folder' || destDirExact || destSubFolderRows.length || destSubFileRows.length) {
    destFolderSet.add(cleanTo);
  }
  for (const row of destSubFolderRows) {
    const p = normalizeVirtualPath(row.key.slice(FS_FOLDER_PREFIX.length));
    if (p) destFolderSet.add(p);
  }
  const destFileMap = new Map();
  if (destFileEntry?.type === 'file' && destFileEntry.storageKey) {
    destFileMap.set(cleanTo, { ...destFileEntry, path: cleanTo, name: destFileEntry.name || virtualPathName(cleanTo) });
  }
  for (const row of destSubFileRows) {
    const entry = parseKvJsonSafe(row.value);
    const p = normalizeVirtualPath(row.key.slice(FS_FILE_PREFIX.length));
    if (entry?.type === 'file' && entry.storageKey && p) {
      destFileMap.set(p, { ...entry, path: p, name: entry.name || virtualPathName(p) });
    }
  }
  for (const p of destFileMap.keys()) {
    let cur = virtualParentPath(p);
    while (cur && (cur === cleanTo || isVirtualChildPath(cur, cleanTo))) {
      destFolderSet.add(cur);
      cur = virtualParentPath(cur);
    }
  }

  const destDirMap = new Map();
  if (destDirExact?.version === 1) destDirMap.set(cleanTo, normalizeDirectoryIndex(destDirExact, cleanTo));
  for (const row of destSubDirRows) {
    const idx = parseKvJsonSafe(row.value);
    const p = normalizeVirtualPath(row.key.slice(FS_DIR_PREFIX.length));
    if (idx?.version === 1 && p) destDirMap.set(p, normalizeDirectoryIndex(idx, p));
  }

  if (options.failIfExists && (destFileMap.has(cleanTo) || destFolderSet.has(cleanTo))) {
    throw new Error(t(lang, 'backend.renameTargetExists'));
  }

  const kvUpsertSql = `INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at) VALUES (?, ?, NULL) ON CONFLICT("key") DO UPDATE SET "value" = excluded."value", expires_at = NULL`;
  const writeStmts = [];
  const overwrittenEntries = [];

  let topAttachParent = toParent;
  let attachAsFolder = false;
  let attachItemName = virtualPathName(cleanTo);
  let attachFileEntry = null;

  let firstMissingIdx = -1;
  for (let i = 0; i < toAncestors.length; i++) {
    if (!ancData.get(toAncestors[i])?.folderEntry) {
      firstMissingIdx = i;
      break;
    }
  }
  if (firstMissingIdx !== -1) {
    topAttachParent = firstMissingIdx === 0 ? '' : toAncestors[firstMissingIdx - 1];
    attachAsFolder = true;
    attachItemName = virtualPathName(toAncestors[firstMissingIdx]);
    for (let i = firstMissingIdx; i < toAncestors.length; i++) {
      const anc = toAncestors[i];
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(folderEntryKey(anc), JSON.stringify({
          type: 'folder',
          path: anc,
          name: virtualPathName(anc),
          createdAt: now,
          updatedAt: now
        }))
      );
      if (i < toAncestors.length - 1) {
        const nextAncName = virtualPathName(toAncestors[i + 1]);
        const baseIdx = ancData.get(anc)?.dirIndex?.version === 1
          ? normalizeDirectoryIndex(ancData.get(anc).dirIndex, anc)
          : normalizeDirectoryIndex({ version: 1, path: anc, folders: [], files: [], updatedAt: now }, anc);
        if (!baseIdx.folders.includes(nextAncName)) baseIdx.folders.push(nextAncName);
        writeStmts.push(
          DB.prepare(kvUpsertSql).bind(directoryIndexKey(anc), JSON.stringify(normalizeDirectoryIndex({ ...baseIdx, updatedAt: now }, anc)))
        );
      }
    }
    const lastAnc = toAncestors[toAncestors.length - 1];
    ancData.get(lastAnc)._pendingBaseIdx = ancData.get(lastAnc)?.dirIndex?.version === 1
      ? normalizeDirectoryIndex(ancData.get(lastAnc).dirIndex, lastAnc)
      : normalizeDirectoryIndex({ version: 1, path: lastAnc, folders: [], files: [], updatedAt: now }, lastAnc);
  }

  let resultPayload;

  if (isSrcFile) {
    if (destFolderSet.has(cleanTo)) throw new Error('destination is a folder');
    const existingDest = destFileMap.get(cleanTo);
    const copiedFile = {
      ...srcFileEntry,
      path: cleanTo,
      name: virtualPathName(cleanTo),
      copiedAt: now,
      updatedAt: now
    };
    if (existingDest && existingDest.storageKey !== copiedFile.storageKey) {
      overwrittenEntries.push(existingDest);
    }
    writeStmts.push(
      DB.prepare(kvUpsertSql).bind(fileEntryKey(cleanTo), JSON.stringify(copiedFile))
    );
    attachFileEntry = copiedFile;

    if (firstMissingIdx !== -1) {
      const lastAnc = toAncestors[toAncestors.length - 1];
      const idx = ancData.get(lastAnc)._pendingBaseIdx;
      idx.files = [...idx.files.filter(f => f.name !== copiedFile.name), publicFileEntry(copiedFile)];
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(directoryIndexKey(lastAnc), JSON.stringify(normalizeDirectoryIndex({ ...idx, updatedAt: now }, lastAnc)))
      );
    }

    resultPayload = { type: 'file', copied: 1 };
  } else {
    if (destFileMap.has(cleanTo)) throw new Error('destination is a file');
    attachAsFolder = true;

    const srcFolderMap = new Map();
    if (srcFolderEntry?.type === 'folder') srcFolderMap.set(cleanFrom, srcFolderEntry);
    for (const row of srcSubFolderRows) {
      const p = normalizeVirtualPath(row.key.slice(FS_FOLDER_PREFIX.length));
      const parsed = parseKvJsonSafe(row.value);
      if (p) srcFolderMap.set(p, parsed?.type === 'folder' ? parsed : { type: 'folder', path: p, name: virtualPathName(p) });
    }
    const ensureSrcFolder = p => {
      let cur = normalizeVirtualPath(p);
      while (cur && (cur === cleanFrom || isVirtualChildPath(cur, cleanFrom))) {
        if (!srcFolderMap.has(cur)) srcFolderMap.set(cur, { type: 'folder', path: cur, name: virtualPathName(cur) });
        if (cur === cleanFrom) break;
        cur = virtualParentPath(cur);
      }
    };
    ensureSrcFolder(cleanFrom);
    for (const row of srcSubDirRows) {
      const p = normalizeVirtualPath(row.key.slice(FS_DIR_PREFIX.length));
      if (p) ensureSrcFolder(p);
      const parsed = parseKvJsonSafe(row.value);
      if (parsed?.folders) {
        for (const childName of parsed.folders) ensureSrcFolder(joinVirtualPath(p, childName));
      }
    }
    const srcFiles = [];
    for (const row of srcSubFileRows) {
      const entry = parseKvJsonSafe(row.value);
      const p = normalizeVirtualPath(row.key.slice(FS_FILE_PREFIX.length));
      if (entry?.type === 'file' && entry.storageKey && p) {
        srcFiles.push({ ...entry, path: p, name: entry.name || virtualPathName(p) });
        ensureSrcFolder(virtualParentPath(p));
      }
    }

    const rebasedFolders = [...srcFolderMap.keys()]
      .map(p => rebaseVirtualPath(p, cleanFrom, cleanTo))
      .sort((a, b) => a.length - b.length);
    const copiedFiles = srcFiles.map(file => {
      const targetPath = rebaseVirtualPath(file.path, cleanFrom, cleanTo);
      return {
        ...file,
        path: targetPath,
        name: virtualPathName(targetPath),
        copiedAt: now,
        updatedAt: now
      };
    });

    for (const folderPath of rebasedFolders) {
      if (destFileMap.has(folderPath)) throw new Error('destination is a file');
    }
    for (const copiedFile of copiedFiles) {
      if (destFolderSet.has(copiedFile.path)) throw new Error('destination is a folder');
    }

    const targetDirs = new Map();
    const getOrInitTargetDir = folderPath => {
      if (!targetDirs.has(folderPath)) {
        const existing = destDirMap.get(folderPath);
        targetDirs.set(
          folderPath,
          existing
            ? { ...existing, folders: [...existing.folders], files: [...existing.files] }
            : { version: 1, path: folderPath, folders: [], files: [], updatedAt: now }
        );
      }
      return targetDirs.get(folderPath);
    };

    for (const folderPath of rebasedFolders) {
      const prevEntry = srcFolderMap.get(
        folderPath === cleanTo ? cleanFrom : joinVirtualPath(cleanFrom, folderPath.slice(cleanTo.length + 1))
      );
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(folderEntryKey(folderPath), JSON.stringify({
          type: 'folder',
          path: folderPath,
          name: virtualPathName(folderPath),
          createdAt: prevEntry?.createdAt || now,
          updatedAt: now
        }))
      );
      getOrInitTargetDir(folderPath);
      if (folderPath !== cleanTo) {
        const parentDirPath = virtualParentPath(folderPath);
        const childName = virtualPathName(folderPath);
        const pDir = getOrInitTargetDir(parentDirPath);
        if (!pDir.folders.includes(childName)) pDir.folders.push(childName);
      }
    }

    for (const copiedFile of copiedFiles) {
      const existingDest = destFileMap.get(copiedFile.path);
      if (existingDest && existingDest.storageKey !== copiedFile.storageKey) {
        overwrittenEntries.push(existingDest);
      }
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(fileEntryKey(copiedFile.path), JSON.stringify(copiedFile))
      );
      const pDir = getOrInitTargetDir(virtualParentPath(copiedFile.path));
      pDir.files = [...pDir.files.filter(f => f.name !== copiedFile.name), publicFileEntry(copiedFile)];
    }

    for (const [dirPath, dirObj] of targetDirs.entries()) {
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(directoryIndexKey(dirPath), JSON.stringify(normalizeDirectoryIndex({
          ...dirObj,
          updatedAt: now
        }, dirPath)))
      );
    }

    if (firstMissingIdx !== -1) {
      const lastAnc = toAncestors[toAncestors.length - 1];
      const idx = ancData.get(lastAnc)._pendingBaseIdx;
      const toBaseName = virtualPathName(cleanTo);
      if (!idx.folders.includes(toBaseName)) idx.folders.push(toBaseName);
      writeStmts.push(
        DB.prepare(kvUpsertSql).bind(directoryIndexKey(lastAnc), JSON.stringify(normalizeDirectoryIndex({ ...idx, updatedAt: now }, lastAnc)))
      );
    }

    resultPayload = { type: 'folder', copied: copiedFiles.length };
  }

  let attachParentRaw;
  if (topAttachParent === toParent) {
    attachParentRaw = toParentRaw;
  } else if (topAttachParent) {
    attachParentRaw = ancData.get(topAttachParent)?.dirRaw ?? null;
  } else {
    attachParentRaw = rootDirRaw;
  }

  let casStmtIdx = -1;
  const applyAttachToIndex = index => {
    if (attachAsFolder) {
      if (!index.folders.includes(attachItemName)) index.folders.push(attachItemName);
    } else if (attachFileEntry) {
      index.files = [...index.files.filter(f => f.name !== attachFileEntry.name), publicFileEntry(attachFileEntry)];
    }
  };

  if (attachParentRaw !== undefined) {
    const parsedParent = parseKvJsonSafe(attachParentRaw);
    if (attachParentRaw !== null && parsedParent?.version === 1) {
      const nextParent = normalizeDirectoryIndex(parsedParent, topAttachParent);
      applyAttachToIndex(nextParent);
      nextParent.updatedAt = now;
      const nextJson = JSON.stringify(normalizeDirectoryIndex(nextParent, topAttachParent));
      casStmtIdx = writeStmts.length;
      writeStmts.push(
        DB.prepare(`UPDATE ${D1_KV_TABLE} SET "value" = ?, expires_at = NULL WHERE "key" = ? AND "value" = ?`)
          .bind(nextJson, directoryIndexKey(topAttachParent), attachParentRaw)
      );
    } else if (attachParentRaw === null) {
      const emptyParent = await buildDirectoryIndexSnapshotFromKv(env, topAttachParent);
      applyAttachToIndex(emptyParent);
      emptyParent.updatedAt = now;
      const nextJson = JSON.stringify(normalizeDirectoryIndex(emptyParent, topAttachParent));
      casStmtIdx = writeStmts.length;
      writeStmts.push(
        DB.prepare(`INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at) VALUES (?, ?, NULL) ON CONFLICT("key") DO NOTHING`)
          .bind(directoryIndexKey(topAttachParent), nextJson)
      );
    }
  }

  const writeResults = await executeD1StatementsChunked(DB, writeStmts);
  const casUpdated = casStmtIdx !== -1 && (writeResults[casStmtIdx]?.meta?.changes || 0) > 0;
  if (!casUpdated) {
    await mutateDirectoryIndex(env, topAttachParent, applyAttachToIndex);
  }

  if (overwrittenEntries.length > 0) {
    const uniqueOverwritten = new Map();
    for (const oldEntry of overwrittenEntries) {
      if (oldEntry?.storageKey && !uniqueOverwritten.has(oldEntry.storageKey)) {
        uniqueOverwritten.set(oldEntry.storageKey, oldEntry);
      }
    }
    const referenced = await findReferencedStorageKeysD1(env, [...uniqueOverwritten.keys()]);
    for (const [sk, oldEntry] of uniqueOverwritten.entries()) {
      if (!referenced.has(sk)) {
        await cleanupStorageEntry(env, R2, oldEntry);
      }
    }
  }

  return resultPayload;
}

async function copyVirtualPath(env, R2, from, to, options = {}) {
  const cleanFrom = assertVirtualPath(from);
  const cleanTo = assertVirtualPath(to);
  if (env.DB) {
    return copyVirtualPathD1(env, R2, cleanFrom, cleanTo, options);
  }

  const source = await getVirtualPathSource(env, cleanFrom);
  const target = assertVirtualOperationAllowed(source, cleanTo);

  if (source.type === 'file') {
    if (await getFolderEntry(env, target)) throw new Error('destination is a folder');
    await replaceFileEntry(env, R2, {
      ...source.file,
      path: target,
      name: virtualPathName(target),
      copiedAt: new Date().toISOString()
    });
    return { type: 'file', copied: 1 };
  }

  if (await getFileEntry(env, target)) throw new Error('destination is a file');
  await putFolderEntry(env, target);

  const folders = source.folders
    .map(folder => rebaseVirtualPath(folder, source.path, target))
    .filter(folder => folder !== target)
    .sort((a, b) => a.length - b.length);
  for (const folder of folders) await putFolderEntry(env, folder);

  for (const file of source.files) {
    const targetPath = rebaseVirtualPath(file.path, source.path, target);
    if (await getFolderEntry(env, targetPath)) throw new Error('destination is a folder');
    await replaceFileEntry(env, R2, {
      ...file,
      path: targetPath,
      name: virtualPathName(targetPath),
      copiedAt: new Date().toISOString()
    });
  }

  return { type: 'folder', copied: source.files.length };
}

function parseKvJsonSafe(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

async function moveVirtualPathD1(env, R2, cleanFrom, cleanTo, options = {}) {
  const DB = env.DB;
  const lang = options.lang || DEFAULT_LANG;
  const failIfExists = options.failIfExists === true;
  await ensureD1KvSchema(DB);

  const fromParent = virtualParentPath(cleanFrom);
  const toParent = virtualParentPath(cleanTo);
  const fromName = virtualPathName(cleanFrom);
  const toName = virtualPathName(cleanTo);

  if (toParent && toParent !== fromParent) {
    await ensureFolderHierarchy(env, toParent);
  }

  const nowEpoch = Math.floor(Date.now() / 1000);
  const nowIso = new Date().toISOString();

  const fromFileKey = fileEntryKey(cleanFrom);
  const fromFolderKey = folderEntryKey(cleanFrom);
  const fromDirKey = directoryIndexKey(cleanFrom);
  const fromFolderPrefix = fromFolderKey + '/';
  const fromFilePrefix = fromFileKey + '/';
  const fromDirPrefix = fromDirKey + '/';

  const toFileKey = fileEntryKey(cleanTo);
  const toFolderKey = folderEntryKey(cleanTo);
  const toDirKey = directoryIndexKey(cleanTo);
  const toFolderPrefix = toFolderKey + '/';
  const toFilePrefix = toFileKey + '/';
  const toDirPrefix = toDirKey + '/';

  const fromParentDirKey = directoryIndexKey(fromParent);
  const toParentDirKey = directoryIndexKey(toParent);

  const readStmts = [
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" IN (?, ?, ?) AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(fromFileKey, fromFolderKey, fromDirKey, nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(fromFolderPrefix, prefixUpperBound(fromFolderPrefix), nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(fromFilePrefix, prefixUpperBound(fromFilePrefix), nowEpoch),
    DB.prepare(`SELECT "key" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(fromDirPrefix, prefixUpperBound(fromDirPrefix), nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" IN (?, ?, ?) AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(toFileKey, toFolderKey, toDirKey, nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(toFolderPrefix, prefixUpperBound(toFolderPrefix), nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(toFilePrefix, prefixUpperBound(toFilePrefix), nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(toDirPrefix, prefixUpperBound(toDirPrefix), nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" IN (?, ?) AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(fromParentDirKey, toParentDirKey, nowEpoch),
    DB.prepare(`SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`)
      .bind(SHARE_LINK_PREFIX, prefixUpperBound(SHARE_LINK_PREFIX), nowEpoch)
  ];

  const readResults = await DB.batch(readStmts);
  const toRowMap = rows => new Map((rows || []).map(r => [r.key, r.value]));

  const fromExactMap = toRowMap(readResults[0]?.results);
  const fromDescFolderRows = readResults[1]?.results || [];
  const fromDescFileRows = readResults[2]?.results || [];
  const fromDescDirRows = readResults[3]?.results || [];
  const toExactMap = toRowMap(readResults[4]?.results);
  const toDescFolderRows = readResults[5]?.results || [];
  const toDescFileRows = readResults[6]?.results || [];
  const toDescDirRows = readResults[7]?.results || [];
  const parentDirMap = toRowMap(readResults[8]?.results);
  const shareRows = readResults[9]?.results || [];

  const fromParentRaw = parentDirMap.get(fromParentDirKey) || null;
  const toParentRaw = parentDirMap.get(toParentDirKey) || null;
  const fromParentParsed = parseKvJsonSafe(fromParentRaw);
  const toParentParsed = parseKvJsonSafe(toParentRaw);
  const fromParentDir = fromParentParsed?.version === 1 ? normalizeDirectoryIndex(fromParentParsed, fromParent) : null;
  const toParentDir = toParentParsed?.version === 1 ? normalizeDirectoryIndex(toParentParsed, toParent) : null;

  const upsertSql = `INSERT INTO ${D1_KV_TABLE} ("key", "value", expires_at) VALUES (?, ?, NULL) ON CONFLICT("key") DO UPDATE SET "value" = excluded."value", expires_at = excluded.expires_at`;
  const deleteSql = `DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`;
  const casSql = `UPDATE ${D1_KV_TABLE} SET "value" = ?, expires_at = NULL WHERE "key" = ? AND "value" = ?`;

  const sourceFileRaw = fromExactMap.get(fromFileKey);
  const sourceFileParsed = parseKvJsonSafe(sourceFileRaw);
  const sourceFile = sourceFileParsed?.type === 'file' && sourceFileParsed.storageKey
    ? { ...sourceFileParsed, path: cleanFrom, name: sourceFileParsed.name || fromName }
    : null;

  const targetFileParsed = parseKvJsonSafe(toExactMap.get(toFileKey));
  const targetFile = targetFileParsed?.type === 'file' && targetFileParsed.storageKey
    ? { ...targetFileParsed, path: cleanTo, name: targetFileParsed.name || toName }
    : null;
  const targetFolderParsed = parseKvJsonSafe(toExactMap.get(toFolderKey));
  const targetFolder = targetFolderParsed?.type === 'folder' ? targetFolderParsed : null;
  const targetDirParsed = parseKvJsonSafe(toExactMap.get(toDirKey));
  const targetDir = targetDirParsed?.version === 1 ? normalizeDirectoryIndex(targetDirParsed, cleanTo) : null;

  if (sourceFile) {
    const destIsFolder = !!targetFolder
      || toDescFolderRows.length > 0
      || toDescFileRows.length > 0
      || !!(toParentDir && toParentDir.folders.includes(toName));
    if (destIsFolder) throw new Error('destination is a folder');
    const targetFileExists = !!targetFile || !!(toParentDir && toParentDir.files.some(f => f.name === toName));
    if (failIfExists && targetFileExists) {
      throw Object.assign(new Error(t(lang, 'backend.renameTargetExists')), { statusCode: 409 });
    }

    const movedFile = {
      ...sourceFile,
      type: 'file',
      path: cleanTo,
      name: toName,
      movedAt: nowIso,
      updatedAt: nowIso
    };
    const movedPublicFile = publicFileEntry(movedFile);

    const writeStmts = [
      DB.prepare(upsertSql).bind(toFileKey, JSON.stringify(movedFile)),
      DB.prepare(deleteSql).bind(fromFileKey)
    ];

    for (const row of shareRows) {
      const share = normalizeShareRecord(parseKvJsonSafe(row.value));
      if (!share || share.path !== cleanFrom) continue;
      writeStmts.push(DB.prepare(upsertSql).bind(row.key, JSON.stringify({ ...share, path: cleanTo })));
    }

    let sameParentCasIdx = -1;
    let fromParentCasIdx = -1;
    let toParentCasIdx = -1;

    if (fromParent === toParent) {
      if (fromParentRaw && fromParentDir) {
        const nextFiles = fromParentDir.files.filter(f => f.name !== fromName && f.name !== toName);
        nextFiles.push(movedPublicFile);
        const nextJson = JSON.stringify(normalizeDirectoryIndex({
          ...fromParentDir,
          files: nextFiles,
          updatedAt: nowIso
        }, fromParent));
        sameParentCasIdx = writeStmts.length;
        writeStmts.push(DB.prepare(casSql).bind(nextJson, fromParentDirKey, fromParentRaw));
      }
    } else {
      if (fromParentRaw && fromParentDir) {
        const nextFromJson = JSON.stringify(normalizeDirectoryIndex({
          ...fromParentDir,
          files: fromParentDir.files.filter(f => f.name !== fromName),
          updatedAt: nowIso
        }, fromParent));
        fromParentCasIdx = writeStmts.length;
        writeStmts.push(DB.prepare(casSql).bind(nextFromJson, fromParentDirKey, fromParentRaw));
      }
      if (toParentRaw && toParentDir) {
        const nextToFiles = toParentDir.files.filter(f => f.name !== toName);
        nextToFiles.push(movedPublicFile);
        const nextToJson = JSON.stringify(normalizeDirectoryIndex({
          ...toParentDir,
          files: nextToFiles,
          updatedAt: nowIso
        }, toParent));
        toParentCasIdx = writeStmts.length;
        writeStmts.push(DB.prepare(casSql).bind(nextToJson, toParentDirKey, toParentRaw));
      }
    }

    const writeResults = await DB.batch(writeStmts);
    if (fromParent === toParent) {
      if (sameParentCasIdx < 0 || !(writeResults[sameParentCasIdx]?.meta?.changes > 0)) {
        await mutateDirectoryIndex(env, fromParent, index => {
          index.files = index.files.filter(f => f.name !== fromName && f.name !== toName);
          index.files.push(movedPublicFile);
        });
      }
    } else {
      if (fromParentCasIdx < 0 || !(writeResults[fromParentCasIdx]?.meta?.changes > 0)) {
        await removeFileFromDirectoryIndex(env, cleanFrom);
      }
      if (toParentCasIdx < 0 || !(writeResults[toParentCasIdx]?.meta?.changes > 0)) {
        await addFileToDirectoryIndex(env, movedFile);
      }
    }

    if (!failIfExists && targetFile && targetFile.storageKey !== sourceFile.storageKey) {
      await cleanupUnreferencedStorage(env, R2, targetFile);
    }
    return { type: 'file', moved: 1 };
  }

  // Source is a folder
  const sourceFolderParsed = parseKvJsonSafe(fromExactMap.get(fromFolderKey));
  const sourceFolderObj = sourceFolderParsed?.type === 'folder' ? sourceFolderParsed : null;
  const sourceDirParsed = parseKvJsonSafe(fromExactMap.get(fromDirKey));
  const sourceDirObj = sourceDirParsed?.version === 1 ? normalizeDirectoryIndex(sourceDirParsed, cleanFrom) : null;
  const inFromParentIndex = !!(fromParentDir && fromParentDir.folders.includes(fromName));

  if (!sourceFolderObj && !sourceDirObj && !fromDescFolderRows.length && !fromDescFileRows.length && !inFromParentIndex) {
    throw new Error('not found');
  }

  const destIsFile = !!targetFile || !!(toParentDir && toParentDir.files.some(f => f.name === toName));
  if (destIsFile) throw new Error('destination is a file');

  const targetFolderExists = !!targetFolder
    || !!targetDir
    || toDescFolderRows.length > 0
    || toDescFileRows.length > 0
    || !!(toParentDir && toParentDir.folders.includes(toName));
  if (failIfExists && targetFolderExists) {
    throw Object.assign(new Error(t(lang, 'backend.renameTargetExists')), { statusCode: 409 });
  }

  const sourceFolderMetaMap = new Map();
  if (sourceFolderObj) sourceFolderMetaMap.set(cleanFrom, sourceFolderObj);
  for (const row of fromDescFolderRows) {
    const parsed = parseKvJsonSafe(row.value);
    if (parsed?.type !== 'folder') continue;
    const fPath = row.key.slice(FS_FOLDER_PREFIX.length);
    if (fPath) sourceFolderMetaMap.set(fPath, parsed);
  }

  const sourceFiles = [];
  for (const row of fromDescFileRows) {
    const parsed = parseKvJsonSafe(row.value);
    if (parsed?.type !== 'file' || !parsed.storageKey) continue;
    const fPath = normalizeVirtualPath(row.key.slice(FS_FILE_PREFIX.length));
    if (!fPath) continue;
    sourceFiles.push({ ...parsed, path: fPath, name: parsed.name || virtualPathName(fPath) });
  }

  // Collect all source folder paths (including root cleanFrom and any implicit ancestor folders)
  const sourceFolderPaths = new Set([cleanFrom, ...sourceFolderMetaMap.keys()]);
  for (const f of sourceFiles) {
    let p = virtualParentPath(f.path);
    while (p && (p === cleanFrom || isVirtualChildPath(p, cleanFrom))) {
      sourceFolderPaths.add(p);
      if (p === cleanFrom) break;
      p = virtualParentPath(p);
    }
  }

  // Collect existing target entries for merge mode (!failIfExists)
  const targetFileMap = new Map();
  if (targetFile) targetFileMap.set(cleanTo, targetFile);
  for (const row of toDescFileRows) {
    const parsed = parseKvJsonSafe(row.value);
    if (parsed?.type !== 'file' || !parsed.storageKey) continue;
    const fPath = normalizeVirtualPath(row.key.slice(FS_FILE_PREFIX.length));
    if (fPath) targetFileMap.set(fPath, { ...parsed, path: fPath, name: parsed.name || virtualPathName(fPath) });
  }

  const targetFolderSet = new Set();
  if (targetFolder) targetFolderSet.add(cleanTo);
  for (const row of toDescFolderRows) {
    const parsed = parseKvJsonSafe(row.value);
    if (parsed?.type !== 'folder') continue;
    const fPath = normalizeVirtualPath(row.key.slice(FS_FOLDER_PREFIX.length));
    if (fPath) targetFolderSet.add(fPath);
  }

  const targetDirMap = new Map();
  if (targetDir) targetDirMap.set(cleanTo, targetDir);
  for (const row of toDescDirRows) {
    const parsed = parseKvJsonSafe(row.value);
    if (parsed?.version !== 1) continue;
    const dPath = normalizeVirtualPath(row.key.slice(FS_DIR_PREFIX.length));
    if (dPath) targetDirMap.set(dPath, normalizeDirectoryIndex(parsed, dPath));
  }

  // Validate collisions before mutating anything
  const rebasedFolderMeta = new Map();
  for (const oldFolder of [...sourceFolderPaths].sort((a, b) => a.length - b.length)) {
    const newFolder = rebaseVirtualPath(oldFolder, cleanFrom, cleanTo);
    if (targetFileMap.has(newFolder)) throw new Error('destination is a file');
    const oldMeta = sourceFolderMetaMap.get(oldFolder);
    rebasedFolderMeta.set(newFolder, {
      type: 'folder',
      path: newFolder,
      name: virtualPathName(newFolder),
      createdAt: oldMeta?.createdAt || nowIso,
      updatedAt: nowIso
    });
  }

  const overwritten = [];
  const rebasedFiles = [];
  for (const file of sourceFiles) {
    const newFilePath = rebaseVirtualPath(file.path, cleanFrom, cleanTo);
    if (targetFolderSet.has(newFilePath)) throw new Error('destination is a folder');
    const existing = targetFileMap.get(newFilePath);
    if (existing && existing.storageKey !== file.storageKey) overwritten.push(existing);
    rebasedFiles.push({
      ...file,
      type: 'file',
      path: newFilePath,
      name: virtualPathName(newFilePath),
      movedAt: nowIso,
      updatedAt: nowIso
    });
  }

  // Build deterministic directory indexes for cleanTo and all rebased subdirectories
  const rebasedDirs = new Map();
  const ensureDirState = dirPath => {
    const cleanDir = normalizeVirtualPath(dirPath);
    if (!rebasedDirs.has(cleanDir)) {
      const existingIdx = targetDirMap.get(cleanDir);
      const foldersSet = new Set(existingIdx?.folders || []);
      const filesMap = new Map((existingIdx?.files || []).map(f => [f.name, f]));
      rebasedDirs.set(cleanDir, { folders: foldersSet, files: filesMap });
    }
    return rebasedDirs.get(cleanDir);
  };

  for (const newFolder of [...rebasedFolderMeta.keys()].sort((a, b) => a.length - b.length)) {
    ensureDirState(newFolder);
    if (newFolder !== cleanTo) {
      const parent = virtualParentPath(newFolder);
      ensureDirState(parent).folders.add(virtualPathName(newFolder));
    }
  }
  for (const movedFile of rebasedFiles) {
    const parent = virtualParentPath(movedFile.path);
    ensureDirState(parent).files.set(movedFile.name, publicFileEntry(movedFile));
  }

  const writeStmts = [];
  const upsertKeys = new Set();
  const pushUpsert = (key, valueObj) => {
    upsertKeys.add(key);
    writeStmts.push(DB.prepare(upsertSql).bind(key, JSON.stringify(valueObj)));
  };

  for (const [newFolder, folderObj] of rebasedFolderMeta) {
    pushUpsert(folderEntryKey(newFolder), folderObj);
  }
  for (const movedFile of rebasedFiles) {
    pushUpsert(fileEntryKey(movedFile.path), movedFile);
  }
  for (const [dirPath, state] of rebasedDirs) {
    const normalized = normalizeDirectoryIndex({
      folders: [...state.folders],
      files: [...state.files.values()],
      updatedAt: nowIso
    }, dirPath);
    pushUpsert(directoryIndexKey(dirPath), normalized);
  }

  for (const row of shareRows) {
    const share = normalizeShareRecord(parseKvJsonSafe(row.value));
    if (!share) continue;
    if (share.path === cleanFrom || isVirtualChildPath(share.path, cleanFrom)) {
      pushUpsert(row.key, { ...share, path: rebaseVirtualPath(share.path, cleanFrom, cleanTo) });
    }
  }

  const oldKeysToDelete = new Set([
    fromFolderKey,
    fromDirKey,
    ...fromDescFolderRows.map(r => r.key),
    ...fromDescFileRows.map(r => r.key),
    ...fromDescDirRows.map(r => r.key)
  ]);
  for (const oldKey of oldKeysToDelete) {
    if (!upsertKeys.has(oldKey)) {
      writeStmts.push(DB.prepare(deleteSql).bind(oldKey));
    }
  }

  let sameParentCasIdx = -1;
  let fromParentCasIdx = -1;
  let toParentCasIdx = -1;

  if (fromParent === toParent) {
    if (fromParentRaw && fromParentDir) {
      const nextFolders = fromParentDir.folders.filter(n => n !== fromName);
      if (!nextFolders.includes(toName)) nextFolders.push(toName);
      const nextJson = JSON.stringify(normalizeDirectoryIndex({
        ...fromParentDir,
        folders: nextFolders,
        updatedAt: nowIso
      }, fromParent));
      sameParentCasIdx = writeStmts.length;
      writeStmts.push(DB.prepare(casSql).bind(nextJson, fromParentDirKey, fromParentRaw));
    }
  } else {
    if (fromParentRaw && fromParentDir) {
      const nextFromJson = JSON.stringify(normalizeDirectoryIndex({
        ...fromParentDir,
        folders: fromParentDir.folders.filter(n => n !== fromName),
        updatedAt: nowIso
      }, fromParent));
      fromParentCasIdx = writeStmts.length;
      writeStmts.push(DB.prepare(casSql).bind(nextFromJson, fromParentDirKey, fromParentRaw));
    }
    if (toParentRaw && toParentDir) {
      const nextToFolders = [...toParentDir.folders];
      if (!nextToFolders.includes(toName)) nextToFolders.push(toName);
      const nextToJson = JSON.stringify(normalizeDirectoryIndex({
        ...toParentDir,
        folders: nextToFolders,
        updatedAt: nowIso
      }, toParent));
      toParentCasIdx = writeStmts.length;
      writeStmts.push(DB.prepare(casSql).bind(nextToJson, toParentDirKey, toParentRaw));
    }
  }

  const writeResults = await executeD1StatementsChunked(DB, writeStmts);
  if (fromParent === toParent) {
    if (sameParentCasIdx < 0 || !(writeResults[sameParentCasIdx]?.meta?.changes > 0)) {
      await mutateDirectoryIndex(env, fromParent, index => {
        index.folders = index.folders.filter(n => n !== fromName);
        if (!index.folders.includes(toName)) index.folders.push(toName);
      });
    }
  } else {
    if (fromParentCasIdx < 0 || !(writeResults[fromParentCasIdx]?.meta?.changes > 0)) {
      await removeFolderFromDirectoryIndex(env, cleanFrom);
    }
    if (toParentCasIdx < 0 || !(writeResults[toParentCasIdx]?.meta?.changes > 0)) {
      await mutateDirectoryIndex(env, toParent, index => {
        if (!index.folders.includes(toName)) index.folders.push(toName);
      });
    }
  }

  if (!failIfExists && overwritten.length) {
    const uniqueOverwritten = new Map();
    for (const oldEntry of overwritten) {
      if (oldEntry?.storageKey && !uniqueOverwritten.has(oldEntry.storageKey)) {
        uniqueOverwritten.set(oldEntry.storageKey, oldEntry);
      }
    }
    if (uniqueOverwritten.size) {
      const referenced = await findReferencedStorageKeysD1(env, [...uniqueOverwritten.keys()]);
      for (const [sk, oldEntry] of uniqueOverwritten.entries()) {
        if (!referenced.has(sk)) {
          await cleanupStorageEntry(env, R2, oldEntry);
        }
      }
    }
  }
  return { type: 'folder', moved: rebasedFiles.length };
}

async function moveVirtualPath(env, R2, from, to, options = {}) {
  const cleanFrom = assertVirtualPath(from);
  const cleanTo = assertVirtualPath(to);
  const lang = options.lang || DEFAULT_LANG;
  const failIfExists = options.failIfExists === true;

  if (cleanTo === cleanFrom) throw new Error('source and destination are the same');
  if (isVirtualChildPath(cleanTo, cleanFrom)) {
    throw new Error(t(lang, 'backend.invalidMoveTarget'));
  }

  if (env.DB) {
    return moveVirtualPathD1(env, R2, cleanFrom, cleanTo, { lang, failIfExists });
  }

  const source = await getVirtualPathSource(env, cleanFrom);
  const target = assertVirtualOperationAllowed(source, cleanTo);

  if (source.type === 'file') {
    if (await getFolderEntry(env, target)) throw new Error('destination is a folder');
    const overwritten = await getFileEntry(env, target);
    if (failIfExists && overwritten) {
      throw Object.assign(new Error(t(lang, 'backend.renameTargetExists')), { statusCode: 409 });
    }
    await putFileEntry(env, {
      ...source.file,
      path: target,
      name: virtualPathName(target),
      movedAt: new Date().toISOString()
    });
    await requireFsKv(env).delete(fileEntryKey(source.path));
    await removeFileFromDirectoryIndex(env, source.path);
    if (overwritten && overwritten.storageKey !== source.file.storageKey) {
      await cleanupUnreferencedStorage(env, R2, overwritten);
    }
    return { type: 'file', moved: 1 };
  }

  if (await getFileEntry(env, target)) throw new Error('destination is a file');
  if (failIfExists && (await getFolderEntry(env, target) || await kvGetJson(env, directoryIndexKey(target)))) {
    throw Object.assign(new Error(t(lang, 'backend.renameTargetExists')), { statusCode: 409 });
  }

  const overwritten = [];
  await putFolderEntry(env, target);
  const folders = source.folders
    .map(folder => rebaseVirtualPath(folder, source.path, target))
    .filter(folder => folder !== target)
    .sort((a, b) => a.length - b.length);
  for (const folder of folders) await putFolderEntry(env, folder);

  for (const file of source.files) {
    const targetPath = rebaseVirtualPath(file.path, source.path, target);
    if (await getFolderEntry(env, targetPath)) throw new Error('destination is a folder');
    const existing = await getFileEntry(env, targetPath);
    if (existing) overwritten.push(existing);
    await putFileEntry(env, {
      ...file,
      path: targetPath,
      name: virtualPathName(targetPath),
      movedAt: new Date().toISOString()
    });
  }

  for (const file of source.files) {
    await requireFsKv(env).delete(fileEntryKey(file.path));
    await removeFileFromDirectoryIndex(env, file.path);
  }
  for (const folder of source.folders.sort((a, b) => b.length - a.length)) {
    await requireFsKv(env).delete(folderEntryKey(folder));
    await removeFolderFromDirectoryIndex(env, folder);
    await deleteDirectoryIndex(env, folder);
  }
  for (const entry of overwritten) await cleanupUnreferencedStorage(env, R2, entry);

  return { type: 'folder', moved: source.files.length };
}

/**
 * Lightweight path collection: traverses directory indexes without reading
 * individual file entries from KV. Much faster than getVirtualPathSource for
 * large folders when only paths (not storage keys) are needed.
 */
async function collectVirtualPathPaths(env, folderPath) {
  const clean = assertVirtualPath(folderPath, { allowRoot: true });
  const index = await getDirectoryIndex(env, clean);

  const filePaths = [];
  const folderPaths = [clean];

  // Collect files from this directory
  for (const file of index.files) {
    filePaths.push(joinVirtualPath(clean, file.name));
  }

  // Recurse into subdirectories
  const subGroups = await mapWithConcurrency(index.folders, 8, async folder => {
    const child = joinVirtualPath(clean, folder);
    const result = await collectVirtualPathPaths(env, child);
    return result;
  });

  for (const sub of subGroups) {
    filePaths.push(...sub.filePaths);
    folderPaths.push(...sub.folderPaths);
  }

  return { filePaths, folderPaths };
}

// Deferred storage cleanup: uses ctx.waitUntil() to keep the worker alive
// until all R2 object deletions complete. Falls back to fire-and-forget
// if ctx is not available (but cleanup may be unreliable in that case).
function scheduleStorageCleanup(env, R2, entries, ctx) {
  if (!entries || !entries.length) return;
  const uniqueMap = new Map();
  for (const e of entries) {
    if (e?.storageKey && !uniqueMap.has(e.storageKey)) {
      uniqueMap.set(e.storageKey, { storageKey: e.storageKey, path: e.path });
    }
  }
  const tasks = [...uniqueMap.values()];
  if (!tasks.length) return;
  if (!ctx) {
    console.warn('[scheduleStorageCleanup] called without ctx — cleanup may be killed before completion');
  }
  const cleanupPromise = (async () => {
    try {
      const storageKeys = tasks.map(t => t.storageKey);
      const referenced = await findReferencedStorageKeysD1(env, storageKeys);
      const toClean = tasks.filter(t => !referenced.has(t.storageKey));
      for (const entry of toClean) {
        try {
          await cleanupStorageEntry(env, R2, entry);
        } catch (e) {
          console.error('[scheduleStorageCleanup] cleanupStorageEntry failed for', entry?.storageKey, ':', e?.message || e);
        }
      }
    } catch (e) {
      console.error('[scheduleStorageCleanup] batch cleanup failed:', e?.message || e);
    }
  })();
  if (ctx) {
    ctx.waitUntil(cleanupPromise);
  }
}

async function batchDeleteKvKeys(env, keys) {
  const kv = requireFsKv(env);
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return;
  if (typeof kv.batchDelete === 'function') {
    await kv.batchDelete(unique);
  } else {
    // Fallback for plain KV namespace
    await mapWithConcurrency(unique, 16, key => kv.delete(key));
  }
}

async function batchGetKvJson(env, keys) {
  const kv = requireFsKv(env);
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return new Map();
  if (typeof kv.batchGetJson === 'function') {
    return kv.batchGetJson(unique);
  }
  // Fallback for plain KV namespace: read individually
  const result = new Map();
  await mapWithConcurrency(unique, 16, async key => {
    const val = await kvGetJson(env, key);
    if (val !== null) result.set(key, val);
  });
  return result;
}

async function deleteVirtualPathsD1(env, R2, paths, ctx) {
  const DB = env.DB;
  await ensureD1KvSchema(DB);
  const normalized = [...new Set(paths.map(p => normalizeVirtualPath(p)).filter(Boolean))]
    .sort((a, b) => a.length - b.length);
  if (!normalized.length) return { deleted: 0, cleanupFailed: 0 };

  // Prune descendants if ancestor folder is also in selection
  const prunedTargets = [];
  for (const p of normalized) {
    if (!prunedTargets.some(anc => isVirtualChildPath(p, anc))) {
      prunedTargets.push(p);
    }
  }

  const nowEpoch = Math.floor(Date.now() / 1000);
  const nowIso = new Date().toISOString();
  const topParents = [...new Set(prunedTargets.map(p => virtualParentPath(p)))];
  const selectExactSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" = ? AND (expires_at IS NULL OR expires_at > ?)`;
  const selectPrefixSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`;

  const readStmts = [];
  const targetOffsets = [];
  for (const p of prunedTargets) {
    const startIdx = readStmts.length;
    const fPrefix = FS_FOLDER_PREFIX + p + '/';
    const filePrefix = FS_FILE_PREFIX + p + '/';
    const dirPrefix = FS_DIR_PREFIX + p + '/';
    readStmts.push(
      DB.prepare(selectExactSql).bind(fileEntryKey(p), nowEpoch),
      DB.prepare(selectExactSql).bind(folderEntryKey(p), nowEpoch),
      DB.prepare(selectExactSql).bind(directoryIndexKey(p), nowEpoch),
      DB.prepare(selectPrefixSql).bind(fPrefix, prefixUpperBound(fPrefix), nowEpoch),
      DB.prepare(selectPrefixSql).bind(filePrefix, prefixUpperBound(filePrefix), nowEpoch),
      DB.prepare(selectPrefixSql).bind(dirPrefix, prefixUpperBound(dirPrefix), nowEpoch)
    );
    targetOffsets.push({ p, startIdx });
  }
  const parentReadStart = readStmts.length;
  for (const parent of topParents) {
    readStmts.push(DB.prepare(selectExactSql).bind(directoryIndexKey(parent), nowEpoch));
  }

  const readResults = await DB.batch(readStmts);
  const parentRawMap = new Map();
  topParents.forEach((parent, idx) => {
    const row = readResults[parentReadStart + idx]?.results?.[0] || null;
    parentRawMap.set(parent, row ? String(row.value) : null);
  });

  const deletedFilePaths = new Set();
  const deletedFolderPaths = new Set();
  const deleteKeys = new Set();
  const storageEntryMap = new Map();
  const parentChanges = new Map();
  const getParentChange = parent => {
    const cleanP = assertVirtualPath(parent, { allowRoot: true });
    if (!parentChanges.has(cleanP)) parentChanges.set(cleanP, { files: new Set(), folders: new Set() });
    return parentChanges.get(cleanP);
  };

  for (const { p, startIdx } of targetOffsets) {
    const fileEntry = parseKvJsonSafe(readResults[startIdx]?.results?.[0]?.value);
    const folderEntry = parseKvJsonSafe(readResults[startIdx + 1]?.results?.[0]?.value);
    const dirRow = readResults[startIdx + 2]?.results?.[0] || null;
    const subFolderRows = readResults[startIdx + 3]?.results || [];
    const subFileRows = readResults[startIdx + 4]?.results || [];
    const subDirRows = readResults[startIdx + 5]?.results || [];

    if (fileEntry?.type === 'file') {
      deletedFilePaths.add(p);
      deleteKeys.add(fileEntryKey(p));
      getParentChange(virtualParentPath(p)).files.add(virtualPathName(p));
      if (fileEntry.storageKey && !storageEntryMap.has(fileEntry.storageKey)) {
        storageEntryMap.set(fileEntry.storageKey, { storageKey: fileEntry.storageKey, path: p, ...fileEntry });
      }
    }

    const isFolder = !!(folderEntry?.type === 'folder' || dirRow || subFolderRows.length || subFileRows.length || subDirRows.length);
    if (isFolder) {
      deletedFolderPaths.add(p);
      deleteKeys.add(folderEntryKey(p));
      deleteKeys.add(directoryIndexKey(p));
      getParentChange(virtualParentPath(p)).folders.add(virtualPathName(p));

      for (const row of subFolderRows) {
        const subF = normalizeVirtualPath(row.key.slice(FS_FOLDER_PREFIX.length));
        if (subF) {
          deletedFolderPaths.add(subF);
          deleteKeys.add(row.key);
          deleteKeys.add(directoryIndexKey(subF));
        }
      }
      for (const row of subFileRows) {
        const subFile = normalizeVirtualPath(row.key.slice(FS_FILE_PREFIX.length));
        const parsed = parseKvJsonSafe(row.value);
        if (subFile) {
          deletedFilePaths.add(subFile);
          deleteKeys.add(row.key);
          if (parsed?.storageKey && !storageEntryMap.has(parsed.storageKey)) {
            storageEntryMap.set(parsed.storageKey, { storageKey: parsed.storageKey, path: subFile, ...parsed });
          }
        }
      }
      for (const row of subDirRows) {
        deleteKeys.add(row.key);
      }
    }
  }

  if (!deletedFilePaths.size && !deletedFolderPaths.size) {
    return { deleted: 0, cleanupFailed: 0 };
  }

  const writeStmts = [];
  const deleteSql = `DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`;
  for (const key of deleteKeys) {
    writeStmts.push(DB.prepare(deleteSql).bind(key));
  }

  const casChecks = [];
  const casSql = `UPDATE ${D1_KV_TABLE} SET "value" = ?, expires_at = NULL WHERE "key" = ? AND "value" = ?`;
  for (const [parent, change] of parentChanges.entries()) {
    const raw = parentRawMap.get(parent);
    const parsed = parseKvJsonSafe(raw);
    if (raw && parsed?.version === 1) {
      const idx = normalizeDirectoryIndex(parsed, parent);
      if (change.files.size) idx.files = idx.files.filter(f => !change.files.has(f.name));
      if (change.folders.size) idx.folders = idx.folders.filter(n => !change.folders.has(n));
      idx.updatedAt = nowIso;
      const nextJson = JSON.stringify(normalizeDirectoryIndex(idx, parent));
      const stmtIdx = writeStmts.length;
      writeStmts.push(DB.prepare(casSql).bind(nextJson, directoryIndexKey(parent), raw));
      casChecks.push({ parent, stmtIdx, change });
    } else {
      casChecks.push({ parent, stmtIdx: -1, change });
    }
  }

  const writeResults = await executeD1StatementsChunked(DB, writeStmts);
  for (const item of casChecks) {
    const updated = item.stmtIdx >= 0 && (writeResults[item.stmtIdx]?.meta?.changes || 0) > 0;
    if (!updated) {
      await mutateDirectoryIndex(env, item.parent, index => {
        if (item.change.files.size) index.files = index.files.filter(f => !item.change.files.has(f.name));
        if (item.change.folders.size) index.folders = index.folders.filter(n => !item.change.folders.has(n));
      });
    }
  }

  scheduleStorageCleanup(env, R2, [...storageEntryMap.values()], ctx);

  return {
    deleted: deletedFilePaths.size + deletedFolderPaths.size,
    cleanupFailed: 0
  };
}

async function deleteVirtualPath(env, R2, path, ctx) {
  const clean = assertVirtualPath(path);
  if (!clean) return { deleted: 0 };
  if (env.DB) {
    const res = await deleteVirtualPathsD1(env, R2, [clean], ctx);
    return { deleted: res.deleted };
  }

  const fileEntry = await getFileEntry(env, clean);
  if (fileEntry) {
    await requireFsKv(env).delete(fileEntryKey(clean));
    await removeFileFromDirectoryIndex(env, clean);
    scheduleStorageCleanup(env, R2, [fileEntry], ctx);
    return { deleted: 1 };
  }

  const folderEntry = await getFolderEntry(env, clean);
  if (!folderEntry && clean) {
    return { deleted: 0 };
  }

  const { filePaths, folderPaths } = await collectVirtualPathPaths(env, clean);

  if (!filePaths.length && folderPaths.length <= 1) {
    await batchDeleteKvKeys(env, [folderEntryKey(clean), directoryIndexKey(clean)]);
    await removeFolderFromDirectoryIndex(env, clean);
    return { deleted: 1 };
  }

  const fileEntryKeys = filePaths.map(p => fileEntryKey(p));
  const fileEntryMap = await batchGetKvJson(env, fileEntryKeys);

  const storageEntryMap = new Map();
  for (const [key, entry] of fileEntryMap) {
    if (entry?.storageKey && !storageEntryMap.has(entry.storageKey)) {
      const filePath = key.startsWith(FS_FILE_PREFIX) ? key.slice(FS_FILE_PREFIX.length) : '';
      storageEntryMap.set(entry.storageKey, { storageKey: entry.storageKey, path: filePath, ...entry });
    }
  }

  const sortedFolders = folderPaths.sort((a, b) => b.length - a.length);
  await removeDeletedItemsFromParentIndexes(env, filePaths, sortedFolders);

  const allKeys = [
    ...fileEntryKeys,
    ...sortedFolders.flatMap(f => [folderEntryKey(f), directoryIndexKey(f)])
  ];
  await batchDeleteKvKeys(env, allKeys);

  scheduleStorageCleanup(env, R2, [...storageEntryMap.values()], ctx);

  return { deleted: filePaths.length + sortedFolders.length };
}

async function deleteMultipleVirtualPaths(env, R2, paths, ctx) {
  const cleanPaths = [...new Set(paths.map(p => normalizeVirtualPath(p)).filter(Boolean))];
  if (!cleanPaths.length) return { deleted: 0, cleanupFailed: 0 };
  if (env.DB) {
    return deleteVirtualPathsD1(env, R2, cleanPaths, ctx);
  }

  const allFilePaths = [];
  const allFolderPaths = [];
  const storageEntryMap = new Map();

  for (const p of cleanPaths) {
    const fileEntry = await getFileEntry(env, p);
    if (fileEntry) {
      allFilePaths.push(p);
      if (fileEntry.storageKey && !storageEntryMap.has(fileEntry.storageKey)) {
        storageEntryMap.set(fileEntry.storageKey, { storageKey: fileEntry.storageKey, path: p, ...fileEntry });
      }
      continue;
    }

    const folderEntry = await getFolderEntry(env, p);
    if (!folderEntry) continue;

    const { filePaths, folderPaths } = await collectVirtualPathPaths(env, p);
    allFilePaths.push(...filePaths);
    allFolderPaths.push(...folderPaths);
  }

  if (!allFilePaths.length && !allFolderPaths.length) return { deleted: 0, cleanupFailed: 0 };

  const uniqueFiles = [...new Set(allFilePaths)];
  const uniqueFolders = [...new Set(allFolderPaths)].sort((a, b) => b.length - a.length);

  if (uniqueFiles.length) {
    const fileEntryKeys = uniqueFiles.map(p => fileEntryKey(p));
    const fileEntryMap = await batchGetKvJson(env, fileEntryKeys);
    for (const [key, entry] of fileEntryMap) {
      if (entry?.storageKey && !storageEntryMap.has(entry.storageKey)) {
        const filePath = key.startsWith(FS_FILE_PREFIX) ? key.slice(FS_FILE_PREFIX.length) : '';
        storageEntryMap.set(entry.storageKey, { storageKey: entry.storageKey, path: filePath, ...entry });
      }
    }
  }

  if (uniqueFiles.length || uniqueFolders.length) {
    await removeDeletedItemsFromParentIndexes(env, uniqueFiles, uniqueFolders);
  }

  const allKeys = [
    ...uniqueFiles.map(p => fileEntryKey(p)),
    ...uniqueFolders.flatMap(f => [folderEntryKey(f), directoryIndexKey(f)])
  ];
  await batchDeleteKvKeys(env, allKeys);

  scheduleStorageCleanup(env, R2, [...storageEntryMap.values()], ctx);

  return {
    deleted: uniqueFiles.length + uniqueFolders.length,
    cleanupFailed: 0
  };
}

// ── Recycle Bin (Trash), Global Search & Detailed File Info ──

function collectTrashFilesToStorageSet(trashMap, allKeys, manifestKeys) {
  for (const record of trashMap.values()) {
    for (const file of (record?.files || [])) {
      if (!file?.storageKey) continue;
      allKeys.add(file.storageKey);
      if (file.storageType === 'distributed' || !file.storageType) {
        manifestKeys.add(file.storageKey);
      }
    }
  }
}

async function listTrashItems(env) {
  const records = [];
  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const now = Math.floor(Date.now() / 1000);
    const bound = prefixUpperBound(TRASH_ITEM_PREFIX);
    const PAGE = 500;
    let lastKey = '';
    for (let page = 0; page < 1000; page++) {
      const result = lastKey
        ? await env.DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(lastKey, bound, now, PAGE).all()
        : await env.DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(TRASH_ITEM_PREFIX, bound, now, PAGE).all();
      const rows = result.results || [];
      if (!rows.length) break;
      for (const row of rows) {
        const parsed = parseKvJsonSafe(row.value);
        if (parsed?.id) records.push(parsed);
      }
      lastKey = rows[rows.length - 1].key;
      if (rows.length < PAGE) break;
    }
  } else {
    const keys = await kvListKeys(env, TRASH_ITEM_PREFIX);
    const map = await batchGetKvJson(env, keys);
    for (const item of map.values()) {
      if (item?.id) records.push(item);
    }
  }
  return records
    .sort((a, b) => String(b.deletedAt || '').localeCompare(String(a.deletedAt || '')))
    .map(item => ({
      id: item.id,
      kind: item.kind,
      originalPath: item.originalPath,
      name: item.name,
      parent: item.parent || '',
      deletedAt: item.deletedAt || '',
      totalSize: Number(item.totalSize || 0),
      filesCount: Number(item.filesCount || 0),
      foldersCount: Number(item.foldersCount || 0)
    }));
}

async function removeVirtualPathsMetadataOnly(env, prunedTargets) {
  if (!prunedTargets.length) return;
  if (env.DB) {
    const DB = env.DB;
    await ensureD1KvSchema(DB);
    const nowEpoch = Math.floor(Date.now() / 1000);
    const nowIso = new Date().toISOString();
    const topParents = [...new Set(prunedTargets.map(p => virtualParentPath(p)))];
    const selectExactSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" = ? AND (expires_at IS NULL OR expires_at > ?)`;
    const selectPrefixSql = `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?)`;

    const readStmts = [];
    const targetOffsets = [];
    for (const p of prunedTargets) {
      const startIdx = readStmts.length;
      const fPrefix = FS_FOLDER_PREFIX + p + '/';
      const filePrefix = FS_FILE_PREFIX + p + '/';
      const dirPrefix = FS_DIR_PREFIX + p + '/';
      readStmts.push(
        DB.prepare(selectExactSql).bind(fileEntryKey(p), nowEpoch),
        DB.prepare(selectExactSql).bind(folderEntryKey(p), nowEpoch),
        DB.prepare(selectExactSql).bind(directoryIndexKey(p), nowEpoch),
        DB.prepare(selectPrefixSql).bind(fPrefix, prefixUpperBound(fPrefix), nowEpoch),
        DB.prepare(selectPrefixSql).bind(filePrefix, prefixUpperBound(filePrefix), nowEpoch),
        DB.prepare(selectPrefixSql).bind(dirPrefix, prefixUpperBound(dirPrefix), nowEpoch)
      );
      targetOffsets.push({ p, startIdx });
    }
    const parentReadStart = readStmts.length;
    for (const parent of topParents) {
      readStmts.push(DB.prepare(selectExactSql).bind(directoryIndexKey(parent), nowEpoch));
    }

    const readResults = await DB.batch(readStmts);
    const parentRawMap = new Map();
    topParents.forEach((parent, idx) => {
      const row = readResults[parentReadStart + idx]?.results?.[0] || null;
      parentRawMap.set(parent, row ? String(row.value) : null);
    });

    const deleteKeys = new Set();
    const parentChanges = new Map();
    const getParentChange = parent => {
      const cleanP = assertVirtualPath(parent, { allowRoot: true });
      if (!parentChanges.has(cleanP)) parentChanges.set(cleanP, { files: new Set(), folders: new Set() });
      return parentChanges.get(cleanP);
    };

    for (const { p, startIdx } of targetOffsets) {
      const fileEntry = parseKvJsonSafe(readResults[startIdx]?.results?.[0]?.value);
      const folderEntry = parseKvJsonSafe(readResults[startIdx + 1]?.results?.[0]?.value);
      const selfDirIndex = parseKvJsonSafe(readResults[startIdx + 2]?.results?.[0]?.value);
      const subFolderRows = readResults[startIdx + 3]?.results || [];
      const subFileRows = readResults[startIdx + 4]?.results || [];
      const subDirRows = readResults[startIdx + 5]?.results || [];

      if (fileEntry?.type === 'file') {
        deleteKeys.add(fileEntryKey(p));
        getParentChange(virtualParentPath(p)).files.add(virtualPathName(p));
        continue;
      }

      if (folderEntry || selfDirIndex || subFolderRows.length || subFileRows.length || subDirRows.length) {
        deleteKeys.add(folderEntryKey(p));
        deleteKeys.add(directoryIndexKey(p));
        getParentChange(virtualParentPath(p)).folders.add(virtualPathName(p));
        for (const row of subFolderRows) deleteKeys.add(row.key);
        for (const row of subFileRows) deleteKeys.add(row.key);
        for (const row of subDirRows) deleteKeys.add(row.key);
      }
    }

    const writeStmts = [];
    const deleteSql = `DELETE FROM ${D1_KV_TABLE} WHERE "key" = ?`;
    for (const key of deleteKeys) writeStmts.push(DB.prepare(deleteSql).bind(key));

    const casChecks = [];
    const casSql = `UPDATE ${D1_KV_TABLE} SET "value" = ?, expires_at = NULL WHERE "key" = ? AND "value" = ?`;
    for (const [parent, change] of parentChanges.entries()) {
      const raw = parentRawMap.get(parent);
      const parsed = parseKvJsonSafe(raw);
      if (raw && parsed?.version === 1) {
        const idx = normalizeDirectoryIndex(parsed, parent);
        if (change.files.size) idx.files = idx.files.filter(f => !change.files.has(f.name));
        if (change.folders.size) idx.folders = idx.folders.filter(n => !change.folders.has(n));
        idx.updatedAt = nowIso;
        const nextJson = JSON.stringify(normalizeDirectoryIndex(idx, parent));
        const stmtIdx = writeStmts.length;
        writeStmts.push(DB.prepare(casSql).bind(nextJson, directoryIndexKey(parent), raw));
        casChecks.push({ parent, stmtIdx, change });
      } else {
        casChecks.push({ parent, stmtIdx: -1, change });
      }
    }

    const writeResults = await executeD1StatementsChunked(DB, writeStmts);
    for (const item of casChecks) {
      const updated = item.stmtIdx >= 0 && (writeResults[item.stmtIdx]?.meta?.changes || 0) > 0;
      if (!updated) {
        await mutateDirectoryIndex(env, item.parent, index => {
          if (item.change.files.size) index.files = index.files.filter(f => !item.change.files.has(f.name));
          if (item.change.folders.size) index.folders = index.folders.filter(n => !item.change.folders.has(n));
        });
      }
    }
    return;
  }

  const allFiles = [];
  const allFolders = [];
  for (const p of prunedTargets) {
    const fileEntry = await getFileEntry(env, p);
    if (fileEntry) {
      allFiles.push(p);
      continue;
    }
    const { filePaths, folderPaths } = await collectVirtualPathPaths(env, p);
    allFiles.push(...filePaths);
    allFolders.push(...folderPaths);
  }
  const uniqueFiles = [...new Set(allFiles)];
  const uniqueFolders = [...new Set(allFolders)];
  if (uniqueFiles.length || uniqueFolders.length) {
    await removeDeletedItemsFromParentIndexes(env, uniqueFiles, uniqueFolders);
  }
  const keys = [
    ...uniqueFiles.map(p => fileEntryKey(p)),
    ...uniqueFolders.flatMap(f => [folderEntryKey(f), directoryIndexKey(f)])
  ];
  await batchDeleteKvKeys(env, keys);
}

async function moveVirtualPathsToTrash(env, paths) {
  const normalized = [...new Set(paths.map(p => normalizeVirtualPath(p)).filter(Boolean))]
    .sort((a, b) => a.length - b.length);
  const prunedTargets = [];
  for (const p of normalized) {
    if (!prunedTargets.some(anc => isVirtualChildPath(p, anc))) prunedTargets.push(p);
  }

  const created = [];
  const trashedPaths = [];
  const nowIso = new Date().toISOString();

  for (const p of prunedTargets) {
    const source = await getVirtualPathSource(env, p, true);
    if (source.type === 'missing') continue;

    const folderEntries = [];
    if (source.type === 'folder') {
      const metas = await batchGetKvJson(env, source.folders.map(f => folderEntryKey(f)));
      for (const fPath of source.folders) {
        const meta = metas.get(folderEntryKey(fPath));
        folderEntries.push({ path: fPath, createdAt: meta?.createdAt || nowIso });
      }
    }

    const id = Date.now().toString(36) + '_' + crypto.randomUUID().slice(0, 8);
    const totalSize = source.files.reduce((s, f) => s + Number(f?.size || 0), 0);
    const record = {
      id,
      kind: source.type,
      originalPath: source.path,
      name: virtualPathName(source.path),
      parent: virtualParentPath(source.path),
      deletedAt: nowIso,
      totalSize,
      filesCount: source.files.length,
      foldersCount: folderEntries.length,
      folders: folderEntries,
      files: source.files
    };
    await kvPutJson(env, TRASH_ITEM_PREFIX + id, record);
    created.push({
      id,
      kind: record.kind,
      name: record.name,
      originalPath: record.originalPath,
      deletedAt: record.deletedAt,
      totalSize: record.totalSize
    });
    trashedPaths.push(source.path);
  }

  if (trashedPaths.length) {
    await removeVirtualPathsMetadataOnly(env, trashedPaths);
  }

  return { trashed: created, count: created.length };
}

async function resolveRestoreTargetPath(env, originalPath, kind) {
  const cleanOrig = assertVirtualPath(originalPath);
  const hasConflict = async (candidate) => Boolean(await getFileEntry(env, candidate) || await getFolderEntry(env, candidate));
  if (!await hasConflict(cleanOrig)) return cleanOrig;

  const parent = virtualParentPath(cleanOrig);
  const baseName = virtualPathName(cleanOrig);
  let stem = baseName;
  let ext = '';
  if (kind === 'file') {
    const dot = baseName.lastIndexOf('.');
    if (dot > 0) {
      stem = baseName.slice(0, dot);
      ext = baseName.slice(dot);
    }
  }
  for (let i = 1; i <= 50; i++) {
    const candidate = joinVirtualPath(parent, `${stem} (${i})${ext}`);
    if (!await hasConflict(candidate)) return candidate;
  }
  return joinVirtualPath(parent, `${stem} (${Date.now()})${ext}`);
}

async function restoreTrashItems(env, ids) {
  const keys = ids.map(id => TRASH_ITEM_PREFIX + id);
  const recordMap = await batchGetKvJson(env, keys);
  const restored = [];
  const deleteKeys = [];
  const nowIso = new Date().toISOString();

  for (const id of ids) {
    const record = recordMap.get(TRASH_ITEM_PREFIX + id);
    if (!record || !record.originalPath) continue;

    const targetRoot = await resolveRestoreTargetPath(env, record.originalPath, record.kind);
    const parentDir = virtualParentPath(targetRoot);
    if (parentDir) await putFolderEntry(env, parentDir);

    if (record.kind === 'file') {
      const fileMeta = record.files?.[0];
      if (!fileMeta?.storageKey) continue;
      await putFileEntry(env, {
        ...fileMeta,
        type: 'file',
        path: targetRoot,
        name: virtualPathName(targetRoot),
        updatedAt: nowIso
      });
    } else {
      const folderList = Array.isArray(record.folders) && record.folders.length
        ? record.folders
        : [{ path: record.originalPath, createdAt: nowIso }];
      const sortedFolders = [...folderList].sort((a, b) => a.path.length - b.path.length);
      for (const f of sortedFolders) {
        const rebased = rebaseVirtualPath(f.path, record.originalPath, targetRoot);
        await putFolderEntry(env, rebased);
      }
      for (const fileMeta of (record.files || [])) {
        if (!fileMeta?.storageKey) continue;
        const rebased = rebaseVirtualPath(fileMeta.path, record.originalPath, targetRoot);
        await putFileEntry(env, {
          ...fileMeta,
          type: 'file',
          path: rebased,
          name: virtualPathName(rebased),
          updatedAt: nowIso
        });
      }
    }

    deleteKeys.push(TRASH_ITEM_PREFIX + id);
    restored.push({
      id,
      kind: record.kind,
      originalPath: record.originalPath,
      restoredPath: targetRoot,
      name: virtualPathName(targetRoot)
    });
  }

  if (deleteKeys.length) {
    await batchDeleteKvKeys(env, deleteKeys);
  }
  return { restored, count: restored.length };
}

async function purgeTrashItems(env, R2, ids = [], options = {}) {
  let targetRecords = [];
  if (options.all) {
    const items = await listTrashItems(env);
    const fullMap = await batchGetKvJson(env, items.map(i => TRASH_ITEM_PREFIX + i.id));
    targetRecords = [...fullMap.values()].filter(Boolean);
  } else if (ids.length) {
    const fullMap = await batchGetKvJson(env, ids.map(id => TRASH_ITEM_PREFIX + id));
    targetRecords = [...fullMap.values()].filter(Boolean);
  }
  if (!targetRecords.length) return { purged: 0 };

  const storageEntryMap = new Map();
  const deleteKeys = [];
  for (const rec of targetRecords) {
    if (rec?.id) deleteKeys.push(TRASH_ITEM_PREFIX + rec.id);
    for (const file of (rec?.files || [])) {
      if (file?.storageKey && !storageEntryMap.has(file.storageKey)) {
        storageEntryMap.set(file.storageKey, file);
      }
    }
  }

  await batchDeleteKvKeys(env, deleteKeys);
  if (storageEntryMap.size) {
    scheduleStorageCleanup(env, R2, [...storageEntryMap.values()], options.ctx);
  }
  return { purged: deleteKeys.length };
}

function classifySearchFileCategory(name = '') {
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  if (['jpg','jpeg','png','gif','webp','avif','svg','bmp','ico'].includes(ext)) return 'image';
  if (['mp4','webm','ogg','avi','mov','m4v','mkv'].includes(ext)) return 'video';
  if (['mp3','wav','flac','aac','m4a','opus'].includes(ext)) return 'audio';
  if (['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','csv','rtf','odt','json','xml','yaml','yml','log','js','ts','py','html','css'].includes(ext)) return 'doc';
  if (['zip','rar','7z','tar','gz','bz2','xz'].includes(ext)) return 'archive';
  return 'other';
}

async function searchVirtualPaths(env, { query = '', scope = '', type = 'all', limit = 80 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const filterType = String(type || 'all').toLowerCase();
  if (!q && filterType === 'all') return [];

  const cleanScope = assertVirtualPath(scope || '', { allowRoot: true });
  const results = [];
  const matchesQuery = (p, name) => !q || name.toLowerCase().includes(q) || p.toLowerCase().includes(q);
  const scanFolder = filterType === 'all' || filterType === 'folder';
  const scanFile = filterType !== 'folder';

  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const now = Math.floor(Date.now() / 1000);
    const PAGE = 500;
    const scanPrefix = async (prefix, kind) => {
      const effectivePrefix = prefix + (cleanScope ? cleanScope + '/' : '');
      const bound = prefixUpperBound(effectivePrefix);
      let lastKey = '';
      for (let page = 0; page < 200; page++) {
        const res = lastKey
          ? await env.DB.prepare(
              `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
            ).bind(lastKey, bound, now, PAGE).all()
          : await env.DB.prepare(
              `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
            ).bind(effectivePrefix, bound, now, PAGE).all();
        const rows = res.results || [];
        if (!rows.length) break;
        for (const row of rows) {
          const itemPath = normalizeVirtualPath(row.key.slice(prefix.length));
          if (!itemPath) continue;
          const itemName = virtualPathName(itemPath);
          if (!matchesQuery(itemPath, itemName)) continue;
          const parsed = parseKvJsonSafe(row.value) || {};
          if (kind === 'folder') {
            results.push({
              kind: 'folder',
              path: itemPath,
              name: itemName,
              parent: virtualParentPath(itemPath),
              size: 0,
              uploaded: parsed.createdAt || '',
              category: 'folder'
            });
          } else {
            const cat = classifySearchFileCategory(itemName);
            if (filterType !== 'all' && filterType !== cat) continue;
            results.push({
              kind: 'file',
              path: itemPath,
              name: itemName,
              parent: virtualParentPath(itemPath),
              size: Number(parsed.size || 0),
              uploaded: parsed.uploaded || '',
              category: cat
            });
          }
          if (results.length >= limit) return;
        }
        lastKey = rows[rows.length - 1].key;
        if (rows.length < PAGE || results.length >= limit) break;
      }
    };
    if (scanFolder && results.length < limit) await scanPrefix(FS_FOLDER_PREFIX, 'folder');
    if (scanFile && results.length < limit) await scanPrefix(FS_FILE_PREFIX, 'file');
  } else {
    if (scanFolder) {
      const fPrefix = FS_FOLDER_PREFIX + (cleanScope ? cleanScope + '/' : '');
      const fKeys = await kvListKeys(env, fPrefix);
      for (const k of fKeys) {
        if (results.length >= limit) break;
        const p = normalizeVirtualPath(k.slice(FS_FOLDER_PREFIX.length));
        if (!p) continue;
        const name = virtualPathName(p);
        if (matchesQuery(p, name)) {
          results.push({ kind: 'folder', path: p, name, parent: virtualParentPath(p), size: 0, uploaded: '', category: 'folder' });
        }
      }
    }
    if (scanFile && results.length < limit) {
      const entries = await listAllFileEntries(env, cleanScope);
      for (const entry of entries) {
        if (results.length >= limit) break;
        const p = normalizeVirtualPath(entry.path);
        const name = entry.name || virtualPathName(p);
        const cat = classifySearchFileCategory(name);
        if (filterType !== 'all' && filterType !== cat) continue;
        if (matchesQuery(p, name)) {
          results.push({
            kind: 'file',
            path: p,
            name,
            parent: virtualParentPath(p),
            size: Number(entry.size || 0),
            uploaded: entry.uploaded || '',
            category: cat
          });
        }
      }
    }
  }
  return results;
}

async function getVirtualItemInfo(env, R2, targetPath) {
  const cleanPath = assertVirtualPath(targetPath);
  const file = await getFileEntry(env, cleanPath);
  if (file) {
    let r2Meta = null;
    let partsCount = 0;
    let nodeDistribution = [];
    if (file.storageKey) {
      r2Meta = await R2.head(file.storageKey).catch(() => null);
      if (file.storageType === 'distributed' || (r2Meta && hasManifestMetadata(r2Meta))) {
        try {
          const obj = await R2.get(file.storageKey);
          const manifest = await readManifestObject(obj);
          if (isManifestFile(manifest)) {
            partsCount = manifest.parts.length;
            const byNode = new Map();
            for (const part of manifest.parts) {
              const id = part.nodeId || 'main';
              const entry = byNode.get(id) || { nodeId: id, nodeName: part.nodeName || id, parts: 0, bytes: 0 };
              entry.parts++;
              entry.bytes += Number(part.size || 0);
              byNode.set(id, entry);
            }
            nodeDistribution = [...byNode.values()];
          }
        } catch { /* ignore */ }
      }
    }
    return {
      kind: 'file',
      path: cleanPath,
      name: virtualPathName(cleanPath),
      parent: virtualParentPath(cleanPath),
      size: Number(file.size || r2Meta?.size || 0),
      contentType: file.contentType || r2Meta?.httpMetadata?.contentType || getMimeType(cleanPath),
      uploaded: file.uploaded || '',
      createdAt: file.createdAt || '',
      updatedAt: file.updatedAt || '',
      storageType: file.storageType || (partsCount ? 'distributed' : 'r2'),
      storageKey: file.storageKey || '',
      etag: file.etag || r2Meta?.etag || '',
      partsCount,
      nodeDistribution
    };
  }

  const folder = await getFolderEntry(env, cleanPath);
  const index = await getDirectoryIndex(env, cleanPath).catch(() => null);
  const allFiles = await listAllFileEntries(env, cleanPath).catch(() => []);
  const childFolders = await listFolderPaths(env, cleanPath).catch(() => []);
  if (!folder && !allFiles.length && !childFolders.length && !(index?.files?.length || index?.folders?.length)) {
    return null;
  }
  const totalSize = allFiles.reduce((s, f) => s + Number(f?.size || 0), 0);
  return {
    kind: 'folder',
    path: cleanPath,
    name: virtualPathName(cleanPath),
    parent: virtualParentPath(cleanPath),
    createdAt: folder?.createdAt || '',
    updatedAt: index?.updatedAt || '',
    directFiles: index?.files?.length || 0,
    directFolders: index?.folders?.length || 0,
    totalFiles: allFiles.length,
    totalFolders: childFolders.length,
    totalSize
  };
}

const STARRED_KV_KEY = 'r2drive:starred';

async function listAllFileEntriesFast(env) {
  if (env.DB) {
    await ensureD1KvSchema(env.DB);
    const now = Date.now();
    const { results } = await env.DB.prepare(
      `SELECT "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND ("expires_at" IS NULL OR "expires_at" > ?)`
    ).bind(FS_FILE_PREFIX, prefixUpperBound(FS_FILE_PREFIX), now).all();
    const out = [];
    for (const row of results || []) {
      try {
        const entry = JSON.parse(row.value);
        if (entry?.type === 'file' && entry.storageKey && entry.path) {
          out.push({ ...entry, path: normalizeVirtualPath(entry.path), name: entry.name || virtualPathName(entry.path) });
        }
      } catch { /* ignore */ }
    }
    return out;
  }
  return listAllFileEntries(env, '');
}

async function listSpecialFiles(env, mode = 'recent', limit = 60) {
  const entries = await listAllFileEntriesFast(env);
  const normalized = entries.map(entry => {
    const p = normalizeVirtualPath(entry.path);
    const name = entry.name || virtualPathName(p);
    return {
      kind: 'file',
      path: p,
      name,
      parent: virtualParentPath(p),
      size: Number(entry.size || 0),
      uploaded: entry.uploaded || '',
      category: classifySearchFileCategory(name)
    };
  });
  if (mode === 'large') {
    normalized.sort((a, b) => (b.size - a.size) || String(b.uploaded).localeCompare(String(a.uploaded)));
  } else {
    normalized.sort((a, b) => String(b.uploaded).localeCompare(String(a.uploaded)));
  }
  return normalized.slice(0, limit);
}

async function getStarredEntries(env) {
  const raw = await kvGetJson(env, STARRED_KV_KEY);
  return Array.isArray(raw) ? raw : [];
}

async function listStarredItems(env) {
  const starred = await getStarredEntries(env);
  const items = [];
  for (const item of starred) {
    if (!item || !item.path) continue;
    const p = normalizeVirtualPath(item.path);
    if (!p) continue;
    if (item.isDir) {
      const folder = await getFolderEntry(env, p).catch(() => null);
      if (!folder) continue;
      items.push({
        kind: 'folder',
        isDir: true,
        path: p,
        name: virtualPathName(p),
        parent: virtualParentPath(p),
        size: 0,
        uploaded: folder.created || item.addedAt || ''
      });
    } else {
      const file = await getFileEntry(env, p).catch(() => null);
      if (!file) continue;
      const name = file.name || virtualPathName(p);
      items.push({
        kind: 'file',
        isDir: false,
        path: p,
        name,
        parent: virtualParentPath(p),
        size: Number(file.size || 0),
        uploaded: file.uploaded || item.addedAt || '',
        category: classifySearchFileCategory(name)
      });
    }
  }
  return items;
}

async function toggleStarredPath(env, targetPath, isDir = false, forceStarred = undefined) {
  const cleanPath = assertVirtualPath(targetPath);
  const entries = await getStarredEntries(env);
  const idx = entries.findIndex(e => e && normalizeVirtualPath(e.path) === cleanPath);
  const currentlyStarred = idx !== -1;
  const nextStarred = typeof forceStarred === 'boolean' ? forceStarred : !currentlyStarred;
  if (nextStarred && idx === -1) {
    entries.unshift({ path: cleanPath, isDir: !!isDir, addedAt: new Date().toISOString() });
  } else if (!nextStarred && idx !== -1) {
    entries.splice(idx, 1);
  }
  await kvPutJson(env, STARRED_KV_KEY, entries.slice(0, 500));
  return { starred: nextStarred, path: cleanPath, paths: entries.map(e => normalizeVirtualPath(e.path)) };
}

// ── Orphan File Cleanup ──
// Scans R2 for objects that have no corresponding D1 file entry or manifest part reference.

async function findAllReferencedStorageKeys(env) {
  const DB = env.DB;
  const allKeys = new Set();
  const manifestKeys = new Set();
  const activeUploadKeys = new Set();

  if (DB) {
    await ensureD1KvSchema(DB);
    const now = Math.floor(Date.now() / 1000);
    const prefix = FS_FILE_PREFIX;
    const bound = prefixUpperBound(prefix);
    const PAGE = 500;
    let lastKey = '';
    for (let page = 0; page < 100000; page++) {
      const result = lastKey
        ? await DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(lastKey, bound, now, PAGE).all()
        : await DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(prefix, bound, now, PAGE).all();
      const rows = result.results || [];
      if (!rows.length) break;

      for (const row of rows) {
        try {
          const entry = JSON.parse(row.value);
          if (entry?.storageKey) {
            allKeys.add(entry.storageKey);
            if (entry.storageType === 'distributed' || !entry.storageType) {
              manifestKeys.add(entry.storageKey);
            }
          }
        } catch { /* skip malformed JSON */ }
      }

      lastKey = rows[rows.length - 1].key;
      if (rows.length < PAGE) break;
    }

    const trashBound = prefixUpperBound(TRASH_ITEM_PREFIX);
    let trashCursor = '';
    for (let page = 0; page < 10000; page++) {
      const res = trashCursor
        ? await DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(trashCursor, trashBound, now, PAGE).all()
        : await DB.prepare(
            `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
          ).bind(TRASH_ITEM_PREFIX, trashBound, now, PAGE).all();
      const rows = res.results || [];
      if (!rows.length) break;
      for (const row of rows) {
        const parsed = parseKvJsonSafe(row.value);
        for (const file of (parsed?.files || [])) {
          if (!file?.storageKey) continue;
          allKeys.add(file.storageKey);
          if (file.storageType === 'distributed' || !file.storageType) manifestKeys.add(file.storageKey);
        }
      }
      trashCursor = rows[rows.length - 1].key;
      if (rows.length < PAGE) break;
    }

    for (const sessPrefix of [MULTIPART_SESSION_PREFIX, R2_MULTIPART_SESSION_PREFIX]) {
      const sessBound = prefixUpperBound(sessPrefix);
      let sessCursor = '';
      for (let page = 0; page < 10000; page++) {
        const res = sessCursor
          ? await DB.prepare(
              `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" > ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
            ).bind(sessCursor, sessBound, now, PAGE).all()
          : await DB.prepare(
              `SELECT "key", "value" FROM ${D1_KV_TABLE} WHERE "key" >= ? AND "key" < ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY "key" LIMIT ?`
            ).bind(sessPrefix, sessBound, now, PAGE).all();
        const rows = res.results || [];
        if (!rows.length) break;
        for (const row of rows) {
          try {
            const session = JSON.parse(row.value);
            if (session?.storageKey) activeUploadKeys.add(session.storageKey);
            for (const part of (session?.parts || [])) {
              if (part?.key) activeUploadKeys.add(part.key);
            }
          } catch { /* skip malformed JSON */ }
        }
        sessCursor = rows[rows.length - 1].key;
        if (rows.length < PAGE) break;
      }
    }
  } else {
    const allEntries = await listAllFileEntries(env, '');
    for (const entry of allEntries) {
      if (entry?.storageKey) {
        allKeys.add(entry.storageKey);
        if (entry.storageType === 'distributed' || !entry.storageType) {
          manifestKeys.add(entry.storageKey);
        }
      }
    }
    const trashKeys = await kvListKeys(env, TRASH_ITEM_PREFIX);
    const trashMap = await batchGetKvJson(env, trashKeys);
    collectTrashFilesToStorageSet(trashMap, allKeys, manifestKeys);
    for (const sessPrefix of [MULTIPART_SESSION_PREFIX, R2_MULTIPART_SESSION_PREFIX]) {
      const sessKeys = await kvListKeys(env, sessPrefix);
      const sessMap = await batchGetKvJson(env, sessKeys);
      for (const session of sessMap.values()) {
        if (session?.storageKey) activeUploadKeys.add(session.storageKey);
        for (const part of (session?.parts || [])) {
          if (part?.key) activeUploadKeys.add(part.key);
        }
      }
    }
  }

  return { allKeys, manifestKeys, activeUploadKeys };
}

async function collectManifestPartKeys(env, R2, manifestKeys, ctx) {
  const partKeys = new Set();
  if (!manifestKeys || !manifestKeys.size) return partKeys;

  const keys = [...manifestKeys];
  const BATCH = 10;

  for (let i = 0; i < keys.length; i += BATCH) {
    const chunk = keys.slice(i, i + BATCH);
    const results = await Promise.all(chunk.map(async (key) => {
      try {
        const meta = await R2.head(key);
        if (!meta || !hasManifestMetadata(meta)) return [];
        const obj = await R2.get(key);
        const manifest = await readManifestObject(obj);
        if (!isManifestFile(manifest)) return [];
        return (manifest.parts || []).map(p => p.key).filter(Boolean);
      } catch {
        return [];
      }
    }));
    for (const partList of results) {
      for (const k of partList) partKeys.add(k);
    }
  }

  return partKeys;
}

async function findOrphanStorageKeys(env, R2, ctx) {
  // 1. Collect all R2 object keys with sizes
  const r2Objects = [];
  let cursor;
  let safety = 0;
  do {
    const listed = await R2.list({ cursor, limit: 500, include: ['customMetadata'] });
    for (const obj of listed.objects) {
      r2Objects.push({ key: obj.key, size: obj.size });
    }
    cursor = listed.cursor;
    safety++;
    if (safety > 10000) break;
  } while (cursor);

  if (!r2Objects.length) return { orphans: [], totalSize: 0, totalObjects: 0 };

  // 2. Collect all referenced storage keys & manifest candidates from D1/KV
  const { allKeys: referenced, manifestKeys, activeUploadKeys } = await findAllReferencedStorageKeys(env);
  for (const key of activeUploadKeys) referenced.add(key);

  // 3. Collect manifest part keys ONLY for distributed/legacy entries
  const partKeys = await collectManifestPartKeys(env, R2, manifestKeys, ctx);
  for (const key of partKeys) referenced.add(key);
  referenced.add(UI_DRIVE_BG_R2_KEY);

  // 4. Find orphans: R2 objects not in the referenced set
  const orphans = r2Objects.filter(obj => !referenced.has(obj.key));
  const totalSize = orphans.reduce((sum, o) => sum + o.size, 0);

  return {
    orphans: orphans.map(o => ({ key: o.key, size: o.size })),
    totalSize,
    totalObjects: r2Objects.length
  };
}

async function deleteOrphanStorageKeys(env, R2, keys, ctx) {
  if (!keys || !keys.length) return { deleted: 0, failed: 0, freedBytes: 0 };

  const keysToDelete = [...new Set(keys.filter(Boolean))];
  let deleted = 0;
  let failed = 0;
  let freedBytes = 0;

  // Get sizes before deletion (for reporting)
  const sizes = new Map();
  const BATCH_SIZE = 5;
  for (let i = 0; i < keysToDelete.length; i += BATCH_SIZE) {
    const chunk = keysToDelete.slice(i, i + BATCH_SIZE);
    const metas = await Promise.all(chunk.map(k => R2.head(k).catch(() => null)));
    metas.forEach((meta, idx) => {
      if (meta) sizes.set(chunk[idx], meta.size || 0);
    });
  }

  // Delete in manageable batches — always await for accurate API response
  const DELETE_BATCH = 10;
  for (let i = 0; i < keysToDelete.length; i += DELETE_BATCH) {
    const chunk = keysToDelete.slice(i, i + DELETE_BATCH);
    const results = await Promise.allSettled(chunk.map(k => R2.delete(k)));
    results.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        deleted++;
        freedBytes += sizes.get(chunk[idx]) || 0;
      } else {
        failed++;
        console.error('[deleteOrphanStorageKeys] failed to delete', chunk[idx], ':', result.reason?.message || result.reason);
      }
    });
  }

  return { deleted, failed, freedBytes };
}

function storageNodeUsageKey(nodeId) {
  return STORAGE_NODE_USAGE_PREFIX + String(nodeId || '').trim();
}

async function getStoredNodeUsage(env, nodeId) {
  const data = await kvGetJson(env, storageNodeUsageKey(nodeId));
  const used = Number(data?.used || 0);
  return Number.isFinite(used) && used > 0 ? used : 0;
}

async function adjustStoredNodeUsages(env, deltas) {
  const kv = requireFsKv(env);
  await Promise.all([...deltas.entries()].map(async ([nodeId, delta]) => {
    if (!nodeId || !Number.isFinite(delta) || delta === 0) return;
    const key = storageNodeUsageKey(nodeId);

    if (typeof kv.compareAndSwap === 'function' && typeof kv.putIfAbsent === 'function') {
      const maxRetries = 32;
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        const raw = await kv.get(key);
        let current = 0;
        if (raw) {
          try { current = Math.max(0, Number(JSON.parse(raw)?.used || 0) || 0); } catch { current = 0; }
        }
        const nextUsed = Math.max(0, current + delta);
        const payload = JSON.stringify({
          used: nextUsed,
          updatedAt: new Date().toISOString()
        });
        const ok = raw
          ? await kv.compareAndSwap(key, raw, payload)
          : await kv.putIfAbsent(key, payload);
        if (ok) return;
        await delay(10 + Math.floor(Math.random() * 30));
      }
      throw new Error('concurrent node usage update conflict');
    }

    const current = await getStoredNodeUsage(env, nodeId);
    await kvPutJson(env, key, {
      used: Math.max(0, current + delta),
      updatedAt: new Date().toISOString()
    });
  }));
}

function manifestNodeUsageDeltas(parts, sign = 1, preservedPartIds = new Set()) {
  const deltas = new Map();
  for (const part of parts || []) {
    if (preservedPartIds.has(manifestPartId(part))) continue;
    const nodeId = part.nodeId || '';
    const size = Math.max(0, Number(part.size || 0));
    if (!nodeId || !size) continue;
    deltas.set(nodeId, (deltas.get(nodeId) || 0) + sign * size);
  }
  return deltas;
}

async function getStorageNodeUsages(env, nodes, lang = DEFAULT_LANG) {
  const usages = await Promise.all(nodes.map(async (node, index) => {
    try {
      if (node.id === MAIN_STORAGE_NODE_ID || node.storageType === 'r2') {
        // 主节点始终可达
        const estimatedUsed = await getStoredNodeUsage(env, MAIN_STORAGE_NODE_ID).catch(() => 0);
        let r2Used = 0;
        try {
          r2Used = await calculateR2Usage(env.R2_BUCKET);
        } catch {
          // R2 遍历失败时使用估算值
        }
        const used = Math.max(r2Used, estimatedUsed);
        return {
          node: { ...node, id: MAIN_STORAGE_NODE_ID, name: node.name || t(lang, 'common.mainAccount'), storageType: 'r2' },
          index,
          used,
          total: STORAGE_TOTAL_BYTES,
          assigned: 0,
          reachable: true
        };
      }

      let nodeUsed = 0;
      let nodeTotal = STORAGE_TOTAL_BYTES;
      let reachable = false;
      try {
        const safeBase = validateNodeUrl(node.url);
        // 先 ping 测试连通性和认证
        const pingRes = await fetchWithTimeout(safeBase + '/api/node/ping?key=ping', {
          headers: getNodeAuthHeaders(node)
        }, 8000);
        if (pingRes.ok) {
          // ping 通过后再获取存储用量
          try {
            const storageRes = await fetchWithTimeout(safeBase + '/api/node/storage?key=storage', {
              headers: getNodeAuthHeaders(node)
            }, 8000);
            if (storageRes.ok) {
              const data = await storageRes.json();
              nodeUsed = Math.max(0, Number(data.used || 0));
              nodeTotal = Math.max(1, Number(data.total || STORAGE_TOTAL_BYTES));
            }
          } catch {
            // storage 接口失败但 ping 通过了，节点仍标记为可达
          }
          reachable = true;
        }
      } catch {
        // 节点不可达或 URL 無效
      }

      // 用 KV 中记录的估算用量与实时查询取最大值
      const estimatedUsed = await getStoredNodeUsage(env, node.id).catch(() => 0);
      const used = reachable ? Math.max(nodeUsed, estimatedUsed) : estimatedUsed;
      return {
        node,
        index,
        used,
        total: nodeTotal,
        assigned: 0,
        reachable
      };
    } catch {
      const estimatedUsed = await getStoredNodeUsage(env, node.id).catch(() => 0);
      return {
        node,
        index,
        used: estimatedUsed,
        total: STORAGE_TOTAL_BYTES,
        assigned: 0,
        reachable: false
      };
    }
  }));
  return usages;
}

function nearlyEqualNumber(a, b) {
  return Math.abs(a - b) < 0.000001;
}

function chooseBalancedNode(usages) {
  return [...usages].sort((a, b) => {
    const aRatio = (a.used + a.assigned) / a.total;
    const bRatio = (b.used + b.assigned) / b.total;
    if (!nearlyEqualNumber(aRatio, bRatio)) return aRatio - bRatio;
    const aBytes = a.used + a.assigned;
    const bBytes = b.used + b.assigned;
    if (aBytes !== bBytes) return aBytes - bBytes;
    const aCreated = Date.parse(a.node.createdAt || '') || 0;
    const bCreated = Date.parse(b.node.createdAt || '') || 0;
    if (aCreated !== bCreated) return bCreated - aCreated;
    return a.index - b.index;
  })[0];
}

async function allocateDistributedParts(env, nodes, partSizes, lang = DEFAULT_LANG) {
  const usages = await getStorageNodeUsages(env, nodes, lang);
  if (!usages.length) throw new Error('no available storage nodes');

  // 过滤：只使用可达的节点（主节点始终可达，外部节点需通过 ping 验证）
  const reachable = usages.filter(u => u.reachable !== false);
  // 如果所有外部节点都不可达，至少保留主节点
  const candidates = reachable.length > 0 ? reachable : usages.filter(u => u.node.id === MAIN_STORAGE_NODE_ID || u.node.storageType === 'r2');
  if (!candidates.length) throw new Error('no available storage nodes');

  // 按使用率从低到高排序
  const sorted = [...candidates].sort((a, b) => {
    const aRatio = (a.used + a.assigned) / a.total;
    const bRatio = (b.used + b.assigned) / b.total;
    if (!nearlyEqualNumber(aRatio, bRatio)) return aRatio - bRatio;
    const aBytes = a.used + a.assigned;
    const bBytes = b.used + b.assigned;
    if (aBytes !== bBytes) return aBytes - bBytes;
    return a.index - b.index;
  });

  const result = [];
  for (let i = 0; i < partSizes.length; i++) {
    const withFree = sorted.filter(u => (u.total - u.used - u.assigned) > 0);
    const pool = withFree.length ? withFree : sorted;
    const poolTotalCap = Math.max(1, pool.reduce((s, u) => s + Math.max(1, u.total - u.used - u.assigned), 0));
    let picked = pool[0];
    let bestScore = -Infinity;
    for (let j = 0; j < pool.length; j++) {
      const candidate = pool[j];
      const remaining = Math.max(1, candidate.total - candidate.used - candidate.assigned);
      const assignedCount = result.filter(r => r === candidate.node).length;
      const score = (remaining * remaining / poolTotalCap) / (assignedCount + 1);
      if (score > bestScore) {
        bestScore = score;
        picked = candidate;
      }
    }
    picked.assigned += partSizes[i];
    result.push(picked.node);
  }

  return result;
}

function getNodeAuthHeaders(node, extra = {}) {
  return {
    ...extra,
    'Authorization': 'Bearer ' + node.token
  };
}

const AUTH_RATE_LIMIT_PREFIX = 'auth_rl:';
const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 5;
const AUTH_RATE_LIMIT_WINDOW_SEC = 300;

function getClientIp(request) {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const forwarded = request.headers.get('X-Forwarded-For');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  const realIp = request.headers.get('X-Real-IP');
  if (realIp && realIp.trim()) return realIp.trim();
  return 'unknown';
}

async function authRateLimitKey(scope, request) {
  const hash = await sha256Hex(`${scope}\n${getClientIp(request)}`);
  return `${AUTH_RATE_LIMIT_PREFIX}${hash.slice(0, 40)}`;
}

async function checkAuthRateLimit(env, scope, request) {
  if (!hasMetadataStore(env)) return { limited: false, retryAfter: 0 };
  const key = await authRateLimitKey(scope, request);
  const state = await kvGetJson(env, key);
  if (!state || typeof state !== 'object') return { limited: false, retryAfter: 0 };
  const now = Date.now();
  const resetAt = Number(state.resetAt || 0);
  const count = Number(state.count || 0);
  if (!resetAt || resetAt <= now) return { limited: false, retryAfter: 0 };
  if (count >= AUTH_RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      limited: true,
      retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000))
    };
  }
  return { limited: false, retryAfter: 0 };
}

async function recordAuthFailure(env, scope, request) {
  if (!hasMetadataStore(env)) return;
  const key = await authRateLimitKey(scope, request);
  const kv = requireFsKv(env);
  const ttlSecDefault = AUTH_RATE_LIMIT_WINDOW_SEC;

  if (typeof kv.compareAndSwap === 'function' && typeof kv.putIfAbsent === 'function') {
    for (let attempt = 0; attempt < 8; attempt++) {
      const now = Date.now();
      const raw = await kv.get(key);
      let state = null;
      if (raw) {
        try { state = JSON.parse(raw); } catch { state = null; }
      }
      const existingReset = Number(state?.resetAt || 0);
      const isActiveWindow = existingReset > now;
      const resetAt = isActiveWindow ? existingReset : now + ttlSecDefault * 1000;
      const count = isActiveWindow ? Math.max(0, Number(state?.count || 0)) + 1 : 1;
      const ttlSec = Math.max(1, Math.ceil((resetAt - now) / 1000));
      const payload = JSON.stringify({ count, resetAt });
      const ok = raw
        ? await kv.compareAndSwap(key, raw, payload, { expirationTtl: ttlSec })
        : await kv.putIfAbsent(key, payload, { expirationTtl: ttlSec });
      if (ok) return;
      await delay(5 + Math.floor(Math.random() * 15));
    }
  }

  const now = Date.now();
  const existing = await kvGetJson(env, key);
  const existingReset = Number(existing?.resetAt || 0);
  const isActiveWindow = existingReset > now;
  const resetAt = isActiveWindow ? existingReset : now + ttlSecDefault * 1000;
  const count = isActiveWindow ? Math.max(0, Number(existing?.count || 0)) + 1 : 1;
  const ttlSec = Math.max(1, Math.ceil((resetAt - now) / 1000));
  await kvPutJson(env, key, { count, resetAt }, { expirationTtl: ttlSec });
}

async function clearAuthFailures(env, scope, request) {
  if (!hasMetadataStore(env)) return;
  const key = await authRateLimitKey(scope, request);
  await kvDelete(env, key);
}

async function isNodeRequestAuthorized(request, env) {
  const expected = String(env.STORAGE_NODE_TOKEN || '');
  if (!expected) return false;
  const header = request.headers.get('Authorization') || '';
  const [providedHash, expectedHash] = await Promise.all([
    sha256Hex(header),
    sha256Hex('Bearer ' + expected)
  ]);
  return constantTimeEqual(providedHash, expectedHash);
}

function nodeCorsHeaders(extra = {}) {
  return {
    ...extra,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
    'Access-Control-Max-Age': '86400'
  };
}

function hasManifestMetadata(obj) {
  if (!obj) return false;
  const contentType = obj.httpMetadata?.contentType || '';
  return contentType === MANIFEST_CONTENT_TYPE || obj.customMetadata?.r2driveManifest === '1';
}

async function readManifestObject(obj) {
  if (!obj) return null;
  if (!hasManifestMetadata(obj) || !obj.body) return null;
  try {
    return await new Response(obj.body).json();
  } catch {
    return null;
  }
}

function isManifestFile(manifest) {
  return manifest && manifest.type === 'distributed-file' && Array.isArray(manifest.parts);
}

function manifestPartsSize(manifest) {
  return (manifest?.parts || []).reduce((sum, part) => sum + Math.max(0, Number(part.size) || 0), 0);
}

function manifestSize(manifest) {
  if (Array.isArray(manifest?.parts)) return manifestPartsSize(manifest);
  const size = Number(manifest?.size);
  if (Number.isFinite(size) && size >= 0) return size;
  return 0;
}

function manifestPartId(part) {
  return [part?.storageType || '', part?.nodeId || '', part?.nodeUrl || '', part?.key || ''].join('\x1f');
}

function manifestPartIds(manifest) {
  if (!isManifestFile(manifest)) return [];
  return manifest.parts.map(manifestPartId).filter(Boolean);
}

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader) return null;
  const match = String(rangeHeader).trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!match || match[1] === '' && match[2] === '') return { invalid: true };

  let start;
  let end;
  if (match[1] === '') {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || size <= 0) return { invalid: true };
    start = Math.max(size - suffixLength, 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Number(match[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) {
      return { invalid: true };
    }
    end = Math.min(end, size - 1);
  }

  return { start, end, length: end - start + 1 };
}

function rangeNotSatisfiableResponse(size, baseHeaders = {}) {
  const headers = new Headers(baseHeaders);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes */${size}`);
  headers.set('Content-Type', 'text/plain;charset=UTF-8');
  headers.set('Content-Length', '21');
  return new Response('Range Not Satisfiable', { status: 416, headers });
}

const SAFE_INLINE_PREVIEW_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/x-icon',
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/flac',
  'audio/aac'
]);

function fileResponseHeaders({ baseHeaders = {}, contentType, filename, size, etag, range, inline = false }) {
  const headers = new Headers(baseHeaders);
  const effectiveType = normalizeSafeContentType(contentType, 'application/octet-stream');
  const bareType = effectiveType.split(';')[0].trim().toLowerCase();
  const canInline = !!inline && SAFE_INLINE_PREVIEW_TYPES.has(bareType);
  headers.set('Content-Type', effectiveType);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Length', String(range ? range.length : size));
  headers.set('Cache-Control', 'no-transform');
  headers.set('Content-Encoding', 'identity');
  if (range) headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  if (filename) {
    headers.set('Content-Disposition', `${canInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(filename)}`);
  }
  if (etag) headers.set('ETag', etag);
  return headers;
}

function r2RangeOptions(range) {
  return range ? { range: { offset: range.start, length: range.length } } : undefined;
}

async function r2ObjectResponse(request, R2, key, meta, options = {}) {
  const size = Math.max(0, Number(meta?.size) || 0);
  const range = parseByteRange(request.headers.get('Range'), size);
  if (range?.invalid) return rangeNotSatisfiableResponse(size, options.baseHeaders);
  const obj = request.method === 'HEAD' ? null : await R2.get(key, r2RangeOptions(range));
  if (request.method !== 'HEAD' && !obj) return new Response('File not found', { status: 404 });
  const headers = fileResponseHeaders({
    baseHeaders: options.baseHeaders,
    contentType: options.contentType || meta?.httpMetadata?.contentType || getMimeType(key),
    filename: options.filename,
    size,
    etag: meta?.etag,
    range,
    inline: options.inline
  });
  return new Response(request.method === 'HEAD' ? null : obj.body, {
    status: range ? 206 : 200,
    headers
  });
}

async function manifestResponse(request, manifest, env, options = {}) {
  const size = manifestSize(manifest);
  const declaredSize = Number(manifest?.size);
  if (Number.isFinite(declaredSize) && declaredSize >= 0 && declaredSize !== size) {
    const headers = new Headers(options.baseHeaders);
    headers.set('Content-Type', 'text/plain;charset=UTF-8');
    headers.set('Content-Length', '22');
    return new Response('Manifest size mismatch', { status: 500, headers });
  }
  const range = parseByteRange(request.headers.get('Range'), size);
  if (range?.invalid) return rangeNotSatisfiableResponse(size, options.baseHeaders);
  const headers = fileResponseHeaders({
    baseHeaders: options.baseHeaders,
    contentType: manifest.contentType || options.contentType,
    filename: options.filename,
    size,
    range,
    inline: options.inline
  });
  const body = request.method === 'HEAD' ? null : await streamManifestFile(manifest, env, options.R2, range);
  return new Response(body, {
    status: range ? 206 : 200,
    headers
  });
}

async function storedFileResponse(request, R2, key, env, options = {}) {
  const meta = await R2.head(key);
  if (!meta) return new Response(options.notFoundText || 'File not found', { status: 404 });

  if (hasManifestMetadata(meta)) {
    const obj = await R2.get(key);
    const manifest = await readManifestObject(obj);
    if (isManifestFile(manifest)) {
      return manifestResponse(request, manifest, env, {
        ...options,
        R2,
        contentType: manifest.contentType || options.contentType || getMimeType(key)
      });
    }
  }

  return r2ObjectResponse(request, R2, key, meta, {
    ...options,
    contentType: options.contentType || getMimeType(key)
  });
}

async function storedVirtualFileResponse(request, R2, path, env, options = {}) {
  const clean = assertVirtualPath(path);
  const entry = await getFileEntry(env, clean);
  if (!entry) return new Response(options.notFoundText || 'File not found', { status: 404 });
  return storedFileResponse(request, R2, entry.storageKey, env, {
    ...options,
    filename: options.filename || entry.name || virtualPathName(clean),
    contentType: options.contentType || entry.contentType || getMimeType(clean)
  });
}

function isEditableTextFile(path = '') {
  const name = virtualPathName(path).toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() : name;
  return ['txt','md','markdown','log','csv','json','jsonl','xml','html','css','js','ts','jsx','tsx','mjs','cjs','py','java','c','cpp','h','hpp','go','rs','rb','php','sh','bash','zsh','ps1','sql','yaml','yml','toml','ini','cfg','conf','env','gitignore','dockerfile','makefile'].includes(ext);
}

async function textFileResponse(request, env, R2, path, lang = DEFAULT_LANG) {
  const clean = assertVirtualPath(path);
  if (!isEditableTextFile(clean)) return jsonResponse({ ok: false, error: 'not an editable text file' }, 400);
  const maxTextBytes = 2 * 1024 * 1024;
  const urlObj = new URL(request.url);
  const isCreate = request.method === 'PUT' && urlObj.searchParams.get('create') === '1';
  const entry = await getFileEntry(env, clean);
  if (!entry) {
    if (!isCreate) return jsonResponse({ ok: false, error: 'file not found' }, 404);
    const declaredLen = Number(request.headers.get('Content-Length') || 0);
    if (declaredLen > maxTextBytes) return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
    const text = await request.text();
    const bytes = new TextEncoder().encode(text);
    if (bytes.byteLength > maxTextBytes) return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
    const mime = getMimeType(clean);
    const contentType = mime === 'application/octet-stream' ? 'text/plain;charset=UTF-8' : mime;
    const storageKey = await createStorageKeyForPath(env, R2, clean, 'file');
    const object = await R2.put(storageKey, bytes, { httpMetadata: { contentType } });
    await replaceFileEntry(env, R2, fileEntryFromR2Meta(clean, storageKey, object, {
      contentType,
      storageType: 'r2'
    }));
    return jsonResponse({ ok: true, size: bytes.byteLength, etag: object?.etag || '' });
  }
  if (isCreate) {
    return jsonResponse({ ok: false, error: t(lang, 'newFile.alreadyExists') }, 409);
  }
  const meta = await R2.head(entry.storageKey);
  if (!meta) return jsonResponse({ ok: false, error: 'storage object not found' }, 404);
  if (request.method === 'GET') {
    const actualSize = manifestSizeFromMetadata(meta) ?? Number(entry.size || meta.size || 0);
    if (actualSize > maxTextBytes) {
      return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
    }
    const obj = await R2.get(entry.storageKey);
    if (!obj) return jsonResponse({ ok: false, error: 'storage object not found' }, 404);
    const headers = {
      'Content-Type': 'text/plain;charset=UTF-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'no-store',
      'ETag': meta.etag || ''
    };
    if (hasManifestMetadata(meta) || entry.storageType === 'distributed') {
      const manifest = await readManifestObject(obj);
      if (isManifestFile(manifest)) {
        const stream = await streamManifestFile(manifest, env, R2);
        return new Response(stream, { headers });
      }
    }
    return new Response(obj.body, { headers });
  }
  const expected = request.headers.get('If-Match') || '';
  if (expected && meta.etag && expected !== meta.etag) {
    return jsonResponse({ ok: false, error: t(lang, 'backend.textConflict') }, 409);
  }
  const declaredLen = Number(request.headers.get('Content-Length') || 0);
  if (declaredLen > maxTextBytes) return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
  const text = await request.text();
  const bytes = new TextEncoder().encode(text);
  if (bytes.byteLength > maxTextBytes) return jsonResponse({ ok: false, error: 'text file too large (max 2MB)' }, 413);
  const oldManifest = (hasManifestMetadata(meta) || entry.storageType === 'distributed')
    ? await readManifestObject(await R2.get(entry.storageKey))
    : null;
  const mime = getMimeType(clean);
  const contentType = mime === 'application/octet-stream' ? 'text/plain;charset=UTF-8' : mime;
  const object = await R2.put(entry.storageKey, bytes, { httpMetadata: { contentType } });
  await putFileEntry(env, {
    ...entry,
    size: bytes.byteLength,
    contentType,
    etag: object?.etag || '',
    storageType: 'r2',
    uploaded: new Date().toISOString()
  });
  if (isManifestFile(oldManifest)) {
    await deleteManifestParts(oldManifest, env);
  }
  return jsonResponse({ ok: true, size: bytes.byteLength, etag: object?.etag || '' });
}

async function resolveManifestParts(manifest, env, lang = DEFAULT_LANG) {
  const nodes = await getStorageNodes(env, true);
  const nodeMap = new Map(nodes.map(node => [node.id, node]));
  return [...manifest.parts].sort((a, b) => a.partNumber - b.partNumber).map(part => {
    if (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) {
      return {
        ...part,
        storageType: 'r2',
        nodeId: MAIN_STORAGE_NODE_ID,
        nodeName: part.nodeName || t(lang, 'common.mainAccount')
      };
    }
    const node = nodeMap.get(part.nodeId);
    return {
      ...part,
      storageType: 'node',
      nodeUrl: part.nodeUrl || node?.url,
      token: part.token || node?.token
    };
  });
}

async function fetchR2PartBytes(R2, part, range) {
  if (!R2) throw new Error('missing R2 binding');
  const obj = await R2.get(part.key, r2RangeOptions(range));
  if (!obj) throw new Error('main part not found');
  const bytes = new Uint8Array(await obj.arrayBuffer());
  if (bytes.byteLength !== range.length) {
    throw new Error(`main part range ended at ${bytes.byteLength}/${range.length} bytes`);
  }
  return bytes;
}

async function fetchNodePartBytes(part, range) {
  if (!part.nodeUrl || !part.token) throw new Error('missing node credentials');
  const safeBase = validateNodeUrl(part.nodeUrl);
  let lastError;
  for (let attempt = 0; attempt < DOWNLOAD_NODE_FETCH_RETRIES; attempt++) {
    try {
      const res = await fetchWithTimeout(safeBase + '/api/node/part?key=' + encodeURIComponent(part.key), {
        headers: {
          'Authorization': 'Bearer ' + part.token,
          'Range': `bytes=${range.start}-${range.end}`
        }
      }, 30000);
      if (!res.ok || !res.body) throw new Error(`failed to fetch node part: ${res.status}`);
      if (res.status !== 206) throw new Error('storage node does not support ranged downloads');

      const declaredLength = Number(res.headers.get('Content-Length') || 0);
      if (declaredLength > 0 && declaredLength !== range.length) {
        throw new Error(`node part range length mismatch: ${declaredLength}/${range.length}`);
      }

      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength !== range.length) {
        throw new Error(`node part range ended at ${bytes.byteLength}/${range.length} bytes`);
      }
      return bytes;
    } catch (err) {
      lastError = err;
      if (attempt < DOWNLOAD_NODE_FETCH_RETRIES - 1) await delay(250 * (attempt + 1));
    }
  }
  throw lastError;
}

function buildManifestSegments(parts, byteRange, segmentSize) {
  const segments = [];
  let offset = 0;
  for (const part of parts) {
    const partSize = Math.max(0, Number(part.size) || 0);
    const partStart = offset;
    const partEnd = partStart + partSize - 1;
    offset += partSize;
    if (partSize <= 0) continue;

    const targetStart = byteRange ? byteRange.start : partStart;
    const targetEnd = byteRange ? byteRange.end : partEnd;
    if (partEnd < targetStart || partStart > targetEnd) continue;

    let relativeStart = Math.max(0, targetStart - partStart);
    const relativeEnd = Math.min(partSize - 1, targetEnd - partStart);
    while (relativeStart <= relativeEnd) {
      const end = Math.min(relativeEnd, relativeStart + segmentSize - 1);
      segments.push({
        part,
        range: {
          start: relativeStart,
          end,
          length: end - relativeStart + 1
        }
      });
      relativeStart = end + 1;
    }
  }
  return segments;
}

async function fetchManifestSegmentBytes(R2, part, range) {
  if (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) {
    return fetchR2PartBytes(R2, part, range);
  }
  return fetchNodePartBytes(part, range);
}

function concatManifestPartStreams(parts, R2, byteRange = null, segmentSize = DOWNLOAD_RANGE_SIZE_BYTES) {
  const segments = buildManifestSegments(parts, byteRange, segmentSize);
  let cancelled = false;
  let index = 0;
  let buffer = null;
  let bufferOffset = 0;

  return new ReadableStream({
    async pull(controller) {
      try {
        while (!cancelled) {
          if (buffer && bufferOffset < buffer.byteLength) {
            const end = Math.min(buffer.byteLength, bufferOffset + DOWNLOAD_OUTPUT_CHUNK_BYTES);
            controller.enqueue(buffer.subarray(bufferOffset, end));
            bufferOffset = end;
            if (bufferOffset >= buffer.byteLength) {
              buffer = null;
              bufferOffset = 0;
            }
            return;
          }

          if (index >= segments.length) {
            controller.close();
            return;
          }

          const segment = segments[index++];
          buffer = await fetchManifestSegmentBytes(R2, segment.part, segment.range);
          bufferOffset = 0;
        }
      } catch (err) {
        controller.error(err);
      }
    },
    cancel() {
      cancelled = true;
      buffer = null;
    }
  });
}

async function streamManifestFile(manifest, env, R2, byteRange = null) {
  const parts = await resolveManifestParts(manifest, env);
  return concatManifestPartStreams(parts, R2, byteRange, getDownloadRangeSize(env));
}

async function deleteManifestParts(manifest, env, preservedPartIds = new Set(), options = {}) {
  if (!isManifestFile(manifest)) return;
  const parts = await resolveManifestParts(manifest, env);
  await mapWithConcurrency(parts.filter(part => (
    (part.storageType === 'r2' || part.nodeId === MAIN_STORAGE_NODE_ID) && !preservedPartIds.has(manifestPartId(part))
  )), 16, part => env.R2_BUCKET.delete(part.key).catch(err => {
    console.error('delete R2 manifest part failed:', part.key, err?.message || err);
  }));
  await mapWithConcurrency(parts.filter(part => (
    part.storageType !== 'r2' && part.nodeId !== MAIN_STORAGE_NODE_ID && part.nodeUrl && part.token && !preservedPartIds.has(manifestPartId(part))
  )), 8, async part => {
    let safeBase = '';
    try {
      safeBase = validateNodeUrl(part.nodeUrl);
    } catch {
      return;
    }
    const res = await fetchWithTimeout(
      safeBase + '/api/node/part?key=' + encodeURIComponent(part.key),
      { method: 'DELETE', headers: { 'Authorization': 'Bearer ' + part.token } },
      15000
    ).catch(err => ({ ok: false, status: 502, text: async () => err?.message || 'node delete failed' }));
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('delete node manifest part failed:', part.nodeId, part.key, res.status, detail.slice(0, 120));
    }
  });
  if (options.adjustUsage !== false) {
    await adjustStoredNodeUsages(env, manifestNodeUsageDeltas(parts, -1, preservedPartIds));
  }
}

async function handleStorageNodeApi(request, env) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: nodeCorsHeaders({ 'Content-Length': '0' }) });
  }
  if (!await isNodeRequestAuthorized(request, env)) {
    return new Response('Unauthorized', { status: 401, headers: nodeCorsHeaders() });
  }
  const R2 = env.R2_BUCKET;
  const url = new URL(request.url);

  if (url.pathname === '/api/node/ping') {
    return new Response(JSON.stringify({ ok: true, name: env.SITE_TITLE || 'R2 Storage Node' }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/storage') {
    const used = await calculateR2Usage(R2);
    return new Response(JSON.stringify({ ok: true, used, total: STORAGE_TOTAL_BYTES }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/r2-list' && request.method === 'GET') {
    const cursor = url.searchParams.get('cursor') || undefined;
    const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '100', 10) || 100));
    const listed = await R2.list({ cursor, limit, include: ['customMetadata'] });
    const objects = (listed.objects || []).map(obj => ({
      key: obj.key,
      size: obj.size || 0,
      uploaded: obj.uploaded ? new Date(obj.uploaded).toISOString() : ''
    }));
    return new Response(JSON.stringify({
      objects,
      cursor: listed.cursor || null,
      truncated: listed.truncated || false
    }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  const key = url.searchParams.get('key');
  if (!key || key.includes('..')) return new Response('Missing key', { status: 400, headers: nodeCorsHeaders() });

  if (url.pathname === '/api/node/part' && request.method === 'PUT') {
    const expectedSize = Number(url.searchParams.get('size') || 0);
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
      return new Response(JSON.stringify({ ok: false, error: 'part size mismatch' }), {
        status: 400,
        headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
      });
    }
    await R2.put(key, request.body, { httpMetadata: { contentType: 'application/octet-stream' } });
    if (expectedSize > 0) {
      const meta = await R2.head(key);
      if (!meta || meta.size !== expectedSize) {
        await R2.delete(key);
        return new Response(JSON.stringify({ ok: false, error: 'stored part size mismatch' }), {
          status: 500,
          headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
        });
      }
    }
    return new Response(JSON.stringify({ ok: true, key }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  if (url.pathname === '/api/node/part' && (request.method === 'GET' || request.method === 'HEAD')) {
    const meta = await R2.head(key);
    if (!meta) return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
    const range = parseByteRange(request.headers.get('Range'), meta.size || 0);
    if (range?.invalid) return rangeNotSatisfiableResponse(meta.size || 0, nodeCorsHeaders());
    const obj = request.method === 'HEAD' ? null : await R2.get(key, r2RangeOptions(range));
    if (request.method !== 'HEAD' && !obj) return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
    return new Response(request.method === 'HEAD' ? null : obj.body, {
      status: range ? 206 : 200,
      headers: fileResponseHeaders({
        baseHeaders: nodeCorsHeaders(),
        contentType: 'application/octet-stream',
        size: meta.size || 0,
        range
      })
    });
  }

  if (url.pathname === '/api/node/part' && request.method === 'DELETE') {
    await R2.delete(key);
    return new Response(JSON.stringify({ ok: true }), {
      headers: nodeCorsHeaders({ 'Content-Type': 'application/json;charset=UTF-8' })
    });
  }

  return new Response('Not Found', { status: 404, headers: nodeCorsHeaders() });
}

async function isAuthenticated(request, env) {
  if (!env.ACCESS_PASSWORD) return true; // no password set = public
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return false;
  if (!await verifyToken(token, env.ACCESS_PASSWORD)) return false;
  if (hasMetadataStore(env)) {
    const parsed = parseTokenPayload(token);
    if (parsed?.n && await kvGetRaw(env, REVOKED_SESSION_PREFIX + parsed.n)) return false;
  }
  return true;
}

function workerErrorResponse(request, err) {
  const url = new URL(request.url);
  const message = err?.message || 'Internal Server Error';
  const status = message === 'invalid path' || message.includes('mismatch') || message.includes('Missing') ? 400 : 500;
  console.error('Worker request failed', {
    method: request.method,
    path: url.pathname,
    error: message,
    stack: err?.stack || ''
  });
  if (url.pathname.startsWith('/api/')) {
    return jsonResponse({ ok: false, error: message }, status);
  }
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
  });
}

// ── Main Handler ──
export default {
  async fetch(request, env, ctx) {
    try {
    const url = new URL(request.url);
    const path = url.pathname;
    const R2 = env.R2_BUCKET;
    const fallbackLang = normalizeLang(getRequestCookieLang(request) || DEFAULT_LANG);
    const cloudIconUrl = env.CLOUD_ICON_URL || '';
    const loginBackgroundUrl = env.LOGIN_BACKGROUND_URL || '';

    if (!R2) {
      return new Response(t(fallbackLang, 'backend.missingR2'), {
        status: 500,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
      });
    }

    if (path.startsWith('/api/node/')) {
      return handleStorageNodeApi(request, env);
    }

    if ((path === '/favicon.svg' || path === '/icon.svg') && request.method === 'GET') {
      const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
        '  <defs>',
        '    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">',
        '      <stop offset="0%" stop-color="#FFB74D"/>',
        '      <stop offset="100%" stop-color="#FB8C00"/>',
        '    </linearGradient>',
        '  </defs>',
        '  <rect width="64" height="64" rx="19" fill="url(#g)"/>',
        '  <path transform="translate(12.8 12.8) scale(1.6)" d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" fill="#FFFFFF"/>',
        '</svg>'
      ].join('');
      return new Response(svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400'
        }
      });
    }

    if (path === '/manifest.webmanifest' && request.method === 'GET') {
      const manifest = {
        name: 'R2 Cloud Drive',
        short_name: 'R2 Drive',
        description: 'Private Cloud Storage powered by Cloudflare Workers & R2',
        start_url: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#FB8C00',
        icons: [
          { src: '/icon.svg?v=3', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
          { src: '/favicon.svg?v=3', sizes: 'any', type: 'image/svg+xml' }
        ]
      };
      return new Response(JSON.stringify(manifest), {
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    if (!hasMetadataStore(env)) {
      return new Response(t(fallbackLang, 'backend.missingDb'), {
        status: 500,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }
      });
    }

    const lang = await resolveRequestLang(request, env);
    const siteTitle = env.SITE_TITLE || t(lang, 'common.siteTitle');

        // ── Auth endpoints ──
    if (path === '/login') {
      if (request.method === 'GET') return new Response(renderLoginPage('', siteTitle, cloudIconUrl, loginBackgroundUrl, lang), { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    if (path === '/api/login' && request.method === 'POST') {
      const origin = request.headers.get('Origin') || '';
      const referer = request.headers.get('Referer') || '';
      const contentType = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      if (origin || referer) {
        if (!isSameOriginRequest(request)) return csrfErrorResponse();
      } else if (!isSameOriginRequest(request) && contentType !== 'application/json') {
        return csrfErrorResponse();
      }
      if (!env.ACCESS_PASSWORD) return Response.json({ ok: true });
      const rateLimit = await checkAuthRateLimit(env, 'login', request);
      if (rateLimit.limited) {
        return jsonResponse({
          ok: false,
          error: t(lang, 'auth.rateLimited', { seconds: rateLimit.retryAfter })
        }, 429, { 'Retry-After': String(rateLimit.retryAfter) });
      }
      const body = await request.json().catch(() => ({}));
      const provided = typeof body?.password === 'string' ? body.password : '';
      const expected = String(env.ACCESS_PASSWORD);
      const [providedHash, expectedHash] = await Promise.all([
        sha256Hex(provided),
        sha256Hex(expected)
      ]);
      if (typeof body?.password !== 'string' || !constantTimeEqual(providedHash, expectedHash)) {
        await recordAuthFailure(env, 'login', request);
        return jsonResponse({ ok: false, error: t(lang, 'login.invalidPwd') }, 401);
      }
      await clearAuthFailures(env, 'login', request);
      const token = await generateToken(expected, env.ACCESS_PASSWORD);
      const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly${secureFlag}; SameSite=Strict; Max-Age=${SESSION_DURATION / 1000}`
        }
      });
    }

    if (path === '/api/logout' && request.method === 'POST') {
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      if (env.ACCESS_PASSWORD) {
        await revokeSessionToken(env, getCookie(request, SESSION_COOKIE), env.ACCESS_PASSWORD).catch(() => {});
      }
      const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
      return new Response('{}', {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly${secureFlag}; SameSite=Strict; Max-Age=0`
        }
      });
    }

    // ── Shared Folder Route (public, no auth required) ──
    if (path === '/shared' || path === '/shared/') {
      const subPath = url.searchParams.get('path') || '';
      const sharedPath = joinVirtualPath(SHARED_PREFIX, subPath);
      const { folders, files } = await listDirectory(env, sharedPath);
      const html = renderSharedPage(folders, files, subPath, siteTitle, cloudIconUrl, lang);
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    // ── Shared API: List (public) ──
    if (path === '/api/shared-list') {
      const subPath = url.searchParams.get('path') || '';
      const sharedPath = joinVirtualPath(SHARED_PREFIX, subPath);
      const { folders, files } = await listDirectory(env, sharedPath);
      return Response.json({ folders, files });
    }

    // ── Conditional Share Page ──
    if (path.startsWith('/s/') && request.method === 'GET') {
      const shareId = normalizeShareId(path.slice(3).split('/')[0] || '');
      const share = await getShare(env, shareId);
      if (!share) {
        return new Response(renderShareMessagePage(t(lang, 'share.notFoundTitle'), t(lang, 'share.notFoundMsg'), siteTitle, cloudIconUrl, lang), {
          status: 404,
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      const subPath = share.targetType === 'folder'
        ? assertVirtualPath(url.searchParams.get('path') || '', { allowRoot: true })
        : '';
      const hasAccess = await hasShareAccess(request, env, share);
      const reason = shareInactiveReason(share);
      if (reason === 'expired' || (reason && !hasAccess)) {
        const message = reason === 'access_limit' ? t(lang, 'share.accessLimitMsg') : t(lang, 'share.expiredMsg');
        return new Response(renderShareMessagePage(t(lang, 'share.unavailableTitle'), message, siteTitle, cloudIconUrl, lang), {
          status: 410,
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      if (shareNeedsPassword(share) && !hasAccess) {
        return new Response(renderSharePasswordPage(share, siteTitle, cloudIconUrl, '', lang), {
          headers: { 'Content-Type': 'text/html;charset=UTF-8' }
        });
      }

      let activeShare = share;
      let visitCookieHeader = '';
      if (!shareNeedsPassword(share) && !(reason === 'access_limit' && hasAccess) && !(subPath && hasAccess)) {
        try {
          activeShare = await consumeShareAccess(env, share);
          if (activeShare.maxAccesses > 0) {
            const visitToken = await generateShareAccessToken(activeShare, env);
            const visitMaxAge = Math.min(600, Math.max(60, shareCookieMaxAge(activeShare)));
            visitCookieHeader = `${shareAuthCookieName(activeShare.id)}=${encodeURIComponent(visitToken)}; Path=/; HttpOnly${url.protocol === 'https:' ? '; Secure' : ''}; SameSite=Strict; Max-Age=${visitMaxAge}`;
          }
        } catch (err) {
          const code = err?.message;
          if (code === 'access_limit' || code === 'expired') {
            const message = code === 'access_limit' ? t(lang, 'share.accessLimitMsg') : t(lang, 'share.expiredMsg');
            return new Response(renderShareMessagePage(t(lang, 'share.unavailableTitle'), message, siteTitle, cloudIconUrl, lang), {
              status: 410,
              headers: { 'Content-Type': 'text/html;charset=UTF-8' }
            });
          }
          if (code === 'not found') {
            return new Response(renderShareMessagePage(t(lang, 'share.notFoundTitle'), t(lang, 'share.notFoundMsg'), siteTitle, cloudIconUrl, lang), {
              status: 404,
              headers: { 'Content-Type': 'text/html;charset=UTF-8' }
            });
          }
          throw err;
        }
      }
      const responseHeaders = { 'Content-Type': 'text/html;charset=UTF-8' };
      if (visitCookieHeader) responseHeaders['Set-Cookie'] = visitCookieHeader;
      if (activeShare.targetType === 'file') {
        const file = await getFileEntry(env, activeShare.path);
        if (!file) {
          return new Response(renderShareMessagePage(t(lang, 'share.fileNotFoundTitle'), t(lang, 'share.fileNotFoundMsg'), siteTitle, cloudIconUrl, lang), {
            status: 404,
            headers: { 'Content-Type': 'text/html;charset=UTF-8' }
          });
        }
        const html = renderConditionalSharePage(activeShare, { file }, siteTitle, cloudIconUrl, lang);
        return new Response(html, { headers: responseHeaders });
      }

      const folderPath = shareTargetPath(activeShare, subPath);
      const { folders, files } = await listDirectory(env, folderPath);
      const html = renderConditionalSharePage(activeShare, { folders, files, currentPath: subPath }, siteTitle, cloudIconUrl, lang);
      return new Response(html, { headers: responseHeaders });
    }

    if (path === '/api/share-access' && request.method === 'POST') {
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      const body = await request.json().catch(() => ({}));
      const share = await getShare(env, body.id);
      if (!share) return jsonResponse({ ok: false, error: t(lang, 'share.errNotFound') }, 404);
      const reason = shareInactiveReason(share);
      if (reason) return jsonResponse({ ok: false, error: reason === 'access_limit' ? t(lang, 'share.errLimitReached') : t(lang, 'share.errExpired') }, 410);
      if (!shareNeedsPassword(share)) return jsonResponse({ ok: true, url: '/s/' + share.id });
      const rlScope = 'share:' + share.id;
      const rateLimit = await checkAuthRateLimit(env, rlScope, request);
      if (rateLimit.limited) {
        return jsonResponse({
          ok: false,
          error: t(lang, 'auth.rateLimited', { seconds: rateLimit.retryAfter })
        }, 429, { 'Retry-After': String(rateLimit.retryAfter) });
      }
      if (!await verifySharePassword(share, body.password || '', env)) {
        await recordAuthFailure(env, rlScope, request);
        return jsonResponse({ ok: false, error: t(lang, 'share.errPasswordIncorrect') }, 403);
      }
      await clearAuthFailures(env, rlScope, request);
      let updatedShare;
      try {
        updatedShare = await consumeShareAccess(env, share);
      } catch (err) {
        const code = err?.message;
        if (code === 'access_limit' || code === 'expired') {
          return jsonResponse({
            ok: false,
            error: code === 'access_limit' ? t(lang, 'share.errLimitReached') : t(lang, 'share.errExpired')
          }, 410);
        }
        if (code === 'not found') {
          return jsonResponse({ ok: false, error: t(lang, 'share.errNotFound') }, 404);
        }
        throw err;
      }
      const token = await generateShareAccessToken(updatedShare, env);
      const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
      return new Response(JSON.stringify({ ok: true, url: '/s/' + updatedShare.id }), {
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          'Cache-Control': 'no-store',
          'Set-Cookie': `${shareAuthCookieName(updatedShare.id)}=${encodeURIComponent(token)}; Path=/; HttpOnly${secureFlag}; SameSite=Strict; Max-Age=${shareCookieMaxAge(updatedShare)}`
        }
      });
    }

    if (path === '/api/share-download' && (request.method === 'GET' || request.method === 'HEAD')) {
      const share = await getShare(env, url.searchParams.get('id') || '');
      if (!share) return new Response('Share not found', { status: 404 });
      const hasAccess = await hasShareAccess(request, env, share);
      const reason = shareInactiveReason(share);
      if (reason === 'expired' || (reason && !hasAccess)) {
        return new Response(reason === 'access_limit' ? 'Share access limit reached' : 'Share expired', { status: 410 });
      }
      if (shareNeedsPassword(share) && !hasAccess) return new Response('Share password required', { status: 403 });
      const filePath = shareTargetPath(share, url.searchParams.get('path') || '');
      return storedVirtualFileResponse(request, R2, filePath, env, {
        filename: virtualPathName(filePath),
        contentType: getMimeType(filePath),
        inline: url.searchParams.get('inline') === '1'
      });
    }

    if (path === '/api/clipboard' && request.method === 'POST') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      const clipboardId = normalizeClipboardId(url.searchParams.get('id'));
      if (!clipboardId) return jsonResponse({ ok: false, error: 'invalid clipboard id' }, 400);
      const body = await request.json().catch(() => ({}));
      if (body.items && Array.isArray(body.items) && body.items.length <= 500) {
        const cleanItems = body.items.map(i => String(i || '').trim()).filter(Boolean).slice(0, 500);
        const action = body.action === 'cut' ? 'cut' : (body.action === 'copy' ? 'copy' : null);
        const sourcePath = assertVirtualPath(body.sourcePath || '', { allowRoot: true });
        await kvPutRaw(env, 'clipboard_' + clipboardId, JSON.stringify({
          items: cleanItems,
          action,
          sourcePath
        }), { expirationTtl: 86400 });
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ ok: false, error: 'invalid data' }, 400);
    }
    if (path === '/api/clipboard' && request.method === 'GET') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      const clipboardId = normalizeClipboardId(url.searchParams.get('id'));
      if (!clipboardId) return jsonResponse({ ok: false, error: 'invalid clipboard id' }, 400);
      const data = await kvGetRaw(env, 'clipboard_' + clipboardId);
      if (data) {
        return new Response(data, {
          headers: {
            'Content-Type': 'application/json;charset=UTF-8',
            'Cache-Control': 'no-store'
          }
        });
      }
      return jsonResponse({ items: [], action: null, sourcePath: '' });
    }
    if (path === '/api/clipboard' && request.method === 'DELETE') {
      if (!await isAuthenticated(request, env)) return new Response('Unauthorized', { status: 401 });
      if (!isSameOriginRequest(request)) return csrfErrorResponse();
      const clipboardId = normalizeClipboardId(url.searchParams.get('id'));
      if (!clipboardId) return jsonResponse({ ok: false, error: 'invalid clipboard id' }, 400);
      await kvDelete(env, 'clipboard_' + clipboardId);
      return jsonResponse({ ok: true });
    }

    if (path === '/api/ui-settings' && request.method === 'GET') {
      const settings = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      return jsonResponse({
        theme: settings.theme === 'hollow' ? 'hollow' : 'default',
        lang: normalizeLang(settings.lang),
        driveBackgroundUrl: settings.driveBackground ? '/api/ui-background' : '',
        updatedAt: settings.updatedAt || ''
      });
    }

    if (path === '/api/ui-background' && request.method === 'GET') {
      const settings = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      if (!settings.driveBackground) return new Response('Not found', { status: 404 });
      const obj = await R2.get(UI_DRIVE_BG_R2_KEY);
      if (!obj) return new Response('Not found', { status: 404 });
      const storedType = String(obj.httpMetadata?.contentType || '').split(';')[0].trim().toLowerCase();
      const safeType = SAFE_RASTER_BG_TYPES.has(storedType) ? storedType : '';
      const headers = {
        'Content-Type': safeType || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, max-age=31536000, immutable'
      };
      if (!safeType) headers['Content-Disposition'] = 'attachment; filename="background"';
      return new Response(obj.body, { headers });
    }

    // ── Auth check ──
    const authed = await isAuthenticated(request, env);
    if (!authed) {
      if (path.startsWith('/api/')) {
        // Allow public download from shared folder
        if (path === '/api/download') {
          const filePath = url.searchParams.get('path') || '';
          if (filePath.startsWith(SHARED_PREFIX + '/')) {
            return storedVirtualFileResponse(request, R2, filePath, env, {
              filename: virtualPathName(filePath),
              contentType: getMimeType(filePath),
              inline: url.searchParams.get('inline') === '1'
            });
          }
        }
        return new Response('Unauthorized', { status: 401 });
      }
      return Response.redirect(new URL('/login', request.url), 302);
    }

    // ── API Routes ──

    if (path.startsWith('/api/') && isUnsafeMethod(request.method) && !isSameOriginRequest(request)) {
      return csrfErrorResponse();
    }

    if (path === '/api/ui-settings' && request.method === 'PUT') {
      const body = await request.json().catch(() => ({}));
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      const hasTheme = Object.prototype.hasOwnProperty.call(body, 'theme') && body.theme !== undefined && body.theme !== null;
      const hasLang = Object.prototype.hasOwnProperty.call(body, 'lang') && body.lang !== undefined && body.lang !== null;
      const theme = hasTheme
        ? (body.theme === 'hollow' ? 'hollow' : 'default')
        : (current.theme === 'hollow' ? 'hollow' : 'default');
      const nextLang = hasLang
        ? normalizeLang(body.lang)
        : normalizeLang(current.lang);
      const updatedAt = new Date().toISOString();
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, theme, lang: nextLang, updatedAt });
      const headers = {
        'Content-Type': 'application/json;charset=UTF-8',
        'Cache-Control': 'no-store'
      };
      if (hasLang) {
        headers['Set-Cookie'] = `${LANG_COOKIE}=${encodeURIComponent(nextLang)}; Path=/; Max-Age=31536000; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`;
      }
      return new Response(JSON.stringify({ ok: true, theme, lang: nextLang, updatedAt }), { headers });
    }

    if (path === '/api/ui-background' && request.method === 'PUT') {
      const contentType = String(request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
      const declaredMime = contentType === 'image/jpg' ? 'image/jpeg' : contentType;
      if (declaredMime && !SAFE_RASTER_BG_TYPES.has(declaredMime)) {
        return jsonResponse({ ok: false, error: t(lang, 'backend.invalidBgImage') }, 400);
      }
      const declaredLen = Number(request.headers.get('Content-Length') || 0);
      if (declaredLen > 8 * 1024 * 1024) {
        return jsonResponse({ ok: false, error: 'image too large (max 8MB)' }, 413);
      }
      const buf = await request.arrayBuffer();
      if (!buf.byteLength) return jsonResponse({ ok: false, error: 'empty body' }, 400);
      if (buf.byteLength > 8 * 1024 * 1024) return jsonResponse({ ok: false, error: 'image too large (max 8MB)' }, 413);
      const detectedMime = detectRasterImageMime(buf);
      if (!detectedMime) {
        return jsonResponse({ ok: false, error: t(lang, 'backend.invalidBgImage') }, 400);
      }
      await R2.put(UI_DRIVE_BG_R2_KEY, buf, { httpMetadata: { contentType: detectedMime } });
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      const updatedAt = new Date().toISOString();
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, driveBackground: true, updatedAt });
      return jsonResponse({ ok: true, url: '/api/ui-background', updatedAt });
    }

    if (path === '/api/ui-background' && request.method === 'DELETE') {
      await R2.delete(UI_DRIVE_BG_R2_KEY).catch(() => {});
      const current = await kvGetJson(env, UI_SETTINGS_KV_KEY) || {};
      await kvPutJson(env, UI_SETTINGS_KV_KEY, { ...current, driveBackground: false, updatedAt: new Date().toISOString() });
      return jsonResponse({ ok: true });
    }

    if (path === '/api/text-file' && (request.method === 'GET' || request.method === 'PUT')) {
      return textFileResponse(request, env, R2, url.searchParams.get('path') || '', lang);
    }

    if (path === '/api/shares' && request.method === 'GET') {
      const shares = await listShares(env, url.searchParams.get('path') || '');
      return jsonResponse({ shares: shares.map(publicShare).filter(Boolean) });
    }

    if (path === '/api/shares/refresh' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const id = body.id || url.searchParams.get('id') || '';
        const share = await refreshShareLink(env, id, lang);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'refresh failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const share = await createShare(env, body, lang);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'share create failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'PUT') {
      try {
        const body = await request.json().catch(() => ({}));
        const id = body.id || url.searchParams.get('id') || '';
        const share = await updateShare(env, id, body, lang);
        return jsonResponse({ ok: true, share: publicShare(share) });
      } catch (err) {
        const message = err?.message || 'share update failed';
        return jsonResponse({ ok: false, error: message }, message === 'not found' ? 404 : 400);
      }
    }

    if (path === '/api/shares' && request.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      if (!normalizeShareId(id)) return jsonResponse({ ok: false, error: 'missing id' }, 400);
      await deleteShare(env, id);
      return jsonResponse({ ok: true });
    }

    if (path === '/api/storage-nodes' && request.method === 'GET') {
      try {
        const nodes = await getStorageNodes(env, true);
        const safeNodes = Array.isArray(nodes) ? nodes : [];
        return jsonResponse({ nodes: safeNodes.map(n => publicNode(n || {})) });
      } catch (err) {
        console.error('getStorageNodes failed:', err?.message || err);
        return jsonResponse({ nodes: [], error: 'storage nodes unavailable' });
      }
    }

    if (path === '/api/storage-nodes' && request.method === 'POST') {
      try {
        const body = await request.json().catch(() => ({}));
        const requestedId = String(body.id || '').trim();
        if (requestedId.toLowerCase() === MAIN_STORAGE_NODE_ID) {
          return jsonResponse({ ok: false, error: t(lang, 'backend.nodeIdReserved') }, 400);
        }
        const nodes = await getStorageNodes(env, true);
        const existing = requestedId ? nodes.find(item => item.id === requestedId) : null;
        let validatedUrl = '';
        try {
          validatedUrl = validateNodeUrl(body.url, request.url, lang);
        } catch (urlErr) {
          return jsonResponse({ ok: false, error: urlErr?.message || t(lang, 'backend.invalidNodeUrl') }, 400);
        }
        const nextToken = String(body.token || '').trim() || (existing ? existing.token : '');
        const node = sanitizeNode({
          id: existing ? existing.id : crypto.randomUUID(),
          name: body.name,
          url: validatedUrl,
          token: nextToken,
          enabled: body.enabled !== undefined ? body.enabled !== false : (existing ? existing.enabled !== false : true),
          weight: body.weight !== undefined && body.weight !== '' ? body.weight : (existing ? existing.weight : 1),
          createdAt: existing?.createdAt || new Date().toISOString()
        });
        if (!node.name || !node.url || !node.token) return jsonResponse({ ok: false, error: 'missing fields' }, 400);
        const index = nodes.findIndex(item => item.id === node.id);
        if (index >= 0) nodes[index] = node;
        else nodes.push(node);
        await saveStorageNodes(env, nodes);
        return jsonResponse({ ok: true, node: publicNode(node) });
      } catch (err) {
        console.error('saveStorageNode failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'save failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    if (path === '/api/storage-nodes' && request.method === 'DELETE') {
      try {
        const id = url.searchParams.get('id');
        if (!id) return jsonResponse({ ok: false, error: 'missing id' }, 400);
        const nodes = await getStorageNodes(env, true);
        await saveStorageNodes(env, nodes.filter(node => node.id !== id));
        return jsonResponse({ ok: true });
      } catch (err) {
        console.error('deleteStorageNode failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'delete failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    if (path === '/api/storage-nodes/test' && request.method === 'POST') {
      const id = url.searchParams.get('id');
      const nodes = await getStorageNodes(env, true);
      const node = nodes.find(item => item.id === id);
      if (!node) return jsonResponse({ ok: false, error: 'not found' }, 404);
      let safeUrl = '';
      try {
        safeUrl = validateNodeUrl(node.url, request.url, lang);
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.message || t(lang, 'backend.invalidNodeUrl') }, 400);
      }
      const ping = await fetchWithTimeout(safeUrl + '/api/node/ping?key=ping', {
        headers: getNodeAuthHeaders(node)
      }, 10000).catch(() => null);
      if (!ping?.ok) return jsonResponse({ ok: false, error: 'ping failed' }, 502);
      const storage = await fetchWithTimeout(safeUrl + '/api/node/storage?key=storage', {
        headers: getNodeAuthHeaders(node)
      }, 10000).catch(() => null);
      if (!storage?.ok) {
        return jsonResponse({ ok: false, ping: true, storage: false, error: 'storage unavailable' }, 502);
      }
      const storageData = await storage.json().catch(() => ({}));
      return jsonResponse({
        ok: true,
        ping: true,
        storage: true,
        used: storageData.used || 0,
        total: storageData.total || STORAGE_TOTAL_BYTES
      });
    }

    // R2 file viewer — list objects for main or external storage node
    if (path === '/api/storage-nodes/r2-files' && request.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || 'main';
        const cursor = url.searchParams.get('cursor') || undefined;
        const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '100', 10) || 100));

        if (id === 'main') {
          // List R2 objects directly for the main account
          const listed = await R2.list({ cursor, limit, include: ['customMetadata'] });
          const objects = (listed.objects || []).map(obj => ({
            key: obj.key,
            size: obj.size || 0,
            uploaded: obj.uploaded ? new Date(obj.uploaded).toISOString() : ''
          }));
          return jsonResponse({
            objects,
            cursor: listed.cursor || null,
            truncated: listed.truncated || false
          });
        }

        // Proxy to external node
        const nodes = await getStorageNodes(env, true);
        const node = nodes.find(item => item.id === id);
        if (!node) return jsonResponse({ ok: false, error: 'node not found' }, 404);
        let safeUrl = '';
        try {
          safeUrl = validateNodeUrl(node.url, request.url, lang);
        } catch (err) {
          return jsonResponse({ ok: false, error: err?.message || t(lang, 'backend.invalidNodeUrl') }, 400);
        }

        const params = new URLSearchParams();
        params.set('limit', String(limit));
        if (cursor) params.set('cursor', cursor);
        const nodeRes = await fetchWithTimeout(safeUrl + '/api/node/r2-list?' + params.toString(), {
          headers: getNodeAuthHeaders(node)
        }, 15000);
        if (!nodeRes.ok) {
          return jsonResponse({ ok: false, error: 'node r2-list failed: ' + nodeRes.status }, 502);
        }
        const data = await nodeRes.json();
        return jsonResponse(data);
      } catch (err) {
        console.error('r2-files failed:', err?.message || err);
        return jsonResponse({ ok: false, error: 'r2-files failed: ' + (err?.message || 'unknown error') }, 500);
      }
    }

    // List files
    if (path === '/api/list') {
      const prefix = url.searchParams.get('path') || '';
      const { folders, files } = await listDirectory(env, prefix);
      return Response.json({ folders, files });
    }

        // Storage usage (for capacity display)
        if (path === '/api/storage') {
          const nodes = await getStorageNodes(env);
          const mainUsed = await calculateR2Usage(R2);
          const usageNodes = [{
            id: 'main',
            name: t(lang, 'common.mainAccount'),
            used: mainUsed,
            total: STORAGE_TOTAL_BYTES,
            online: true
          }];

          const nodeUsages = await Promise.all(nodes.map(async node => {
            let safeUrl = '';
            try {
              safeUrl = validateNodeUrl(node.url, request.url, lang);
            } catch {
              return {
                id: node.id,
                name: node.name,
                used: 0,
                total: STORAGE_TOTAL_BYTES,
                online: false,
                storageAvailable: false
              };
            }
            try {
              const res = await fetchWithTimeout(safeUrl + '/api/node/storage?key=storage', {
                headers: getNodeAuthHeaders(node)
              }, 8000);
              if (!res.ok) throw new Error('storage unavailable');
              const data = await res.json();
              return {
                id: node.id,
                name: node.name,
                used: data.used || 0,
                total: data.total || STORAGE_TOTAL_BYTES,
                online: true,
                storageAvailable: true
              };
            } catch {
              const ping = await fetchWithTimeout(safeUrl + '/api/node/ping?key=ping', {
                headers: getNodeAuthHeaders(node)
              }, 8000).catch(() => null);
              return {
                id: node.id,
                name: node.name,
                used: 0,
                total: STORAGE_TOTAL_BYTES,
                online: !!ping?.ok,
                storageAvailable: false
              };
            }
          }));

          usageNodes.push(...nodeUsages);
          const used = usageNodes.reduce((sum, node) => sum + (node.used || 0), 0);
          const total = usageNodes.reduce((sum, node) => sum + (node.total || STORAGE_TOTAL_BYTES), 0);
          return Response.json({ used, total, nodes: usageNodes });
        }

    // Download / serve file
    if (path === '/api/download') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      return storedVirtualFileResponse(request, R2, filePath, env, {
        inline: url.searchParams.get('inline') === '1'
      });
    }

    // Upload file
    if (path === '/api/upload' && request.method === 'POST') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      const cleanPath = assertVirtualPath(filePath);
      const mime = getMimeType(filePath);
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'file');
      const object = await R2.put(storageKey, request.body, { httpMetadata: { contentType: mime } });
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(cleanPath, storageKey, object, {
        contentType: mime,
        storageType: 'r2'
      }));
      return Response.json({ ok: true });
    }

    // Multipart upload for files larger than the Worker request body limit.
    if (path === '/api/multipart/init' && request.method === 'POST') {
      const { path: filePath, contentType } = await request.json().catch(() => ({}));
      if (!filePath) return new Response('Missing path', { status: 400 });
      const cleanPath = assertVirtualPath(filePath);
      const mime = normalizeSafeContentType(contentType, getMimeType(cleanPath));
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'multipart');
      const upload = await R2.createMultipartUpload(storageKey, { httpMetadata: { contentType: mime } });
      await kvPutRaw(env, R2_MULTIPART_SESSION_PREFIX + upload.uploadId, JSON.stringify({
        path: cleanPath,
        storageKey,
        contentType: mime,
        createdAt: new Date().toISOString()
      }), { expirationTtl: 86400 });
      return Response.json({ key: upload.key, uploadId: upload.uploadId });
    }

    if (path === '/api/multipart/part' && request.method === 'POST') {
      const filePath = url.searchParams.get('path');
      const uploadId = url.searchParams.get('uploadId');
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!filePath || !uploadId || !Number.isInteger(partNumber) || partNumber < 1) {
        return new Response('Missing multipart fields', { status: 400 });
      }
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (!raw) return new Response('Multipart session expired', { status: 404 });
      const session = JSON.parse(raw);
      if (assertVirtualPath(filePath) !== session.path) return new Response('Multipart path mismatch', { status: 400 });
      const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
      const part = await upload.uploadPart(partNumber, request.body);
      return Response.json(part);
    }

    if (path === '/api/multipart/complete' && request.method === 'POST') {
      const { path: filePath, uploadId, parts } = await request.json().catch(() => ({}));
      if (!filePath || !uploadId || !Array.isArray(parts) || parts.length === 0) {
        return new Response('Missing multipart fields', { status: 400 });
      }
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (!raw) return new Response('Multipart session expired', { status: 404 });
      const session = JSON.parse(raw);
      if (assertVirtualPath(filePath) !== session.path) return new Response('Multipart path mismatch', { status: 400 });
      const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
      const object = await upload.complete(parts);
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(session.path, session.storageKey, object, {
        contentType: session.contentType,
        storageType: 'r2',
        createdAt: session.createdAt
      }));
      await kvDelete(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      return Response.json({ ok: true, key: object.key, etag: object.etag });
    }

    if (path === '/api/multipart/abort' && request.method === 'POST') {
      const { path: filePath, uploadId } = await request.json().catch(() => ({}));
      if (!filePath || !uploadId) return new Response('Missing multipart fields', { status: 400 });
      const raw = await kvGetRaw(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
      if (raw) {
        const session = JSON.parse(raw);
        if (assertVirtualPath(filePath) !== session.path) {
          return new Response('Multipart path mismatch', { status: 400 });
        }
        try {
          const upload = R2.resumeMultipartUpload(session.storageKey, uploadId);
          await upload.abort();
        } finally {
          await kvDelete(env, R2_MULTIPART_SESSION_PREFIX + uploadId);
        }
      }
      return Response.json({ ok: true });
    }

    if (path === '/api/distributed/main-part' && request.method === 'PUT') {
      const sessionId = url.searchParams.get('sessionId') || '';
      const token = url.searchParams.get('token') || '';
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!sessionId || !token || !Number.isInteger(partNumber) || partNumber < 1) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      const part = (session.parts || []).find(item => item.partNumber === partNumber);
      if (!part || part.storageType !== 'r2' || !constantTimeEqual(part.uploadToken || '', token)) {
        return jsonResponse({ ok: false, error: 'invalid part token' }, 401);
      }
      const expectedSize = Math.max(0, Number(part.size || 0));
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
        return jsonResponse({ ok: false, error: 'part size mismatch' }, 400);
      }
      await R2.put(part.key, request.body, { httpMetadata: { contentType: 'application/octet-stream' } });
      if (expectedSize > 0) {
        const meta = await R2.head(part.key);
        if (!meta || meta.size !== expectedSize) {
          await R2.delete(part.key);
          return jsonResponse({ ok: false, error: 'stored part size mismatch' }, 500);
        }
      }
      return jsonResponse({ ok: true, key: part.key });
    }

    if (path === '/api/distributed/node-part' && request.method === 'PUT') {
      const sessionId = url.searchParams.get('sessionId') || '';
      const token = url.searchParams.get('token') || '';
      const partNumber = parseInt(url.searchParams.get('partNumber') || '', 10);
      if (!sessionId || !token || !Number.isInteger(partNumber) || partNumber < 1) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      const part = (session.parts || []).find(item => item.partNumber === partNumber);
      if (!part || part.storageType !== 'node' || !constantTimeEqual(part.uploadToken || '', token)) {
        return jsonResponse({ ok: false, error: 'invalid part token' }, 401);
      }
      if (!part.nodeUrl || !part.token || !part.key) {
        return jsonResponse({ ok: false, error: 'invalid node part config' }, 500);
      }

      const expectedSize = Math.max(0, Number(part.size || 0));
      const contentLength = Number(request.headers.get('Content-Length') || 0);
      if (expectedSize > 0 && contentLength > 0 && contentLength !== expectedSize) {
        return jsonResponse({ ok: false, error: 'part size mismatch' }, 400);
      }

      const safeNodeBase = validateNodeUrl(part.nodeUrl, request.url, lang);
      const nodeUrl = safeNodeBase + '/api/node/part?key='
        + encodeURIComponent(part.key) + '&size=' + expectedSize;
      const nodeRes = await fetchWithTimeout(nodeUrl, {
        method: 'PUT',
        headers: getNodeAuthHeaders({ token: part.token }),
        body: request.body
      }, 60000).catch(err => ({ ok: false, status: 502, text: async () => err?.message || 'node fetch failed' }));

      if (!nodeRes.ok) {
        const text = await nodeRes.text().catch(() => '');
        return jsonResponse({
          ok: false,
          error: 'node upload failed',
          nodeId: part.nodeId,
          status: nodeRes.status || 502,
          detail: text.slice(0, 200)
        }, 502);
      }
      return jsonResponse({ ok: true, key: part.key, nodeId: part.nodeId });
    }

    if (path === '/api/distributed/init' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const filePath = String(body.path || '').trim();
      const fileSize = Number(body.size || 0);
      const chunkSize = Number(body.chunkSize || 0);
      const totalParts = Number(body.parts || 0);
      if (!filePath || fileSize <= 0 || chunkSize <= 0 || totalParts <= 0) {
        return jsonResponse({ ok: false, error: 'missing fields' }, 400);
      }
      if (fileSize <= DISTRIBUTED_UPLOAD_THRESHOLD_BYTES) {
        return jsonResponse({ ok: false, error: 'file below distributed threshold' }, 409);
      }
      const cleanPath = assertVirtualPath(filePath);
      const nodes = [mainStorageNode(lang), ...await getStorageNodes(env)];

      const sessionId = crypto.randomUUID();
      const now = new Date().toISOString();
      const storageKey = await createStorageKeyForPath(env, R2, cleanPath, 'manifest');
      const partSizes = [];
      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        partSizes.push(Math.min(chunkSize, fileSize - (partNumber - 1) * chunkSize));
      }
      const allocatedNodes = await allocateDistributedParts(env, nodes, partSizes, lang);
      const parts = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const node = allocatedNodes[partNumber - 1];
        const partKey = NODE_PART_PREFIX + sessionId + '_' + String(partNumber).padStart(6, '0');
        const partSize = partSizes[partNumber - 1];
        const isMain = node.id === MAIN_STORAGE_NODE_ID || node.storageType === 'r2';
        const uploadToken = crypto.randomUUID().replace(/-/g, '');
        parts.push({
          partNumber,
          size: partSize,
          key: partKey,
          storageType: isMain ? 'r2' : 'node',
          nodeId: isMain ? MAIN_STORAGE_NODE_ID : node.id,
          nodeName: isMain ? t(lang, 'common.mainAccount') : node.name,
          nodeUrl: isMain ? '' : node.url,
          token: isMain ? '' : node.token,
          uploadToken,
          uploadUrl: isMain
            ? '/api/distributed/main-part?sessionId=' + encodeURIComponent(sessionId) + '&partNumber=' + partNumber + '&token=' + encodeURIComponent(uploadToken)
            : '/api/distributed/node-part?sessionId=' + encodeURIComponent(sessionId) + '&partNumber=' + partNumber + '&token=' + encodeURIComponent(uploadToken)
        });
      }

      const session = {
        version: MANIFEST_VERSION,
        sessionId,
        path: cleanPath,
        storageKey,
        size: fileSize,
        contentType: normalizeSafeContentType(body.contentType, getMimeType(cleanPath)),
        chunkSize,
        createdAt: now,
        parts
      };
      await kvPutRaw(env, MULTIPART_SESSION_PREFIX + sessionId, JSON.stringify(session), { expirationTtl: 86400 });

      // 统计分片分布情况
      const nodeSummary = new Map();
      for (const part of parts) {
        const label = part.nodeName || part.nodeId;
        const entry = nodeSummary.get(label) || { nodeName: label, nodeId: part.nodeId, parts: 0, bytes: 0 };
        entry.parts++;
        entry.bytes += part.size;
        nodeSummary.set(label, entry);
      }

      return jsonResponse({
        ok: true,
        sessionId,
        distribution: [...nodeSummary.values()],
        parts: parts.map(part => ({
          partNumber: part.partNumber,
          size: part.size,
          uploadUrl: part.uploadUrl,
          token: ''
        }))
      });
    }

    if (path === '/api/distributed/complete' && request.method === 'POST') {
      const { sessionId } = await request.json().catch(() => ({}));
      if (!sessionId) return jsonResponse({ ok: false, error: 'missing sessionId' }, 400);
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: false, error: 'session expired' }, 404);
      const session = JSON.parse(raw);
      if (!Array.isArray(session.parts) || session.parts.length === 0) {
        return jsonResponse({ ok: false, error: 'invalid session parts' }, 400);
      }
      const manifest = {
        type: 'distributed-file',
        version: MANIFEST_VERSION,
        path: session.path,
        size: session.size,
        contentType: session.contentType,
        createdAt: session.createdAt,
        completedAt: new Date().toISOString(),
        parts: session.parts.map(part => ({
          partNumber: part.partNumber,
          size: part.size,
          key: part.key,
          storageType: part.storageType || 'node',
          nodeId: part.nodeId,
          nodeName: part.nodeName,
          nodeUrl: part.nodeUrl
        }))
      };
      const object = await R2.put(session.storageKey, JSON.stringify(manifest), {
        httpMetadata: { contentType: MANIFEST_CONTENT_TYPE },
        customMetadata: {
          r2driveManifest: '1',
          r2driveSize: String(session.size)
        }
      });
      await replaceFileEntry(env, R2, fileEntryFromR2Meta(session.path, session.storageKey, object, {
        size: session.size,
        contentType: session.contentType,
        storageType: 'distributed',
        uploaded: manifest.completedAt,
        createdAt: session.createdAt
      }));
      await kvDelete(env, MULTIPART_SESSION_PREFIX + sessionId);
      await adjustStoredNodeUsages(env, manifestNodeUsageDeltas(session.parts, 1));
      return jsonResponse({ ok: true });
    }

    if (path === '/api/distributed/abort' && request.method === 'POST') {
      const { sessionId } = await request.json().catch(() => ({}));
      if (!sessionId) return jsonResponse({ ok: false, error: 'missing sessionId' }, 400);
      const raw = await kvGetRaw(env, MULTIPART_SESSION_PREFIX + sessionId);
      if (!raw) return jsonResponse({ ok: true, alreadyCompleted: true });
      const session = JSON.parse(raw);
      await deleteManifestParts({ type: 'distributed-file', parts: session.parts }, env, new Set(), { adjustUsage: false });
      await kvDelete(env, MULTIPART_SESSION_PREFIX + sessionId);
      return jsonResponse({ ok: true });
    }

    // Server-side paste for clipboard copy/cut. Data stays inside R2/Workers.
    if (path === '/api/clipboard/paste' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const action = body.action;
      if (action !== 'copy' && action !== 'cut') {
        return jsonResponse({ ok: false, error: 'invalid action' }, 400);
      }

      const items = Array.isArray(body.items) ? body.items.map(item => String(item ?? '')) : [];
      if (!items.length) return jsonResponse({ ok: false, error: 'missing items' }, 400);

      const sourcePath = assertVirtualPath(body.sourcePath || '', { allowRoot: true });
      const targetPath = assertVirtualPath(body.targetPath || '', { allowRoot: true });
      const results = [];

      for (const rawName of items) {
        const name = normalizeVirtualPath(rawName);
        if (!name || name.includes('/')) {
          results.push({ name: rawName, ok: false, error: 'invalid item' });
          continue;
        }

        const from = joinVirtualPath(sourcePath, name);
        const to = joinVirtualPath(targetPath, name);
        if (from === to) {
          results.push({ name, from, to, ok: true, skipped: true, reason: 'same path' });
          continue;
        }

        try {
          const result = action === 'cut'
            ? await moveVirtualPath(env, R2, from, to, { lang, failIfExists: false })
            : await copyVirtualPath(env, R2, from, to, { lang });
          results.push({ name, from, to, ok: true, ...result });
        } catch (err) {
          results.push({ name, from, to, ok: false, error: err?.message || 'operation failed' });
        }
      }

      const failed = results.filter(item => !item.ok);
      return jsonResponse({
        ok: failed.length === 0,
        action,
        sourcePath,
        targetPath,
        results
      }, failed.length ? 207 : 200);
    }

    // Delete file/folder
    if (path === '/api/delete' && request.method === 'DELETE') {
      const filePath = url.searchParams.get('path');
      if (!filePath) return new Response('Missing path', { status: 400 });
      await deleteVirtualPath(env, R2, filePath, ctx);
      return Response.json({ ok: true });
    }

    // Batch delete
    if (path === '/api/delete-batch' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const paths = Array.isArray(body.paths) ? body.paths.filter(Boolean) : [];
      if (!paths.length) return new Response('Missing paths', { status: 400 });
      const result = await deleteMultipleVirtualPaths(env, R2, paths, ctx);
      return Response.json({ ok: true, ...result });
    }

    // Recycle bin (Trash): list, move-to-trash, restore, and permanent purge
    if (path === '/api/trash' && request.method === 'GET') {
      const items = await listTrashItems(env);
      return jsonResponse({ ok: true, items });
    }

    if (path === '/api/trash/move' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const rawPaths = Array.isArray(body.paths) ? body.paths : (body.path ? [body.path] : []);
      const paths = rawPaths.map(p => String(p || '').trim()).filter(Boolean);
      if (!paths.length) return jsonResponse({ ok: false, error: 'missing paths' }, 400);
      const result = await moveVirtualPathsToTrash(env, paths);
      return jsonResponse({ ok: true, ...result });
    }

    if (path === '/api/trash/restore' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const rawIds = Array.isArray(body.ids) ? body.ids : (body.id ? [body.id] : []);
      const ids = rawIds.map(id => String(id || '').trim()).filter(Boolean);
      if (!ids.length) return jsonResponse({ ok: false, error: 'missing ids' }, 400);
      const result = await restoreTrashItems(env, ids);
      return jsonResponse({ ok: true, ...result });
    }

    if (path === '/api/trash' && request.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '').trim();
      const purgeAll = url.searchParams.get('all') === '1';
      let ids = id ? [id] : [];
      let emptyAll = purgeAll;
      if (!ids.length && !emptyAll) {
        const body = await request.json().catch(() => ({}));
        if (Array.isArray(body.ids)) ids = body.ids.map(x => String(x || '').trim()).filter(Boolean);
        if (body.all === true) emptyAll = true;
      }
      const result = await purgeTrashItems(env, R2, ids, { all: emptyAll, ctx });
      return jsonResponse({ ok: true, ...result });
    }

    // Global virtual path search
    if (path === '/api/search' && request.method === 'GET') {
      const query = String(url.searchParams.get('q') || '').trim();
      const scope = assertVirtualPath(url.searchParams.get('scope') || '', { allowRoot: true });
      const type = String(url.searchParams.get('type') || 'all').trim().toLowerCase();
      const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit') || '80', 10) || 80));
      const results = await searchVirtualPaths(env, { query, scope, type, limit });
      return jsonResponse({ ok: true, query, results });
    }

    // Detailed file / folder inspection including distributed part breakdown
    if (path === '/api/file-info' && request.method === 'GET') {
      const targetPath = url.searchParams.get('path') || '';
      if (!targetPath) return jsonResponse({ ok: false, error: 'missing path' }, 400);
      const info = await getVirtualItemInfo(env, R2, targetPath);
      if (!info) return jsonResponse({ ok: false, error: 'not found' }, 404);
      return jsonResponse({ ok: true, ...info });
    }

    if (path === '/api/special-list' && request.method === 'GET') {
      try {
        const mode = url.searchParams.get('mode') === 'large' ? 'large' : 'recent';
        const limitParam = parseInt(url.searchParams.get('limit') || '60', 10);
        const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 60;
        const items = await listSpecialFiles(env, mode, limit);
        return jsonResponse({ ok: true, mode, items });
      } catch (e) {
        return jsonResponse({ ok: false, error: e?.message || 'failed to list files' }, 500);
      }
    }

    if (path === '/api/starred' && request.method === 'GET') {
      const items = await listStarredItems(env);
      return jsonResponse({ ok: true, items });
    }

    if (path === '/api/starred' && request.method === 'POST') {
      try {
        const body = await request.json();
        const targetPath = String(body?.path || '').trim();
        const isDir = !!body?.isDir;
        if (!targetPath) return jsonResponse({ ok: false, error: 'missing path' }, 400);
        const result = await toggleStarredPath(env, targetPath, isDir, body?.starred);
        return jsonResponse({ ok: true, ...result });
      } catch (e) {
        return jsonResponse({ ok: false, error: e?.message || 'failed to update starred' }, 400);
      }
    }

    // Orphan file cleanup — scan & clean R2 objects not referenced by D1
    if (path === '/api/orphan-cleanup' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const action = body.action;

      if (action === 'scan') {
        const result = await findOrphanStorageKeys(env, R2, ctx);
        return jsonResponse({
          ok: true,
          action: 'scan',
          orphans: result.orphans,
          totalSize: result.totalSize,
          totalObjects: result.totalObjects
        });
      }

      if (action === 'clean') {
        const keys = Array.isArray(body.keys) ? body.keys.filter(Boolean) : [];
        if (!keys.length) return jsonResponse({ ok: false, error: 'no keys provided' }, 400);
        const result = await deleteOrphanStorageKeys(env, R2, keys, ctx);
        return jsonResponse({
          ok: true,
          action: 'clean',
          deleted: result.deleted,
          failed: result.failed,
          freedBytes: result.freedBytes
        });
      }

      return jsonResponse({ ok: false, error: 'unknown action: ' + (action || 'none') }, 400);
    }

    // Rename (atomic D1 batch move)
    if (path === '/api/rename' && request.method === 'POST') {
      const { from, to } = await request.json().catch(() => ({}));
      if (!from || !to) return new Response('Missing fields', { status: 400 });
      try {
        await moveVirtualPath(env, R2, from, to, { lang, failIfExists: true });
        return Response.json({ ok: true });
      } catch (err) {
        const message = err?.message || 'rename failed';
        const status = Number(err?.statusCode) || (message === 'not found' ? 404 : 400);
        return jsonResponse({ ok: false, error: message }, status);
      }
    }

    // Create folder in the metadata-backed virtual path table.
    if (path === '/api/mkdir' && request.method === 'POST') {
      const { path: folderPath } = await request.json().catch(() => ({}));
      if (!folderPath) return new Response('Missing path', { status: 400 });
      await putFolderEntry(env, folderPath);
      return Response.json({ ok: true });
    }

    // ── Backup Directory Sync API ──
    // 备份目录同步：用户独立客户端的备份目录保存，用于跨设备保留同步目录

    // 获取客户端备份目录列表
    if (path === '/api/backup-dirs' && request.method === 'GET') {
      const clientId = normalizeBackupClientId(url.searchParams.get('clientId'));
      if (!clientId) return jsonResponse({ ok: false, error: 'invalid clientId' }, 400);
      const dirs = await getBackupDirs(env, clientId);
      return jsonResponse({ ok: true, clientId, dirs, count: dirs.length });
    }

    // 批量替换客户端备份目录（用于全量同步）
    if (path === '/api/backup-dirs' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const clientId = normalizeBackupClientId(body.clientId);
      if (!clientId) return jsonResponse({ ok: false, error: 'invalid clientId' }, 400);
      const dirs = Array.isArray(body.dirs) ? body.dirs : [];
      await saveBackupDirs(env, clientId, dirs);
      const saved = await getBackupDirs(env, clientId);
      return jsonResponse({ ok: true, clientId, dirs: saved, count: saved.length });
    }

    // 添加单个备份目录
    if (path === '/api/backup-dirs/add' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const clientId = normalizeBackupClientId(body.clientId);
      const dirPath = String(body.path || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'invalid clientId' }, 400);
      if (!dirPath) return jsonResponse({ ok: false, error: 'missing path' }, 400);
      try {
        const dirs = await addBackupDir(env, clientId, dirPath);
        return jsonResponse({ ok: true, clientId, dirs, count: dirs.length });
      } catch (err) {
        return jsonResponse({ ok: false, error: err?.message || 'add failed' }, 400);
      }
    }

    // 删除备份目录（可指定 path 删除单个，不指定则清空全部）
    if (path === '/api/backup-dirs' && request.method === 'DELETE') {
      const clientId = normalizeBackupClientId(url.searchParams.get('clientId'));
      const dirPath = (url.searchParams.get('path') || '').trim();
      if (!clientId) return jsonResponse({ ok: false, error: 'invalid clientId' }, 400);
      if (dirPath) {
        const dirs = await removeBackupDir(env, clientId, dirPath);
        return jsonResponse({ ok: true, clientId, dirs, count: dirs.length, removed: dirPath });
      } else {
        await clearBackupDirs(env, clientId);
        return jsonResponse({ ok: true, clientId, dirs: [], count: 0, cleared: true });
      }
    }

    // ── UI Route ──
    if (path === '/' || path === '') {
      const prefix = url.searchParams.get('path') || '';
      const cleanPrefix = assertVirtualPath(prefix, { allowRoot: true });
      const { folders, files } = await listDirectory(env, cleanPrefix);
      const html = renderDrivePage(folders, files, cleanPrefix, siteTitle, cloudIconUrl, lang, {
        hasPassword: Boolean(env.ACCESS_PASSWORD)
      });
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
    }

    return new Response('Not Found', { status: 404 });
    } catch (err) {
      return workerErrorResponse(request, err);
    }
  }
};
