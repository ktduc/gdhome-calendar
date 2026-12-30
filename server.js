// =========================================================================
// GD HOME - SERVER LỊCH TIẾN ĐỘ
// Chạy:  node server.js        (mặc định cổng 3000)
// Không cần cài thêm thư viện (chỉ dùng Node.js >= 18).
//
// Biến môi trường (tất cả đều tuỳ chọn):
//   PORT              Cổng chạy server (Render.com tự đặt)
//   DATA_DIR          Thư mục chứa data.json & backups (mặc định: cùng thư mục code)
//   GIST_TOKEN        Token GitHub (quyền "gist") -> dữ liệu được lưu vào 1 Gist BÍ MẬT trên GitHub,
//                     cập nhật code / Render khởi động lại KHÔNG mất dữ liệu. Gist có sẵn lịch sử phiên bản.
//   GIST_ID           (tuỳ chọn) ID Gist muốn dùng. Bỏ trống -> server tự tìm / tự tạo Gist tên "GD HOME - du lieu lich tien do".
//   GOOGLE_CLIENT_ID  Bật Đăng nhập bằng Gmail. Mỗi tài khoản Gmail có dữ liệu riêng.
//   ALLOWED_EMAILS    (tuỳ chọn) Chỉ cho các email này đăng nhập, cách nhau dấu phẩy. Bỏ trống = ai có Gmail cũng dùng được (dữ liệu riêng từng người).
//   PRIVATE_EMAILS    (tuỳ chọn) Email được mở mục KTD (cá nhân), cách nhau dấu phẩy. Bỏ trống = chỉ nick anh Đức.
//   SESSION_SECRET    (tuỳ chọn) Khoá ký phiên đăng nhập. Bỏ trống -> tự sinh từ các biến trên.
//   APP_PASSWORD      Mật khẩu chung (chỉ dùng khi KHÔNG bật đăng nhập Gmail)
//   BACKUP_DAYS       Số bản sao lưu theo ngày giữ lại trên máy (mặc định 30)
// =========================================================================
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const zlib = require('zlib');
const integrations = require('./integrations');
const { handleMaterials, MaterialStore } = require('./materials');
const { handleLibrary } = require('./shared-library');
const {projectList,writeProjectProfile,withScheduleWrite} = require('./project-profiles');
const { handlePublicReview } = require('./material-review');
const { handleProjectHub } = require('./project-hub');
const { getStorageKind, isConfigured: objectStorageReady, putObject, getObject } = require('./object-storage');
const { driveBackup } = require('./drive-backup');
const { handleWorkApi } = require('./work-manager');
const { todoSync } = require('./todo-sync');
const { handleCompare } = require('./compare');
const { handleReplyTemplates } = require('./reply-templates');
const { handleHome } = require('./home-page');
const { handleSurveyPublic, handleSurveyAdmin, handleSurveyImages } = require('./survey');
const { handleSitePlans } = require('./site-plans');
const { handleStaff } = require('./staff');
const { handleToolNho } = require('./tool-nho');
const { handleCabinetPlans } = require('./cabinet-plans');
const { handleBoards, handleBoardPublic } = require('./boards');
const { createAccess, isRdOwner, isPrivateOwner } = require('./access');
const { handlePrivate, backupAll } = require('./private-pages');
const { googleCalendar } = require('./google-calendar');
const { telegram } = require('./telegram');
const { lichWidget } = require('./lich-widget');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : ROOT_DIR;
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const APP_PASSWORD = process.env.APP_PASSWORD || '';
const BACKUP_DAYS = parseInt(process.env.BACKUP_DAYS || '30', 10) || 30;
const MAX_BODY_BYTES = 10 * 1024 * 1024;
const GITHUB_TOKEN = (process.env.GIST_TOKEN || '').trim(); // dùng tên riêng để không trùng biến GITHUB_TOKEN của công cụ khác
const GIST_ID_ENV = (process.env.GIST_ID || '').trim();
const GIST_DESC = 'GD HOME - du lieu lich tien do';
// Kho mới từ 23/12/2026: mã kho cũ từng lộ ở /api/health nên server tự chép sang kho này (GistStore.moveToNewGist)
const GIST_DESC_NEW = GIST_DESC + ' (v2)';
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const ALLOWED_EMAILS = (process.env.ALLOWED_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
// Quản trị trang chủ (ảnh bìa). Bỏ trống = email đầu trong ALLOWED_EMAILS, hoặc người đặt ảnh bìa đầu tiên.
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || ALLOWED_EMAILS[0] || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const access = createAccess({ envAllowed: ALLOWED_EMAILS, envAdmins: ADMIN_EMAILS });
const AUTH_MODE = GOOGLE_CLIENT_ID ? 'google' : (APP_PASSWORD ? 'password' : 'none');
const SESSION_SECRET = process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`gdhome|${GOOGLE_CLIENT_ID}|${GITHUB_TOKEN}|${APP_PASSWORD}|${ROOT_DIR}`).digest('hex');
const SESSION_DAYS = 30;
integrations.setSecret(SESSION_SECRET);
const backups = driveBackup({secret:SESSION_SECRET,dataDir:DATA_DIR});
const todos = todoSync({secret:SESSION_SECRET});
const gcal = googleCalendar({secret:SESSION_SECRET});
const tele = telegram({secret:SESSION_SECRET,allowed:dataKey => ownsPrivate(dataKey)});
const widget = lichWidget({allowed:dataKey => ownsPrivate(dataKey)});
const SHARED_KEY = 'shared'; // dữ liệu chung (khi không bật đăng nhập) = data.json cũ

// Chỉ cho phép tải các file giao diện, KHÔNG cho tải data.json / backups / server.js / .bat qua trình duyệt
const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};
const PAGES = require('./pages.js');
const STATIC_FILES = new Set([...PAGES.PAGES.map(p => p.file), 'pages.js', 'project-info.js', 'bo-tri-core.js', 'bo-tri-auto.js', 'bo-tri-sheet.js', 'bo-tri.js', 'bo-tri.css', 'ca-nhan.js', 'index.html', 'style.css', 'palettes.js', 'app-core.js', 'app-calendar.js', 'app-timeline.js', 'app-io.js', 'app-ai.js', 'catalogue-pdf.js', 'scheduler.js', 'holidays-data.js', 'gdhome-icon.png', 'gdhome-logo.png', 'gdhome-logo-sq.png', 'gemini-mark.js', 'tools.html', 'shell.css', 'shell.js', 'integrations-client.js', 'ai-client.js', 'projects-client.js', 'tools-menu.css', 'tools.css', 'tools.js', 'chot-ma.html', 'material-template.js', 'material-guest.js', 'material-preferences.js', 'material-editor.js', 'material-editor-view.js', 'material-selection.js', 'material-image-ui.js', 'image-compression.js', 'material-import.js', 'material-note-suggestions.js', 'duyet.html', 'material-print.js', 'material-customer.js', 'material-release.js', 'material-task-matcher.js', 'material-deadlines.js', 'material-projects.js', 'material-ai.js', 'material-match.js', 'material-timeline.js', 'export-canvas.js', 'du-an.html', 'project-hub.css', 'project-hub-client.js', 'catalogue-import-history.js', 'library-attributes.js', 'asset-library.js', 'product-lines.js', 'library-brands.js', 'brand-manager.js', 'logo-processing.js', 'asset-library.css', 'data/paint-dulux.json', 'data/paint-jotun.json', 'data/wood-ancuong.json', 'giao-viec.html', 'giao-viec.js', 'giao-viec.css', 'timeline-todo.js', 'timeline-todo.css', 'so-sanh.html', 'so-sanh.js', 'so-sanh.css', 'thong-ke.html', 'thong-ke.js', 'du-lieu.html', 'home.js', 'home.css', 'rd-mode.js', 'khao-sat-icons.js', 'vendor/lucide-gd.js', 'vendor/html2canvas.min.js', 'thong-ke.css', 'contract-parse.js', 'mau-tra-loi.html', 'mau-tra-loi.js', 'mau-tra-loi.css', 'mau-tra-loi-data.js', 'mau-tra-loi-notes.js', 'khao-sat.html', 'khao-sat.js', 'khao-sat.css', 'khao-sat-data.js', 'khao-sat-admin.js', 've-hien-trang.html', 've-hien-trang.js', 've-hien-trang.css', 've-hien-trang-core.js', 'nhan-su.html', 'nhan-su.js', 'nhan-su.css', 'phan-quyen.js', 'bang-trang.html', 'bang-trang-core.js', 'bang-trang.js', 'bang-trang.css', 'tool-nho.html', 'tool-nho-app.js', 'tool-nho-page.js', 'tool-nho-note.js', 'tool-nho-ghep.js', 'vendor/pdf-lib.min.js', 'tool-nho.css', 'tool-nho/bia-du-an.jpg', 'tool-nho/bia-tang.jpg', 'tool-nho/bia-phong.jpg', 'tool-nho/luu-y-logo.png', 'tool-nho/logo-gd.png', 'khoang.js', 'tu-core.js', 'tu-3d.js', 'tu-bep.html', 'tu-bep.js', 'tu-bep.css', 'tu-mod.js', 'tu-mod.html', 'ban-ve-tu.html', 'ban-ve-tu.js', 'ban-ve-tu.css', 'sketchup/gd_tu/khoi.js', 'sketchup/gd_tu/loai.json',
  'noi-that.css', 'noi-that.js', 'noi-that-data.js', ...fs.readdirSync(path.join(__dirname, 'noi-that')).map(f => 'noi-that/' + f)]);

const ALLOWED_KEYS = [
  'startMonth', 'endMonth', 'scheduleMonth', 'scheduleMonthManualFor', 'extraWeeksTop', 'extraWeeksBottom', 'projectOwners',
  'daysOffConfig', 'calendars', 'activeCalendarId', 'tasks', 'companyName', 'companyLogo',
  'footerNote', 'designNote', 'constructionNote', 'designCustomTitlePrefix', 'mspCustomTitlePrefix', 'showVnHolidays', 'showLunarDates', 'customTaskTitles'
];

function defaultData() {
  const ym = new Date().toISOString().slice(0, 7);
  return { _version: 0, startMonth: ym, endMonth: ym, tasks: [], calendars: [], companyName: 'GD HOME', companyLogo: null };
}

// Tên file lưu dữ liệu theo khoá: 'shared' -> data.json ; email -> user-<email>.json
function fileNameForKey(key) {
  if (key === SHARED_KEY) return 'data.json';
  return 'user-' + String(key).toLowerCase().replace(/[^a-z0-9._@-]/g, '_').replace(/@/g, '_at_') + '.json';
}

class DbReadError extends Error {}

function parseData(raw, label) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Dữ liệu không phải object');
    if (typeof data._version !== 'number') data._version = 0;
    delete data._baseVersion;
    delete data._force;
    return data;
  } catch (e) {
    // KHÔNG trả về {} (lần lưu sau sẽ ghi đè mất sạch dữ liệu)
    throw new DbReadError(`${label} bị lỗi, không đọc được: ${e.message}`);
  }
}

// -------------------------------------------------------------------------
// LƯU TRỮ 1: FILE TRÊN MÁY (mặc định)
// -------------------------------------------------------------------------
class FileStore {
  constructor(dir) {
    this.dir = dir;
    this.kind = 'file';
  }
  async init() {
    fs.mkdirSync(this.dir, { recursive: true });
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  filePath(key) {
    return path.join(this.dir, fileNameForKey(key));
  }
  async get(key) {
    const f = this.filePath(key);
    if (!fs.existsSync(f)) return null;
    return parseData(fs.readFileSync(f, 'utf-8'), fileNameForKey(key));
  }
  async put(key, data) {
    const f = this.filePath(key);
    fs.mkdirSync(this.dir, { recursive: true });
    this.backupBeforeWrite(key, f);
    const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, f); // ghi an toàn: không bao giờ để lại file ghi dở
  }
  // Mỗi ngày giữ 1 bản sao lưu (trước lần ghi đầu tiên trong ngày), giữ BACKUP_DAYS ngày
  backupBeforeWrite(key, f) {
    if (!fs.existsSync(f)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const base = fileNameForKey(key).replace(/\.json$/, '');
    const today = new Date().toISOString().slice(0, 10);
    const target = path.join(BACKUP_DIR, `${base}-${today}.json`);
    if (!fs.existsSync(target)) fs.copyFileSync(f, target);
    const files = fs.readdirSync(BACKUP_DIR).filter(n => n.startsWith(base + '-') && /\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
    while (files.length > BACKUP_DAYS) fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
  }
  async flush() {}
  info() { return { storage: 'file', dir: this.dir }; }
}

// -------------------------------------------------------------------------
// LƯU TRỮ 2: GITHUB GIST BÍ MẬT (bền vững, có lịch sử phiên bản)
// Đọc toàn bộ Gist 1 lần lúc khởi động -> giữ trong bộ nhớ; ghi thì cập nhật bộ nhớ ngay,
// đẩy lên GitHub sau ~1.5 giây (gom nhiều lần lưu), tự thử lại nếu lỗi mạng.
// Đồng thời vẫn ghi 1 bản ra file trên máy (dự phòng).
// -------------------------------------------------------------------------
const GIST_TIMEOUT_MS = 15000;
const GIST_INIT_BUDGET_MS = 60000;
const MATERIAL_GAP_MS = 2000;
const GIST_MIRROR = 'gist-mirror/';

// Đếm lượt gọi GitHub theo từng giờ hạn mức: used = cả tài khoản đã dùng (GitHub báo), web = máy chủ này gọi từ lúc khởi động.
// used lớn hơn web nhiều thì có máy / ứng dụng khác dùng chung tài khoản. Giữ 24 giờ gần nhất, xem ở /api/health
const githubUsage = [];
function countGithub(reset,used,limit,own) {
  if (!(reset > 0)) return;
  const resetAt = new Date(reset*1000).toISOString();
  let row = githubUsage.find(r => Math.abs(Date.parse(r.resetAt)-reset*1000) < 60000);   // giờ mở lại GitHub báo có thể lệch vài giây
  if (!row) { row = {resetAt,limit,used:0,web:0}; githubUsage.push(row); if (githubUsage.length > 24) githubUsage.shift(); }
  row.used = Math.max(row.used,used || 0);
  row.web += own;
}
async function gistRequest(url,{timeoutMs = GIST_TIMEOUT_MS,...options},deadline = Infinity) {
  // Creating a Gist is not idempotent. The next init searches by description before trying again.
  const attempts = options.method === 'POST' ? 1 : 3;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const remaining = Math.floor(deadline-performance.now());
    if (remaining <= 0) throw new Error('Hết thời gian kết nối GitHub Gist.');
    try {
      const response = await fetch(url,{...options,signal:AbortSignal.timeout(Math.min(remaining,timeoutMs))});
      const body = await response.text();
      if (url.startsWith('https://api.github.com/')) countGithub(...['reset','used','limit'].map(k => Number(response.headers.get('x-ratelimit-'+k))),url.endsWith('/rate_limit') ? 0 : 1);
      if (response.ok) return body;
      // Hết hạn mức API GitHub (5000 lượt/giờ): thử lại ngay cũng vô ích, báo kèm giờ mở lại
      const rateLimited = (response.status === 403 || response.status === 429) &&
        (response.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(body));
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      throw Object.assign(new Error('GitHub Gist HTTP ' + response.status + ': ' + body.slice(0,200)),
        {upstreamStatus:response.status,rateLimited,resetAt:rateLimited ? (reset > Date.now() ? reset : Date.now() + 60000) : 0});
    } catch (error) {
      const status = error.upstreamStatus;
      if (error.rateLimited || attempt+1 === attempts || (status && status !== 429 && status < 500)) throw error;
      console.error('[GIST] Thử lại ' + options.method + ' (' + (attempt+1) + '/2):',error.message);
    }
  }
}

class GistStore {
  constructor(token, gistId, fallbackFileStore) {
    this.token = token;
    this.gistId = gistId || '';
    this.kind = 'gist';
    this.cache = new Map();
    this.dirty = new Set();
    this.timer = null;
    this.flushing = null;
    this.local = fallbackFileStore;
    this.lastError = null;
    this.lastSyncAt = null;
    this.blockedUntil = 0;
    this.lastPatchAt = 0;
    this.mirrorDirty = new Set();   // tệp đổi từ lần chép dự phòng B2 gần nhất
    this.objects = { ready: objectStorageReady, put: putObject, get: getObject };
    this.oldGist = false;           // đang dùng kho cũ (mã đã lộ), cần chuyển
    this.patching = new Set();      // lượt PATCH của Chốt mã đang gửi
  }
  async api(method,url,body,deadline,timeoutMs) {
    const text = await gistRequest(`https://api.github.com${url}`,{
      method, timeoutMs,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'gdhome-calendar-server',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    },deadline);
    return text ? JSON.parse(text) : {};
  }
  // Hỏi GitHub tài khoản đã dùng bao nhiêu lượt (câu hỏi này không tính lượt), để thấy cả phần không do web gọi
  async checkUsage() {
    const {reset,used,limit} = (await this.api('GET','/rate_limit')).resources?.core || {};
    countGithub(reset,used,limit,0);
  }
  async init() {
    await this.local.init();
    const deadline = performance.now()+GIST_INIT_BUDGET_MS;
    try { this.gistId = await this.locate(deadline); }
    catch (error) { return this.openMirror(error); }
    if (!this.gistId) {
      // Tạo Gist bí mật mới, lấy dữ liệu data.json đang có trên máy làm dữ liệu ban đầu
      let seed = null;
      try { seed = await this.local.get(SHARED_KEY); } catch (e) { seed = null; }
      const created = await this.api('POST', '/gists', {
        description: GIST_DESC_NEW,
        public: false,
        files: { 'data.json': { content: JSON.stringify(seed || defaultData(), null, 2) } }
      },deadline);
      this.gistId = created.id;
      console.log('- Đã tạo Gist bí mật mới để lưu dữ liệu.');
    }
    let gist;
    try { gist = await this.api('GET', `/gists/${this.gistId}`,undefined,deadline); }
    catch (error) { return this.openMirror(error); }
    this.oldGist = 'description' in gist && gist.description !== GIST_DESC_NEW;
    for (const [name, content] of Object.entries(await this.contents(gist,deadline))) {
      try {
        this.cache.set(name, parseData(content, `Gist/${name}`));
      } catch (e) {
        console.error('[GIST]', e.message);
      }
    }
    this.lastSyncAt = new Date().toISOString();
    this.cache.forEach((value, name) => this.mirrorDirty.add(name));   // mỗi lần khởi động chép đủ 1 lượt sang B2
  }
  // Tìm kho: ưu tiên kho mới (v2); kho cũ (GIST_ID hoặc theo mô tả) chỉ dùng khi chưa có v2 hoặc còn được ghi sau v2 (lần chuyển kho dở dang)
  async locate(deadline) {
    const env = this.gistId, found = [];
    for (let page = 1; page <= 5; page++) {
      const list = await this.api('GET', `/gists?per_page=100&page=${page}`,undefined,deadline);
      if (!Array.isArray(list)) break;
      found.push(...list);
      if (list.length < 100) break;
    }
    const at = g => Date.parse(g.updated_at) || 0;
    const moved = found.filter(g => g.description === GIST_DESC_NEW).sort((a,b) => at(b) - at(a))[0];
    const old = found.find(g => env ? g.id === env : g.description === GIST_DESC);
    return (moved && (!old || at(moved) >= at(old)) ? moved.id : env || old?.id) || '';
  }
  async contents(gist,deadline) {
    const out = {};
    for (const [name, file] of Object.entries(gist.files || {})) {
      out[name] = file.truncated && file.raw_url
        ? await gistRequest(file.raw_url,{method:'GET',headers:{Authorization:`Bearer ${this.token}`}},deadline) : file.content;
    }
    return out;
  }
  // Chép toàn bộ sang Gist bí mật mới rồi dùng Gist đó. Hỏng ở bước nào thì vẫn dùng kho cũ, lần khởi động sau làm lại.
  // Không tự xoá kho cũ: anh Đức xoá tay trên gist.github.com sau khi kiểm tra.
  async moveToNewGist() {
    if (!this.oldGist) return false;
    while (this.dirty.size || this.flushing || this.patching.size) {
      if (this.blockedUntil > Date.now()) return false;
      await Promise.allSettled([...this.patching]);
      await this.flush();
      if (this.lastError) return false;
    }
    let ok = false;
    // Giữ chỗ như một lượt gửi: mọi lần lưu trong lúc chuyển đều chờ xong mới đẩy (vào kho đang dùng sau đó)
    this.flushing = this.copyGist().then(() => { ok = true; },error => console.error('[GIST] Chưa chuyển được sang kho mới:',error.message))
      .finally(() => { this.flushing = null; if (this.dirty.size) this.schedule(1500); });
    await this.flushing;
    return ok;
  }
  async copyGist() {
    const deadline = performance.now() + 4 * 60000;
    const old = await this.api('GET', `/gists/${this.gistId}`,undefined,deadline);
    const files = await this.contents(old,deadline), names = Object.keys(files);
    if (!names.length) throw new Error('kho cũ không có tệp nào');
    const created = await this.api('POST', '/gists', {
      description: GIST_DESC + ' (đang chép)', public: false,
      files: Object.fromEntries(names.map(name => [name,{ content: files[name] }]))
    },deadline,90000);
    try {
      const copy = await this.api('GET', `/gists/${created.id}`,undefined,deadline);
      const got = await this.contents(copy,deadline);
      const missing = names.filter(name => got[name] !== files[name]);
      if (missing.length) throw new Error(missing.length + ' tệp chép không khớp');
    } catch (error) {
      await this.api('DELETE', `/gists/${created.id}`).catch(() => {});   // bản chép dở do chính server vừa tạo
      throw error;
    }
    await this.api('PATCH', `/gists/${created.id}`, { description: GIST_DESC_NEW },deadline);
    // Kho cũ có thể vừa nhận bản mới hơn từ server cũ (lúc Render thay phiên bản): lấy theo kho, trừ tệp đang chờ gửi
    for (const name of names) if (!this.dirty.has(name)) {
      try { this.cache.set(name, parseData(files[name], `Gist/${name}`)); } catch (e) { console.error('[GIST]', e.message); }
    }
    this.gistId = created.id;
    this.oldGist = false;
    this.lastSyncAt = new Date().toISOString();
    console.log('[GIST] Đã chuyển ' + names.length + ' tệp sang kho mới.');
    this.cache.forEach((value,name) => this.mirrorDirty.add(name));
  }
  // GitHub khoá (hết hạn mức) / sập lúc server khởi động: mở từ bản chép trên B2 (ghi khi tắt server và mỗi 10 phút),
  // không đẩy lên Gist tới khi GitHub mở lại. Lỗi khác (mạng chập chờn) thì để connectStore thử lại.
  async openMirror(error) {
    if (!(error.rateLimited || error.upstreamStatus >= 500) || !this.objects.ready()) throw error;
    const at = await this.loadMirror().catch(() => { throw error; });
    if (!this.gistId) throw error;   // chưa biết kho nào để đẩy lại: chờ GitHub mở
    this.blockedUntil = error.resetAt || Date.now() + 5 * 60000;
    this.lastError = `Đang chạy từ bản dự phòng B2 (${at}) vì GitHub lỗi: ${error.message}`;
    console.error('[GIST]', this.lastError);
    if (this.dirty.size) this.schedule(this.blockedUntil - Date.now() + 2000);
  }
  // Bản chép Gist trên B2: dùng khi GitHub khoá đúng lúc server khởi động
  async mirror() {
    if (!this.objects.ready() || !this.mirrorDirty.size) return;
    const names = [...this.mirrorDirty];
    this.mirrorDirty.clear();
    try {
      for (const name of names) if (this.cache.has(name)) {
        await this.objects.put(GIST_MIRROR + name, Buffer.from(JSON.stringify(this.cache.get(name))), 'application/json', { timeout: 20000 });
      }
      await this.objects.put(GIST_MIRROR + '_index.json', Buffer.from(JSON.stringify({ at: new Date().toISOString(), gistId: this.gistId, files: [...this.cache.keys()], pending: [...this.dirty] })),
        'application/json', { timeout: 20000 });
    } catch (error) {
      names.forEach(name => this.mirrorDirty.add(name));
      console.error('[GIST] Chưa chép được bản dự phòng sang B2:', error.message);
    }
  }
  async loadMirror() {
    const index = JSON.parse((await this.objects.get(GIST_MIRROR + '_index.json', { timeout: 20000 })).buf.toString('utf8'));
    for (const name of index.files || []) {
      try { this.cache.set(name, parseData((await this.objects.get(GIST_MIRROR + name, { timeout: 20000 })).buf.toString('utf8'), `B2/${name}`)); }
      catch (error) { if (error.status !== 404) throw error; }
    }
    if (index.gistId) this.gistId = index.gistId;   // kho dùng gần nhất (có thể đã chuyển kho)
    // Phần lúc tắt máy chưa lên được Gist: đẩy lên khi GitHub mở lại (các tệp khác Gist đã có bản mới nhất)
    for (const name of index.pending || []) if (this.cache.has(name)) this.dirty.add(name);
    return index.at;
  }
  async get(key) {
    const name = fileNameForKey(key);
    if (this.cache.has(name)) return JSON.parse(JSON.stringify(this.cache.get(name)));
    return null;
  }
  async put(key, data) {
    const name = fileNameForKey(key);
    this.cache.set(name, JSON.parse(JSON.stringify(data)));
    this.dirty.add(name);
    this.mirrorDirty.add(name);
    try { await this.local.put(key, data); } catch (e) { /* bản dự phòng trên máy: bỏ qua lỗi */ }
    this.schedule(1500);
  }
  // Hồ sơ ký và bản phát hành chỉ báo thành công sau khi Gist nhận cả lần ghi.
  // GitHub đang khoá vì hết hạn mức: nhận lưu vào bộ nhớ + file dự phòng, tự đẩy lên Gist khi mở lại
  async queueUntilReset(writes) {
    for (const [key,data] of writes) await this.put(key,data);
    this.schedule(Math.max(1500,this.blockedUntil - Date.now() + 2000));
  }
  async putMaterials(writes) {
    // Giãn nhịp: tối đa 1 lần gọi GitHub mỗi MATERIAL_GAP_MS (gõ liên tục trước đây làm hết 5000 lượt/giờ)
    if (this.blockedUntil > Date.now()) return this.queueUntilReset(writes);
    const gap = this.lastPatchAt + MATERIAL_GAP_MS - Date.now();
    if (gap > 0) await new Promise(resolve => setTimeout(resolve, gap));
    while (this.flushing) await this.flushing;
    if (this.blockedUntil > Date.now()) return this.queueUntilReset(writes);
    const names = writes.map(([key]) => fileNameForKey(key));
    // Gửi kèm các tệp khác đang chờ (Lịch, thư viện…) trong cùng 1 lần gọi
    const pending = [...new Set([...this.dirty, ...names])].filter(name => this.dirty.delete(name));
    const files = Object.fromEntries(pending.filter(name => !names.includes(name))
      .map(name => [name, { content: JSON.stringify(this.cache.get(name), null, 2) }]));
    writes.forEach(([key,data]) => { files[fileNameForKey(key)] = { content: JSON.stringify(data, null, 2) }; });
    this.lastPatchAt = Date.now();
    const patch = this.api('PATCH', `/gists/${this.gistId}`, { files });
    this.patching.add(patch);
    try {
      await patch;
      this.blockedUntil = 0;
      this.lastSyncAt = new Date().toISOString();
    } catch (error) {
      for (const name of pending) this.dirty.add(name);
      if (error.rateLimited) {
        this.blockedUntil = error.resetAt;
        this.lastError = error.message;
        return this.queueUntilReset(writes);
      }
      if (pending.length) this.schedule(1500);
      throw Object.assign(new Error('Chưa lưu được Chốt mã lên GitHub Gist. Thử lại.'), { status: 503 });
    } finally { this.patching.delete(patch); }
    for (const [key,data] of writes) {
      this.cache.set(fileNameForKey(key), JSON.parse(JSON.stringify(data)));
      this.mirrorDirty.add(fileNameForKey(key));
      try { await this.local.put(key,data); } catch (error) { console.error('[Chốt mã] Lỗi ghi bản dự phòng:', error.code); }
    }
  }
  schedule(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.flush().catch(() => {}); }, ms);
  }
  async flush() {
    if (this.flushing) return this.flushing;
    if (this.dirty.size === 0) return;
    if (this.blockedUntil > Date.now()) return this.schedule(this.blockedUntil - Date.now() + 2000);
    const names = Array.from(this.dirty);
    this.dirty.clear();
    const files = {};
    names.forEach(n => { files[n] = { content: JSON.stringify(this.cache.get(n), null, 2) }; });
    let failed = false;
    this.lastPatchAt = Date.now();
    this.flushing = this.api('PATCH', `/gists/${this.gistId}`, { files })
      .then(() => { this.lastError = null; this.blockedUntil = 0; this.lastSyncAt = new Date().toISOString(); })
      .catch(err => {
        failed = true;
        this.lastError = err.message;
        console.error('[GIST] Lỗi đẩy dữ liệu, sẽ thử lại:', err.message);
        names.forEach(n => this.dirty.add(n));
        if (err.rateLimited) this.blockedUntil = err.resetAt;
        this.schedule(err.rateLimited ? err.resetAt - Date.now() + 2000 : 10000);
      })
      .finally(() => {
        this.flushing = null;
        // Thay đổi đến trong lúc đang gửi: lượt hẹn giờ khi đó đã bị bỏ qua, phải hẹn lại để không bị kẹt.
        if (!failed && this.dirty.size) this.schedule(1500);
      });
    return this.flushing;
  }
  info() {
    // /api/health mở công khai: ai có mã Gist là đọc được toàn bộ dữ liệu, nên không bao giờ trả mã ra ngoài
    return { storage: 'gist', movedGist: !this.oldGist, pending: this.dirty.size, lastSyncAt: this.lastSyncAt, github: githubUsage,
      lastError: this.lastError && String(this.lastError).replaceAll(this.gistId || '\0', '…'),
      ...(this.blockedUntil > Date.now() ? { githubBlockedUntil: new Date(this.blockedUntil).toISOString() } : {}) };
  }
}

let store = null;
let storeRetry;
let initializingStore;
async function initStore() {
  if (initializingStore) return initializingStore;
  initializingStore = (async () => {
    const fileStore = new FileStore(DATA_DIR);
    if (GITHUB_TOKEN) {
      const gist = new GistStore(GITHUB_TOKEN,GIST_ID_ENV,fileStore);
      await gist.init();
      store = gist;
    } else {
      await fileStore.init();
      store = fileStore;
    }
    return store;
  })();
  try { return await initializingStore; }
  finally { initializingStore = null; }
}

function connectStore() {
  initStore().then(ready => {
    console.log('[STORE] Sẵn sàng:',ready.kind);
    if (ready.mirror) {
      ready.mirror();
      setInterval(() => ready.mirror(), 10 * 60000).unref();
      const usage = () => ready.checkUsage().catch(error => console.error('[GIST] Chưa đọc được hạn mức:',error.message));
      setInterval(usage, 2 * 60000).unref();
      usage();
      // Chờ 3 phút cho server phiên bản trước (Render) tắt hẳn rồi mới chuyển kho
      if (ready.oldGist) setTimeout(() => ready.moveToNewGist().catch(error => console.error('[GIST]',error.message)), 3 * 60000).unref();
    }
    if (AUTH_MODE === 'google') {
      const copy = () => backupAll(ready,isPrivateOwner).catch(error => console.error('[KTD]',error.message));
      setInterval(copy,15*60000).unref();
      copy();
      tele.start().catch(error => console.error('[KTD]',error.message));
      setInterval(() => tele.tick(ready).catch(error => console.error('[KTD]',error.message)),60000).unref();
    }
    if (AUTH_MODE === 'google' && backups.available) {
      const tick = () => backups.tick(ready).catch(() => console.error('[DRIVE] Không chạy được lịch sao lưu.'));
      setInterval(tick,15*60000).unref();
      tick();
    }
  }).catch(error => {
    console.error('[STORE] Khởi tạo thất bại. Thử lại sau 10 giây:',error);
    clearTimeout(storeRetry);
    storeRetry = setTimeout(connectStore,10000);
    storeRetry.unref();
  });
}

// -------------------------------------------------------------------------
// ĐĂNG NHẬP
// -------------------------------------------------------------------------
function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function signSession(payload) {
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  return `${body}.${sig}`;
}
function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = b64url(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const p = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8'));
    if (!p.email || !p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) {
    return null;
  }
}

// Xác thực ID token của Google qua endpoint chính thức tokeninfo
async function verifyGoogleCredential(credential) {
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,{signal:AbortSignal.timeout(15000)});
  if (!res.ok) throw Object.assign(new Error('Token Google không hợp lệ'), { status: 401 });
  const info = await res.json();
  if (info.aud !== GOOGLE_CLIENT_ID) throw Object.assign(new Error('Token không dành cho ứng dụng này'), { status: 401 });
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(info.iss)) throw Object.assign(new Error('Nguồn token không hợp lệ'), { status: 401 });
  if (String(info.email_verified) !== 'true') throw Object.assign(new Error('Email Google chưa xác minh'), { status: 401 });
  if (Number(info.exp) * 1000 < Date.now()) throw Object.assign(new Error('Token đã hết hạn'), { status: 401 });
  const email = String(info.email || '').toLowerCase();
  await access.load(store);
  if (!access.allowed(email)) {
    throw Object.assign(new Error(`Email ${email} đã hết hạn dùng thử, nhờ quản trị cấp quyền ở Trang chủ → Phân quyền`), { status: 403 });
  }
  return { email, name: info.name || email, picture: info.picture || '' };
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Mail đã có dữ liệu lịch trên server (đăng nhập từ trước khi có Phân quyền): lấy từ tên tệp user-<mail>.json
async function pastUsers() {
  const names = store.cache ? [...store.cache.keys()] : (fs.existsSync(store.dir || '') ? fs.readdirSync(store.dir) : []);
  const out = [];
  for (const name of names) {
    const m = /^user-(.+_at_.+)\.json$/.exec(name), mail = m && m[1].replace('_at_','@');
    if (!mail || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(mail)) continue;
    const data = await store.get(mail).catch(() => null);   // bỏ khoá phụ kiểu cfg-<mail>: chỉ lấy tệp lịch chính
    if (Array.isArray(data?.tasks)) out.push(mail);
  }
  return out;
}

// Trả về khoá dữ liệu của người đang gọi API, hoặc null nếu chưa đăng nhập
function resolveDataKey(req) {
  if (AUTH_MODE === 'google') {
    const auth = req.headers.authorization || '';
    const rawToken = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const sess = verifySession(rawToken);
    if (!sess || !access.allowed(sess.email)) return null;   // hết hạn / bị gỡ quyền thì phiên cũ cũng hết hiệu lực
    if (store && !access.known(sess.email)) access.touch(store, sess.email, sess.name).catch(() => {});   // phiên có từ trước khi có Phân quyền: ghi vào danh sách
    return sess.email;
  }
  if (AUTH_MODE === 'password') {
    return safeEqual(req.headers['x-app-key'] || '', APP_PASSWORD) ? SHARED_KEY : null;
  }
  return SHARED_KEY;
}

// Chủ mục KTD (cá nhân): bắt buộc đăng nhập Google; chạy bằng mật khẩu chung / không đăng nhập thì không biết là ai nên đóng
const ownsPrivate = dataKey => AUTH_MODE === 'google' && isPrivateOwner(dataKey);

// -------------------------------------------------------------------------
// HTTP HELPERS
// -------------------------------------------------------------------------
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Dữ liệu gửi lên quá lớn (> 10MB)'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const txt = Buffer.concat(chunks).toString('utf-8');
        resolve(txt ? JSON.parse(txt) : {});
      } catch (e) {
        reject(Object.assign(new Error('JSON không hợp lệ'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const MAX_UPLOAD_BYTES = 60 * 1024 * 1024; // 60MB cho upload tệp nhị phân HSKT

function readRawBody(req, limit = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    const lenHeader = parseInt(req.headers['content-length'] || '0', 10);
    if (lenHeader > limit) {
      req.resume();
      reject(Object.assign(new Error(`Tệp vượt quá giới hạn ${Math.round(limit / (1024 * 1024))}MB`), { status: 413 }));
      return;
    }
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) {
        req.resume();
        reject(Object.assign(new Error(`Tệp vượt quá giới hạn ${Math.round(limit / (1024 * 1024))}MB`), { status: 413 }));
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

// Tự đánh ?v= theo nội dung file JS/CSS khi trả trang HTML: sửa file là trình duyệt tải bản mới, không phải tăng số tay
// (số ?v= viết tay trong .html bị thay thế). Băm theo thời điểm sửa file nên chỉ đọc lại khi file đổi.
const assetHashes = new Map();
function assetVersion(rel) {
  const file = path.join(ROOT_DIR, rel);
  try {
    const mtime = fs.statSync(file).mtimeMs, hit = assetHashes.get(rel);
    if (hit?.mtime === mtime) return hit.hash;
    const hash = crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
    assetHashes.set(rel, { mtime, hash });
    return hash;
  } catch { return null; }
}
function versionAssets(htmlText) {
  // trang nội bộ: nạp sổ trang ngay trước shell.js (menu, quyền đọc từ pages.js) – trang mới không phải thêm tay
  // + bộ icon nét, để menu và nút mọi trang cùng 1 kiểu biểu tượng
  for (const src of ['pages.js', 'vendor/lucide-gd.js']) {
    if (!new RegExp('src=["\']/?' + src.replace('.', '\\.')).test(htmlText)) htmlText = htmlText.replace(/<script[^>]*src=["']\/?shell\.js/, m => `<script src="/${src}"></script>` + m);
  }
  return htmlText.replace(/((?:src|href)=["'])(\/?)([\w./-]+\.(?:js|css))(?:\?v=[^"']*)?(["'])/g, (all, open, slash, rel, close) => {
    const hash = STATIC_FILES.has(rel) && assetVersion(rel);
    return hash ? `${open}${slash}${rel}?v=${hash}${close}` : all;
  });
}

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg']);
const compressedCache = new Map();
function serveStatic(req, res, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath.split('?')[0]); } catch { rel = '/_invalid'; }   // URL hỏng -> 404, không làm sập server
  if (rel === '/' || rel === '') rel = '/index.html';
  { const f = PAGES.fileFor(rel); if (f) rel = '/' + f; }   // route theo sổ trang pages.js
  if (rel === '/favicon.ico') rel = '/gdhome-icon.png';
  const filePath = path.normalize(path.join(ROOT_DIR, rel));
  const relFromRoot = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
  const ext = path.extname(filePath).toLowerCase();
  const parts = relFromRoot.split(path.sep);
  const blocked =
    relFromRoot.startsWith('..') ||
    path.isAbsolute(relFromRoot) ||
    parts.some(p => p.startsWith('.') || p.startsWith('_') || p === 'node_modules' || p === 'backups' || p === 'tests') ||
    !STATIC_FILES.has(relFromRoot) ||
    !STATIC_MIME[ext];
  if (blocked) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    if (ext === '.html') buf = Buffer.from(versionAssets(buf.toString('utf8')));
    const noStore = rel === '/duyet.html' || rel === '/khao-sat.html' || urlPath.startsWith('/bang-trang/xem/');
    // ?v= khớp băm nội dung hiện tại -> an toàn cache dài hạn (file đổi thì ?v= đổi theo)
    const queryV = new URLSearchParams(urlPath.split('#')[0].split('?')[1] || '').get('v');
    const immutable = (ext === '.js' || ext === '.css') && queryV && queryV === assetVersion(relFromRoot);
    const headers = {
      'Content-Type': STATIC_MIME[ext],
      'Cache-Control': noStore ? 'no-store' : rel.startsWith('/noi-that/') ? 'public, max-age=604800' : immutable ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=60',
      'Referrer-Policy': 'no-referrer'
    };
    if (COMPRESSIBLE.has(ext) && buf.length > 1024 && !noStore) {
      headers.Vary = 'Accept-Encoding';
      const accept = String(req.headers['accept-encoding'] || '');
      const enc = /(^|[\s,])br(?![\w-])/.test(accept) ? 'br' : /(^|[\s,])gzip(?![\w-])/.test(accept) ? 'gzip' : '';
      if (enc) {
        const key = enc + ':' + rel + ':' + buf.length + ':' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 12);
        let packed = compressedCache.get(key);
        if (!packed) {
          packed = enc === 'br'
            ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
            : zlib.gzipSync(buf, { level: 6 });
          if (compressedCache.size > 200) compressedCache.clear();
          compressedCache.set(key, packed);
        }
        headers['Content-Encoding'] = enc;
        buf = packed;
      }
    }
    res.writeHead(200, headers);
    res.end(buf);
  });
}

// -------------------------------------------------------------------------
// API
// -------------------------------------------------------------------------
async function handleApi(req, res, urlPath) {
  if (urlPath === '/api/health') {
    sendJson(res,200,{
      ok:!!store,ready:!!store,auth:AUTH_MODE,objectStorage:getStorageKind(),...(store ? store.info() : {}),
      features:integrations.features(),uptime:process.uptime(),memoryUsage:process.memoryUsage(),eventLoopLagMax
    });
    return;
  }

  // Cấu hình cho giao diện (không cần đăng nhập)
  if (urlPath === '/api/config' && req.method === 'GET') {
    sendJson(res, 200, {
      authMode: AUTH_MODE,
      googleClientId: GOOGLE_CLIENT_ID || null,
      storage: store ? store.kind : 'file',
      objectStorage: getStorageKind(),
      features: {...integrations.features(),driveBackup:AUTH_MODE === 'google' && backups.available,msTodo:todos.available}
    });
    return;
  }

  // Đăng nhập Google: nhận ID token -> trả phiên đăng nhập của ứng dụng (30 ngày)
  if (urlPath === '/api/auth/google' && req.method === 'POST') {
    if (AUTH_MODE !== 'google') {
      sendJson(res, 400, { success: false, message: 'Chưa bật đăng nhập Google trên server (thiếu GOOGLE_CLIENT_ID)' });
      return;
    }
    const body = await readJsonBody(req);
    const user = await verifyGoogleCredential(String(body.credential || ''));
    await access.touch(store, user.email, user.name);
    const token = signSession({ email: user.email, name: user.name, picture: user.picture, exp: Date.now() + SESSION_DAYS * 86400000 });
    const existing = await store.get(user.email);
    let legacyAvailable = false;
    if (!existing) {
      const legacy = await store.get(SHARED_KEY).catch(() => null);
      legacyAvailable = !!(legacy && Array.isArray(legacy.tasks) && legacy.tasks.length > 0);
    }
    sendJson(res, 200, { success: true, token, user, isNewUser: !existing, legacyAvailable });
    return;
  }

  if (urlPath.startsWith('/api/review/')) {
    return handlePublicReview(req,urlPath,{ res,store,MaterialStore,readJsonBody,sendJson,dataDir:DATA_DIR,secret:SESSION_SECRET });
  }

  if (urlPath.startsWith('/api/survey/')) return handleSurveyPublic(req,res,urlPath,{ store,readJsonBody,sendJson });
  if (urlPath.startsWith('/api/board-share/')) return handleBoardPublic(req,res,urlPath,{ store,dataDir:DATA_DIR,sendJson });
  if (urlPath === '/api/survey-images') return handleSurveyImages(req,res,{ store,dataKey:resolveDataKey(req),admins:ADMIN_EMAILS,readJsonBody,sendJson });
  // Trang chủ: xem ảnh bìa không cần đăng nhập, chỉ admin được đổi
  if (urlPath === '/api/home') { const dataKey = resolveDataKey(req); return handleHome(req,res,{ store,dataKey,admins:ADMIN_EMAILS,readJsonBody,sendJson,rd:AUTH_MODE !== 'google' || isRdOwner(dataKey),privateOwner:ownsPrivate(dataKey) }); }

  if (urlPath === '/api/drive-backup/callback' && req.method === 'GET') {
    let linked = false;
    try {
      if (AUTH_MODE === 'google') linked = await backups.callback(store,new URL(req.url,'http://localhost').searchParams);
    } catch { console.error('[DRIVE] Không hoàn tất được liên kết OAuth.'); }
    res.writeHead(303,{Location:'/tools?drive-backup=' + (linked ? 'linked' : 'error'),
      'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    return res.end();
  }

  if (urlPath === '/api/telegram/webhook' && req.method === 'POST') {
    let ok = true;
    try { ok = await tele.webhook(store,req.headers['x-telegram-bot-api-secret-token'],() => readJsonBody(req)); }
    catch (error) { console.error('[KTD] Telegram:',error.message); }   // vẫn trả 200 để Telegram không gửi lại mãi
    return sendJson(res,ok ? 200 : 404,{ok});
  }

  // Widget lịch cá nhân trên iPhone: không có phiên đăng nhập, nhận bằng khoá riêng
  if (urlPath === '/api/lich-widget' && req.method === 'GET') {
    const seen = await widget.read(store,req.headers.authorization);
    return sendJson(res,seen ? 200 : 401,seen || { success:false,message:'Khoá widget không đúng hoặc đã ngắt.' });
  }

  if (urlPath === '/api/google-calendar/callback' && req.method === 'GET') {
    let result = 'error';
    try { result = await gcal.callback(store,new URL(req.url,'http://localhost').searchParams); }
    catch { console.error('[KTD] Không hoàn tất được liên kết Google Lịch.'); }
    res.writeHead(303,{Location:'/ktd/lich?google=' + result,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    return res.end();
  }

  if (urlPath === '/api/todos/ms/callback' && req.method === 'GET') {
    let linked = false;
    try { linked = await todos.callback(store,new URL(req.url,'http://localhost').searchParams); }
    catch { console.error('[MS TODO] Không hoàn tất được liên kết OAuth.'); }
    res.writeHead(303,{Location:'/?ms-todo=' + (linked ? 'linked' : 'error'),
      'Cache-Control':'no-store','Referrer-Policy':'no-referrer'});
    return res.end();
  }

  const dataKey = resolveDataKey(req);
  // Khách chưa đăng nhập: chỉ được biết mục nào hiện cho khách (ẩn menu / ô trang chủ)
  if (!dataKey && AUTH_MODE === 'google' && urlPath === '/api/access' && req.method === 'GET') return sendJson(res, 200, await access.guestView(store));
  if (!dataKey) {
    sendJson(res, 401, { success: false, message: AUTH_MODE === 'google' ? 'Cần đăng nhập Google' : 'Cần mật khẩu', authMode: AUTH_MODE });
    return;
  }
  // Mục KTD (cá nhân): người khác (kể cả quản trị khác) nhận đúng câu trả lời như API không tồn tại
  if (ownsPrivate(dataKey) && (urlPath === '/api/ca-nhan' || urlPath.startsWith('/api/ca-nhan/'))) return handlePrivate(req,res,urlPath,{ store,dataKey,readJsonBody,sendJson,gcal,tele,widget });
  if (urlPath === '/api/access') return access.handle(req,res,{ store,email:AUTH_MODE === 'google' ? dataKey : '',readJsonBody,sendJson,pastUsers });
  if (AUTH_MODE === 'google' && access.blockedApi(dataKey,urlPath)) return sendJson(res,403,{ success:false,message:'Tài khoản chưa được cấp quyền dùng mục này.' });
  if (urlPath === '/api/drive-backup' && req.method === 'GET') {
    return sendJson(res,200,await backups.status(store,dataKey));
  }
  if (urlPath.startsWith('/api/drive-backup/')) {
    if (AUTH_MODE !== 'google') return sendJson(res,403,{message:'Đăng nhập Google để dùng sao lưu Drive.'});
    if (req.method === 'POST' && urlPath === '/api/drive-backup/connect') {
      return sendJson(res,200,{url:backups.connect(dataKey)});
    }
    if (req.method === 'POST' && urlPath === '/api/drive-backup/run') {
      await backups.runNow(store,dataKey);
      return sendJson(res,202,await backups.status(store,dataKey));
    }
    try {
      if (req.method === 'GET' && urlPath === '/api/drive-backup/list') {
        return sendJson(res,200,{files:await backups.list(store,dataKey)});
      }
      if (req.method === 'POST' && urlPath === '/api/drive-backup/restore') {
        const body = await readJsonBody(req);
        return sendJson(res,200,{success:true,...await backups.restore(store,dataKey,body?.fileId)});
      }
    } catch (error) {
      if (!error.status) console.error('[DRIVE] Khôi phục/đọc danh sách lỗi:',error.message);
      return sendJson(res,error.status || 500,{message:error.status ? error.message : 'Khôi phục chưa xong: '+error.message});
    }
    if (req.method === 'POST' && urlPath === '/api/drive-backup/unlink') {
      const notice = await backups.unlink(store,dataKey);
      return sendJson(res,200,{...await backups.status(store,dataKey),notice});
    }
  }

  if (urlPath === '/api/projects') {
    const legacy = await store.get(new MaterialStore(store,dataKey).key) || {};
    if (req.method === 'GET') {
      const schedule = await store.get(dataKey) || defaultData();
      return sendJson(res,200,{projects:projectList(schedule,legacy),version:schedule._version || 0});
    }
    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || typeof body.profile !== 'object' || !body.profile) {
        return sendJson(res,400,{message:'Thiếu hồ sơ dự án.'});
      }
      return sendJson(res,200,await writeProjectProfile(store,dataKey,body,defaultData,legacy));
    }
  }

  if (urlPath === '/api/project-hub' || urlPath.startsWith('/api/project-hub/')) {
    return handleProjectHub(req, urlPath, { res, store, dataKey, readJsonBody, readRawBody, sendJson, dataDir: DATA_DIR, secret: SESSION_SECRET, defaultSchedule: defaultData });
  }
  if (urlPath === '/api/library' || urlPath.startsWith('/api/library/')) {
    return handleLibrary(req, urlPath, { res, store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath === '/api/compare' || urlPath.startsWith('/api/compare/')) {
    return handleCompare(req, res, urlPath, { store, dataKey, readJsonBody, sendJson,
      makeBoard: (idea, categories, onStep, fill) => integrations.compareBoard(store, dataKey, idea, categories, onStep, fill) });
  }
  if (urlPath === '/api/reply-templates') {
    return handleReplyTemplates(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath === '/api/surveys' || urlPath.startsWith('/api/surveys/')) {
    return handleSurveyAdmin(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath.startsWith('/api/boards/')) {
    return handleBoards(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath.startsWith('/api/cabinet-plans/')) return handleCabinetPlans(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  if (urlPath.startsWith('/api/layouts/')) return handleCabinetPlans(req, res, urlPath, { store, dataKey, readJsonBody, sendJson, set: 'layouts' });
  if (urlPath === '/api/tool-nho' || urlPath === '/api/tool-nho/anh') return handleToolNho(req, res, urlPath, { store, dataKey, readJsonBody, readRawBody, sendJson, dataDir: DATA_DIR });
  if (urlPath === '/api/staff') {
    return handleStaff(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath === '/api/site-plans' || urlPath.startsWith('/api/site-plans/')) {
    return handleSitePlans(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath === '/api/todos' || urlPath.startsWith('/api/todos/')) {
    return todos.handle(req, res, urlPath, { store, dataKey, readJsonBody, sendJson });
  }
  if (urlPath === '/api/work' || urlPath.startsWith('/api/work/')) {
    return handleWorkApi(req, res, urlPath, { sendJson, readJsonBody, dataKey, store, defaultSchedule: defaultData });
  }
  if (urlPath === '/api/materials' || urlPath.startsWith('/api/materials/')) {
    return handleMaterials(req, urlPath, { res, store, dataKey, readJsonBody, readRawBody, sendJson, dataDir: DATA_DIR, secret: SESSION_SECRET, defaultSchedule: defaultData });
  }

  // Người mới đăng nhập: chép dữ liệu chung cũ (data.json) vào tài khoản của mình
  if (urlPath === '/api/import-legacy' && req.method === 'POST') {
    if (dataKey === SHARED_KEY) {
      sendJson(res, 400, { success: false, message: 'Không cần nhập khi chưa bật đăng nhập' });
      return;
    }
    const legacy = await store.get(SHARED_KEY);
    if (!legacy) {
      sendJson(res, 404, { success: false, message: 'Không có dữ liệu chung cũ' });
      return;
    }
    const current = await store.get(dataKey);
    const copy = Object.assign({}, legacy, { _version: (current && current._version ? current._version : 0) + 1, _updatedAt: new Date().toISOString() });
    await store.put(dataKey, copy);
    sendJson(res, 200, { success: true, version: copy._version });
    return;
  }

  // Notion + AI (chỉ cho người đã đăng nhập)
  if (urlPath.startsWith('/api/notion/') || urlPath.startsWith('/api/ai/') || urlPath.startsWith('/api/integrations/') || urlPath.startsWith('/api/google/') || urlPath.startsWith('/api/catalogue/')) {
    if (await integrations.handleIntegrations(req, res, urlPath, { sendJson, readJsonBody, dataKey, store, dataDir:DATA_DIR })) return;
  }

  if (urlPath === '/api/schedule' && req.method === 'GET') {
    const data = (await store.get(dataKey)) || defaultData();
    const legacy = await store.get(new MaterialStore(store,dataKey).key) || {};
    const profiles = new Map(projectList(data,legacy).map(project => [project.id,project.profile]));
    const projectOwners = (data.projectOwners || []).map(owner => ({...owner,profile:profiles.get(owner.id)}));
    sendJson(res, 200, { success: true, data:{...data,projectOwners}, version: data._version || 0, storage: store.kind });
    return;
  }

  if (urlPath === '/api/schedule' && req.method === 'POST') {
    const body = await readJsonBody(req);
    return withScheduleWrite(dataKey,async () => {
      const current = await store.get(dataKey) || defaultData();
      const currentVersion = current._version || 0;
      if (typeof body._baseVersion === 'number' && body._baseVersion !== currentVersion && !body._force) {
        return sendJson(res,409,{success:false,message:'Dữ liệu trên server đã được cập nhật từ máy khác',data:current,version:currentVersion});
      }
      if (!Array.isArray(body.tasks)) return sendJson(res,400,{success:false,message:'Thiếu danh sách công việc (tasks)'});
      const updated = {...current};
      delete updated._baseVersion;
      delete updated._force;
      ALLOWED_KEYS.forEach(key => { if (body[key] !== undefined) updated[key] = body[key]; });
      if (Array.isArray(body.projectOwners)) {
        const existing = new Map((current.projectOwners || []).map(owner => [owner.id,owner.profile]));
        updated.projectOwners = body.projectOwners.map(owner => {
          const {profile,...fields} = owner;
          return existing.get(owner.id) ? {...fields,profile:existing.get(owner.id)} : fields;
        });
      }
      updated._version = currentVersion+1;
      updated._updatedAt = new Date().toISOString();
      await store.put(dataKey,updated);
      return sendJson(res,200,{success:true,message:'Đã lưu tiến độ thành công!',version:updated._version,storage:store.kind});
    });
  }

  sendJson(res, 404, { success: false, message: 'API không tồn tại' });
}

const activeRequests = new Map();
let eventLoopLagMax = 0;
let nextLoopCheck = performance.now()+1000;
const loopMonitor = setInterval(() => {
  const now = performance.now();
  const lag = Math.max(0,Math.round(now-nextLoopCheck));
  nextLoopCheck = now+1000;
  eventLoopLagMax = Math.max(eventLoopLagMax,lag);
  if (lag > 2000) {
    console.error('[EVENT LOOP LAG]',{ms:lag,active:[...activeRequests.values()].map(request => ({
      method:request.method,url:request.url,ms:Math.round(now-request.start)
    }))});
  }
  for (const request of activeRequests.values()) {
    const ms = Math.round(now-request.start);
    if (ms < 3000 || request.reportedSlow) continue;
    request.reportedSlow = true;
    console.error('[REQUEST STILL RUNNING]',{method:request.method,url:request.url,ms});
  }
},1000);
loopMonitor.unref();

function safeRequestUrl(url) {
  return url.replace(/^(\/api\/review\/|\/duyet\/|\/api\/survey\/|\/khao-sat\/|\/api\/board-share\/|\/bang-trang\/xem\/)[^/]+/,'$1[ẩn]');
}

const server = http.createServer(async (req,res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const request = {method:req.method,url:safeRequestUrl(urlPath),start:performance.now()};
  activeRequests.set(res,request);
  function finish() {
    if (!activeRequests.delete(res)) return;
    const ms = Math.round(performance.now()-request.start);
    if (ms >= 3000 || res.statusCode >= 400 || !res.writableFinished) {
      const details = {method:request.method,url:request.url,ms,status:res.statusCode,closed:!res.writableFinished};
      if (res.statusCode >= 400 || !res.writableFinished) console.error('[REQUEST ERROR]',details);
      else console.warn('[REQUEST SLOW]',details);
    }
  }
  res.once('finish',finish);
  res.once('close',finish);
  try {
    if (urlPath.startsWith('/api/')) {
      if (!store && !['/api/health','/api/config'].includes(urlPath)) {
        return sendJson(res,503,{success:false,message:'Đang kết nối máy chủ…'});
      }
      if (store) await access.load(store);
      await handleApi(req,res,urlPath);
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(req,res,req.url || '/');
    } else {
      res.writeHead(405);
      res.end();
    }
  } catch (error) {
    console.error('[REQUEST EXCEPTION]',request.method,request.url,error);
    if (res.headersSent) res.destroy();
    else sendJson(res,error.status || 500,{success:false,message:error.message || 'Lỗi server'});
  }
});

// Render / Windows tắt server -> đẩy nốt dữ liệu chưa lên Gist
async function gracefulExit() {
  const deadline = Date.now() + 8000;
  try {
    // Gửi hết cả những thay đổi đến trong lúc đang gửi dở.
    while (store && Date.now() < deadline) {
      await Promise.race([store.flush(), new Promise(r => setTimeout(r, Math.max(0, deadline - Date.now())))]);
      if (!store.dirty?.size || store.lastError) break;
    }
  } catch (e) { /* bỏ qua */ }
  // Chép bản mới nhất sang B2 (kể cả phần chưa lên được Gist vì GitHub khoá) để lần khởi động sau không mất
  try { if (store?.mirror) await Promise.race([store.mirror(), new Promise(r => setTimeout(r, Math.max(3000, deadline + 10000 - Date.now())))]); }
  catch (e) { /* bỏ qua */ }
  process.exit(0);
}
// Node mặc định đóng kết nối rảnh sau 5 giây: yêu cầu tới đúng lúc đó bị rớt
server.keepAliveTimeout=120000; server.headersTimeout=125000;
process.on('SIGTERM', gracefulExit);
process.on('SIGINT', gracefulExit);

if (require.main === module) {
  process.on('uncaughtException',error => {
    console.error('[UNCAUGHT EXCEPTION]',error);
    process.exit(1);
  });
  process.on('unhandledRejection',reason => console.error('[UNHANDLED REJECTION]',reason));
  server.listen(PORT,'0.0.0.0',() => {
    console.log('GD HOME Tools đang nghe tại cổng',PORT);
    connectStore();
    // Render gói miễn phí cho web ngủ sau 15 phút không ai gọi vào. Lịch 5 phút của GitHub (keep-awake.yml) giờ chỉ chạy vài lần/ngày,
    // nên web tự gọi địa chỉ công khai của mình; GitHub chỉ còn là dự phòng khi web đã lỡ ngủ. 1 web thức cả tháng = 744/750 giờ miễn phí.
    const home=process.env.RENDER_EXTERNAL_URL;
    if(home) setInterval(() => fetch(new URL('/api/health',home),{signal:AbortSignal.timeout(30000)})
      .then(res => { if(!res.ok) console.error('[GIU THUC] HTTP',res.status); return res.arrayBuffer(); })
      .catch(error => console.error('[GIU THUC]',error.message)),5*60000).unref();
  });
}

module.exports = { server, GistStore, initStore, signSession, verifySession, fileNameForKey, versionAssets, getStore: () => store };
