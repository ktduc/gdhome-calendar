// Widget Lịch cá nhân trên iPhone (chạy trong ứng dụng Scriptable, mã ở ca-nhan/widget-iphone.js).
// Widget không đăng nhập được Google nên dùng khoá riêng: chỉ đọc, chỉ xem được tên, giờ, màu của việc (không có ghi chú, địa điểm). Máy chủ chỉ giữ dấu băm của khoá, ngắt là hết xem ngay.
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const {calendarSource} = require('./private-pages');
const {withScheduleWrite} = require('./project-profiles');
const {collect} = require('./ca-nhan/lich-tinh');
const {getVnHolidayInfo} = require('./holidays-data');
const {COLOR_PALETTES} = require('./palettes');

const LINKS = 'ca-nhan-widget-v1', HIDE = ['care', 'gio', 'sn', 'dn', 'work', 'cg', 'w', 'm', 'y'], AHEAD = 75;   // {email: {hash, at, hide}}
const DOT = {care: '#2f9468', gio: '#c08018', sn: '#3f8cc4', dn: '#8d6cc2', cg: '#c8453c', work: '#8a8a93'};   // sáng tối đều nhìn rõ
const hash = key => crypto.createHash('sha256').update(key).digest('hex'), cut = s => String(s || '').slice(0, 80);
const vnDay = now => now.toLocaleDateString('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}), plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// -> [{day, am: 'd/m' âm lịch, le: ngày lễ, items: [{t: tên, time, till, c: màu, a, b: ngày đầu và cuối nếu kéo dài}]}], việc đã xong không kể
function view(src, hide, today) {
  const off = new Set(hide), {tones, palette} = src.lich, color = (k, own) => tones[k] || (/^#[0-9a-f]{6}$/i.test(own) ? own : DOT[k]);
  const first = today.slice(0, 8) + '01', from = plus(first, -((new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const shown = x => x.kind === 'own' ? !x.done && !off.has(x.rep === 'l' ? 'y' : x.rep) : !off.has(x.kind);
  return collect({...src, work: off.has('work') ? null : src.work, church: !off.has('cg'), holiday: getVnHolidayInfo}, from, plus(today, AHEAD)).map(d => ({day: d.day, am: d.lunar.d + '/' + d.lunar.m, le: d.holiday, items: [
    ...d.items.filter(shown).map(x => ({t: cut(x.title), c: x.kind === 'own' ? COLOR_PALETTES[palette][x.color] : color(x.kind), ...(x.time && {time: x.time}), ...(x.till && {till: x.till}), ...(x.end && {a: x.date, b: x.end})})),
    ...d.work.map(t => ({t: cut((t.job ? t.job + ': ' : '') + t.title), c: color('work', t.color), ...(t.end > t.start && {a: t.start, b: t.end})})),
  ]}));
}

function lichWidget({allowed = () => true, clock = () => new Date()} = {}) {
  const links = async store => await store.get(LINKS) || {};
  const save = (store, dataKey, next) => withScheduleWrite(LINKS, async () => { const all = await links(store), l = next(all[dataKey]); if (l) all[dataKey] = l; else delete all[dataKey]; await store.put(LINKS, all); });
  const status = async (store, dataKey) => { const l = (await links(store))[dataKey]; return {linked: !!l, at: l?.at || ''}; };
  // connect {hide} -> {code}: khoá mới, mã cũ hết dùng; show {hide}: đổi mục hiện, giữ khoá; unlink
  async function act(store, dataKey, name, body) {
    const hide = Array.isArray(body?.hide) ? HIDE.filter(k => body.hide.includes(k)) : [];
    if (name === 'connect') {
      const key = crypto.randomBytes(32).toString('base64url'), code = await fs.readFile(path.join(__dirname, 'ca-nhan', 'widget-iphone.js'), 'utf8');
      await save(store, dataKey, () => ({hash: hash(key), at: vnDay(clock()), hide}));
      return {...await status(store, dataKey), code: code.replace('__KEY__', key)};
    }
    await save(store, dataKey, old => name === 'show' && old && {...old, hide});
    return status(store, dataKey);
  }
  // Widget gọi vào đây; null = khoá sai hoặc đã ngắt
  async function read(store, header) {
    const key = /^Bearer ([\w-]{43})$/.exec(header || '')?.[1], mine = key && Object.entries(await links(store)).find(([dataKey, l]) => l.hash === hash(key) && allowed(dataKey));
    return mine ? {days: view(await calendarSource(store, mine[0]), mine[1].hide, vnDay(clock()))} : null;
  }
  return {status, act, read};
}

module.exports = {lichWidget, view};
