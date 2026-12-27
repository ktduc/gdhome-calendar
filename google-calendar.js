// Đồng bộ 2 chiều việc riêng trong lịch cá nhân với Google Lịch (lịch chính của đúng tài khoản đang đăng nhập).
// Cấu hình trên server: GOOGLE_CLIENT_ID (đã có, dùng để đăng nhập), GOOGLE_CLIENT_SECRET; địa chỉ quay về lấy theo RENDER_EXTERNAL_URL hoặc GOOGLE_CALENDAR_REDIRECT_URI.
// Liên kết lưu riêng: {token (mã hoá), error, skipped, map: {mã việc: {g: mã bên Google, u: lần sửa cuối bên Google, s: nội dung lúc khớp nhau gần nhất}}}
const crypto = require('node:crypto');
const {keyFor} = require('./private-pages');
const {withScheduleWrite} = require('./project-profiles');
const {clean} = require('./ca-nhan/lich-data');
const {falls} = require('./ca-nhan/lich-tinh');
const {lunar} = require('./ca-nhan/gia-pha-tinh');

const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', TOKEN = 'https://oauth2.googleapis.com/token', SCOPE = 'https://www.googleapis.com/auth/calendar.events', TZ = 'Asia/Ho_Chi_Minh';
const PAST = 30, AHEAD = 180, WRITES = 200, ROOM = 2900;   // xét việc từ 30 ngày trước; lịch lặp kiểu riêng của Google chỉ lấy các buổi trong 180 ngày tới
const GROUPS = [['title'], ['place'], ['note'], ['date', 'end', 'time', 'till', 'rep']], KEYS = GROUPS.flat();
const fail = (status, message) => Object.assign(new Error(message), {status});
const pickOf = e => Object.fromEntries(KEYS.map(k => [k, e[k] || '']));
const differs = (a, b, keys = KEYS) => keys.some(k => (a[k] || '') !== (b[k] || ''));
const plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const vn = time => new Date(time).toLocaleString('sv-SE', {timeZone: TZ});   // 2026-12-24 09:30:00
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const plain = v => String(v || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), text = v => plain(v).replace(/\s+/g, ' ').trim();
const lines = v => plain(String(v || '').replace(/\r\n?|<br\s*\/?>|<\/(?:p|div|li)>/gi, '\n')).replace(/[^\S\n]+/g, ' ').trim();   // ghi chú giữ xuống dòng, giống lich-data.js

// ---- Đổi qua lại giữa việc trên web và sự kiện Google
function rule(rep, date) {
  const [, m, d] = date.split('-').map(Number), last = n => Array.from({length: n - 27}, (_, i) => 28 + i).join(',');
  if (rep === 'w') return 'RRULE:FREQ=WEEKLY';
  if (rep === 'm') return 'RRULE:FREQ=MONTHLY' + (d > 28 ? ';BYMONTHDAY=' + last(d) + ';BYSETPOS=-1' : '');   // tháng thiếu thì lấy ngày cuối tháng, như trên web
  return 'RRULE:FREQ=YEARLY' + (m === 2 && d === 29 ? ';BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1' : '');
}
// Google không có lịch âm: ghi sẵn từng ngày dương. shortcut: đủ 10 năm kể từ lần sửa cuối, sửa lại việc thì được 10 năm mới
function lunarDays(e, today) {
  const out = [], moon = day => { const [y, m, d] = day.split('-').map(Number); return lunar(d, m, y); }, from = e.date > today ? e.date : today;
  for (let n = 1; n <= 3653; n++) { const day = plus(from, n); if (falls(e, day, moon(day), () => moon(plus(day, 1)))) out.push(day.replaceAll('-', '')); }
  return e.time ? 'RDATE;TZID=' + TZ + ':' + out.map(d => d + 'T' + e.time.replace(':', '') + '00').join(',') : 'RDATE;VALUE=DATE:' + out.join(',');
}
// Kiểu lặp trên web ứng với luật lặp của Google; '' = web không có kiểu đó
function repOf(lines, date) {
  if (lines.length !== 1 || !lines[0].startsWith('RRULE:')) return '';
  const day = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][new Date(date + 'T00:00:00Z').getUTCDay()], [, m, d] = date.split('-').map(Number);
  const sort = line => line.slice(6).split(';').filter(p => p && !p.startsWith('WKST=') && p !== 'INTERVAL=1').sort(), own = sort(lines[0]);
  const plain = own.filter(p => !(own.includes('FREQ=WEEKLY') ? p === 'BYDAY=' + day : p === 'BYMONTHDAY=' + d || p === 'BYMONTH=' + m)).join(';');
  return ['w', 'm', 'y'].find(rep => { const want = sort(rule(rep, date)).join(';'); return want === own.join(';') || want === plain; }) || '';
}
function fromGoogle(r) {
  const out = {title: text(r.summary).slice(0, 200) || '(không tên)', place: text(r.location).slice(0, 200), note: lines(r.description).slice(0, 2000), date: '', end: '', time: '', till: '', rep: ''};
  if (r.start.date) { out.date = r.start.date; const last = plus(r.end.date, -1); if (last > out.date) out.end = last; }
  else {
    const a = vn(r.start.dateTime), b = vn(r.end.dateTime); let day = b.slice(0, 10), till = b.slice(11, 16);
    out.date = a.slice(0, 10); out.time = a.slice(11, 16);
    if (till === '00:00' && day > out.date) { day = plus(day, -1); till = '23:59'; }
    if (day > out.date) out.end = day; else if (till > out.time) out.till = till;
  }
  if (r.recurrence) out.rep = r.recurrence.every(l => l.startsWith('RDATE')) && r.extendedProperties?.private?.ktd ? 'l' : repOf(r.recurrence, out.date);
  return out;
}
// groups = các nhóm nội dung cần gửi; before = bản đã khớp (khi sửa) để biết có phải bỏ kiểu cũ không
function toGoogle(e, groups, today, before) {
  const out = {};
  if (groups.includes(GROUPS[0])) out.summary = e.title;
  if (groups.includes(GROUPS[1])) out.location = e.place;
  if (groups.includes(GROUPS[2])) out.description = e.note;
  if (groups.includes(GROUPS[3])) {
    const later = () => { const n = Math.min(1439, +e.time.slice(0, 2) * 60 + +e.time.slice(3) + 60); return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); };
    const none = before ? {dateTime: null, timeZone: null} : {}, at = (day, time) => ({dateTime: day + 'T' + time + ':00+07:00', timeZone: TZ, ...(before && {date: null})});
    if (e.time) { out.start = at(e.date, e.time); out.end = at(e.end || e.date, e.end ? '23:59' : e.till || later()); }
    else { out.start = {date: e.date, ...none}; out.end = {date: plus(e.end || e.date, 1), ...none}; }
    if (e.rep) out.recurrence = [e.rep === 'l' ? lunarDays(e, today) : rule(e.rep, e.date)]; else if (before?.rep) out.recurrence = null;
  }
  return out;
}

function googleCalendar({secret, env = process.env, fetchFn = fetch, clock = () => new Date(), wait = 3000} = {}) {
  const clientId = (env.GOOGLE_CLIENT_ID || '').trim(), clientSecret = (env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirect = env.GOOGLE_CALENDAR_REDIRECT_URI || (env.RENDER_EXTERNAL_URL ? env.RENDER_EXTERNAL_URL.replace(/\/$/, '') + '/api/google-calendar/callback' : '');
  const available = !!(clientId && clientSecret && redirect), key = crypto.createHash('sha256').update('ktd-google-lich|' + secret).digest();
  const pending = new Map(), access = new Map(), queues = new Map(), timers = new Map(), lastAt = new Map();
  const stateKey = dataKey => keyFor('google-lich', dataKey);

  function encrypt(value) {
    const iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', key, iv), data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
  }
  function decrypt(value) {
    const buf = Buffer.from(value, 'base64'), cipher = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
    cipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([cipher.update(buf.subarray(28)), cipher.final()]).toString('utf8');
  }
  // Đồng bộ, liên kết, ngắt, khôi phục của 1 tài khoản chạy lần lượt, không chồng lên nhau
  function alone(dataKey, job) {
    const next = (queues.get(dataKey) || Promise.resolve()).catch(() => {}).then(job);
    queues.set(dataKey, next); next.catch(() => {}).finally(() => { if (queues.get(dataKey) === next) queues.delete(dataKey); });
    return next;
  }
  async function tokens(values) {
    const res = await fetchFn(TOKEN, {method: 'POST', signal: AbortSignal.timeout(30000), body: new URLSearchParams({client_id: clientId, client_secret: clientSecret, ...values})}), json = await res.json().catch(() => ({}));
    if (!res.ok || !json.access_token) throw Object.assign(fail(502, 'Google chưa cho phép đọc lịch.'), {relink: json.error === 'invalid_grant'});
    return json;
  }
  function connect(dataKey) {
    if (!available) throw fail(503, 'Máy chủ chưa khai báo GOOGLE_CLIENT_SECRET.');
    const now = clock().getTime(), state = crypto.randomBytes(32).toString('base64url'), verifier = crypto.randomBytes(32).toString('base64url');
    for (const [k, s] of pending) if (s.expires <= now || s.dataKey === dataKey) pending.delete(k);
    pending.set(state, {dataKey, verifier, expires: now + 10 * 60000});
    return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: 'openid email ' + SCOPE, access_type: 'offline', prompt: 'consent', login_hint: dataKey, state,
      code_challenge_method: 'S256', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url')});
  }
  // -> linked | scope (chưa tick quyền lịch) | account (chọn nhầm tài khoản) | error
  async function callback(store, params) {
    const session = pending.get(params.get('state')); pending.delete(params.get('state'));
    if (!session || session.expires <= clock().getTime() || !params.get('code')) return 'error';
    const {dataKey, verifier} = session, tok = await tokens({grant_type: 'authorization_code', code: params.get('code'), redirect_uri: redirect, code_verifier: verifier});
    if (!String(tok.scope || '').split(' ').includes(SCOPE)) return 'scope';
    const res = await fetchFn('https://openidconnect.googleapis.com/v1/userinfo', {headers: {Authorization: 'Bearer ' + tok.access_token}, signal: AbortSignal.timeout(30000)}), user = await res.json().catch(() => ({}));
    if (!res.ok || user.email_verified !== true || String(user.email).toLowerCase() !== dataKey.toLowerCase()) return 'account';
    if (!tok.refresh_token) return 'error';
    await alone(dataKey, () => store.put(stateKey(dataKey), {token: encrypt(tok.refresh_token), error: '', skipped: 0, map: {}}));
    access.delete(dataKey);
    return 'linked';
  }
  async function bearer(dataKey, state) {
    const old = access.get(dataKey), now = clock().getTime(); if (old?.expires > now + 60000) return old.token;
    const tok = await tokens({grant_type: 'refresh_token', refresh_token: decrypt(state.token)});
    access.set(dataKey, {token: tok.access_token, expires: now + (tok.expires_in || 3600) * 1000});
    return tok.access_token;
  }

  // 1 lượt đồng bộ. Trả {changed: việc trên web có đổi, again: còn việc chưa gửi hết}
  async function run(store, dataKey) {
    const state = await store.get(stateKey(dataKey)); if (!available || !state?.token) return {};
    const docKey = keyFor('lich', dataKey), raw = await store.get(docKey), doc = clean(raw), local = new Map(doc.events.map(e => [e.id, e]));
    const first = raw ? state.map || {} : {}, map = {...first};   // chưa có dữ liệu lịch: coi như mới liên kết, không suy ra là đã xoá hết
    const today = vn(clock()).slice(0, 10), since = plus(today, -PAST), lastDay = e => e.rep ? '9999' : e.end || e.date, changes = [];
    let error = '', skipped = 0, writes = 0, again = false, token;
    async function call(method, path = '', body) {
      const res = await fetchFn(API + path, {method, signal: AbortSignal.timeout(30000), headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'}, body: body && JSON.stringify(body)});
      if (res.status === 404 || res.status === 410) return null;
      const json = res.status === 204 ? {} : await res.json().catch(() => ({})); if (res.ok) return json;
      const why = json.error?.errors?.[0]?.reason || '';
      throw Object.assign(fail(502, why === 'accessNotConfigured' ? 'Dự án Google chưa bật Google Calendar API.' : 'Google Lịch báo lỗi ' + res.status + '.'), {item: method !== 'GET' && (res.status === 400 || (res.status === 403 && !/limit|quota|accessNotConfigured|insufficient/i.test(why)))});
    }
    // Việc Google không cho sửa (lịch mời, chuyến bay…) thì bỏ qua việc đó, các việc khác vẫn chạy
    const attempt = async job => { writes++; try { return await job(); } catch (e) { if (!e.item) throw e; skipped++; return undefined; } };
    async function pages(path, more) {
      const out = []; let page = '';
      for (let i = 0; i < 20; i++) {
        const query = new URLSearchParams({maxResults: '2500', timeMin: since + 'T00:00:00+07:00', fields: 'nextPageToken,items(id,status,summary,description,location,start,end,recurrence,recurringEventId,updated,extendedProperties/private,attendees(self,responseStatus))', ...more, ...(page && {pageToken: page})});
        for (const type of path ? [] : ['default', 'fromGmail']) query.append('eventTypes', type);
        const json = await call('GET', path + '?' + query); if (!json) return out;
        out.push(...json.items || []); page = json.nextPageToken; if (!page) return out;
      }
      throw fail(502, 'Google Lịch có quá nhiều sự kiện.');   // chưa đọc hết thì không được suy ra việc nào đã xoá
    }
    try {
      token = await bearer(dataKey, state);
      const items = await pages('', {singleEvents: 'false'}), ids = new Set(items.map(r => r.id)), odd = new Set(items.filter(r => r.recurringEventId).map(r => r.recurringEventId)), known = new Set(Object.values(map).map(m => m.g)), held = new Set(Object.entries(map).filter(([id]) => local.get(id)?.lock).map(([, m]) => m.g)), remote = new Map(), series = new Set();
      for (const r of items) {
        if (r.status === 'cancelled' || !r.start || !r.end || (r.recurringEventId && ids.has(r.recurringEventId)) || (!known.has(r.id) && r.attendees?.some(a => a.self && a.responseStatus === 'declined'))) continue;
        const f = fromGoogle(r);
        if (!r.recurrence || held.has(r.id) || f.rep === 'l' || (f.rep && (!f.end || f.rep === 'y') && !odd.has(r.id))) { remote.set(r.id, r); continue; }
        series.add(r.id);   // lặp kiểu web không có, hoặc có buổi bị dời / huỷ: lấy từng buổi thành việc lẻ
        for (const one of await pages('/' + encodeURIComponent(r.id) + '/instances', {timeMax: plus(today, AHEAD) + 'T00:00:00+07:00'})) if (one.status !== 'cancelled' && one.start && one.end) remote.set(one.id, {...one, recurrence: undefined, series: r.id});
      }
      for (const [id, m] of Object.entries(first)) {
        const e = local.get(id), path = '/' + encodeURIComponent(m.g); let r = remote.get(m.g);
        if (series.has(m.g)) { if (e) changes.push({id, before: e}); delete map[id]; continue; }
        if (!e) {   // đã xoá trên web
          if (writes >= WRITES) { again = true; remote.delete(m.g); continue; }
          if (await attempt(() => call('DELETE', path)) !== undefined) delete map[id];
          remote.delete(m.g); continue;
        }
        if (!r) {   // không thấy trong danh sách: việc đã cũ, hoặc đã xoá bên Google (hỏi lại cho chắc rồi mới xoá trên web)
          if (lastDay(m.s) < since && !differs(e, m.s)) continue;
          r = await call('GET', path);
          if (!r || r.status === 'cancelled') { if (!e.lock) changes.push({id, before: e}); delete map[id]; continue; }
        }
        remote.delete(m.g);
        const f = r.updated === m.u ? m.s : fromGoogle(r), next = {...e}, push = [];
        for (const g of GROUPS) if (differs(e, e.lock ? f : m.s, g)) push.push(g); else if (e.lock) continue; else if (g !== GROUPS[3] || (e.rep !== 'l' && !(r.recurrence && !f.rep))) for (const k of g) next[k] = f[k];   // 2 bên cùng sửa 1 chỗ, hoặc việc đang khoá: lấy bản trên web
        let u = r.updated;
        if (push.length) {
          if (writes >= WRITES) { again = true; continue; }
          const done = await attempt(() => call('PATCH', path, toGoogle(next, push, today, m.s))); if (!done) continue;
          u = done.updated;
        }
        map[id] = {g: m.g, u, s: pickOf(next)};
        if (differs(next, e)) changes.push({id, before: e, after: next});
      }
      const free = doc.events.filter(e => !map[e.id] && !changes.some(c => c.id === e.id)), same = (e, f) => !e.rep && !f.rep && e.date === f.date && e.time === f.time && e.title.toLocaleLowerCase('vi') === f.title.toLocaleLowerCase('vi');
      for (const r of remote.values()) {
        const f = fromGoogle(r), mark = !r.series && r.extendedProperties?.private?.ktd, id = /^[a-z0-9]{4,20}$/.test(mark || '') && !map[mark] ? mark : 'g' + hash(r.id).slice(0, 18);
        const twin = free.find(e => !map[e.id] && e.id === id) || free.find(e => !map[e.id] && same(e, f));   // đã có trên web (liên kết lại, khôi phục, nhập ở cả 2 bên): ghép, không tạo bản sao
        if (twin) { map[twin.id] = {g: r.id, u: r.updated, s: f}; again ||= differs(twin, f); continue; }
        if (map[id]) continue;
        if (local.size + changes.length >= ROOM) { error = 'Lịch trên web đã gần đầy, còn sự kiện Google chưa lấy về.'; break; }
        map[id] = {g: r.id, u: r.updated, s: f}; changes.push({id, after: {id, ...f, color: parseInt(hash(r.series || r.id).slice(0, 6), 16) % 20}});
      }
      for (const e of free) {
        if (map[e.id] || lastDay(e) < since) continue;
        if (writes >= WRITES) { again = true; break; }
        const r = await attempt(() => call('POST', '', {...toGoogle(e, GROUPS, today), extendedProperties: {private: {ktd: e.id}}}));
        if (r) map[e.id] = {g: r.id, u: r.updated, s: pickOf(e)};
      }
      lastAt.set(dataKey, clock().toISOString());
    } catch (e) {
      error = e.relink ? 'Quyền đọc Google Lịch đã hết hạn, bấm Liên kết lại.' : e.status ? e.message : 'Chưa kết nối được với Google Lịch.';
      if (e.relink) state.token = '';
      access.delete(dataKey); again = false;
    }
    // Ghi vào lịch trên web: chỉ áp lên việc chưa ai sửa trong lúc đang đồng bộ, việc vừa sửa để lượt sau
    if (changes.length) await withScheduleWrite(docKey, async () => {
      const now = clean(await store.get(docKey)), at = new Map(now.events.map(e => [e.id, e]));
      for (const {id, before, after} of changes) {
        const cur = at.get(id);
        if (before ? cur && JSON.stringify(cur) !== JSON.stringify(before) : cur) { if (first[id]) map[id] = first[id]; else delete map[id]; again = true; continue; }
        if (before && !cur) continue;
        if (after) at.set(id, after); else at.delete(id);
      }
      await store.put(docKey, clean({...now, events: [...at.values()]}));
    });
    const next = {token: state.token, error, skipped, map};
    if (JSON.stringify(next) !== JSON.stringify({token: state.token, error: state.error, skipped: state.skipped, map: state.map})) await store.put(stateKey(dataKey), next);
    return {changed: changes.length > 0, again};
  }
  async function sync(store, dataKey) {
    clearTimeout(timers.get(dataKey)); timers.delete(dataKey);
    const {changed = false, again} = await alone(dataKey, () => run(store, dataKey));
    if (again) soon(store, dataKey);
    return {changed, ...await status(store, dataKey)};
  }
  // Vừa lưu xong trên web: gộp các thay đổi liền nhau rồi mới gửi
  function soon(store, dataKey) {
    if (!available) return;
    clearTimeout(timers.get(dataKey));
    const timer = setTimeout(() => sync(store, dataKey).catch(error => console.error('[KTD] Chưa đồng bộ được Google Lịch:', error.message)), wait); timer.unref(); timers.set(dataKey, timer);
  }
  async function status(store, dataKey) {
    if (!available) return {available};
    const state = await store.get(stateKey(dataKey));
    return {available, linked: !!state?.token, account: dataKey, at: lastAt.get(dataKey) || '', error: state?.error || '', skipped: state?.skipped || 0};
  }
  async function unlink(store, dataKey) {
    clearTimeout(timers.get(dataKey)); timers.delete(dataKey);
    await alone(dataKey, async () => {
      const state = await store.get(stateKey(dataKey)); access.delete(dataKey);
      await store.put(stateKey(dataKey), {token: '', error: '', skipped: 0, map: {}});
      if (state?.token) await fetchFn('https://oauth2.googleapis.com/revoke', {method: 'POST', signal: AbortSignal.timeout(10000), body: new URLSearchParams({token: decrypt(state.token)})}).catch(() => {});
    });
    return status(store, dataKey);
  }
  // Khôi phục bản sao cũ: quên các cặp đã khớp trước, để việc thiếu trong bản cũ không bị hiểu là "đã xoá" rồi xoá luôn bên Google
  const guard = (store, dataKey, job) => alone(dataKey, async () => { const state = await store.get(stateKey(dataKey)); if (state?.token) await store.put(stateKey(dataKey), {...state, map: {}}); return job(); });
  return {available, connect, callback, sync, soon, status, unlink, guard};
}

module.exports = {googleCalendar, fromGoogle, toGoogle, repOf, GROUPS};
