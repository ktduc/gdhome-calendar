// Widget Lịch cá nhân cho iPhone, chạy trong ứng dụng Scriptable. Mã có khoá riêng của anh: không gửi cho người khác.
// Mất mạng hoặc máy chủ đang ngủ thì dùng bản tải gần nhất trong máy.
const WEB = '__WEB__', KEY = '__KEY__';
const C = (light, dark) => Color.dynamic(new Color(light), new Color(dark));
const BG = C('#fbf8f2', '#1c1d20'), INK = C('#1e293b', '#ececef'), MUTE = C('#6b6f7a', '#a9a9b3'), RED = C('#7d2025', '#ff9a92'), TODAY = new Color('#7d2025');
const WEEK = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'], SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const two = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const add = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); }, wd = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
const dm = day => day.slice(8) + '/' + day.slice(5, 7);
const now = new Date(), today = iso(now), clock = two(now.getHours()) + ':' + two(now.getMinutes());

const fm = FileManager.local(), file = fm.joinPath(fm.documentsDirectory(), 'ktd-lich-widget.json');
let data = null, problem = '';
try {
  const r = new Request(WEB + '/api/lich-widget'); r.headers = {Authorization: 'Bearer ' + KEY}; r.timeoutInterval = 20;
  const got = await r.loadJSON();
  if (r.response.statusCode === 401) { problem = 'Mã widget đã ngắt. Tạo mã mới trong Lịch cá nhân.'; if (fm.fileExists(file)) fm.remove(file); }
  else if (Array.isArray(got.days)) { data = got; fm.writeString(file, JSON.stringify(got)); }
} catch (error) { console.log(String(error)); }
if (!data && !problem) {
  if (fm.fileExists(file)) data = JSON.parse(fm.readString(file)); else problem = 'Chưa tải được lịch, widget sẽ tự thử lại.';
}
const days = new Map((data ? data.days : []).map(d => [d.day, d])), here = days.get(today) || {am: '', le: '', items: []};

// Việc sắp tới: hôm nay gồm cả việc đang kéo dài, các ngày sau chỉ tính ngày bắt đầu; việc hôm nay đã qua giờ thì bỏ
function soon(max) {
  const out = [];
  for (const d of days.values()) {
    if (d.day < today) continue;
    for (const x of d.items) {
      if (d.day !== today && x.a && x.a !== d.day) continue;
      if (d.day === today && !x.b && (x.till || x.time) && (x.till || two(Math.min(23, +x.time.slice(0, 2) + 1)) + x.time.slice(2)) <= clock) continue;
      out.push({...x, day: d.day}); if (out.length === max) return out;
    }
  }
  return out;
}
const when = x => x.day === today ? x.time || (x.b > today ? 'đến ' + dm(x.b) : 'Nay') : x.day === add(today, 1) ? 'Mai' + (x.time ? ' ' + x.time : '') : SHORT[wd(x.day)] + ' ' + dm(x.day);

function text(box, value, font, color, scale = 1) { const t = box.addText(value); t.font = font; t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = scale; return t; }
function row(box, x, size = 13) {
  const line = box.addStack(); line.centerAlignContent();
  const bar = line.addStack(); bar.size = new Size(3, size + 1); bar.cornerRadius = 1.5; bar.backgroundColor = new Color(x.c);
  line.addSpacer(6); text(line, x.t, Font.mediumSystemFont(size), INK); line.addSpacer();
  line.addSpacer(4); text(line, when(x), Font.systemFont(size - 2), x.day === today ? RED : MUTE);
}
function list(box, max, gap = 6, size = 13) {
  const some = soon(max); if (!some.length) text(box, problem || 'Chưa có việc sắp tới', Font.systemFont(12), MUTE).lineLimit = 4;
  some.forEach((x, i) => { if (i) box.addSpacer(gap); row(box, x, size); });
}
function head(box, big) {
  text(box, WEEK[now.getDay()], Font.semiboldSystemFont(13), RED);
  text(box, String(now.getDate()), Font.boldSystemFont(big), INK);
  text(box, here.am ? 'Âm ' + here.am : 'Tháng ' + (now.getMonth() + 1), Font.systemFont(12), MUTE);
}

const w = new ListWidget(), kind = config.widgetFamily || 'large';
w.url = WEB + '/ktd/lich';
if (kind.startsWith('accessory')) {   // màn hình khoá
  const next = soon(2);
  if (kind === 'accessoryInline') w.addText(next[0] ? when(next[0]) + ' ' + next[0].t : 'Âm ' + here.am);
  else if (kind === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    const a = w.addText(String(now.getDate())); a.font = Font.boldSystemFont(22); a.centerAlignText();
    const b = w.addText(here.am); b.font = Font.systemFont(10); b.centerAlignText();
  } else {
    const a = w.addText(SHORT[now.getDay()] + ' ' + dm(today) + (here.am ? ' · Âm ' + here.am : '')); a.font = Font.boldSystemFont(13); a.lineLimit = 1;
    for (const x of next) { const t = w.addText(when(x) + ' ' + x.t); t.font = Font.systemFont(12); t.lineLimit = 1; }
    if (!next.length) w.addText(problem || 'Chưa có việc sắp tới').font = Font.systemFont(12);
  }
} else {
  w.backgroundColor = BG;
  if (kind === 'small') {
    w.setPadding(13, 13, 13, 13); head(w, 34); w.addSpacer();
    list(w, 2, 5, 12);
  } else if (kind === 'medium') {
    w.setPadding(14, 14, 14, 14);
    const cols = w.addStack(), left = cols.addStack(); left.layoutVertically(); left.size = new Size(84, 0);
    head(left, 40); if (here.le) { left.addSpacer(4); text(left, here.le, Font.mediumSystemFont(11), RED).lineLimit = 2; } left.addSpacer();
    cols.addSpacer(10); const right = cols.addStack(); right.layoutVertically(); list(right, 5, 7); right.addSpacer();
  } else {
    w.setPadding(14, 14, 14, 14);
    const screen = Math.min(Device.screenSize().width, Device.screenSize().height), wide = screen * .84 - 28, cell = Math.floor(wide / 7), month = today.slice(0, 7), first = month + '-01';
    const top = w.addStack(); top.bottomAlignContent(); text(top, 'Tháng ' + (now.getMonth() + 1) + ', ' + now.getFullYear(), Font.boldSystemFont(16), RED); top.addSpacer(); text(top, here.le || (here.am ? 'Âm lịch ' + here.am : ''), Font.systemFont(12), MUTE);
    w.addSpacer(6);
    const line = () => { const s = w.addStack(); s.addSpacer(); return s; }, box = (s, high) => { const b = s.addStack(); b.size = new Size(cell, high); b.layoutVertically(); b.centerAlignContent(); return b; };
    const mid = (b, fill) => { const s = b.addStack(); s.addSpacer(); fill(s); s.addSpacer(); };
    let s = line(); for (const name of [...SHORT.slice(1), SHORT[0]]) mid(box(s, 15), r => text(r, name, Font.semiboldSystemFont(10), name === 'CN' ? RED : MUTE)); s.addSpacer();
    let day = add(first, -((wd(first) + 6) % 7)), weeks = 0;
    while (day.slice(0, 7) <= month) {
      s = line();
      for (let i = 0; i < 7; i++, day = add(day, 1)) {
        const b = box(s, 29), d = days.get(day), on = day === today, inside = day.slice(0, 7) === month;
        if (!inside) continue;
        if (on) { b.backgroundColor = TODAY; b.cornerRadius = 7; }
        mid(b, r => text(r, String(+day.slice(8)), Font.semiboldSystemFont(14), on ? Color.white() : i === 6 || d && d.le ? RED : INK));
        mid(b, r => { r.centerAlignContent(); if (d && d.items.length) { const dot = r.addStack(); dot.size = new Size(4, 4); dot.cornerRadius = 2; dot.backgroundColor = on ? Color.white() : new Color(d.items[0].c); r.addSpacer(2); } text(r, d ? d.am : ' ', Font.systemFont(8), on ? Color.white() : MUTE); });
      }
      s.addSpacer(); weeks++;
    }
    w.addSpacer(8);
    list(w, Math.max(2, Math.floor((wide + 28) * 1.03 / 21 - (75 + weeks * 29) / 21)), 5); w.addSpacer();
  }
}
w.refreshAfterDate = new Date(Math.min(now.getTime() + 30 * 60e3, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 1).getTime()));
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(w); else await w.presentLarge();
Script.complete();
