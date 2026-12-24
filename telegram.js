// Bot Telegram: mỗi sáng nhắn cho chủ mục KTD việc trong ngày kèm ghi chú; nhắn gì cho bot cũng được trả lời việc hôm nay, có chữ "mai" thì việc ngày mai.
// Cấu hình trên server: TELEGRAM_BOT_TOKEN (lấy từ @BotFather). Telegram gọi vào RENDER_EXTERNAL_URL/api/telegram/webhook, kèm mật mã do server đặt.
const crypto = require('node:crypto');
const {keyFor, PRIVATE} = require('./private-pages');
const {withScheduleWrite} = require('./project-profiles');
const {storeKeyFor} = require('./todo-sync');
const {collect} = require('./ca-nhan/lich-tinh');
const {canChi} = require('./ca-nhan/gia-pha-tinh');
const {getVnHolidayInfo} = require('./holidays-data');

const LINKS = 'ca-nhan-telegram-v1', TIME = /^([01]\d|2[0-3]):[0-5]\d$/, LATE = 180, TODOS = 30;   // {email: {chat, name, hour, last}}; server ngủ quá giờ hẹn thì gửi bù trong 3 tiếng
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (s, max) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > max ? s.slice(0, max - 1) + '…' : s; };
const dm = d => d.slice(8, 10) + '/' + d.slice(5, 7), plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10), mins = t => t.slice(0, 2) * 60 + +t.slice(3, 5);

// src như collect() của lịch, todos = việc cần làm; today để biết việc nào quá hạn. Mỗi dòng tự đóng thẻ nên cắt tin ở chỗ xuống dòng là an toàn
function digest(src, todos, day, today = day) {
  const [d] = collect({...src, holiday: getVnHolidayInfo}, day, day), week = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date(day + 'T00:00:00Z').getUTCDay()];
  const note = text => cut(text, 500) ? '\n    <i>' + esc(cut(text, 500)) + '</i>' : '', part = (name, rows) => rows.length ? '\n\n<b>' + name + ' (' + rows.length + ')</b>\n' + rows.join('\n') : '';
  const own = d.items.filter(x => !x.done).map(x => '• ' + (x.time ? '<b>' + x.time + (x.till ? '–' + x.till : '') + '</b> ' : '') + esc(x.title) + (x.end ? ', đến ' + dm(x.end) : '') + (x.place ? ' (' + esc(x.place) + ')' : '') + note(x.note));
  const work = d.work.map(t => '• ' + esc(t.title) + (t.cal ? ' (' + esc(t.cal) + ')' : '') + (t.end > day ? ', đến ' + dm(t.end) : t.end !== t.start ? ', <b>ngày cuối</b>' : '') + note(t.note));
  const onDay = new Set(d.items.map(x => x.id)), open = (todos || []).filter(t => !t.done && !t.deleted && !onDay.has(String(t.id).replace(/[^a-z0-9]/g, '').slice(0, 18))).sort((a, b) => !!b.star - !!a.star || (a.order || 0) - (b.order || 0));   // việc đã kéo vào lịch hôm đó thì không kể 2 lần
  const todo = open.map(t => (t.star ? '★ ' : '• ') + esc(cut(t.title, 255)) + (t.due ? t.due < today ? ', <b>quá hạn ' + dm(t.due) + '</b>' : ', hạn ' + dm(t.due) : ''));
  return '<b>' + week + ', ' + day.split('-').reverse().join('/') + '</b>\nÂm lịch ' + d.lunar.d + '/' + d.lunar.m + (d.lunar.leap ? ' nhuận' : '') + ' ' + canChi(d.lunar.y) + (d.holiday ? '. ' + esc(d.holiday) : '') +
    part('VIỆC RIÊNG', own) + part('VIỆC CÔNG TY', work) + (todo.length ? part('VIỆC CẦN LÀM', todo).split('\n').slice(0, TODOS + 3).join('\n') + (todo.length > TODOS ? '\n… và ' + (todo.length - TODOS) + ' việc nữa' : '') : '') + (own.length || work.length || todo.length ? '' : '\n\nKhông có việc nào.');
}
function pages(text, max = 4000) {
  const out = ['']; for (const line of text.split('\n')) { if (out.at(-1).length + line.length + 1 > max) out.push(''); out[out.length - 1] += (out.at(-1) ? '\n' : '') + line; }
  return out.filter(Boolean);
}

function telegram({secret, env = process.env, fetchFn = fetch, clock = () => new Date(), allowed = () => true} = {}) {
  const token = (env.TELEGRAM_BOT_TOKEN || '').trim(), base = (env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''), available = !!(token && base);
  const hook = crypto.createHmac('sha256', String(secret)).update('telegram|' + token).digest('hex'), pending = new Map(); let bot = '', ticking = false;
  const vn = () => clock().toLocaleString('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'});   // 2026-12-24 07:00:00
  async function api(method, body = {}) {
    let res; try { res = await fetchFn('https://api.telegram.org/bot' + token + '/' + method, {method: 'POST', signal: AbortSignal.timeout(20000), headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}); }
    catch { throw Object.assign(new Error('Chưa kết nối được với Telegram.'), {status: 502}); }   // lỗi gốc có thể chứa địa chỉ kèm khoá bot nên không chuyển tiếp
    const json = await res.json().catch(() => ({}));
    if (!json.ok) throw Object.assign(new Error(res.status === 401 || res.status === 404 ? 'Khoá bot Telegram không đúng.' : res.status === 403 ? 'Bot đã bị chặn trong Telegram.' : 'Telegram báo lỗi ' + res.status + '.'), {status: 502, blocked: res.status === 403});
    return json.result;
  }
  const links = async store => await store.get(LINKS) || {};
  const save = (store, dataKey, edit) => withScheduleWrite(LINKS, async () => { const all = await links(store), next = edit(all[dataKey]); if (next) all[dataKey] = next; else delete all[dataKey]; await store.put(LINKS, all); });
  async function start() {
    if (!available) return;
    bot = (await api('getMe')).username;
    await api('setWebhook', {url: base + '/api/telegram/webhook', secret_token: hook, allowed_updates: ['message']});
  }
  async function tell(store, dataKey, chat, tomorrow) {
    const today = vn().slice(0, 10), read = async slug => PRIVATE[slug].clean(await store.get(keyFor(slug, dataKey))), work = await store.get(dataKey) || {}, owners = new Map((work.projectOwners || []).map(o => [o.id, o.name]));
    const src = {lich: await read('lich'), mebau: await read('me-bau'), nuoicon: await read('nuoi-con'), giapha: await read('gia-pha'), work: {
      tasks: (work.tasks || []).filter(t => t.progress !== 100 && t.calendarId !== 'cal_todo'), calendars: (work.calendars || []).map(c => ({...c, name: [owners.get(c.ownerId), c.name].filter(Boolean).join(' · ')}))}};
    for (const text of pages(digest(src, (await store.get(storeKeyFor(dataKey)))?.items, tomorrow ? plus(today, 1) : today, today))) await api('sendMessage', {chat_id: chat, text, parse_mode: 'HTML', link_preview_options: {is_disabled: true}});
  }
  // Telegram gọi vào đây. Trả false = không phải Telegram
  async function webhook(store, header, readBody) {
    const a = Buffer.from(String(header || '')), b = Buffer.from(hook); if (!available || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const message = (await readBody())?.message, chat = message?.chat; if (chat?.type !== 'private' || typeof message.text !== 'string') return true;
    const code = /^\/start (\S+)$/.exec(message.text)?.[1], ask = code && pending.get(code);
    if (ask && ask.expires > clock().getTime()) {
      pending.delete(code); const now = vn();
      await save(store, ask.dataKey, old => { const hour = old?.hour || '07:00'; return {chat: chat.id, name: cut(chat.first_name, 60), hour, last: now.slice(11, 16) >= hour ? now.slice(0, 10) : ''}; });
      await api('sendMessage', {chat_id: chat.id, text: 'Đã liên kết. Mỗi sáng em nhắn việc trong ngày ở đây. Nhắn bất kỳ chữ gì để xem việc hôm nay, nhắn "mai" để xem ngày mai.'});
      await tell(store, ask.dataKey, chat.id); return true;
    }
    const mine = Object.entries(await links(store)).find(([dataKey, l]) => l.chat === chat.id && allowed(dataKey));   // người lạ nhắn cho bot: không trả lời gì
    if (mine) await tell(store, mine[0], chat.id, /(^|\s)mai(\s|$)/i.test(message.text));
    return true;
  }
  async function tick(store) {
    if (!available || ticking) return; ticking = true;
    try {
      const now = vn(), today = now.slice(0, 10);
      for (const [dataKey, l] of Object.entries(await links(store))) {
        const late = mins(now.slice(11, 16)) - mins(l.hour); if (!allowed(dataKey) || l.last === today || late < 0 || late > LATE) continue;
        try { await tell(store, dataKey, l.chat); } catch (error) { console.error('[KTD] Chưa nhắn được Telegram:', error.message); if (!error.blocked) continue; }   // lỗi mạng: phút sau thử lại
        await save(store, dataKey, old => old && {...old, last: today});
      }
    } finally { ticking = false; }
  }
  async function status(store, dataKey) { const l = (await links(store))[dataKey]; return {available, linked: !!l, name: l?.name || '', hour: l?.hour || '07:00', last: l?.last || ''}; }
  // Các nút trên trang: connect -> {url}, time {hour}, test, unlink
  async function act(store, dataKey, name, body) {
    if (!available) throw Object.assign(new Error('Máy chủ chưa khai báo khoá bot Telegram.'), {status: 503});
    if (name === 'connect') {
      if (!bot) await start();
      for (const [k, v] of pending) if (v.dataKey === dataKey || v.expires <= clock().getTime()) pending.delete(k);
      const code = crypto.randomBytes(24).toString('base64url'); pending.set(code, {dataKey, expires: clock().getTime() + 10 * 60000});
      return {url: 'https://t.me/' + bot + '?start=' + code};
    }
    if (name === 'unlink') { await save(store, dataKey, () => null); return status(store, dataKey); }
    const l = (await links(store))[dataKey]; if (!l) throw Object.assign(new Error('Chưa liên kết Telegram.'), {status: 400});
    if (name === 'test') await tell(store, dataKey, l.chat);
    else { if (!TIME.test(body?.hour)) throw Object.assign(new Error('Giờ chưa đúng.'), {status: 400}); const now = vn(); await save(store, dataKey, old => old && {...old, hour: body.hour, last: now.slice(11, 16) >= body.hour ? now.slice(0, 10) : old.last}); }   // đổi sang giờ đã qua: bắt đầu từ sáng mai
    return status(store, dataKey);
  }
  return {available, start, tick, webhook, status, act};
}

module.exports = {telegram, digest, pages};
