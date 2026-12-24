// Cây gia phả, phần tính không đụng tới trang: ngày âm, tuổi âm, xưng hô. Server ghép trước gia-pha.js
(() => {
  // Âm lịch theo giờ Việt Nam (thuật toán Hồ Ngọc Đức). Không dùng Intl 'chinese' vì đó là lịch Trung Quốc, lệch lịch Việt vài năm (vd đầu 1985 lệch cả tháng)
  const RAD = Math.PI / 180, {sin, floor} = Math, TZ = 7 / 24;
  const jd = (d, m, y) => { const a = floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + floor((153 * mm + 2) / 5) + 365 * yy + floor(yy / 4) - floor(yy / 100) + floor(yy / 400) - 32045; };
  function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, M = (359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3) * RAD;
    const N = (306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3) * RAD, F = (21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3) * RAD;
    const mean = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * sin((166.56 + 132.87 * T - 0.009173 * T2) * RAD);
    const fix = (0.1734 - 0.000393 * T) * sin(M) + 0.0021 * sin(2 * M) - 0.4068 * sin(N) + 0.0161 * sin(2 * N) - 0.0004 * sin(3 * N) + 0.0104 * sin(2 * F) - 0.0051 * sin(M + N) - 0.0074 * sin(M - N) +
      0.0004 * sin(2 * F + M) - 0.0004 * sin(2 * F - M) - 0.0006 * sin(2 * F + N) + 0.0010 * sin(2 * F - N) + 0.0005 * sin(2 * N + M);
    const delta = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
    return floor(mean + fix - delta + 0.5 + TZ);
  }
  // Cung hoàng đạo mặt trời (0-11) lúc bắt đầu ngày
  function sun(day) {
    const T = (day - 0.5 - TZ - 2451545) / 36525, T2 = T * T, M = (357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2) * RAD;
    const L = 280.46645 + 36000.76983 * T + 0.0003032 * T2 + (1.9146 - 0.004817 * T - 0.000014 * T2) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.00029 * sin(3 * M);
    return floor((L - 360 * floor(L / 360)) / 30);
  }
  function month11(y) { const k = floor((jd(31, 12, y) - 2415021) / 29.530588853), nm = newMoon(k); return sun(nm) >= 9 ? newMoon(k - 1) : nm; }
  function leapAt(a11) {
    const k = floor((a11 - 2415021.076998695) / 29.530588853 + 0.5); let i = 1, last, arc = sun(newMoon(k + 1));
    do { last = arc; arc = sun(newMoon(k + ++i)); } while (arc !== last && i < 14);
    return i - 1;
  }
  function lunar(d, m, y) {
    const day = jd(d, m, y), k = floor((day - 2415021.076998695) / 29.530588853); let start = newMoon(k + 1); if (start > day) start = newMoon(k);
    let a11 = month11(y), b11 = a11, year = y; if (a11 >= start) a11 = month11(y - 1); else { year = y + 1; b11 = month11(y + 1); }
    const diff = floor((start - a11) / 29); let month = diff + 11, leap = false;
    if (b11 - a11 > 365) { const at = leapAt(a11); if (diff >= at) { month = diff + 10; leap = diff === at; } }
    if (month > 12) month -= 12;
    if (month >= 11 && diff < 4) year--;
    return {d: day - start + 1, m: month, y: year, leap};
  }
  const canChi = y => ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'][(y + 6) % 10] + ' ' + ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'][(y + 8) % 12];
  // Mệnh (nạp âm) theo năm âm lúc sinh: cứ 2 năm 1 mệnh, vòng 60 năm bắt đầu từ Giáp Tý
  const MENH = 'Hải Trung Kim,Lư Trung Hỏa,Đại Lâm Mộc,Lộ Bàng Thổ,Kiếm Phong Kim,Sơn Đầu Hỏa,Giản Hạ Thủy,Thành Đầu Thổ,Bạch Lạp Kim,Dương Liễu Mộc,Tuyền Trung Thủy,Ốc Thượng Thổ,Tích Lịch Hỏa,Tùng Bách Mộc,Trường Lưu Thủy,Sa Trung Kim,Sơn Hạ Hỏa,Bình Địa Mộc,Bích Thượng Thổ,Kim Bạch Kim,Phú Đăng Hỏa,Thiên Hà Thủy,Đại Trạch Thổ,Thoa Xuyến Kim,Tang Đố Mộc,Đại Khê Thủy,Sa Trung Thổ,Thiên Thượng Hỏa,Thạch Lựu Mộc,Đại Hải Thủy'.split(',');
  const menh = text => { const w = when(text); return w ? MENH[Math.floor((w.y - 4) % 60 / 2)] : ''; };
  // 'yyyy-mm-dd' dương lịch nếu gõ đủ ngày tháng năm, không thì ''
  function solar(text) {
    const s = String(text || ''), iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), vn = /(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/.exec(s), part = iso ? [iso[3], iso[2], iso[1]] : vn?.slice(1);
    if (!part) return '';
    const [d, m, y] = part.map(Number), real = new Date(Date.UTC(y, m - 1, d));
    return y > 1800 && real.getUTCMonth() === m - 1 && real.getUTCDate() === d ? real.toISOString().slice(0, 10) : '';
  }
  // Chữ người dùng gõ -> {y, date:{d,m,y,leap} nếu đủ ngày tháng}; chỉ có năm thì coi là năm âm. Không đọc được -> null
  function when(text) {
    const at = solar(text), year = /\d{4}/.exec(text || '');
    if (at) { const [y, m, d] = at.split('-').map(Number), date = lunar(d, m, y); return {y: date.y, date}; }
    return year && +year[0] > 1000 ? {y: +year[0]} : null;
  }
  // 'Âm: 17/2 Canh Ngọ' | 'Năm Canh Ngọ' | ''
  const lunarText = text => { const w = when(text); return !w ? '' : w.date ? 'Âm: ' + w.date.d + '/' + w.date.m + (w.date.leap ? ' nhuận ' : ' ') + canChi(w.y) : 'Năm ' + canChi(w.y); };
  const today = (now = new Date()) => { const [y, m, d] = new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now).split('-').map(Number); return lunar(d, m, y); };
  // Tuổi thật (không cộng tuổi mụ), day = hôm nay 'yyyy-mm-dd'; người đã mất thì tính tới lúc mất. Đủ ngày tháng cả 2 đầu thì xét đã qua sinh nhật chưa, không thì năm trừ năm. null = chưa đủ thông tin
  function age(p, day) {
    const read = text => solar(text) || /\d{4}/.exec(text || '')?.[0] || '', a = read(p.birth), b = p.gone ? read(p.death) : day;
    if (!a || !b) return null;
    const n = b.slice(0, 4) - a.slice(0, 4) - (a[9] && b[9] && b.slice(5) < a.slice(5) ? 1 : 0);
    return n < 0 ? null : n;
  }
  // dưới 5 tuổi mà đủ ngày tháng thì kèm số tháng lẻ: '3 tuổi 2 tháng', '7 tháng'
  function ageWords(p, day) {
    const n = age(p, day), a = solar(p.birth), b = p.gone ? solar(p.death) : day; if (n === null) return '';
    const odd = n < 5 && a && b ? ((b.slice(5, 7) - a.slice(5, 7) - (b.slice(8) < a.slice(8) ? 1 : 0)) + 24) % 12 : 0;
    return [n && n + ' tuổi', odd && odd + ' tháng'].filter(Boolean).join(' ') || (a && b ? 'dưới 1 tháng' : 'dưới 1 tuổi');
  }
  const ageText = (p, day) => { const text = ageWords(p, day); return text && p.gone ? (age(p, day) ? 'mất năm ' : 'mất lúc ') + text : text; };
  // 'Ất Hợi - 31 tuổi': tuổi con gì theo năm âm lúc sinh, kèm tuổi thật
  // Lớp đang học, tính theo năm sinh: tròn 6 tuổi trong năm thì tháng 9 vào lớp 1; hè vẫn tính lớp vừa học xong
  const grade = (p, day) => { const born = /\d{4}/.exec(p.birth || ''), n = born && !p.gone ? day.slice(0, 4) - (day.slice(5, 7) < 9 ? 1 : 0) - born[0] - 5 : 0; return n >= 1 && n <= 12 ? 'lớp ' + n : ''; };
  const ageTag = (p, day) => { const w = when(p.birth); return [w && canChi(w.y), ageText(p, day), grade(p, day)].filter(Boolean).join(' - '); };

  // Số thứ tự con: đã ghi thì giữ; chưa ghi thì lấy số nhỏ nhất còn trống theo năm sinh rồi thứ tự nhập
  const father = (p, by) => { const up = p.parents.map(id => by.get(id)).filter(Boolean); return up.find(x => x.sex === 'm') || up[0]; };
  function number(by) {
    const groups = new Map();
    for (const p of by.values()) { const f = father(p, by); if (f) groups.get(f.id)?.push(p) || groups.set(f.id, [p]); }
    for (const list of groups.values()) {
      const used = new Set(list.map(p => p.rank).filter(Boolean)); let n = 0;
      for (const p of list) p.seq = p.rank || 0;
      for (const p of list.filter(p => !p.rank).sort((a, b) => (when(a.birth)?.y || 9999) - (when(b.birth)?.y || 9999) || a.i - b.i)) { do n++; while (used.has(n)); p.seq = n; }
    }
  }
  const older = (a, b) => {   // a là anh / chị của b? Khác mẹ (cha) thì so năm sinh trước vì có thể mỗi bà đánh số riêng
    const ya = when(a.birth)?.y, yb = when(b.birth)?.y, year = ya && yb && ya !== yb ? ya - yb : 0, seq = (a.seq || 0) - (b.seq || 0);
    return ((a.parents.length > 1 && b.parents.length > 1 && a.parents.some(id => !b.parents.includes(id)) ? year || seq : seq || year) || a.i - b.i) < 0;
  };

  // ---- Xưng hô (lối miền Bắc): a gọi b là gì. ix = {by, spouses(id), kids(id)}. Trả {call: gọi là, title: tên quan hệ, rel: giải thích, via} hoặc null
  function chains(id, by) {   // mọi bề trên -> đường đi [a, cha/mẹ, ông/bà, …]
    const out = new Map([[id, [id]]]);
    for (const queue = [id]; queue.length;) { const at = queue.shift(); for (const up of by.get(at).parents) if (by.has(up) && !out.has(up)) { out.set(up, [...out.get(at), up]); queue.push(up); } }
    return out;
  }
  const DOWN = ['', 'con', 'cháu', 'chắt', 'chút', 'chít'];
  function blood(a, b, ix) {
    const {by} = ix, A = chains(a.id, by), B = chains(b.id, by), male = b.sex !== 'f';
    let top = null; for (const [id, up] of A) if (B.has(id) && (!top || up.length + B.get(id).length < top.up.length + top.down.length)) top = {id, up, down: B.get(id)};
    if (!top) return null;
    const u = top.up.length - 1, d = top.down.length - 1, g = u - d, at = (path, i) => by.get(path[i]);
    const side = u > 0 ? (at(top.up, 1).sex === 'f' ? 'ngoại' : 'nội') : '', elder = u && d ? older(at(top.down, d - 1), at(top.up, u - 1)) : false;
    const line = d === 1 ? (male ? 'con trai' : 'con gái') : d === 2 ? 'cháu ' + (at(top.down, 1).sex === 'f' ? 'ngoại' : 'nội') : '';
    if (!u) return {call: DOWN[Math.min(d, 5)], title: line || DOWN[Math.min(d, 5)], rel: line || 'dưới ' + d + ' đời', g};
    if (!d) return u === 1 ? {call: male ? 'bố' : 'mẹ', title: male ? 'bố' : 'mẹ', rel: male ? 'bố' : 'mẹ', g} : u === 2 ? {call: male ? 'ông' : 'bà', title: (male ? 'ông ' : 'bà ') + side, rel: (male ? 'ông ' : 'bà ') + side, g} : {call: u === 3 ? 'cụ' : u === 4 ? 'kỵ' : 'tổ', title: (u === 3 ? 'cụ ' : u === 4 ? 'kỵ ' : 'tổ tiên ') + (male ? 'ông' : 'bà'), rel: (u === 3 ? 'cụ ' : u === 4 ? 'kỵ ' : 'tổ tiên ') + (male ? 'ông' : 'bà') + ', trên ' + u + ' đời', g};
    const sib = (male ? (elder ? 'anh' : 'em') : elder ? 'chị' : 'em'), kin = d === 1 ? sib + (elder ? (male ? ' trai' : ' gái') : male ? ' trai' : ' gái') : sib + ' họ', via = d === 1 && u === 1 ? '' : top.id;
    if (!g) {
      const half = u === 1 && a.parents.length > 1 && b.parents.length > 1 && a.parents.some(id => !b.parents.includes(id)) ? (at(top.up, 1).sex === 'f' ? ' cùng mẹ khác cha' : ' cùng cha khác mẹ') : '';
      return {call: sib, title: u > 1 ? sib + ' họ' : half ? sib + half : kin + ' ruột', rel: u === 1 ? sib + (male ? ' trai' : ' gái') + half : sib + ' họ', via, g};
    }
    if (g > 0) {
      const p = at(top.up, g), mom = p.sex === 'f';   // người cùng đời với b trên nhánh của a
      const name = g === 1 ? (mom ? 'mẹ' : 'bố') : g === 2 ? (mom ? 'bà ' : 'ông ') + side : g === 3 ? 'cụ' : 'kỵ';
      const word = elder ? 'bác' : mom ? (male ? 'cậu' : 'dì') : male ? 'chú' : 'cô', far = d > 1 ? ' họ' : '';
      return {title: g === 1 ? word + (far || ' ruột') : g === 2 ? (male ? 'ông ' : 'bà ') + word + far : (g === 3 ? 'cụ' : 'kỵ') + ' họ', call: g === 1 ? word : g === 2 ? (male ? 'ông' : 'bà') : g === 3 ? 'cụ' : 'kỵ', rel: kin + ' của ' + name, via, g};
    }
    const low = g > -3 ? 'cháu' : DOWN[Math.min(-g, 5)];
    return {call: low, title: low + (u > 1 ? ' họ' : g === -1 ? ' ruột' : ''), rel: (d - u === 1 ? 'con' : low) + ' của ' + sib2(a, top, by), via, g};
  }
  // người cùng đời với a trên nhánh của b: 'em trai', 'anh họ'…
  function sib2(a, top, by) {
    const u = top.up.length - 1, d = top.down.length - 1, x = by.get(top.down[d - u]), up = older(by.get(top.down[d - 1]), by.get(top.up[u - 1]));
    return (up ? (x.sex === 'f' ? 'chị' : 'anh') : 'em') + (u === 1 ? (x.sex === 'f' ? ' gái' : ' trai') : ' họ');
  }
  // vợ / chồng của người mà a gọi là k.call thì a gọi là gì
  const IN = {bác: 'bác', chú: 'thím', cô: 'chú', cậu: 'mợ', dì: 'chú', em: 'em', con: 'con', cháu: 'cháu', chắt: 'chắt', chút: 'chút', chít: 'chít', cụ: 'cụ', kỵ: 'kỵ', tổ: 'tổ'};
  // tên quan hệ của vợ / chồng người đó: anh rể, chị dâu, em rể, thím, mợ…
  function inLawTitle(k, male) {
    const far = / họ$/.test(k.title) ? ' họ' : '', mate = male ? ' rể' : ' dâu';
    if (k.call === 'anh' || k.call === 'chị') return (male ? 'anh rể' : 'chị dâu') + far;
    if (['em', 'bác', 'con', 'cháu', 'chắt', 'chút', 'chít'].includes(k.call)) return k.call + mate + far;
    return ({chú: 'thím', cậu: 'mợ', cô: 'dượng', dì: 'dượng'}[k.call] || (male ? 'chồng' : 'vợ') + ' của ' + k.title) + (/^(chú|cậu|cô|dì)$/.test(k.call) ? far : '');
  }
  function inLaw(k, b) {
    const male = b.sex !== 'f';
    if (k.call === 'bố' || k.call === 'mẹ') return {call: male ? 'bố (dượng)' : 'mẹ (dì)', rel: male ? 'bố dượng' : 'mẹ kế'};
    if (k.call === 'ông' || k.call === 'bà') return {call: male ? 'ông' : 'bà'};
    if (k.call === 'anh' || k.call === 'chị') return {call: male ? 'anh' : 'chị', rel: k.rel === 'anh trai' || k.rel === 'chị gái' ? (male ? 'anh rể' : 'chị dâu') : ''};
    return {call: IN[k.call] || k.call, rel: k.call === 'em' && !/họ/.test(k.rel) ? (male ? 'em rể' : 'em dâu') : k.rel.startsWith('con ') && k.call === 'con' ? (male ? 'con rể' : 'con dâu') : ''};
  }
  function kin(aId, bId, ix) {
    const {by, spouses, kids} = ix, a = by.get(aId), b = by.get(bId), man = b.sex !== 'f', mate = man ? 'chồng' : 'vợ';
    if (!a || !b || a === b) return null;
    if (spouses(a.id).includes(b.id)) return {call: man ? 'anh' : 'em', title: mate, rel: mate};
    const own = blood(a, b, ix); if (own) return own;
    for (const x of spouses(b.id).map(id => by.get(id))) { const k = blood(a, x, ix); if (k) { const r = inLaw(k, b); return {...r, title: k.call === 'bố' || k.call === 'mẹ' ? r.rel : inLawTitle(k, man), rel: r.rel || mate + ' của ' + k.rel, via: k.via}; } }
    for (const s of spouses(a.id).map(id => by.get(id))) {
      const same = spouses(s.id);
      if (same.includes(b.id)) return {call: same.indexOf(b.id) > same.indexOf(a.id) ? 'em' : man ? 'anh' : 'chị', title: s.sex === 'f' ? 'chồng cùng vợ' : 'vợ cùng chồng', rel: s.sex === 'f' ? 'cùng vợ' : 'cùng chồng'};
      const of = s.sex === 'f' ? 'vợ' : 'chồng', k = blood(s, b, ix);
      // bố vợ, anh vợ, em chồng…; xa hơn thì ghi rõ bên nào
      const title = !k ? '' : k.call === 'con' ? 'con riêng của ' + of : k.call === 'bố' || k.call === 'mẹ' || / ruột$/.test(k.title) && !k.g ? k.call + ' ' + of : k.title + ' bên ' + of;
      if (k) return {call: k.call, title, rel: k.call === 'con' ? 'con riêng của ' + of : k.rel + (/ của | họ/.test(k.rel) ? ', bên ' : ' của ') + of, via: k.via};
      for (const x of spouses(b.id).map(id => by.get(id))) { const kx = blood(s, x, ix); if (kx) { const r = inLaw(kx, b); const pals = kx.g ? '' : man && a.sex !== 'f' && of === 'vợ' ? ', anh em cọc chèo' : !man && a.sex === 'f' && of === 'chồng' ? ', chị em dâu' : ''; return {call: r.call, title: (kx.call === 'bố' || kx.call === 'mẹ' ? r.rel : inLawTitle(kx, man)) + ' bên ' + of, rel: mate + ' của ' + kx.rel + ', bên ' + of + pals, via: kx.via}; } }
    }
    if (kids(a.id).some(k => spouses(k.id).some(s => by.get(s).parents.includes(b.id)))) return {call: man ? 'ông' : 'bà', title: (man ? 'ông' : 'bà') + ' thông gia', rel: 'thông gia (' + (man ? 'bố' : 'mẹ') + ' của con dâu, con rể)'};
    return null;
  }
  // Tuổi b so với a theo năm âm: số dương = b nhiều tuổi hơn; null = thiếu năm sinh
  const gap = (a, b) => { const x = when(a.birth), y = when(b.birth); return x && y ? x.y - y.y : null; };

  const api = {lunar, canChi, solar, when, lunarText, today, age, ageText, ageTag, menh, grade, number, father, kin, gap};
  if (typeof module === 'object' && module.exports) module.exports = api; else window.GDHomeGiaPha = api;
})();
