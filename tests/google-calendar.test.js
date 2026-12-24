// Đồng bộ Google Lịch, chạy với 1 Google giả trong bộ nhớ
const test = require('node:test');
const assert = require('node:assert');
const {googleCalendar, fromGoogle, toGoogle, repOf, GROUPS} = require('../google-calendar');
const {keyFor} = require('../private-pages');
const {clean, apply} = require('../ca-nhan/lich-data');
const ME = 'chu@example.com', NOW = new Date('2026-12-24T03:00:00Z'), SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const ev = (id, date, more) => ({id, title: id, date, end: '', time: '', till: '', place: '', note: '', rep: '', color: 0, ...more});

function world() {
  const docs = new Map(), g = new Map(), log = []; let n = 0, email = ME, scope = 'openid ' + SCOPE, broken = '';
  const store = {get: async k => docs.has(k) ? JSON.parse(docs.get(k)) : null, put: async (k, v) => { docs.set(k, JSON.stringify(v)); }};
  const stamp = r => { r.updated = 'u' + ++n; return r; };
  const reply = (status, json) => new Response(status === 204 ? null : JSON.stringify(json), {status});
  const fetchFn = async (url, {method = 'GET', body} = {}) => {
    const u = new URL(url);
    if (u.host === 'oauth2.googleapis.com') return u.pathname === '/revoke' ? reply(200, {}) : broken === 'grant' ? reply(400, {error: 'invalid_grant'}) : reply(200, {access_token: 'a', refresh_token: 'bi-mat', expires_in: 1, scope});
    if (u.host === 'openidconnect.googleapis.com') return reply(200, {email, email_verified: true});
    const [, id, sub] = /\/primary\/events(?:\/([^/?]+))?(?:\/(instances))?$/.exec(u.pathname), key = id && decodeURIComponent(id); log.push(method + (sub ? ' lan' : key ? ' 1' : ''));
    if (broken === 'down') return reply(503, {});
    if (broken === 'race') { broken = ''; await w.race(); }
    if (method === 'GET' && !key) return reply(200, {items: [...g.values()].filter(r => r.status !== 'cancelled' || r.recurringEventId).filter(r => r.recurrence || (r.end.date || r.end.dateTime) >= '2026-11-24')});
    if (method === 'GET' && sub) return reply(200, {items: (g.get(key).lan || []).map(d => ({id: key + '_' + d, summary: g.get(key).summary, start: {dateTime: d + 'T08:00:00+07:00'}, end: {dateTime: d + 'T09:00:00+07:00'}, recurringEventId: key, updated: 'x', extendedProperties: g.get(key).extendedProperties}))});
    if (method === 'POST') { const r = stamp({id: 'gg' + ++n, status: 'confirmed', ...JSON.parse(body)}); g.set(r.id, r); return reply(200, r); }
    const r = g.get(key); if (!r) return reply(404, {});
    if (method === 'GET') return reply(200, r);
    if (r.locked) return reply(403, {error: {errors: [{reason: 'forbiddenForNonOrganizer'}]}});
    if (method === 'DELETE') { g.delete(key); return reply(204); }
    const patch = JSON.parse(body); for (const [k, v] of Object.entries(patch)) if (v === null) delete r[k]; else r[k] = v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries({...r[k], ...v}).filter(x => x[1] !== null)) : v;
    return reply(200, stamp(r));
  };
  const cal = googleCalendar({secret: 's', env: {GOOGLE_CLIENT_ID: 'c', GOOGLE_CLIENT_SECRET: 'k', RENDER_EXTERNAL_URL: 'https://web.example.com'}, fetchFn, clock: () => NOW, wait: 1e6});
  const key = keyFor('lich', ME);
  const w = {store, g, log, cal, docs, stamp, race: null,
    link: async () => cal.callback(store, new URLSearchParams({code: 'x', state: new URL(cal.connect(ME)).searchParams.get('state')})),
    web: async (...ops) => { const doc = clean(await store.get(key)); for (const op of ops) assert.equal(apply(doc, op), true); await store.put(key, clean(doc)); },
    list: async () => clean(await store.get(key)).events, one: async title => (await w.list()).find(e => e.title === title), sync: () => cal.sync(store, ME),
    google: title => [...g.values()].find(r => r.summary === title), set: o => { ({email = email, scope = scope, broken = broken} = o); }};
  return w;
}

test('Google Lịch: đổi qua lại không lệch ngày giờ, kiểu lặp', () => {
  for (const e of [ev('a1a1', '2026-12-31'), ev('a1a1', '2026-12-31', {end: '2027-01-02'}), ev('a1a1', '2026-12-31', {time: '09:00', till: '10:30'}), ev('a1a1', '2027-01-31', {rep: 'm'}), ev('a1a1', '2028-02-29', {rep: 'y'}), ev('a1a1', '2026-12-28', {rep: 'w', time: '18:00', till: '19:00', place: 'Hồ', note: 'x'})]) {
    const {id, color, ...want} = e; assert.deepEqual(fromGoogle(toGoogle(e, GROUPS, '2026-12-24')), Object.fromEntries(['title', 'place', 'note', 'date', 'end', 'time', 'till', 'rep'].map(k => [k, want[k]])));
  }
  assert.deepEqual(['RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=MO', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', 'RRULE:FREQ=WEEKLY;INTERVAL=2', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=28', 'RRULE:FREQ=MONTHLY;BYDAY=4MO', 'RRULE:FREQ=YEARLY', 'RRULE:FREQ=DAILY', 'RRULE:FREQ=WEEKLY;COUNT=3'].map(r => repOf([r], '2026-12-28')), ['w', '', '', 'm', '', 'y', '', '']);
  const over = fromGoogle({summary: 'Tiệc', description: 'a<br>b', start: {dateTime: '2026-12-24T15:00:00Z'}, end: {dateTime: '2026-12-24T17:00:00Z'}}); assert.deepEqual([over.date, over.time, over.till, over.end, over.note], ['2026-12-24', '22:00', '23:59', '', 'a\nb'], 'giờ Việt Nam; xong lúc 0 giờ vẫn là 1 ngày');
  const am = toGoogle(ev('a1a1', '2026-12-24', {rep: 'l'}), [GROUPS[3]], '2026-12-24').recurrence; assert.equal(am.length, 1); assert.match(am[0], /^RDATE;VALUE=DATE:2027\d{4}(,20\d{6}){8,9}$/);
});

test('Google Lịch: thêm, sửa, xoá ở bên nào thì bên kia theo', async () => {
  const w = world(); await w.web({event: ev('viec1', '2026-12-28', {title: 'Việc web', time: '09:00'})}, {event: ev('cu01', '2026-10-01', {title: 'Việc cũ'})});
  w.g.set('meet', w.stamp({id: 'meet', summary: 'Hẹn Google', start: {date: '2026-12-30'}, end: {date: '2026-12-31'}}));
  assert.equal(await w.link(), 'linked'); assert.ok(![...w.docs.values()].join().includes('bi-mat'), 'quyền lưu dạng mã hoá');
  assert.equal((await w.sync()).changed, true); assert.equal(w.google('Việc web').start.dateTime, '2026-12-28T09:00:00+07:00'); assert.equal(w.google('Việc cũ'), undefined, 'việc đã qua lâu không đẩy lên');
  const got = await w.one('Hẹn Google'); assert.deepEqual([got.date, got.end, got.time], ['2026-12-30', '', '']);
  w.log.length = 0; assert.equal((await w.sync()).changed, false); assert.deepEqual(w.log, ['GET'], 'không có gì mới thì không gửi gì');
  await w.web({event: {...got, date: '2027-01-02'}}); Object.assign(w.stamp(w.google('Việc web')), {location: 'Phòng 2'}); await w.sync();
  assert.equal(w.g.get('meet').start.date, '2027-01-02'); assert.equal((await w.one('Việc web')).place, 'Phòng 2');
  // 2 bên cùng sửa 1 việc, khác chỗ: giữ cả hai; cùng chỗ: theo web
  await w.web({event: {...await w.one('Việc web'), note: 'ghi ở web', title: 'Tên web'}}); Object.assign(w.stamp(w.google('Việc web')), {summary: 'Tên Google', location: 'Phòng 3'}); await w.sync();
  const both = await w.one('Tên web'); assert.deepEqual([both.place, both.note], ['Phòng 3', 'ghi ở web']); assert.equal(w.google('Tên web').description, 'ghi ở web');
  // có giờ -> cả ngày rồi xoá 2 chiều
  await w.web({event: {...both, time: '', till: ''}}); await w.sync(); assert.deepEqual(w.google('Tên web').start, {date: '2026-12-28'});
  await w.web({del: both.id}); w.g.delete('meet'); await w.sync(); assert.equal(w.g.size, 0); assert.deepEqual((await w.list()).map(e => e.title), ['Việc cũ']);
});

test('Google Lịch: lịch lặp kiểu riêng lấy từng buổi, có buổi bị dời thì tách ra', async () => {
  const w = world(); await w.web({event: ev('bơi0'.replace('ơ', 'o'), '2026-12-28', {title: 'Bơi', rep: 'w', time: '08:00'})}); await w.link();
  w.g.set('gym', w.stamp({id: 'gym', summary: 'Tập', recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO,WE'], start: {dateTime: '2026-12-28T08:00:00+07:00'}, end: {dateTime: '2026-12-28T09:00:00+07:00'}, lan: ['2026-12-28', '2026-12-30']}));
  await w.sync(); assert.deepEqual(w.google('Bơi').recurrence, ['RRULE:FREQ=WEEKLY']); const gym = (await w.list()).filter(e => e.title === 'Tập'); assert.deepEqual(gym.map(e => e.date), ['2026-12-28', '2026-12-30']); assert.equal(gym[0].color, gym[1].color);
  await w.sync(); assert.equal((await w.list()).length, 3);
  const swim = w.google('Bơi'); swim.lan = ['2026-12-28']; w.g.set('huy', {id: 'huy', status: 'cancelled', recurringEventId: swim.id, start: {}, end: {date: '2027-01-04'}});
  await w.sync(); const left = (await w.list()).filter(e => e.title === 'Bơi'); assert.deepEqual(left.map(e => [e.date, e.rep]), [['2026-12-28', '']]); assert.ok(w.g.has(swim.id), 'không xoá chuỗi bên Google');
  await w.sync(); assert.equal((await w.list()).length, 3);
});

test('Google Lịch: không bao giờ xoá nhầm khi mất dữ liệu, khôi phục, liên kết lại, mạng lỗi', async () => {
  const w = world(), key = keyFor('lich', ME); await w.web({event: ev('viec1', '2026-12-28', {title: 'Một', time: '09:00'})}, {event: ev('viec2', '2026-12-29', {title: 'Hai'})}); await w.link(); await w.sync(); assert.equal(w.g.size, 2);
  w.docs.delete(key); await w.sync(); assert.equal(w.g.size, 2, 'kho trống không được xoá bên Google'); assert.deepEqual((await w.list()).map(e => e.id).sort(), ['viec1', 'viec2']);
  const full = w.docs.get(key), old = clean(JSON.parse(full)); old.events = old.events.filter(e => e.id === 'viec1');
  await w.cal.guard(w.store, ME, () => w.store.put(key, old)); await w.sync(); await w.sync(); assert.equal(w.g.size, 2); assert.equal((await w.list()).length, 2);
  await w.cal.unlink(w.store, ME); assert.equal((await w.cal.status(w.store, ME)).linked, false); await w.link(); await w.sync(); await w.sync(); assert.equal(w.g.size, 2, 'liên kết lại không tạo bản sao'); assert.equal((await w.list()).length, 2);
  w.set({broken: 'down'}); const bad = await w.sync(); assert.match(bad.error, /503/); assert.equal((await w.list()).length, 2); w.set({broken: ''}); assert.equal((await w.sync()).error, '');
  // sửa trên web đúng lúc đang đồng bộ: giữ bản vừa sửa
  Object.assign(w.stamp(w.google('Hai')), {summary: 'Hai bên Google'}); w.race = async () => w.web({event: ev('viec2', '2026-12-31', {title: 'Hai'})}); w.set({broken: 'race'}); await w.sync(); await w.sync();
  const two = (await w.list()).find(e => e.id === 'viec2'); assert.deepEqual([two.date, two.title], ['2026-12-31', 'Hai bên Google']); assert.equal(w.google('Hai bên Google').start.date, '2026-12-31');
  w.google('Một').locked = true; await w.web({event: {...await w.one('Một'), title: 'Một mới'}}, {event: ev('viec3', '2026-12-30', {title: 'Ba'})}); const kept = await w.sync(); assert.equal(kept.skipped, 1); assert.ok(w.google('Ba'), 'một việc bị khoá không chặn việc khác');
  w.set({broken: 'grant'}); const gone = await w.sync(); assert.equal(gone.linked, false); assert.match(gone.error, /Liên kết lại/);
});

test('Google Lịch: việc đang khoá thì bên web thắng, xoá bên Google cũng không mất', async () => {
  const w = world(); await w.web({event: ev('nam01', '2026-12-28', {title: 'Hằng năm', rep: 'y'})}, {lock: {id: 'nam01', on: true}}); await w.link(); await w.sync();
  Object.assign(w.stamp(w.google('Hằng năm')), {summary: 'Đổi bên Google'}); await w.sync(); await w.sync();
  assert.deepEqual((await w.list()).map(e => [e.title, e.lock]), [['Hằng năm', true]]); assert.ok(w.google('Hằng năm')); assert.equal(w.google('Đổi bên Google'), undefined);
  w.stamp(w.google('Hằng năm')).status = 'cancelled'; await w.sync(); await w.sync(); assert.deepEqual((await w.list()).map(e => e.title), ['Hằng năm']);
});

test('Google Lịch: chỉ nhận đúng tài khoản, đủ quyền, đúng phiên; thiếu khoá thì tắt', async () => {
  const w = world(); w.set({email: 'khac@example.com'}); assert.equal(await w.link(), 'account'); w.set({email: ME, scope: 'openid email'}); assert.equal(await w.link(), 'scope');
  assert.equal(await w.cal.callback(w.store, new URLSearchParams({code: 'x', state: 'bịa'})), 'error'); assert.equal((await w.cal.status(w.store, ME)).linked, false);
  const url = new URL(w.cal.connect(ME)); assert.equal(url.searchParams.get('redirect_uri'), 'https://web.example.com/api/google-calendar/callback'); assert.equal(url.searchParams.get('login_hint'), ME);
  const off = googleCalendar({secret: 's', env: {GOOGLE_CLIENT_ID: 'c'}}); assert.deepEqual(await off.status(w.store, ME), {available: false}); assert.throws(() => off.connect(ME));
});
