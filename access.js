// Phân quyền (admin quản lý ở Trang chủ): ai đã đăng nhập, ai được dùng tiếp, mỗi mail dùng được mục nào.
// 'access-v1' = {owner, users:[{email, staff, tools}], guestTools:[], seen:{email:{name, firstAt, lastAt}}}. guestTools = mục khách chưa đăng nhập được thấy (mặc định không mục nào). Dữ liệu mỗi người vẫn riêng (dataKey = email).
// Mail đã gán vào 1 nhân viên (staff) = được cấp quyền lâu dài; chưa gán = dùng thử TRIAL_DAYS ngày tính từ lần đăng nhập đầu.
const KEY = 'access-v1';
const HOME_KEY = 'home-v1';
const TRIAL_DAYS = 7;
const TOOLS = ['/thong-ke', '/mau-tra-loi', '/', '/chot-ma', '/du-an', '/giao-viec', '/so-sanh', '/du-lieu', '/ve-hien-trang', '/bang-trang', '/nhan-su', '/tool-nho'];
// API riêng của từng mục: không có quyền mục đó thì server chặn luôn, không chỉ ẩn nút
const API_TOOL = [['/api/library', '/du-lieu'], ['/api/staff', '/nhan-su'], ['/api/boards', '/bang-trang'], ['/api/site-plans', '/ve-hien-trang'],
  ['/api/reply-templates', '/mau-tra-loi'], ['/api/surveys', '/mau-tra-loi'], ['/api/compare', '/so-sanh'], ['/api/work', '/giao-viec'], ['/api/tool-nho', '/tool-nho'], ['/api/cabinet-plans', '/tool-nho']];   // bản vẽ tủ tách từ Tool nhỏ: dùng chung quyền Tool nhỏ
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
const DAY = 864e5;
// Nick quản trị mặc định (anh Đức yêu cầu 01/12/2026), lưu dạng SHA-256 vì repo công khai
const BUILTIN_ADMINS = ['6cdfa2bc3d61f2edb905c428173a632737f94b401c50fa54525815ae8e5866c7'];
const sha = email => require('node:crypto').createHash('sha256').update(String(email)).digest('hex');

let doc = null, homeOwner = '';
const touching = new Set();

function createAccess({envAllowed = [], envAdmins = [], now = () => Date.now()} = {}) {
  const admins = () => envAdmins.length ? envAdmins : [homeOwner || doc?.owner].filter(Boolean);
  const isAdmin = email => !!email && (BUILTIN_ADMINS.includes(sha(email)) || admins().includes(email));
  const userOf = email => doc?.users?.find(u => u.email === email);
  const trialLeft = email => { const s = doc?.seen?.[email]; return s ? s.firstAt + TRIAL_DAYS * DAY - now() : TRIAL_DAYS * DAY; };
  return {
    async load(store, force = false) {
      if (doc && !force) return;
      doc = (await store.get(KEY).catch(() => null)) || {users: []};
      doc.users ||= []; doc.seen ||= {};
      for (const u of doc.users) if (u.staff == null) { u.staff = u.name || ''; delete u.name; }   // bản đầu lưu "name": coi là đã gán nhân viên
      homeOwner = (await store.get(HOME_KEY).catch(() => null))?.owner || '';
    },
    isAdmin,
    allowed(email) {
      if (!email) return false;
      if (isAdmin(email) || envAllowed.includes(email) || userOf(email)?.staff) return true;
      return trialLeft(email) > 0;
    },
    // null = dùng mọi mục; chưa có dòng quyền riêng: mọi mục trừ Nhân viên
    toolsFor(email) {
      if (!email || isAdmin(email)) return null;   // không đăng nhập Google (1 tài khoản chung): không giới hạn
      return userOf(email)?.tools || TOOLS.filter(t => t !== '/nhan-su');
    },
    blockedApi(email, urlPath) {
      const tools = this.toolsFor(email);
      if (!tools) return false;
      const hit = API_TOOL.find(([prefix]) => urlPath === prefix || urlPath.startsWith(prefix + '/'));
      return !!hit && !tools.includes(hit[1]);
    },
    known: email => !!doc?.seen?.[email],
    // Khách chưa đăng nhập: chỉ thấy mục quản trị đã tick ở dòng "Khách" (menu + trang chủ)
    async guestView(store) {
      await this.load(store);
      return {isAdmin: false, guest: true, tools: (doc.guestTools || []).filter(t => TOOLS.includes(t)), allTools: TOOLS};
    },
    // Ghi lần đăng nhập (đầu tiên = mốc dùng thử). Lần cuối chỉ ghi lại khi cách >1 giờ để đỡ ghi Gist.
    async touch(store, email, name = '') {
      if (!email || touching.has(email)) return;
      touching.add(email);
      try {
        await this.load(store);
        const s = doc.seen[email], t = now();
        if (s && t - s.lastAt < 3600e3 && (!name || s.name === name)) return;
        doc.seen[email] = {name: String(name || s?.name || '').slice(0, 80), firstAt: s?.firstAt || t, lastAt: t};
        await store.put(KEY, doc);
      } finally { touching.delete(email); }
    },
    async handle(req, res, {store, email, readJsonBody, sendJson, pastUsers = async () => []}) {
      await this.load(store);
      const admin = isAdmin(email) || (!admins().length && !!email);   // chưa có admin: người lưu đầu tiên giữ quyền
      const view = async () => {
        if (!admin) return {isAdmin: false, tools: this.toolsFor(email), allTools: TOOLS, trialDays: TRIAL_DAYS};
        // mail đã có dữ liệu trên server từ trước khi có Phân quyền: hiện luôn (chưa có mốc dùng thử)
        const seen = {...doc.seen};
        for (const mail of await pastUsers().catch(() => [])) seen[mail] ||= {name: '', firstAt: null, lastAt: null};
        return {isAdmin: true, tools: null, allTools: TOOLS, trialDays: TRIAL_DAYS, users: doc.users, guestTools: doc.guestTools || [], seen, admins: Object.keys(seen).filter(isAdmin)};
      };
      if (req.method === 'GET') return sendJson(res, 200, await view());
      if (req.method !== 'POST') return sendJson(res, 405, {message: 'Phương thức không hỗ trợ'});
      if (!admin) return sendJson(res, 403, {message: 'Chỉ tài khoản quản trị được phân quyền.'});
      const body = await readJsonBody(req);
      if (!Array.isArray(body?.users) || body.users.length > 300) return sendJson(res, 400, {message: 'Danh sách không hợp lệ.'});
      const seen = new Set(), users = [];
      for (const u of body.users) {
        const mail = String(u?.email || '').trim().toLowerCase();
        if (!EMAIL.test(mail) || seen.has(mail)) continue;
        seen.add(mail);
        users.push({email: mail, staff: String(u?.staff || '').trim().slice(0, 120), tools: (Array.isArray(u?.tools) ? u.tools : []).filter(t => TOOLS.includes(t))});
      }
      const guestTools = Array.isArray(body.guestTools) ? [...new Set(body.guestTools.filter(t => TOOLS.includes(t)))] : doc.guestTools || [];
      doc = {...doc, owner: doc.owner || (admins().length ? '' : email), users, guestTools, updatedAt: now()};
      await store.put(KEY, doc);
      return sendJson(res, 200, await view());
    },
    reset() { doc = null; homeOwner = ''; },
  };
}

// Chế độ R&D (góp ý giao diện): chỉ nick quản trị mặc định (anh Đức), không mở cho quản trị khác
const isRdOwner = email => !!email && BUILTIN_ADMINS.includes(sha(email));

module.exports = {createAccess, isRdOwner, TOOLS, KEY, TRIAL_DAYS};
