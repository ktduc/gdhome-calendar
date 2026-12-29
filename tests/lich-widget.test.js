// Widget lịch cá nhân trên iPhone: khoá riêng chỉ đọc, và chạy thử mã widget với Scriptable giả
const test = require('node:test');
const assert = require('node:assert');
const {lichWidget} = require('../lich-widget');
const {keyFor} = require('../private-pages'), {keyFor: staffKey} = require('../staff');
const ME = 'chu@example.com', NOW = '2026-12-28T10:00:00+07:00';

async function world() {
  const docs = new Map(), store = {get: async k => docs.has(k) ? JSON.parse(docs.get(k)) : null, put: async (k, v) => { docs.set(k, JSON.stringify(v)); }};
  await store.put(keyFor('lich', ME), {events: [
    {id: 'hop1', title: 'Họp mẫu', date: '2026-12-28', time: '14:00', note: 'ghi chú kín', place: 'chỗ kín', color: 3}, {id: 'som1', title: 'Việc sáng', date: '2026-12-28', time: '08:00'},
    {id: 'xong', title: 'Đã xong', date: '2026-12-29', done: ['2026-12-29']}, {id: 'tuan', title: 'Tập mẫu', date: '2026-12-01', rep: 'w'}, {id: 'dai1', title: 'Nghỉ mẫu', date: '2026-12-27', end: '2027-01-02'}]});
  await store.put(ME, {projectOwners: [{id: 'o', name: 'Nhà mẫu'}], calendars: [{id: 'c', ownerId: 'o', name: 'HSKT'}], tasks: [{calendarId: 'c', title: 'Vẽ tủ', startDate: '2026-12-30', endDate: '2027-01-04', note: 'ghi chú kín'}, {calendarId: 'c', title: 'Xong rồi', startDate: '2026-12-28', progress: 100}]});
  await store.put(staffKey(ME), {items: [{id: 'ns01', name: 'Mẫu An', birthday: '1995-01-20', phone: 'số kín'}, {id: 'ns02', name: 'Mẫu Nghỉ', birthday: '1995-01-21', status: 'Đã nghỉ'}]});
  let ok = true; const widget = lichWidget({allowed: k => ok && k === ME, clock: () => new Date(NOW)});
  return {store, docs, widget, ban: () => { ok = false; }};
}
const keyOf = code => /KEY = '([^']+)'/.exec(code)[1];

test('Khoá widget: chỉ đọc được bằng khoá đang dùng, máy chủ chỉ giữ dấu băm, ngắt là hết xem', async () => {
  const {store, docs, widget, ban} = await world(), first = keyOf((await widget.act(store, ME, 'connect', {})).code);
  assert.ok(!docs.get('ca-nhan-widget-v1').includes(first)); assert.ok(await widget.read(store, 'Bearer ' + first));
  for (const bad of [undefined, '', first, 'Bearer ', 'Bearer x', 'Bearer ' + 'a'.repeat(43)]) assert.equal(await widget.read(store, bad), null);
  const second = keyOf((await widget.act(store, ME, 'connect', {})).code); assert.equal(await widget.read(store, 'Bearer ' + first), null, 'mã cũ hết dùng'); assert.ok(await widget.read(store, 'Bearer ' + second));
  const {code, ...plain} = await widget.act(store, ME, 'show', {hide: ['work', 'w', 'la']}); assert.equal(code, undefined); assert.deepEqual(plain, {linked: true, at: '2026-12-28'});
  assert.ok(!/Vẽ tủ|Tập mẫu/.test(JSON.stringify(await widget.read(store, 'Bearer ' + second))), 'mục đang ẩn trên trang thì widget cũng ẩn');
  ban(); assert.equal(await widget.read(store, 'Bearer ' + second), null, 'nick không còn là chủ');
});
test('Ngắt widget; chưa có khoá thì đổi mục hiện không tạo khoá', async () => {
  const {store, widget} = await world(), key = keyOf((await widget.act(store, ME, 'connect', {})).code);
  assert.deepEqual(await widget.act(store, ME, 'unlink', {}), {linked: false, at: ''}); assert.equal(await widget.read(store, 'Bearer ' + key), null);
  assert.equal((await widget.act(store, ME, 'show', {hide: []})).linked, false);
});
test('Dữ liệu cho widget: đủ lưới tháng, bỏ việc đã xong, không kèm ghi chú và địa điểm', async () => {
  const {store, widget} = await world(), {days} = await widget.read(store, 'Bearer ' + keyOf((await widget.act(store, ME, 'connect', {hide: ['cg']})).code)), raw = JSON.stringify(days);
  assert.equal(days[0].day, '2026-11-30'); assert.ok(!/kín|xong|Xong rồi/i.test(raw)); assert.deepEqual(days.find(d => d.day === '2027-01-01').items.map(x => x.t), ['Nghỉ mẫu', 'Nhà mẫu: Vẽ tủ']);
  assert.deepEqual(days.flatMap(d => d.items).filter(x => /Sinh nhật/.test(x.t)).map(x => x.t), ['Sinh nhật Mẫu An'], 'đồng nghiệp đã nghỉ thì không nhắc');
  assert.match(days.find(d => d.day === '2027-01-01').le, /dương/i); assert.ok(days.flatMap(d => d.items).every(x => /^#[0-9a-f]{6}$/i.test(x.c)));
});

// Scriptable giả: dựng cây hộp và chữ, đủ các lệnh mã widget dùng; gọi lệnh lạ là báo lỗi
function scriptable(kind, reply, files = new Map()) {
  class Color { constructor(hex) { assert.match(hex, /^#[0-9a-f]{6}$/i); this.hex = hex; } static white() { return new Color('#ffffff'); } static dynamic(a, b) { return Object.assign(new Color(a.hex), {dark: b.hex}); } }
  class Size { constructor(width, height) { Object.assign(this, {width, height}); } }
  class Stack { constructor() { this.kids = []; } layoutVertically() { this.vertical = true; } layoutHorizontally() {} centerAlignContent() { this.middle = true; } bottomAlignContent() { this.low = true; } setPadding(...p) { this.pad = p; }
    addStack() { const s = new Stack(); this.kids.push(s); return s; } addSpacer(n) { this.kids.push({gap: n ?? null}); } addText(text) { assert.equal(typeof text, 'string'); const t = {text, centerAlignText() {}}; this.kids.push(t); return t; } }
  class ListWidget extends Stack { constructor() { super(); this.vertical = true; } async presentLarge() {} }
  class Request { constructor(url) { this.url = url; } async loadJSON() { asked.push(this); if (!reply) throw new Error('mất mạng'); this.response = {statusCode: reply.days ? 200 : 401}; return reply; } }
  const asked = [], out = {asked, files}, font = Object.fromEntries(['systemFont', 'mediumSystemFont', 'semiboldSystemFont', 'boldSystemFont'].map((k, i) => [k, size => ({size, weight: [400, 500, 600, 700][i]})]));
  const disk = {joinPath: (a, b) => a + '/' + b, documentsDirectory: () => 'docs', writeString: (f, t) => files.set(f, t), readString: f => files.get(f), fileExists: f => files.has(f), remove: f => files.delete(f)};
  class Now extends Date { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 28, 10, 0); } }
  return {out, api: {Color, Size, ListWidget, Request, Font: font, FileManager: {local: () => disk}, Device: {screenSize: () => new Size(393, 852)}, config: {widgetFamily: kind, runsInWidget: true}, Script: {setWidget: w => { out.widget = w; }, complete() { out.done = true; }}, Date: Now, console: {log() {}}}};
}
async function run(code, kind, reply, files) {
  const {out, api} = scriptable(kind, reply, files), AsyncFunction = (async () => {}).constructor;
  await new AsyncFunction(...Object.keys(api), code)(...Object.values(api)); assert.ok(out.done && out.widget);
  const walk = n => n.text !== undefined ? [n.text] : (n.kids || []).flatMap(walk); return {...out, words: walk(out.widget)};
}
module.exports = {run};
test('Mã widget chạy đủ các cỡ, mất mạng dùng bản đã lưu, khoá hỏng thì xoá bản lưu', async () => {
  const {store, widget} = await world(), {code} = await widget.act(store, ME, 'connect', {hide: ['cg']}), key = keyOf(code), reply = await widget.read(store, 'Bearer ' + key), js = code.replace('__WEB__', 'https://web.example.com');
  const files = new Map();
  for (const kind of ['small', 'medium', 'large', 'extraLarge', 'accessoryInline', 'accessoryCircular', 'accessoryRectangular']) {
    const got = await run(js, kind, reply, files); assert.equal(got.asked[0].headers.Authorization, 'Bearer ' + key); assert.ok(!got.asked[0].url.includes(key), 'khoá không nằm trong đường dẫn'); assert.equal(got.widget.url, 'https://web.example.com/ktd/lich');
    if (process.env.WIDGET_OUT) require('node:fs').writeFileSync(process.env.WIDGET_OUT + '/w-' + kind + '.json', JSON.stringify(got.widget));
  }
  const {words} = await run(js, 'medium', null, files);
  assert.deepEqual(words.slice(0, 3), ['Thứ Hai', '28', 'Âm 20/11']); assert.deepEqual(words.slice(3), ['Nghỉ mẫu', 'đến 02/01', 'Họp mẫu', '14:00', 'Tập mẫu', 'Mai', 'Nhà mẫu: Vẽ tủ', 'T4 30/12', 'Tập mẫu', 'T3 05/01'], 'việc sáng đã qua giờ thì bỏ, việc kéo dài chỉ kể 1 lần');
  const big = (await run(js, 'large', reply)).words; assert.ok(['Tháng 12, 2026', '31', '20/11'].every(t => big.includes(t)));
  assert.match((await run(js, 'medium', {success: false}, files)).words.join(' '), /đã ngắt/); assert.equal(files.size, 0);
  assert.match((await run(js, 'small', null)).words.join(' '), /Chưa tải được/);
});
