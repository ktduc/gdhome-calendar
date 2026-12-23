// Bot Telegram nhắn việc mỗi sáng, chạy với 1 Telegram giả
const test = require('node:test');
const assert = require('node:assert');
const {telegram, digest, pages} = require('../telegram');
const {keyFor} = require('../private-pages');
const {storeKeyFor} = require('../todo-sync');
const ME = 'chu@example.com';

function world() {
  const docs = new Map(), sent = [], calls = []; let now = '2026-12-24T06:00:00+07:00', fail = 0;
  const store = {get: async k => docs.has(k) ? JSON.parse(docs.get(k)) : null, put: async (k, v) => { docs.set(k, JSON.stringify(v)); }};
  const fetchFn = async (url, {body}) => {
    const method = url.split('/').at(-1), json = JSON.parse(body); calls.push([method, json]);
    if (method === 'getMe') return Response.json({ok: true, result: {username: 'mau_bot'}});
    if (method === 'sendMessage') { if (fail) return Response.json({ok: false}, {status: fail}); sent.push(json); }
    return Response.json({ok: true, result: {}});
  };
  const tele = telegram({secret: 's', env: {TELEGRAM_BOT_TOKEN: '1:bi-mat', RENDER_EXTERNAL_URL: 'https://web.example.com'}, fetchFn, clock: () => new Date(now), allowed: k => k === ME});
  const hook = () => calls.find(c => c[0] === 'setWebhook')[1].secret_token, say = (text, id = 7, header = hook(), type = 'private') => tele.webhook(store, header, async () => ({message: {text, chat: {id, type, first_name: 'Mẫu'}}}));
  return {store, sent, calls, tele, hook, say, set: o => { now = o.now || now; fail = o.fail ?? fail; }};
}
const seed = async w => {
  await w.store.put(keyFor('lich', ME), {events: [{id: 'hop1', title: 'Họp <b>mẫu</b>', date: '2026-12-24', time: '09:00', till: '10:00', place: 'Phòng 1', note: 'Mang bản vẽ'}, {id: 'mai1', title: 'Việc ngày mai', date: '2026-12-25'}]});
  await w.store.put(ME, {projectOwners: [{id: 'o', name: 'Nhà mẫu'}], calendars: [{id: 'c', ownerId: 'o', name: 'HSKT'}], tasks: [{calendarId: 'c', title: 'Vẽ tủ', startDate: '2026-12-23', endDate: '2026-12-26', note: 'chờ mã đá'}, {calendarId: 'c', title: 'Đã xong', startDate: '2026-12-24', endDate: '2026-12-24', progress: 100}]});
  await w.store.put(storeKeyFor(ME), {items: [{id: 'td_1', title: 'Gọi thợ', order: 2}, {id: 'td_2', title: 'Việc gấp', star: true, due: '2026-12-20', order: 5}, {id: 'td_3', title: 'Làm rồi', done: true}]});
};

test('Telegram: tin nhắn đủ việc riêng, việc công ty, việc cần làm kèm ghi chú', () => {
  const long = digest({lich: {events: []}}, Array.from({length: 45}, (_, i) => ({id: 'td_' + i, title: 'Việc ' + i, order: i})), '2026-12-24'); assert.match(long, /VIỆC CẦN LÀM \(45\)/); assert.match(long, /Việc 29\n… và 15 việc nữa$/); assert.ok(!long.includes('Việc 30'));
  assert.match(digest({}, [], '2026-12-24'), /^<b>Thứ Năm, 24\/12\/2026<\/b>\nÂm lịch 16\/11 Bính Ngọ\. Đêm Giáng sinh\n\nKhông có việc nào\.$/);
  const id = 'td_0a1b2c3d-1111-2222-3333-444455556666', key = id.replace(/[^a-z0-9]/g, '').slice(0, 18); assert.equal(digest({lich: {events: [{id: key, title: 'Kéo vào lịch', date: '2026-12-24', time: ''}]}}, [{id, title: 'Kéo vào lịch'}], '2026-12-24').split('Kéo vào lịch').length, 2, 'không kể 2 lần');
  const parts = pages(Array.from({length: 300}, () => 'x'.repeat(50)).join('\n')); assert.ok(parts.length === 4 && parts.every(p => p.length <= 4000)); assert.equal(parts.join('\n').length, 300 * 51 - 1);
});

test('Telegram: liên kết, hỏi việc, nhắn đúng giờ 1 lần mỗi sáng', async () => {
  const w = world(); await seed(w); const {url} = await w.tele.act(w.store, ME, 'connect'), code = url.split('start=')[1]; assert.match(url, /^https:\/\/t\.me\/mau_bot\?start=[\w-]{32}$/);
  assert.equal(await w.say('/start ' + code, 7, 'sai'), false, 'không phải Telegram gọi'); await w.say('/start bia-dat'); await w.say('chào', 99); assert.equal(w.sent.length, 0, 'người lạ không nhận được gì');
  await w.say('/start ' + code, -5, undefined, 'group'); assert.equal((await w.tele.status(w.store, ME)).linked, false, 'không liên kết vào nhóm');
  await w.say('/start ' + code); assert.deepEqual({...await w.tele.status(w.store, ME)}, {available: true, linked: true, name: 'Mẫu', hour: '07:00', last: ''});
  const text = w.sent.at(-1).text; assert.equal(w.sent.at(-1).chat_id, 7);
  assert.match(text, /VIỆC RIÊNG \(1\)<\/b>\n• <b>09:00–10:00<\/b> Họp &lt;b&gt;mẫu&lt;\/b&gt; \(Phòng 1\)\n {4}<i>Mang bản vẽ<\/i>/); assert.match(text, /VIỆC CÔNG TY \(1\)<\/b>\n• Vẽ tủ \(Nhà mẫu · HSKT\), đến 26\/12\n {4}<i>chờ mã đá<\/i>/); assert.match(text, /VIỆC CẦN LÀM \(2\)<\/b>\n★ Việc gấp, <b>quá hạn 20\/12<\/b>\n• Gọi thợ$/);
  await w.say('/start ' + code, 8); assert.equal((await w.tele.status(w.store, ME)).name, 'Mẫu'); w.sent.length = 0; await w.say('/start ' + code, 8); assert.equal(w.sent.length, 0, 'mã chỉ dùng 1 lần');
  await w.say('việc mai'); assert.match(w.sent.at(-1).text, /Việc ngày mai/); w.sent.length = 0;
  await w.tele.tick(w.store); assert.equal(w.sent.length, 0, 'chưa tới giờ'); w.set({now: '2026-12-24T07:00:20+07:00', fail: 500}); await w.tele.tick(w.store); w.set({fail: 0, now: '2026-12-24T07:01:20+07:00'}); await w.tele.tick(w.store); await w.tele.tick(w.store); assert.equal(w.sent.length, 1, 'lỗi mạng thì gửi lại, gửi được rồi thì thôi');
  w.set({now: '2026-12-25T10:30:00+07:00'}); await w.tele.tick(w.store); assert.equal(w.sent.length, 1, 'quá muộn thì bỏ'); await w.tele.act(w.store, ME, 'time', {hour: '10:00'}); await w.tele.tick(w.store); assert.equal(w.sent.length, 1, 'đổi sang giờ đã qua: từ sáng mai');
  w.set({now: '2026-12-26T10:00:00+07:00'}); await w.tele.tick(w.store); assert.equal(w.sent.length, 2); await assert.rejects(w.tele.act(w.store, ME, 'time', {hour: '25:00'}));
  await w.tele.act(w.store, ME, 'unlink'); await w.say('hôm nay'); w.set({now: '2026-12-27T10:00:00+07:00'}); await w.tele.tick(w.store); assert.equal(w.sent.length, 2);
  const off = telegram({secret: 's', env: {}}); assert.equal((await off.status(w.store, ME)).available, false); await assert.rejects(off.act(w.store, ME, 'connect')); assert.equal(await off.webhook(w.store, '', async () => ({})), false);
});
