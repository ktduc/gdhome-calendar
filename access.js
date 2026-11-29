// Phân quyền (admin quản lý ở Trang chủ): mail nào được đăng nhập, mỗi mail dùng được mục nào.
// 'access-v1' = {owner, users:[{email, name, tools:['/thong-ke', ...]}]}. Dữ liệu mỗi người vẫn riêng (dataKey = email).
const KEY = 'access-v1';
const HOME_KEY = 'home-v1';
const TOOLS = ['/thong-ke', '/mau-tra-loi', '/', '/chot-ma', '/du-an', '/giao-viec', '/so-sanh', '/du-lieu', '/ve-hien-trang', '/nhan-su'];
// API riêng của từng mục: không có quyền mục đó thì server chặn luôn, không chỉ ẩn nút
const API_TOOL = [['/api/library', '/du-lieu'], ['/api/staff', '/nhan-su'], ['/api/site-plans', '/ve-hien-trang'],
  ['/api/reply-templates', '/mau-tra-loi'], ['/api/surveys', '/mau-tra-loi'], ['/api/compare', '/so-sanh'], ['/api/work', '/giao-viec']];
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

let doc = null, homeOwner = '';

function createAccess({envAllowed = [], envAdmins = []} = {}) {
  const admins = () => envAdmins.length ? envAdmins : [homeOwner || doc?.owner].filter(Boolean);
  const isAdmin = email => !!email && admins().includes(email);
  const userOf = email => doc?.users?.find(u => u.email === email);
  return {
    async load(store, force = false) {
      if (doc && !force) return;
      doc = (await store.get(KEY).catch(() => null)) || {users: []};
      homeOwner = (await store.get(HOME_KEY).catch(() => null))?.owner || '';
    },
    isAdmin,
    // Danh sách trống và không đặt ALLOWED_EMAILS = ai có Gmail cũng vào (như trước)
    allowed(email) {
      if (!email) return false;
      if (isAdmin(email) || envAllowed.includes(email) || userOf(email)) return true;
      return !envAllowed.length && !doc?.users?.length;
    },
    // null = dùng mọi mục
    toolsFor(email) {
      if (isAdmin(email)) return null;
      return userOf(email)?.tools || null;
    },
    blockedApi(email, urlPath) {
      const tools = this.toolsFor(email);
      if (!tools) return false;
      const hit = API_TOOL.find(([prefix]) => urlPath === prefix || urlPath.startsWith(prefix + '/'));
      return !!hit && !tools.includes(hit[1]);
    },
    async handle(req, res, {store, email, readJsonBody, sendJson}) {
      await this.load(store);
      const admin = isAdmin(email) || (!admins().length && !!email);   // chưa có admin: người lưu đầu tiên giữ quyền
      if (req.method === 'GET') return sendJson(res, 200, {isAdmin: admin, tools: this.toolsFor(email), allTools: TOOLS, ...(admin ? {users: doc.users || []} : {})});
      if (req.method !== 'POST') return sendJson(res, 405, {message: 'Phương thức không hỗ trợ'});
      if (!admin) return sendJson(res, 403, {message: 'Chỉ tài khoản quản trị được phân quyền.'});
      const body = await readJsonBody(req);
      if (!Array.isArray(body?.users) || body.users.length > 200) return sendJson(res, 400, {message: 'Danh sách không hợp lệ.'});
      const seen = new Set(), users = [];
      for (const u of body.users) {
        const mail = String(u?.email || '').trim().toLowerCase();
        if (!EMAIL.test(mail) || seen.has(mail)) continue;
        seen.add(mail);
        users.push({email: mail, name: String(u?.name || '').trim().slice(0, 80), tools: (Array.isArray(u?.tools) ? u.tools : []).filter(t => TOOLS.includes(t))});
      }
      doc = {owner: doc.owner || (admins().length ? '' : email), users, updatedAt: Date.now()};
      await store.put(KEY, doc);
      return sendJson(res, 200, {isAdmin: true, tools: null, allTools: TOOLS, users});
    },
    reset() { doc = null; homeOwner = ''; },
  };
}

module.exports = {createAccess, TOOLS, KEY};
