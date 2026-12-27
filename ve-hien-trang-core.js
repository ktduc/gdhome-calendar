// Vẽ hiện trạng – phần lõi dùng chung trình duyệt + Node (test): đọc lệnh, hình học tường, nét vẽ, xuất DXF.
// Đơn vị mm, trục x sang phải, y xuống dưới (như SVG). Điểm phòng = mặt trong tường (thông thủy), tường dày ra phía ngoài.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GDPlanCore = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const uid = () => Math.random().toString(36).slice(2, 10);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const len = a => Math.hypot(a[0], a[1]);
  const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
  const round = (v, step = 1) => Math.round(v / step) * step;

  // ---------- Đọc số / lệnh (gõ hoặc giọng nói) ----------
  const DIGIT = {khong: 0, không: 0, một: 1, mot: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, bon: 4, tư: 4, năm: 5, nam: 5, lăm: 5, lam: 5, sáu: 6, sau: 6, bảy: 7, bay: 7, bẩy: 7, tám: 8, tam: 8, chín: 9, chin: 9};
  // "một nghìn năm trăm" = 1500, "nghìn rưỡi" = 1500, "hai nghìn tư" = 2400, "ba trăm tư" = 340
  function wordsToNumber(words) {
    let total = 0, section = 0, pending = null, last = 1, used = false;
    for (const w of words) {
      if (w in DIGIT) { pending = DIGIT[w]; used = true; }
      else if (w === 'mười' || w === 'muoi') { section += 10; pending = null; last = 1; used = true; }
      else if (w === 'mươi') { section += (pending ?? 1) * 10; pending = null; last = 1; used = true; }
      else if (w === 'trăm' || w === 'tram') { section += (pending ?? 1) * 100; pending = null; last = 100; used = true; }
      else if (['nghìn', 'nghin', 'ngàn', 'ngan'].includes(w)) { total += (section + (pending ?? (section ? 0 : 1))) * 1000; section = 0; pending = null; last = 1000; used = true; }
      else if (w === 'rưỡi' || w === 'ruoi') { section += last / 2; pending = null; last = 1; }
      else if (w === 'linh' || w === 'lẻ') { last = 10; }
      else return null;
    }
    if (!used) return null;
    if (pending != null) section += last >= 10 && section % last === 0 ? pending * last / 10 : pending;
    return total + section;
  }
  const UNIT_M = ['m', 'mét', 'met', 'thước'], UNIT_CM = ['cm', 'phân', 'phan', 'xăng', 'xen'], UNIT_MM = ['mm', 'li', 'ly'];
  // Tách chữ thành dãy {num}/{word}; số dạng 1.500 = 1500, 8,5 = 8.5
  function tokens(text) {
    const out = [];
    const raw = String(text || '').toLowerCase().normalize('NFC').replace(/(\d)\s*\+\s*(\d)/g, '$1+$2').replace(/(\d)(mm|cm|m)(?=\d)/g, '$1 $2 ').replace(/(\d)(m|mm|cm)\b/g, '$1 $2').split(/[\s;]+/).filter(Boolean);
    let words = [];
    const flush = () => { if (!words.length) return; const n = wordsToNumber(words); if (n != null) out.push({num: n}); else words.forEach(w => out.push({word: w})); words = []; };
    for (const t of raw) {
      const w = t.replace(/[.,!?]+$/, '');
      if (/^\d[\d.,+]*$/.test(w)) {
        flush();
        const sum = w.split('+').reduce((s, part) => s + (/^\d{1,3}(\.\d{3})+$/.test(part) ? Number(part.replace(/\./g, '')) : Number(part.replace(',', '.'))), 0);
        out.push({num: sum, raw: w});
      } else if (wordsToNumber([w]) != null || ['trăm', 'mươi', 'mười', 'nghìn', 'ngàn', 'rưỡi', 'linh', 'lẻ'].includes(w)) words.push(w);
      else { flush(); out.push({word: w}); }
    }
    flush();
    return out;
  }
  // Gom số + đơn vị: "3 mét 5" = 3500, "8,5 m" = 8500, "35 phân" = 350, mặc định mm
  function lengths(toks) {
    const out = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t.num == null) { out.push(t); continue; }
      const next = toks[i + 1]?.word;
      if (UNIT_M.includes(next)) {
        let mm = t.num * 1000;
        const frac = toks[i + 2];
        if (frac?.word === 'rưỡi' || frac?.word === 'ruoi') { mm += 500; i++; }
        else if (frac?.num != null && !UNIT_M.concat(UNIT_CM, UNIT_MM).includes(toks[i + 3]?.word)) { mm += Number('0.' + String(frac.raw || frac.num).replace(/\D/g, '')) * 1000; i++; }
        out.push({len: Math.round(mm)}); i++;
      } else if (UNIT_CM.includes(next)) { out.push({len: Math.round(t.num * 10)}); i++; }
      else if (UNIT_MM.includes(next)) { out.push({len: Math.round(t.num)}); i++; }
      else out.push({len: t.num < 100 && !Number.isInteger(t.num) ? t.num : Math.round(t.num)});   // 3,5 không đơn vị: để người gọi hiểu là mét
    }
    return out;
  }
  const PHRASES = [
    [/cửa\s*sổ|cua\s*so/g, ' #window '], [/cửa\s*đi|cua\s*di|cửa\s*chính|\bcửa\b/g, ' #door '], [/lối\s*đi|loi\s*di|ô\s*mở|o\s*mo/g, ' #open '],
    [/kết\s*thúc|ket\s*thuc|xong/g, ' #finish '], [/khép\s*kín|khep\s*kin|đóng\s*lại/g, ' #close '], [/tiếp\s*tục|tiep\s*tuc|vẽ\s*tiếp/g, ' #continue '],
    [/quay\s*lại|hoàn\s*tác|hoan\s*tac|xoá\s*đoạn|xóa\s*đoạn/g, ' #undo '], [/gợi\s*ý|goi\s*y/g, ' #suggest '], [/\bvách\b|\bvach\b/g, ' #partition '],
    [/\bdọc\b|\bdoc\b/g, ' #v '], [/\bngang\b/g, ' #h '], [/\blên\b|\blen\b|\btrên\b/g, ' #up '], [/\bxuống\b|\bxuong\b|\bdưới\b/g, ' #down '],
    [/\btrái\b|\btrai\b/g, ' #left '], [/\bphải\b|\bphai\b/g, ' #right '], [/\bdừng\b|\bdung\b|tắt\s*micro/g, ' #stop ']
  ];
  // -> [{type:'seg', dir, len, kind}] | {type:'kind', kind} | {type:'finish'|'close'|'continue'|'undo'|'suggest'|'stop'}
  function parseCommand(text) {
    let s = ' ' + String(text || '').toLowerCase().normalize('NFC') + ' ';
    for (const [re, tag] of PHRASES) s = s.replace(re, tag);
    const items = lengths(tokens(s));
    const actions = [];
    let dir = null, kind = null;
    const KIND = {'#window': 'window', '#door': 'door', '#open': 'open', '#partition': 'partition'};
    const DIRS = ['#v', '#h', '#up', '#down', '#left', '#right'];
    for (const it of items) {
      if (it.len != null) {
        if (actions.length && actions[actions.length - 1].type === 'seg' && actions[actions.length - 1].len == null) actions[actions.length - 1].len = it.len;
        else actions.push({type: 'seg', dir, len: it.len, kind});
        dir = null; kind = null;
      } else if (DIRS.includes(it.word)) {
        const d = it.word.slice(1);
        const lastSeg = actions[actions.length - 1];
        if (lastSeg?.type === 'seg' && lastSeg.len == null) lastSeg.dir = d; else actions.push({type: 'seg', dir: d, len: null, kind: null});
      } else if (KIND[it.word]) {
        const lastSeg = actions[actions.length - 1];
        if (lastSeg?.type === 'seg' && !lastSeg.kind) lastSeg.kind = KIND[it.word];   // "1200 cửa sổ" / "dọc 1200 cửa sổ"
        else if (KIND[it.word] === 'partition') actions.push({type: 'kind', kind: 'partition'});
        else actions.push({type: 'kind', kind: KIND[it.word]});
      } else if (['#finish', '#close', '#continue', '#undo', '#suggest', '#stop'].includes(it.word)) actions.push({type: it.word.slice(1)});
    }
    return actions.filter(a => a.type !== 'seg' || a.len != null || a.dir);
  }
  // Hướng của 1 lệnh: dọc lần đầu đi lên rồi đảo chiều so với đoạn dọc trước; ngang lần đầu sang phải
  function stepVector(dir, prev, lastV, lastH) {
    switch (dir) {
      case 'up': return [0, -1];
      case 'down': return [0, 1];
      case 'left': return [-1, 0];
      case 'right': return [1, 0];
      case 'v': return lastV ? [0, -lastV[1]] : [0, -1];
      case 'h': return lastH ? [-lastH[0], 0] : [1, 0];
      default: return prev || [1, 0];
    }
  }

  // ---------- Hình học phòng ----------
  const segCount = room => room.closed ? room.pts.length : Math.max(0, room.pts.length - 1);
  const segEnds = (room, i) => [room.pts[i], room.pts[(i + 1) % room.pts.length]];
  const segLen = (room, i) => len(sub(...segEnds(room, i).reverse()));
  function signedArea(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return s / 2;
  }
  const area = room => room.closed ? Math.abs(signedArea(room.pts)) : 0;
  const perimeter = room => Array.from({length: segCount(room)}, (_, i) => segLen(room, i)).reduce((a, b) => a + b, 0);
  const side = room => signedArea(room.pts) >= 0 ? 1 : -1;
  // Pháp tuyến ra phía ngoài phòng của đoạn i
  function normal(room, i) {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), s = side(room);
    return [s * d[1], -s * d[0]];
  }
  const segInfo = (plan, room, i) => {
    const seg = room.segs?.[i] || {};
    const k = seg.k || 'wall';
    return {k, t: k === 'open' ? 0 : k === 'partition' ? (seg.t || plan.partition || 100) : (seg.t || plan.wall || 140)};
  };
  function intersect(p, d, q, e) {
    const cross = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(cross) < 1e-9) return null;
    const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / cross;
    return add(p, mul(d, t));
  }
  // Góc ngoài tại đỉnh j (giữa đoạn j-1 và j); đoạn hở / đầu mút thì vuông góc
  function outerCorner(plan, room, j, ofSeg) {
    const n = room.pts.length, count = segCount(room);
    const prev = room.closed ? (j - 1 + n) % n : j - 1, next = j < count ? j : -1;
    const own = segInfo(plan, room, ofSeg), ownN = normal(room, ofSeg);
    const other = ofSeg === next ? prev : next;
    if (other < 0 || other >= count || other === ofSeg) return add(room.pts[j], mul(ownN, own.t));
    const oi = segInfo(plan, room, other);
    if (oi.k === 'open' || own.k === 'open' || oi.t !== own.t && (oi.k === 'partition') !== (own.k === 'partition')) return add(room.pts[j], mul(ownN, own.t));
    const [a1, b1] = segEnds(room, ofSeg), [a2, b2] = segEnds(room, other);
    const p = intersect(add(a1, mul(ownN, own.t)), sub(b1, a1), add(a2, mul(normal(room, other), oi.t)), sub(b2, a2));
    return p && len(sub(p, room.pts[j])) < Math.max(own.t, oi.t) * 6 ? p : add(room.pts[j], mul(ownN, own.t));
  }
  function wallQuad(plan, room, i) {
    const [a, b] = segEnds(room, i), j2 = (i + 1) % room.pts.length;
    return [a, b, outerCorner(plan, room, j2, i), outerCorner(plan, room, i, i)];
  }
  // Đổi chiều dài đoạn i: mọi đỉnh nằm phía cuối đoạn (theo hướng đoạn) dời theo -> tường đối diện co / giãn, phòng giữ vuông
  // mode: 'square' giữ vuông (tường phía cuối dời theo) · 'shift' dời cả phần sau · 'end' chỉ dời điểm cuối
  function setSegLength(room, i, value, mode = 'square') {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), delta = value - segLen(room, i);
    if (!delta) return;
    const endProj = dot(b, d), startProj = dot(a, d);
    const bi = (i + 1) % room.pts.length;
    if (mode === 'end') room.pts = room.pts.map((p, k) => k === bi ? add(p, mul(d, delta)) : p);
    else if (mode === 'shift') room.pts = room.pts.map((p, k) => (bi === 0 ? k === 0 : k > i) ? add(p, mul(d, delta)) : p);
    else room.pts = room.pts.map((p, k) => k === bi || (k !== i && dot(p, d) > endProj - 1 && dot(p, d) > startProj + 1) ? add(p, mul(d, delta)) : p);
    // cửa / thiết bị nằm trên các đoạn bị kéo theo không đổi vị trí tương đối; cửa "cả đoạn" giãn theo đoạn
    for (const op of room.openings || []) { const L = segLen(room, op.seg); if (op.full) op.w = L; else op.at = Math.max(0, Math.min(op.at, L - op.w)); }
  }
  function centroid(room) {
    const pts = room.pts;
    const a = signedArea(pts);
    if (!room.closed || Math.abs(a) < 1) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
    let cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], f = p[0] * q[1] - q[0] * p[1]; cx += (p[0] + q[0]) * f; cy += (p[1] + q[1]) * f; }
    return [cx / (6 * a), cy / (6 * a)];
  }
  function pointInPoly(p, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  // Chiếu điểm lên đoạn gần nhất: {room, seg, at (mm từ đầu đoạn), dist}
  function nearestSeg(floor, p, filter = () => true) {
    let best = null;
    for (const room of floor.rooms) for (let i = 0; i < segCount(room); i++) {
      if (!filter(room, i)) continue;
      const [a, b] = segEnds(room, i), L = len(sub(b, a)), d = unit(sub(b, a));
      const at = Math.max(0, Math.min(L, dot(sub(p, a), d)));
      const dist = len(sub(p, add(a, mul(d, at))));
      if (!best || dist < best.dist) best = {room, seg: i, at, dist, len: L};
    }
    return best;
  }
  // ---------- Cả căn: nhiều phòng ghép nhau, tường dùng chung ----------
  const boxOf = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const distToEdges = (p, pts) => { let m = Infinity; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = len(sub(b, a)), d = unit(sub(b, a)), t = Math.max(0, Math.min(L, dot(sub(p, a), d))); m = Math.min(m, len(sub(p, add(a, mul(d, t))))); } return m; };
  const insideStrict = (p, pts) => pointInPoly(p, pts) && distToEdges(p, pts) > .6;
  // Bỏ phần đoạn a-b nằm lọt trong các đa giác (tường / phòng / ô cửa khác) -> các mẩu còn lại: nét tường hợp nhất, không chồng nét
  function clipOut(a, b, polys) {
    const v = sub(b, a), L = len(v);
    if (L < .5) return [];
    const bx = boxOf([a, b]), near = polys.filter(q => q.box[0] <= bx[2] + 1 && q.box[2] >= bx[0] - 1 && q.box[1] <= bx[3] + 1 && q.box[3] >= bx[1] - 1);
    if (!near.length) return [[a, b]];
    const ts = [0, 1];
    for (const q of near) for (let i = 0; i < q.pts.length; i++) {
      const c = q.pts[i], e = sub(q.pts[(i + 1) % q.pts.length], c), cross = v[0] * e[1] - v[1] * e[0];
      if (Math.abs(cross) < 1e-6) continue;
      const w = sub(c, a), t = (w[0] * e[1] - w[1] * e[0]) / cross, u = (w[0] * v[1] - w[1] * v[0]) / cross;
      if (t > 0 && t < 1 && u > -1e-6 && u < 1 + 1e-6) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    const out = [];
    for (let k = 1; k < ts.length; k++) {
      if ((ts[k] - ts[k - 1]) * L < .5) continue;
      const mid = add(a, mul(v, (ts[k] + ts[k - 1]) / 2));
      if (near.some(q => insideStrict(mid, q.pts))) continue;
      const p0 = add(a, mul(v, ts[k - 1])), p1 = add(a, mul(v, ts[k])), last = out[out.length - 1];
      if (last && len(sub(last[1], p0)) < .5) last[1] = p1; else out.push([p0, p1]);
    }
    return out;
  }
  // Phòng khác ở phía ngoài đoạn i, cách <= max: {room, dist}
  function across(floor, room, i, at, max = 600) {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), p = add(add(a, mul(d, at)), mul(n, .1));
    let best = null;
    for (const o of floor.rooms) {
      if (o === room || !o.closed) continue;
      const D = pointInPoly(p, o.pts) ? 0 : rayDist(o.pts, p, n);
      if (D <= max && (!best || D < best.dist)) best = {room: o, dist: D};
    }
    return best;
  }
  // Các đoạn tường phòng khác nằm ngay sau lưng đoạn i (chung 1 bức tường, nằm gọn trong đoạn này)
  function backSegs(plan, floor, room, i) {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), L = segLen(room, i), t = segInfo(plan, room, i).t || plan.wall || 140, out = [];
    for (const o of floor.rooms) if (o !== room) for (let j = 0; j < segCount(o); j++) {
      if (dot(normal(o, j), n) > -.999) continue;
      const [p, q] = segEnds(o, j), gap = dot(sub(p, a), n), u = [dot(sub(p, a), d), dot(sub(q, a), d)].sort((x, y) => x - y);
      if (gap > -20 && gap <= Math.max(t, segInfo(plan, o, j).t) + 80 && u[0] > -200 && u[1] < L + 200) out.push({room: o, seg: j, gap});
    }
    return out;
  }
  // Sửa phòng (kéo tường, đổi dài, đổi dày) mà tường chung phía sau đi theo: khe tường giữ nguyên, hoặc bằng bề dày mới
  function withShared(plan, floor, room, fn, thickSeg = -1) {
    const pairs = Array.from({length: segCount(room)}, (_, i) => backSegs(plan, floor, room, i).map(x => ({...x, i, n: normal(room, i)}))).flat();
    fn();
    for (const x of pairs) {
      if (x.i >= segCount(room) || dot(normal(room, x.i), x.n) < .999) continue;
      const t = x.i === thickSeg ? segInfo(plan, room, x.i).t : x.gap, k = (x.seg + 1) % x.room.pts.length;
      const dv = dot(sub(room.pts[x.i], x.room.pts[x.seg]), x.n) + t;
      if (x.i === thickSeg) x.room.segs[x.seg] = {...x.room.segs[x.seg], t};
      if (Math.abs(dv) > .5) for (const q of [x.seg, k]) x.room.pts[q] = add(x.room.pts[q], mul(x.n, dv));
    }
  }
  // Kéo phòng lại gần phòng khác: tự dính cách nhau đúng bề dày tường, tự thẳng mép -> độ dời thêm [dx, dy]
  function snapRoom(plan, floor, room, tol) {
    const cand = [];
    for (let i = 0; i < segCount(room); i++) {
      const [a, b] = segEnds(room, i), n = normal(room, i), d = unit(sub(b, a)), L = segLen(room, i);
      for (const o of floor.rooms) if (o !== room) for (let j = 0; j < segCount(o); j++) {
        const [p, q] = segEnds(o, j), c = dot(normal(o, j), n), gap = dot(sub(p, a), n);
        if (Math.abs(c) < .9999) continue;
        const u = [dot(sub(p, a), d), dot(sub(q, a), d)].sort((x, y) => x - y), overlap = Math.min(L, u[1]) - Math.max(0, u[0]);
        const t = Math.max(segInfo(plan, room, i).t, segInfo(plan, o, j).t) || plan.wall || 140;
        if (c < 0 && overlap > 100 && Math.abs(gap - t) < tol) cand.push({n, v: gap - t, w: 0});   // dính lưng: cách 1 bề dày tường
        else if (c > 0 && overlap > -3000 && Math.abs(gap) < tol) cand.push({n, v: gap, w: 1});       // thẳng mép
      }
    }
    cand.sort((x, y) => x.w - y.w || Math.abs(x.v) - Math.abs(y.v));
    const first = cand[0];
    if (!first) return [0, 0];
    const second = cand.find(c => Math.abs(dot(c.n, first.n)) < .001);
    return add(mul(first.n, first.v), second ? mul(second.n, second.v) : [0, 0]);
  }
  // Phòng mới phía bên kia đoạn tường i: rộng w dọc tường, sâu h, lệch off từ đầu đoạn, tường chung dày t
  function attachRoom(plan, floor, room, i, {w, h, off = 0, t}, name) {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), T = t || segInfo(plan, room, i).t || plan.wall || 140;
    const p0 = add(add(a, mul(d, off)), mul(n, T)), p1 = add(p0, mul(d, w));
    const r1 = p => p.map(v => round(v, .1));
    return {id: uid(), name: name || 'Phòng', closed: true, ceil: room.ceil || 0, pts: [p0, p1, add(p1, mul(n, h)), add(p0, mul(n, h))].map(r1), segs: [{t: T}], openings: [], devices: []};
  }
  // Vách chia: vuông góc đoạn i tại vị trí at (mặt vách phía đầu đoạn), chạy tới tường đối diện -> 2 phòng, cửa / thiết bị theo đúng tường cũ
  function splitCut(room, i, at) {
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), m = mul(normal(room, i), -1), p = add(a, mul(d, at)), D = rayDist(room.pts, add(p, mul(m, 1)), m) + 1;
    return isFinite(D) ? {p, q: add(p, mul(m, D)), d, m, D} : null;
  }
  function splitRoom(room, i, at, t, name) {
    const L = segLen(room, i), c0 = room.closed && at > 50 && at + t < L - 50 && splitCut(room, i, at), c1 = c0 && splitCut(room, i, at + t);
    if (!c1) return null;
    const n = room.pts.length, onSeg = q => { let best = null; for (let k = 0; k < n; k++) { if (k === i) continue; const [a, b] = segEnds(room, k), d = unit(sub(b, a)), u = dot(sub(q, a), d), e = Math.abs(dot(sub(q, a), [d[1], -d[0]])); if (e < 1 && u > -1 && u < segLen(room, k) + 1 && (!best || e < best.e)) best = {k, u, e}; } return best; };
    const j0 = onSeg(c0.q), j1 = onSeg(c1.q);
    if (!j0 || !j1 || j0.k !== j1.k) return null;   // vách rơi đúng góc tường: chọn chỗ khác
    const j = j0.k, make = (first, id, nm) => {
      const pts = [], src = [];   // src[k] = {seg, from}: đoạn mới nằm trên đoạn cũ, bắt đầu từ mm nào; null = vách mới
      if (first) {   // nửa trước: … -> đầu đoạn i -> vách -> phần sau đoạn j -> …
        pts.push(room.pts[i]); src.push({seg: i, from: 0}); pts.push(c0.p); src.push(null); pts.push(c0.q); src.push({seg: j, from: j0.u});
        for (let k = (j + 1) % n; k !== i; k = (k + 1) % n) { pts.push(room.pts[k]); src.push({seg: k, from: 0}); }
      } else {
        pts.push(c1.p); src.push({seg: i, from: at + t});
        for (let k = (i + 1) % n; ; k = (k + 1) % n) { pts.push(room.pts[k]); src.push({seg: k, from: 0}); if (k === j) break; }
        pts.push(c1.q); src.push(null);
      }
      const out = {...JSON.parse(JSON.stringify(room)), id, name: nm, pts: pts.map(p => p.map(v => round(v, .1))), segs: src.map(s => s ? {...(room.segs?.[s.seg] || {})} : {t}), openings: [], devices: [], elev: undefined};
      src.forEach((s, k) => {
        if (!s) return;
        const len1 = segLen(out, k), take = (o, w) => o.seg === s.seg && o.at + w / 2 >= s.from && o.at + w / 2 <= s.from + len1;
        for (const o of room.openings || []) if (take(o, o.w)) out.openings.push({...o, seg: k, w: Math.min(o.w, len1), at: Math.max(0, Math.min(len1 - Math.min(o.w, len1), o.at - s.from))});
        for (const o of room.devices || []) if (take(o, 0)) out.devices.push({...o, seg: k, at: o.at - s.from});
      });
      return out;
    };
    return [make(true, room.id, room.name), make(false, uid(), name || 'Phòng')];
  }
  // Soát cả căn: phòng chồng nhau, khe tường mỏng bất thường, phòng chưa khép kín; kèm kích thước phủ bì + tổng diện tích
  function auditFloor(plan, floor) {
    const warn = [], rooms = floor.rooms.filter(r => r.closed), seen = new Set();
    for (const r of floor.rooms) if (!r.closed) warn.push('“' + r.name + '” chưa khép kín.');
    for (const r of rooms) for (const o of rooms) {
      if (r === o || seen.has(o.id + r.id)) continue;
      const hitIn = r.pts.some((p, k) => insideStrict(p, o.pts) && distToEdges(p, o.pts) > 5 || insideStrict(mul(add(p, r.pts[(k + 1) % r.pts.length]), .5), o.pts) && distToEdges(mul(add(p, r.pts[(k + 1) % r.pts.length]), .5), o.pts) > 5);
      if (hitIn) { warn.push('“' + r.name + '” chồng lên “' + o.name + '”.'); seen.add(r.id + o.id); seen.add(o.id + r.id); }
    }
    for (const r of rooms) for (let i = 0; i < segCount(r); i++) {
      if (segInfo(plan, r, i).k === 'open') continue;
      const x = across(floor, r, i, segLen(r, i) / 2, 60);
      if (x && !seen.has(r.id + x.room.id)) { warn.push('Tường giữa “' + r.name + '” và “' + x.room.name + '” chỉ dày ' + Math.round(x.dist) + ' – đo lại.'); seen.add(r.id + x.room.id); seen.add(x.room.id + r.id); }
    }
    const pts = floor.rooms.flatMap(r => Array.from({length: segCount(r)}, (_, i) => segInfo(plan, r, i).k === 'open' ? segEnds(r, i) : wallQuad(plan, r, i)).flat()), b = pts.length ? boxOf(pts) : null;
    return {warn, area: rooms.reduce((n, r) => n + area(r), 0), w: b ? b[2] - b[0] : 0, h: b ? b[3] - b[1] : 0, box: b};
  }

  // ---------- Kết cấu: cột, vách bê tông, hộp kỹ thuật, dầm, thang, thang máy (đều nằm trong floor.columns, phân loại bằng kind) ----------
  const STRUCT = {
    col: {label: 'Cột', w: 220, h: 220, sizes: [[220, 220], [220, 300], [300, 300], [300, 500], [400, 600]]},
    wall: {label: 'Vách bê tông', w: 1500, h: 200, sizes: [[1500, 200], [2500, 200], [3000, 300]]},
    box: {label: 'Hộp kỹ thuật', w: 400, h: 400, sizes: [[300, 300], [400, 400], [600, 400]]},
    beam: {label: 'Dầm', w: 3000, h: 220, z: 2600, sizes: [[3000, 220], [4000, 220], [4000, 300]]},
    stair: {label: 'Thang thẳng', w: 900, h: 3000, sizes: [[800, 3000], [900, 3000], [1000, 3500]]},
    stairU: {label: 'Thang chữ U', w: 1900, h: 2900, sizes: [[1700, 2600], [1900, 2900], [2200, 3200]]},
    stairL: {label: 'Thang chữ L', w: 2400, h: 2400, sizes: [[2200, 2200], [2400, 2400], [2700, 3000]]},
    lift: {label: 'Thang máy', w: 1500, h: 1500, sizes: [[1400, 1400], [1500, 1500], [1700, 1900]]}
  };
  const SOLID = k => !k || k === 'col' || k === 'wall' || k === 'box';   // loại ăn vào tường: tính vào chuỗi kích thước
  function hatchLines(pts, step) {   // gạch chéo 45° trong đa giác
    const c = pts.map(p => p[0] + p[1]), out = [];
    for (let k = Math.ceil(Math.min(...c) / step) * step; k < Math.max(...c); k += step) {
      const xs = [];
      pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], fa = a[0] + a[1] - k, fb = b[0] + b[1] - k; if (fa < 0 !== fb < 0) xs.push(add(a, mul(sub(b, a), fa / (fa - fb)))); });
      xs.sort((p, q) => p[0] - q[0]);
      for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
    }
    return out;
  }
  function structPrims(col, font) {
    const k = col.kind || 'col', c = [col.x, col.y], hw = col.w / 2, hh = col.h / 2, rot = (col.rot || 0) * Math.PI / 180, hit = 'col:' + col.id, out = [];
    const R = ([x, y]) => { const X = col.mir ? -x : x; return add(c, [X * Math.cos(rot) - y * Math.sin(rot), X * Math.sin(rot) + y * Math.cos(rot)]); };
    const st = {stroke: COLOR.wall, w: 1.4, layer: 'COT', hit}, thin = {...st, w: .8, stroke: '#6b7280', layer: SOLID(k) ? 'HATCH' : 'THANG'};
    const L = (a, b, x) => out.push({t: 'line', a: R(a), b: R(b), ...thin, ...x});
    const box = (x0, y0, x1, y1, x) => out.push({t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(R), close: true, fill: 'none', ...st, ...x});
    const txt = (s, p, r = 0) => out.push({t: 'text', p: R(p), s, size: font * .75, rot: readable((col.rot || 0) + r), fill: '#374151', layer: 'CHU', hit});
    if (col.round && k === 'col') { out.push({t: 'circle', c, r: hw, fill: '#fff', ...st}); L([-hw, 0], [hw, 0]); L([0, -hw], [0, hw]); return out; }
    if (k === 'col' || k === 'wall') {
      box(-hw, -hh, hw, hh, {fill: '#fff', w: 2.2});
      const q = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(R);
      hatchLines(q, 60).forEach(([a, b]) => out.push({t: 'line', a, b, ...thin}));
    } else if (k === 'box') { box(-hw, -hh, hw, hh, {fill: '#fff'}); L([-hw, -hh], [hw, hh]); L([hw, -hh], [-hw, hh]); }
    else if (k === 'beam') { box(-hw, -hh, hw, hh, {fill: 'rgba(148,163,184,.12)', dash: '10 6', w: 1, layer: 'DAM'}); txt('Dầm' + (col.z ? ' đáy +' + col.z : ''), [0, 0]); }
    else if (k === 'lift') { box(-hw, -hh, hw, hh, {fill: '#fff', layer: 'THANG'}); box(-hw + 150, -hh + 150, hw - 150, hh - 150, {w: .8, layer: 'THANG'}); L([-hw + 150, -hh + 150], [hw - 150, hh - 150]); L([hw - 150, -hh + 150], [-hw + 150, hh - 150]); }
    else {
      box(-hw, -hh, hw, hh, {fill: 'rgba(255,255,255,.7)', w: 1, layer: 'THANG'});
      const fw = k === 'stairU' ? (col.w - 100) / 2 : k === 'stairL' ? Math.min(900, col.w * .45, col.h * .45) : col.w, arrow = (a, b) => { L(a, b, {w: 1.2}); const d = unit(sub(b, a)); L(b, add(b, [-d[0] * 120 - d[1] * 70, -d[1] * 120 + d[0] * 70]), {w: 1.2}); L(b, add(b, [-d[0] * 120 + d[1] * 70, -d[1] * 120 - d[0] * 70]), {w: 1.2}); };
      if (k === 'stair') { const n = Math.max(2, col.n || Math.round(col.h / 250)); for (let i = 1; i < n; i++) L([-hw, hh - i * col.h / n], [hw, hh - i * col.h / n]); arrow([0, hh - 100], [0, -hh + 120]); txt('LÊN', [0, hh - 260], 90); }
      else if (k === 'stairU') {   // 2 vế, chiếu nghỉ phía trên
        const y0 = -hh + fw, n = Math.max(2, Math.round((hh - y0) / 250));
        L([-hw, y0], [hw, y0]); box(-50, y0, 50, hh, {w: .8, layer: 'THANG'});
        for (let i = 1; i < n; i++) { const y = hh - i * (hh - y0) / n; L([-hw, y], [-50, y]); L([50, y], [hw, y]); }
        L([-hw + fw / 2, hh - 100], [-hw + fw / 2, y0 - fw / 2], {w: 1.2}); L([-hw + fw / 2, y0 - fw / 2], [hw - fw / 2, y0 - fw / 2], {w: 1.2}); arrow([hw - fw / 2, y0 - fw / 2], [hw - fw / 2, hh - 120]); txt('LÊN', [-hw + fw / 2, hh - 260], 90);
      } else {   // chữ L: lên theo cạnh trái, chiếu nghỉ góc trên trái, rẽ phải
        const x1 = -hw + fw, y1 = -hh + fw, n1 = Math.max(2, Math.round((hh - y1) / 250)), n2 = Math.max(2, Math.round((hw - x1) / 250));
        out.length = 0; out.push({t: 'poly', pts: [[-hw, -hh], [hw, -hh], [hw, y1], [x1, y1], [x1, hh], [-hw, hh]].map(R), close: true, fill: 'rgba(255,255,255,.7)', ...st, w: 1, layer: 'THANG'});
        for (let i = 0; i < n1; i++) L([-hw, y1 + i * (hh - y1) / n1], [x1, y1 + i * (hh - y1) / n1]);
        for (let i = 0; i < n2; i++) L([x1 + i * (hw - x1) / n2, -hh], [x1 + i * (hw - x1) / n2, y1]);
        L([-hw + fw / 2, hh - 100], [-hw + fw / 2, -hh + fw / 2], {w: 1.2}); arrow([-hw + fw / 2, -hh + fw / 2], [hw - 120, -hh + fw / 2]); txt('LÊN', [-hw + fw / 2, hh - 260], 90);
      }
    }
    return out;
  }
  const structPoly = (col, pad = 0) => {
    const rot = (col.rot || 0) * Math.PI / 180, x = col.w / 2 + pad, y = (col.round ? col.w : col.h) / 2 + pad;
    return [[-x, -y], [x, -y], [x, y], [-x, y]].map(([u, v]) => [col.x + u * Math.cos(rot) - v * Math.sin(rot), col.y + u * Math.sin(rot) + v * Math.cos(rot)]);
  };
  // Đặt kết cấu tại điểm p: gần tường / góc thì tự áp vào. Cột, vách: mặt ngoài trùng mặt ngoài tường; hộp kỹ thuật, thang: áp mặt trong
  function placeStruct(plan, floor, p, col, tol = 300) {
    const out = {...col, x: p[0], y: p[1]}, k = col.kind || 'col';
    if (k === 'beam') return out;
    const flush = k === 'col' || k === 'wall', near = [];
    for (const room of floor.rooms) for (let i = 0; i < segCount(room); i++) {
      if (segInfo(plan, room, i).k === 'open') continue;
      const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), u = dot(sub(p, a), d), v = -dot(sub(p, a), n), t = segInfo(plan, room, i).t;
      if (u > -t && u < segLen(room, i) + t) near.push({a, d, n, v, t});
    }
    const ang = near.length ? near.reduce((x, y) => Math.abs(y.v) < Math.abs(x.v) ? y : x) : null;
    if (!ang) return out;
    const half = m => { const r = (out.rot || 0) * Math.PI / 180; return col.round ? col.w / 2 : Math.abs(Math.cos(r) * m[0] + Math.sin(r) * m[1]) * col.w / 2 + Math.abs(Math.cos(r) * m[1] - Math.sin(r) * m[0]) * col.h / 2; };
    if (col.rot == null && Math.abs(ang.v) < tol + col.h / 2) { const deg = Math.round(Math.atan2(ang.d[1], ang.d[0]) * 1800 / Math.PI) / 10; if (k === 'wall' || Math.abs(deg % 90) > .5) out.rot = ((deg % 180) + 180) % 180; }
    const snaps = near.map(s => ({n: s.n, dv: s.v - (flush ? half(s.n) - s.t : half(s.n))})).filter(s => Math.abs(s.dv) < tol + (flush ? 0 : half(s.n))).sort((x, y) => Math.abs(x.dv) - Math.abs(y.dv));
    const one = snaps[0], two = one && snaps.find(s => Math.abs(dot(s.n, one.n)) < .01);
    for (const s of [one, two]) if (s) { out.x += s.n[0] * s.dv; out.y += s.n[1] * s.dv; }
    out.x = round(out.x, 1); out.y = round(out.y, 1);
    return out;
  }
  // Cột sát / ăn vào tường nào: {room, seg, at0, at1 (2 mặt cột dọc tường), into (nhô vào phòng)}
  function structOnSeg(plan, room, i, col) {
    if (!SOLID(col.kind)) return null;
    const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), L = segLen(room, i), rot = (col.rot || 0) * Math.PI / 180, ex = [Math.cos(rot), Math.sin(rot)], ey = [-ex[1], ex[0]];
    const half = v => col.round ? col.w / 2 : Math.abs(dot(ex, v)) * col.w / 2 + Math.abs(dot(ey, v)) * col.h / 2, c = sub([col.x, col.y], a), u = dot(c, d), v = -dot(c, n), hu = half(d), into = v + half(n);
    if (into < 5 || v - half(n) > 30 || u + hu < 5 || u - hu > L - 5) return null;   // không nhô vào phòng / đứng xa tường / ngoài đoạn
    return {room, seg: i, at0: Math.max(0, u - hu), at1: Math.min(L, u + hu), u, hu, into};
  }

  // Làm gọn nét phác tay: Douglas-Peucker, bẻ về 0/45/90°, làm tròn 100, gần điểm đầu thì khép kín
  function simplifySketch(path, tol) {
    const rdp = (pts) => {
      if (pts.length < 3) return pts;
      const [a, b] = [pts[0], pts[pts.length - 1]], d = unit(sub(b, a));
      let far = 0, idx = 0;
      pts.forEach((p, k) => { const v = sub(p, a), dist = Math.abs(v[0] * d[1] - v[1] * d[0]); if (dist > far) { far = dist; idx = k; } });
      return far > tol ? [...rdp(pts.slice(0, idx + 1)).slice(0, -1), ...rdp(pts.slice(idx))] : [a, b];
    };
    const raw = rdp(path);
    if (raw.length < 2) return null;
    const closed = raw.length > 3 && len(sub(raw[0], raw[raw.length - 1])) < tol * 4;
    const corners = closed ? raw.slice(0, -1) : raw;
    const pts = [[round(corners[0][0], 100), round(corners[0][1], 100)]];
    for (let k = 1; k < corners.length; k++) {
      const v = sub(corners[k], corners[k - 1]), ang = Math.round(Math.atan2(v[1], v[0]) / (Math.PI / 4)) * (Math.PI / 4);
      const L = round(len(v), 100);
      if (L) pts.push(add(pts[pts.length - 1], [round(Math.cos(ang) * L, 1), round(Math.sin(ang) * L, 1)]));
    }
    return pts.length > 1 ? {pts, closed: closed && pts.length > 2} : null;
  }

  // ---------- Thiết bị mặt bằng (gắn tường) ----------
  // h = cao độ mặc định (mm); vẽ trong hệ (u dọc tường, v hướng vào phòng)
  const DEVICES = {
    o_cam: {label: 'Ổ cắm', h: 350, note: 'mép dưới'},
    cong_tac: {label: 'Công tắc', h: 1200, note: 'mép trên'},
    dieu_hoa: {label: 'Điều hoà', h: 2300, note: 'đáy', w: 800},
    tu_dien: {label: 'Tủ điện', h: 1130, note: 'đáy', w: 300},
    den_tuong: {label: 'Đèn tường', h: 1800},
    mang: {label: 'Ổ mạng / TV', h: 350},
    cap_nuoc: {label: 'Cấp nước', h: 500},
    thoat_nuoc: {label: 'Thoát nước', h: 0},
    lavabo: {label: 'Lavabo', h: 800, w: 600},
    xi_bet: {label: 'Xí bệt', h: 0, w: 400},
    voi_sen: {label: 'Vòi sen', h: 1100},
    binh_nl: {label: 'Bình nóng lạnh', h: 1800, w: 500}
  };
  function deviceShape(type, w) {
    const P = (...pts) => ({t: 'poly', pts, close: true}), L = (a, b) => ({t: 'line', a, b}), C = (c, r) => ({t: 'circle', c, r});
    switch (type) {
      case 'o_cam': return [L([0, 0], [0, 70]), {t: 'poly', close: false, pts: Array.from({length: 9}, (_, k) => [80 * Math.cos(Math.PI * k / 8), 70 + 80 * Math.sin(Math.PI * k / 8)])}, L([-80, 70], [80, 70])];
      case 'cong_tac': return [L([0, 0], [0, 90]), C([0, 140], 50), L([35, 175], [110, 250])];
      case 'dieu_hoa': return [P([-w / 2, 0], [w / 2, 0], [w / 2, 220], [-w / 2, 220]), L([-w / 2 + 60, 150], [w / 2 - 60, 150])];
      case 'tu_dien': return [P([-w / 2, 0], [w / 2, 0], [w / 2, 140], [-w / 2, 140]), L([-w / 2, 140], [w / 2, 0])];
      case 'den_tuong': return [L([0, 0], [0, 60]), C([0, 130], 70), L([-50, 80], [50, 180]), L([50, 80], [-50, 180])];
      case 'mang': return [L([0, 0], [0, 70]), P([-70, 70], [70, 70], [0, 190])];
      case 'cap_nuoc': return [C([0, 70], 45)];
      case 'thoat_nuoc': return [C([0, 90], 60), L([-42, 48], [42, 132]), L([42, 48], [-42, 132])];
      case 'lavabo': return [P([-w / 2, 0], [w / 2, 0], [w / 2, 450], [-w / 2, 450]), {t: 'circle', c: [0, 240], r: Math.min(w / 2 - 70, 170)}];
      case 'xi_bet': return [P([-w / 2, 0], [w / 2, 0], [w / 2, 170], [-w / 2, 170]), {t: 'circle', c: [0, 400], r: w / 2 - 20}];
      case 'voi_sen': return [L([0, 0], [0, 180]), C([0, 260], 80), C([0, 260], 25)];
      case 'binh_nl': return [P([-w / 2, 0], [w / 2, 0], [w / 2, 380], [-w / 2, 380]), C([0, 190], 130)];
      default: return [C([0, 80], 60)];
    }
  }

  // ---------- Nét vẽ 1 tầng: dùng chung cho SVG và DXF ----------
  const COLOR = {wall: '#1f2329', wallFill: '#c9ced8', outer: '#6b7280', door: '#d9822b', window: '#3b82c4', dim: '#2f8a3c', dev: '#b3245d', text: '#1f2329', col: '#4b5563'};
  function devicePlace(plan, room, dev) {
    const [a, b] = segEnds(room, dev.seg), d = unit(sub(b, a)), n = normal(room, dev.seg), m = mul(n, -1);
    const sign = dev.flip ? -1 : 1;
    const at = Math.min(Math.max(dev.at, 0), segLen(room, dev.seg));
    const origin = add(a, mul(d, at));
    return {origin, map: ([u, v]) => add(origin, add(mul(d, u * sign), mul(m, v))), d, m};
  }
  function floorPrimitives(plan, floor, opts = {}) {
    const out = [], font = opts.font || plan.font || 150, showDims = opts.dims !== false && plan.showDims !== false, ceil = opts.mode === 'ceil';
    const push = (p, extra) => out.push(Object.assign(p, extra));
    const rooms = opts.only ? floor.rooms.filter(r => opts.only.includes(r.id)) : floor.rooms;
    const inScope = p => !opts.only || rooms.some(r => r.closed && pointInPoly(p, r.pts));
    // ảnh hiện trường đã nắn (mm thật), nằm dưới mọi nét để vẽ / đo đè lên
    for (const im of floor.pimgs || []) out.push({t: 'img', name: im.name, p: [im.x, im.y], w: im.w, h: im.h, layer: 'ANH', hit: 'pi:' + im.id});
    // Cả căn: tô mọi bức tường trước, nền phòng đè lên sau, rồi mới tới nét – 2 phòng chung tường chỉ còn 1 bức tường
    const polyOf = (pts, room) => ({pts, box: boxOf(pts), room}), quads = [], floors = [], doors = [];
    const opQuad = (room, op) => {
      const [a, b] = segEnds(room, op.seg), d = unit(sub(b, a)), n = normal(room, op.seg), x = across(floor, room, op.seg, op.at + op.w / 2, 500);
      const t = Math.max(segInfo(plan, room, op.seg).t, x ? x.dist : 0), p0 = add(a, mul(d, op.at)), p1 = add(a, mul(d, op.at + op.w));
      return {p0, p1, d, n, t, o0: add(p0, mul(n, t)), o1: add(p1, mul(n, t))};
    };
    for (const room of rooms) {
      const count = segCount(room);
      for (let i = 0; i < count; i++) {
        if (segInfo(plan, room, i).k === 'open') continue;
        const q = wallQuad(plan, room, i);
        quads.push({...polyOf(q, room), seg: i});
        push({t: 'poly', pts: q, close: true, fill: opts.wallFill || COLOR.wallFill, layer: 'TUONG', hit: 'seg:' + room.id + ':' + i});
      }
      if (room.closed && room.pts.length > 2) floors.push(polyOf(room.pts, room));
      for (const op of room.openings || []) if (op.seg < count) { const q = opQuad(room, op); doors.push({...polyOf([q.p0, q.p1, q.o1, q.o0], room), op}); }
    }
    for (const f of floors) push({t: 'poly', pts: f.pts, close: true, fill: opts.roomFill || 'rgba(255,255,255,.9)', layer: 'PHONG', hit: 'room:' + f.room.id});
    for (const room of rooms) {
      const count = segCount(room);
      for (let i = 0; i < count; i++) {
        const info = segInfo(plan, room, i), hit = 'seg:' + room.id + ':' + i;
        if (info.k === 'open') { push({t: 'line', a: segEnds(room, i)[0], b: segEnds(room, i)[1], stroke: COLOR.outer, w: 1, dash: '6 4', layer: 'TUONG', hit}); continue; }
        const q = wallQuad(plan, room, i), others = [...quads.filter(p => p.room !== room || p.seg !== i), ...floors.filter(p => p.room !== room), ...doors];
        const edge = (p0, p1, style) => clipOut(p0, p1, others).forEach(([a, b]) => push({t: 'line', a, b, layer: 'TUONG', hit, ...style}));
        // nét trong / ngoài ngắt tại cửa
        const [a, b] = segEnds(room, i), d = unit(sub(b, a)), n = normal(room, i), L = segLen(room, i);
        const gaps = (room.openings || []).filter(op => op.seg === i).map(op => [op.at, op.at + op.w]).sort((x, y) => x[0] - y[0]);
        let from = 0;
        const piece = (s0, s1, first, last) => {
          if (s1 - s0 < 0.5 && !first && !last) return;
          edge(add(a, mul(d, s0)), add(a, mul(d, s1)), {stroke: COLOR.wall, w: 2.4});
          edge(first ? q[3] : add(add(a, mul(d, s0)), mul(n, info.t)), last ? q[2] : add(add(a, mul(d, s1)), mul(n, info.t)), {stroke: opts.wallFill ? COLOR.wall : COLOR.outer, w: opts.wallFill ? 2.4 : 1});
        };
        for (const [g0, g1] of gaps) { if (g0 > from) piece(from, g0, from === 0, false); from = Math.max(from, g1); }
        if (from < L) piece(from, L, from === 0, true);
        if (!room.closed && i === 0) edge(q[0], q[3], {stroke: COLOR.outer, w: 1});
        if (!room.closed && i === count - 1) edge(q[1], q[2], {stroke: COLOR.outer, w: 1});
      }
    }
    for (const col of (floor.columns || []).filter(c => inScope([c.x, c.y]) || opts.only && rooms.some(r => Array.from({length: segCount(r)}, (_, i) => structOnSeg(plan, r, i, c)).some(Boolean)))) structPrims(col, font).forEach(p => out.push(p));
    for (const room of rooms) {
      const count = segCount(room);
      // cửa
      for (const op of room.openings || []) {
        if (op.seg >= count) continue;
        const {p0, p1, d, n, t, o0, o1} = opQuad(room, op);
        const hit = 'op:' + room.id + ':' + op.id;
        push({t: 'poly', pts: [p0, p1, o1, o0], close: true, fill: opts.bg || '#ffffff', layer: 'BG', hit});
        if (ceil) { [0, t].forEach(o => push({t: 'line', a: add(p0, mul(n, o)), b: add(p1, mul(n, o)), stroke: COLOR.outer, w: .8, dash: '6 5', layer: 'CUA', hit})); continue; }
        const color = op.type === 'window' ? COLOR.window : COLOR.door;
        push({t: 'line', a: p0, b: o0, stroke: color, w: 1.6, layer: 'CUA', hit});
        push({t: 'line', a: p1, b: o1, stroke: color, w: 1.6, layer: 'CUA', hit});
        if (op.type === 'window') {
          [0, .5, 1].forEach(f => push({t: 'line', a: add(p0, mul(n, t * f)), b: add(p1, mul(n, t * f)), stroke: color, w: f === .5 ? 1.6 : 1, layer: 'CUASO', hit}));
        } else if (op.type === 'door') {
          const leaves = op.leaves === 2 ? [[p0, d, op.w / 2], [p1, mul(d, -1), op.w / 2]] : [[op.hinge === 'r' ? p1 : p0, op.hinge === 'r' ? mul(d, -1) : d, op.w]];
          const into = op.swing === 'out' ? n : mul(n, -1), base = op.swing === 'out' ? t : 0;
          for (const [h0, dir, w] of leaves) {
            const h = add(h0, mul(n, base)), tip = add(h, mul(into, w)), closeP = add(h, mul(dir, w));
            push({t: 'line', a: h, b: tip, stroke: color, w: 2, layer: 'CUA', hit});
            const a0 = Math.atan2(into[1], into[0]), a1 = Math.atan2(dir[1], dir[0]);
            let delta = a1 - a0; while (delta > Math.PI) delta -= 2 * Math.PI; while (delta < -Math.PI) delta += 2 * Math.PI;
            push({t: 'arc', c: h, r: w, a0, a1: a0 + delta, stroke: color, w: 1, dash: '8 6', layer: 'CUA', hit, end: closeP});
          }
        } else push({t: 'line', a: add(p0, mul(n, t / 2)), b: add(p1, mul(n, t / 2)), stroke: COLOR.outer, w: 1, dash: '6 4', layer: 'CUA', hit});
      }
      // thiết bị
      for (const dev of ceil ? [] : room.devices || []) {
        if (dev.seg >= count) continue;
        const spec = DEVICES[dev.type] || {label: dev.type}, {map, origin, m} = devicePlace(plan, room, dev), hit = 'dev:' + room.id + ':' + dev.id;
        const w = dev.w || spec.w || 0;
        for (const s of deviceShape(dev.type, w)) {
          if (s.t === 'line') push({t: 'line', a: map(s.a), b: map(s.b), stroke: COLOR.dev, w: 1.6, layer: 'THIETBI', hit});
          else if (s.t === 'poly') push({t: 'poly', pts: s.pts.map(map), close: s.close !== false, fill: 'none', stroke: COLOR.dev, w: 1.6, layer: 'THIETBI', hit});
          else if (s.t === 'circle') push({t: 'circle', c: map(s.c), r: s.r, stroke: COLOR.dev, w: 1.6, fill: 'none', layer: 'THIETBI', hit});
        }
        push({t: 'circle', c: map([0, 150]), r: 260, fill: 'transparent', stroke: 'none', layer: 'HIT', hit});
        const h = dev.h ?? spec.h;
        if (h) {
          const p = add(origin, mul(m, 380 + (w ? 120 : 0)));
          const ang = Math.atan2(m[1], m[0]) * 180 / Math.PI;
          push({t: 'text', p, s: '+' + h, size: font * .85, rot: readable(ang), fill: COLOR.dev, layer: 'THIETBI', hit});
        }
      }
      // ghi tên phòng
      if (room.pts.length > 1 && opts.names !== false) {
        const c = centroid(room), lines = [room.name || 'Phòng'];
        if (room.closed) lines.push('S = ' + (area(room) / 1e6).toFixed(2).replace('.', ',') + ' m²');
        if (room.ceil) lines.push((room.gyps && ceil ? 'Trần BT +' : 'Trần +') + room.ceil);
        if (room.gyps && ceil) lines.push('Trần TC +' + room.gyps);
        lines.forEach((s, k) => push({t: 'text', p: add(c, [0, (k - (lines.length - 1) / 2) * font * 1.5]), s, size: k ? font * .9 : font * 1.1, weight: k ? 400 : 700, fill: COLOR.text, layer: 'CHU', hit: 'room:' + room.id}));
      }
      if (showDims) for (let i = 0; i < count; i++) dimsForSeg(plan, room, i, font, plan.devDims !== false, ceil, floor).forEach(p => out.push(p));
    }
    if (showDims && !opts.only && plan.overall !== false && rooms.length > 1) {   // kích thước phủ bì cả căn
      const b = auditFloor(plan, floor).box, o = 350 + font * 6.5 + (plan.wall || 140);
      if (b) { dimLine([b[0], b[3]], [b[2], b[3]], -o, String(Math.round(b[2] - b[0])), font * 1.1, null).forEach(p => out.push(p)); dimLine([b[0], b[1]], [b[0], b[3]], -o, String(Math.round(b[3] - b[1])), font * 1.1, null).forEach(p => out.push(p)); }
    }
    for (const dim of (floor.dims || []).filter(d => (d.mode || 'plan') === (ceil ? 'ceil' : 'plan') && inScope(d.a))) dimLine(dim.a, dim.b, dim.off || 0, String(Math.round(len(sub(dim.b, dim.a)))), font, 'fdim:' + dim.id).forEach(p => out.push(p));
    if (ceil) {
      for (const line of (floor.ceilLines || []).filter(l => inScope(l.pts[0]))) ceilLinePrims(line, font, opts.sel === 'cl:' + line.id ? floor : null).forEach(p => out.push(p));
      for (const item of (floor.ceilItems || []).filter(c => inScope([c.x, c.y]))) {
        ceilItemPrims(item).forEach(p => out.push(p));
        if (item.dim || plan.ceilDims === 'all' || opts.sel === 'ci:' + item.id) ceilItemDims(floor, item, font).forEach(p => out.push(p));
      }
    }
    const mode = ceil ? 'ceil' : 'plan', mine = x => (x.mode || 'plan') === mode;
    for (const note of (floor.notes || []).filter(n => mine(n) && inScope([n.x, n.y]))) notePrims(note, font).forEach(p => out.push(p));
    for (const ar of (floor.arrows || []).filter(a => mine(a) && inScope(a.pts[0]))) arrowPrims(ar, font).forEach(p => out.push(p));
    if (opts.photos !== false) (floor.photos || []).forEach((ph, k) => { if (inScope([ph.x, ph.y])) photoPrims(ph, k + 1, font).forEach(p => out.push(p)); });
    if (opts.schedule ?? (ceil ? floor.schedCeil : floor.schedPlan)) {
      const b = bounds(out);
      if (b) scheduleTable(scheduleRows(plan, {...floor, rooms}, ceil ? 'ceil' : 'plan'), add([b.x1 + 1200, b.y0], floor['sched' + (ceil ? 'Ceil' : 'Plan') + 'Off'] || [0, 0]), font, ceil ? 'ceil' : 'plan').forEach(p => out.push(p));
    }
    return out;
  }
  const readable = ang => { let a = ang; while (a > 90) a -= 180; while (a <= -90) a += 180; return a; };
  // 1 đường kích thước từ a đến b, dời ra phía pháp tuyến 1 khoảng off (âm = phía kia)
  function dimLine(a, b, off, text, font, hit, ext = 0) {
    const d = unit(sub(b, a)), n = [d[1], -d[0]], o = mul(n, off);
    const A = add(a, o), B = add(b, o), sgn = Math.sign(off) || 1, tick = mul(add(d, mul(n, 1)), 70 / Math.SQRT2);
    const out = [
      {t: 'line', a: A, b: B, stroke: COLOR.dim, w: 1, layer: 'DIM', hit},
      {t: 'line', a: add(a, mul(n, sgn * ext)), b: add(A, mul(n, sgn * 80)), stroke: COLOR.dim, w: .8, layer: 'DIM', hit},
      {t: 'line', a: add(b, mul(n, sgn * ext)), b: add(B, mul(n, sgn * 80)), stroke: COLOR.dim, w: .8, layer: 'DIM', hit},
      {t: 'line', a: sub(A, tick), b: add(A, tick), stroke: COLOR.dim, w: 1.4, layer: 'DIM', hit},
      {t: 'line', a: sub(B, tick), b: add(B, tick), stroke: COLOR.dim, w: 1.4, layer: 'DIM', hit}
    ];
    if (len(sub(b, a)) > 1) out.push({t: 'text', p: add(mul(add(A, B), .5), mul(n, sgn * font * .75)), s: text, size: font, rot: readable(Math.atan2(d[1], d[0]) * 180 / Math.PI), fill: COLOR.dim, layer: 'DIM', hit});
    return out;
  }
  // Dim 1 đoạn tường: lớp chia (cửa, thiết bị) sát tường, lớp tổng ngoài cùng; ghi phía ngoài phòng
  function dimsForSeg(plan, room, i, font, devDims, totalOnly, floor) {
    const [a, b] = segEnds(room, i), L = segLen(room, i), d = unit(sub(b, a)), n = normal(room, i), t = segInfo(plan, room, i).t;
    if (L < 1) return [];
    const marks = new Set([0, Math.round(L)]);
    if (!totalOnly) for (const op of room.openings || []) if (op.seg === i) { marks.add(Math.round(op.at)); marks.add(Math.round(op.at + op.w)); }
    if (devDims && !totalOnly) for (const dev of room.devices || []) if (dev.seg === i) marks.add(Math.round(dev.at));
    const plain = () => inner && ticks.length < 3 && Array.from({length: segCount(room)}, (_, j) => j).some(j => twinDim(j) && (j < i || ![.5, .1, .9].some(f => across(floor, room, j, L * f, t + 350 + font * 4))));   // tường đối diện đã ghi cùng số
    if (!totalOnly) for (const c of floor?.columns || []) { const on = structOnSeg(plan, room, i, c); if (on) { marks.add(Math.round(on.at0)); marks.add(Math.round(on.at1)); } }
    const ticks = [...marks].filter(v => v >= 0 && v <= L + 0.5).sort((x, y) => x - y);
    const along = v => add(a, mul(d, v));
    // dimLine dời theo pháp tuyến trái của (A->B) = [d.y,-d.x]; đổi dấu nếu khác pháp tuyến ra ngoài
    const sgn = Math.sign(dot([d[1], -d[0]], n)) || 1, hit = 'seg:' + room.id + ':' + i, out = [];
    // tường ngăn (bên kia là phòng khác): ghi vào trong phòng mình để không đè sang phòng bên
    const twinDim = j => j !== i && Math.abs(segLen(room, j) - L) < 1 && Math.abs(dot(normal(room, j), n)) > .999, inner = floor && floor.rooms.length > 1 && [.5, .1, .9].some(f => across(floor, room, i, L * f, t + 350 + font * 4)), base = inner ? -220 : t + 350, lift = inner ? -font * 1.9 : font * 3, ext = inner ? 0 : t + 60;
    if (plain()) return out;
    if (ticks.length > 2) {
      for (let k = 1; k < ticks.length; k++) out.push(...dimLine(along(ticks[k - 1]), along(ticks[k]), sgn * base, String(ticks[k] - ticks[k - 1]), font * (inner ? .8 : .9), hit, ext));
      out.push(...dimLine(a, b, sgn * (base + lift), String(Math.round(L)), font * (inner ? .85 : 1), hit, ext));
    } else out.push(...dimLine(a, b, sgn * base, String(Math.round(L)), font * (inner ? .85 : 1), hit, ext));
    return out;
  }
  function bounds(prims) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const take = p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); };
    for (const p of prims) {
      if (p.t === 'poly') p.pts.forEach(take);
      else if (p.t === 'line') { take(p.a); take(p.b); }
      else if (p.t === 'circle' || p.t === 'arc') { take(sub(p.c, [p.r, p.r])); take(add(p.c, [p.r, p.r])); }
      else if (p.t === 'img') { take(p.p); take(add(p.p, [p.w, p.h])); }
      else if (p.t === 'text') { take(sub(p.p, [p.size * p.s.length * .3, p.size])); take(add(p.p, [p.size * p.s.length * .3, p.size])); }
    }
    return x0 === Infinity ? null : {x0, y0, x1, y1};
  }

  // ---------- Xuất DXF (R2000, mm 1:1, trục y lật lên) ----------
  // lớp trong bản vẽ -> [layer, màu] đúng bộ layer GD HOME (QUY UOC FILE CAD mục 4A) để dán thẳng vào file dự án
  const DXF_LAYERS = {TUONG: ['-GD-TUONG', 255], CUA: ['-GD-CUA DI', 76], CUASO: ['-GD-CUA SO', 154], THIETBI: ['-GD-THIET BI', 146], DIM: ['-GD-DIM 2', 16], CHU: ['-GD-TEXT', 145], COT: ['-GD-BE TONG', 6], HATCH: ['-GD-HATCH', 251],
    THANG: ['-GD-THAY', 155], DAM: ['-GD-KHUAT', 247], TRAN: ['-GD-THAY 2', 191], GHICHU: ['-GD-DIM', 16], ANH: ['-GD-AN', 189], BANGKE: ['-GD-DIM', 16], MATDUNG: ['-GD-THAY', 155], DO: ['-GD-DO NOI THAT', 27], MANH: ['-GD-MANH', 149], CAY: ['-GD-CAY', 64], PHA: ['-GD-VET CAT', 50], DH: ['.GD HS-DIEU HOA', 75]};
  const dxfText = s => String(s).replace(/[^\x20-\x7e]/g, ch => '\\U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
  function toDxf(prims) {
    const L = [];
    const e = (...pairs) => { for (let k = 0; k < pairs.length; k += 2) L.push(String(pairs[k]), String(pairs[k + 1])); };
    const f = v => (Math.round(v * 1000) / 1000).toString();
    // R2000 (không phải R12): tên layer GD HOME có dấu cách, R12 cấm nên AutoCAD không mở được. R2000 bắt buộc có mã đối tượng + đủ các bảng
    let handle = 0x100;
    const H = () => (handle++).toString(16).toUpperCase();
    const layers = [...new Map([['0', 7], ...Object.values(DXF_LAYERS)])];
    const table = (name, h, rows) => { e(0, 'TABLE', 2, name, 5, h, 330, 0, 100, 'AcDbSymbolTable', 70, rows.length); for (const [type, cls, ...rest] of rows) e(0, type, name === 'DIMSTYLE' ? 105 : 5, type === 'BLOCK_RECORD' ? rest.shift() : H(), 330, h, 100, 'AcDbSymbolTableRecord', 100, cls, ...rest); e(0, 'ENDTAB'); };
    e(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1015', 9, '$HANDSEED', 5, 'FFFFFF', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC');
    e(0, 'SECTION', 2, 'CLASSES', 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES');
    table('VPORT', '8', []);
    table('LTYPE', '5', ['ByBlock', 'ByLayer', 'Continuous'].map(n => ['LTYPE', 'AcDbLinetypeTableRecord', 2, n, 70, 0, 3, '', 72, 65, 73, 0, 40, 0]));
    table('LAYER', '2', layers.map(([n, color]) => ['LAYER', 'AcDbLayerTableRecord', 2, n, 70, 0, 62, color, 6, 'Continuous', 390, 'F']));
    // font TrueType để chữ tiếng Việt (\U+) hiện đúng trong AutoCAD, không rơi về txt.shx
    table('STYLE', '3', [['STYLE', 'AcDbTextStyleTableRecord', 2, 'Standard', 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, 'arial.ttf', 4, '']]);
    table('VIEW', '6', []); table('UCS', '7', []);
    table('APPID', '9', [['APPID', 'AcDbRegAppTableRecord', 2, 'ACAD', 70, 0]]);
    e(0, 'TABLE', 2, 'DIMSTYLE', 5, 'A', 330, 0, 100, 'AcDbSymbolTable', 70, 0, 100, 'AcDbDimStyleTable', 0, 'ENDTAB');
    table('BLOCK_RECORD', '1', [['BLOCK_RECORD', 'AcDbBlockTableRecord', '1F', 2, '*Model_Space', 340, 0], ['BLOCK_RECORD', 'AcDbBlockTableRecord', '1B', 2, '*Paper_Space', 340, 0]]);
    e(0, 'ENDSEC', 0, 'SECTION', 2, 'BLOCKS');
    for (const [own, name] of [['1F', '*Model_Space'], ['1B', '*Paper_Space']]) e(0, 'BLOCK', 5, H(), 330, own, 100, 'AcDbEntity', 8, 0, 100, 'AcDbBlockBegin', 2, name, 70, 0, 10, 0, 20, 0, 30, 0, 3, name, 1, '', 0, 'ENDBLK', 5, H(), 330, own, 100, 'AcDbEntity', 8, 0, 100, 'AcDbBlockEnd');
    e(0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
    const ent = (type, cls, layer, ...rest) => e(0, type, 5, H(), 330, '1F', 100, 'AcDbEntity', 8, layer, 100, cls, ...rest);
    const line = (a, b, layer) => ent('LINE', 'AcDbLine', layer, 10, f(a[0]), 20, f(-a[1]), 30, 0, 11, f(b[0]), 21, f(-b[1]), 31, 0);
    for (const p of prims) {
      const layer = DXF_LAYERS[p.layer]?.[0];   // nền, vùng bấm: không xuất
      if (!layer) continue;
      if (p.t === 'line') line(p.a, p.b, layer);
      else if (p.t === 'poly' && (!p.stroke || p.stroke === 'none' || p.stroke === 'transparent' || p.stroke === p.fill)) continue;   // mảng tô, nét đã có riêng
      else if (p.t === 'poly') p.pts.forEach((pt, k) => { if (k < p.pts.length - 1 || p.close) line(pt, p.pts[(k + 1) % p.pts.length], layer); });
      else if (p.t === 'circle') ent('CIRCLE', 'AcDbCircle', layer, 10, f(p.c[0]), 20, f(-p.c[1]), 30, 0, 40, f(p.r));
      else if (p.t === 'arc') {
        const deg = v => v * 180 / Math.PI, lo = Math.min(p.a0, p.a1), hi = Math.max(p.a0, p.a1);
        const n360 = v => ((v % 360) + 360) % 360;
        ent('ARC', 'AcDbCircle', layer, 10, f(p.c[0]), 20, f(-p.c[1]), 30, 0, 40, f(p.r), 100, 'AcDbArc', 50, f(n360(-deg(hi))), 51, f(n360(-deg(lo))));
      } else if (p.t === 'text') ent('TEXT', 'AcDbText', layer, 10, f(p.p[0]), 20, f(-p.p[1]), 30, 0, 40, f(p.size), 1, dxfText(p.s), 50, f(-(p.rot || 0)), 72, p.anchor === 'start' ? 0 : p.anchor === 'end' ? 2 : 1, 11, f(p.p[0]), 21, f(-p.p[1]), 31, 0, 100, 'AcDbText', 73, 2);
    }
    e(0, 'ENDSEC', 0, 'SECTION', 2, 'OBJECTS', 0, 'DICTIONARY', 5, 'C', 330, 0, 100, 'AcDbDictionary', 281, 1, 3, 'ACAD_GROUP', 350, 'D', 3, 'ACAD_PLOTSTYLENAME', 350, 'E', 0, 'DICTIONARY', 5, 'D', 330, 'C', 100, 'AcDbDictionary', 281, 1,
      0, 'ACDBDICTIONARYWDFLT', 5, 'E', 330, 'C', 100, 'AcDbDictionary', 281, 1, 3, 'Normal', 350, 'F', 100, 'AcDbDictionaryWithDefault', 340, 'F', 0, 'ACDBPLACEHOLDER', 5, 'F', 330, 'E');
    e(0, 'ENDSEC', 0, 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  // ---------- Mặt bằng trần ----------
  // size: số = đường kính / cạnh vuông (mm), 'AxB' = chữ nhật
  const CEIL = {
    downlight: {label: 'Downlight', sizes: [60, 76, 90, 110, 125, 135, 150, 175, 200], def: 90, round: true},
    op_tran: {label: 'Đèn ốp trần', sizes: [300, 400, 500, 600], def: 400, round: true},
    den_tha: {label: 'Đèn thả', sizes: [300, 400, 500], def: 400, round: true},
    den_ray: {label: 'Đèn ray', sizes: ['1000x60', '1500x60', '2000x60'], def: '1000x60'},
    quat_tran: {label: 'Quạt trần', sizes: [1200, 1400], def: 1200, round: true},
    cua_thoi: {label: 'Cửa gió thổi', sizes: ['600x150', '1000x150', '300x300'], def: '1000x150'},
    cua_hoi: {label: 'Cửa gió hồi', sizes: ['600x300', '600x600'], def: '600x300'},
    dh_cassette: {label: 'ĐH âm trần', sizes: ['840x840', '600x600'], def: '840x840'},
    lo_tham: {label: 'Lỗ thăm trần', sizes: [300, 450, 600], def: 450},
    bao_khoi: {label: 'Báo khói', sizes: [100], def: 100, round: true},
    dau_phun: {label: 'Đầu phun', sizes: [80], def: 80, round: true}
  };
  const sizeWH = s => { const m = String(s).match(/^(\d+)\s*[x×]\s*(\d+)$/); return m ? [+m[1], +m[2]] : [+s || 100, +s || 100]; };
  const sizeText = (type, s) => (CEIL[type]?.round ? 'Ø' : '') + String(s).replace('x', '×');
  const C_CEIL = '#c2410c';
  function ceilItemPrims(item) {
    const spec = CEIL[item.type] || {}, [w, h] = sizeWH(item.size ?? spec.def), c = [item.x, item.y], hit = 'ci:' + item.id;
    const rot = (item.rot || 0) * Math.PI / 180, R = ([x, y]) => add(c, [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)]);
    const st = {stroke: C_CEIL, w: 1.4, layer: 'TRAN', hit}, out = [], r = w / 2;
    const L = (a, b, extra) => out.push({t: 'line', a: R(a), b: R(b), ...st, ...extra});
    const box = (x0, y0, x1, y1) => out.push({t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(R), close: true, fill: 'none', ...st});
    if (spec.round) {
      out.push({t: 'circle', c, r, fill: 'none', ...st});
      if (item.type === 'downlight' || item.type === 'dau_phun') { const k = r * 1.5; L([-k, 0], [k, 0], {w: .8}); L([0, -k], [0, k], {w: .8}); }
      else if (item.type === 'op_tran') out.push({t: 'circle', c, r: r * .7, fill: 'none', ...st, w: .8});
      else if (item.type === 'den_tha') { const k = r * .7; L([-k, -k], [k, k]); L([k, -k], [-k, k]); }
      else if (item.type === 'quat_tran') for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; L([Math.cos(a) * r * .15, Math.sin(a) * r * .15], [Math.cos(a) * r * .95, Math.sin(a) * r * .95], {w: 2}); }
      else if (item.type === 'bao_khoi') out.push({t: 'circle', c, r: r * .35, fill: C_CEIL, ...st});
    } else {
      const hw = w / 2, hh = h / 2;
      box(-hw, -hh, hw, hh);
      if (item.type === 'cua_thoi') for (let k = 1; k < 4; k++) L([-hw + 40, -hh + k * h / 4], [hw - 40, -hh + k * h / 4], {w: .8});
      else if (item.type === 'cua_hoi') for (let x = -hw + h / 3; x < hw; x += h / 3) L([x, -hh], [Math.max(-hw, x - h), hh], {w: .8});
      else if (item.type === 'dh_cassette') { box(-hw * .6, -hh * .6, hw * .6, hh * .6); L([-hw, -hh], [-hw * .6, -hh * .6]); L([hw, -hh], [hw * .6, -hh * .6]); L([hw, hh], [hw * .6, hh * .6]); L([-hw, hh], [-hw * .6, hh * .6]); }
      else if (item.type === 'lo_tham') { L([-hw, -hh], [hw, hh], {dash: '8 6', w: .8}); L([hw, -hh], [-hw, hh], {dash: '8 6', w: .8}); }
      else if (item.type === 'den_ray') L([-hw, 0], [hw, 0], {w: .8});
    }
    out.push({t: 'circle', c, r: Math.max(w, h) / 2 + 120, fill: 'transparent', stroke: 'none', layer: 'HIT', hit});
    return out;
  }
  // Tia từ p theo dir tới cạnh đa giác gần nhất -> khoảng cách
  function rayDist(pts, p, dir) {
    let best = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], e = sub(pts[(i + 1) % pts.length], a), cross = dir[0] * e[1] - dir[1] * e[0];
      if (Math.abs(cross) < 1e-9) continue;
      const w = sub(a, p), t = (w[0] * e[1] - w[1] * e[0]) / cross, s = (w[0] * dir[1] - w[1] * dir[0]) / cross;
      if (t > 0.5 && s >= -1e-6 && s <= 1 + 1e-6) best = Math.min(best, t);
    }
    return best;
  }
  // Dim thiết bị trần tới tường gần nhất theo 2 phương (trong phòng chứa nó)
  function ceilItemDims(floor, item, font) {
    const p = [item.x, item.y], room = floor.rooms.find(r => r.closed && pointInPoly(p, r.pts));
    if (!room) return [];
    const out = [], hit = 'ci:' + item.id;
    for (const pair of [[[-1, 0], [1, 0]], [[0, -1], [0, 1]]]) {
      const [dir, D] = pair.map(d => [d, rayDist(room.pts, p, d)]).sort((x, y) => x[1] - y[1])[0];
      if (!isFinite(D)) continue;
      const wallP = add(p, mul(dir, D));
      out.push(...dimLine(wallP, p, 0, String(Math.round(D)), font * .85, hit).map(q => ({...q, stroke: C_CEIL, fill: q.t === 'text' ? C_CEIL : q.fill})));
    }
    return out;
  }
  // Đường giật cấp / hắt LED: đa tuyến, ghi cao độ
  function ceilLinePrims(line, font, showDims) {
    const out = [], hit = 'cl:' + line.id, pts = line.pts, n = pts.length;
    for (let k = 0; k < n - 1 + (line.closed ? 1 : 0); k++) {
      const a = pts[k], b = pts[(k + 1) % n];
      out.push({t: 'line', a, b, stroke: C_CEIL, w: 1.6, dash: line.led ? '14 6 3 6' : null, layer: 'TRAN', hit});
      out.push({t: 'line', a, b, stroke: 'transparent', w: 14, layer: 'HIT', hit});
      if (showDims && len(sub(b, a)) > 1) out.push(...dimLine(a, b, -260, String(Math.round(len(sub(b, a)))), font * .85, hit));
    }
    if (n > 1 && (line.level || line.led)) {
      const a = pts[0], b = pts[1], d = unit(sub(b, a));
      out.push({t: 'text', p: add(mul(add(a, b), .5), mul([-d[1], d[0]], font * 1.2)), s: (line.level ? '+' + line.level : '') + (line.led ? ' LED hắt' : ''), size: font * .85, rot: readable(Math.atan2(d[1], d[0]) * 180 / Math.PI), fill: C_CEIL, layer: 'TRAN', hit});
    }
    return out;
  }

  // ---------- Ghi chú, mũi tên, ảnh ----------
  const C_NOTE = '#b91c1c';
  function wrapText(text, maxChars) {
    const out = [];
    for (const para of String(text || '').split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/).filter(Boolean)) {
        if (line && (line + ' ' + w).length > maxChars) { out.push(line); line = w; } else line = line ? line + ' ' + w : w;
      }
      out.push(line);
    }
    return out;
  }
  // Khung ghi chú: x,y = góc trên trái; w = rộng khung (mm)
  function notePrims(note, font) {
    const size = note.size || font, color = note.color || C_NOTE, hit = 'note:' + note.id, pad = size * .6, w = note.w || size * 16;
    const raw = wrapText(note.text, Math.max(6, Math.floor((w - 2 * pad) / (size * .55))));
    const lines = raw.map((s, k) => note.list === 'dot' && s ? '• ' + s : note.list === 'num' && s ? (k + 1) + '. ' + s : s);
    const title = note.showTitle !== false ? (note.title || 'GHI CHÚ') : null, rows = (title ? 1 : 0) + lines.length, lh = size * 1.45;
    const h = rows * lh + pad * 2, x = note.x, y = note.y, out = [];
    if (note.frame !== false) out.push({t: 'poly', pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], close: true, fill: 'rgba(255,255,255,.85)', stroke: color, w: 1.2, layer: 'GHICHU', hit});
    else out.push({t: 'poly', pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], close: true, fill: 'transparent', stroke: 'none', layer: 'HIT', hit});
    let row = 0;
    const put = (s, bold) => { out.push({t: 'text', p: [x + pad, y + pad + (row + .5) * lh], s, size, anchor: 'start', weight: bold ? 700 : note.bold ? 700 : 400, fill: color, layer: 'GHICHU', hit}); row++; };
    if (title) put(title, true);
    lines.forEach(s => put(s));
    return out;
  }
  // Mũi tên: pts[0] = đầu mũi tên, pts[cuối] = chân có chữ
  function arrowPrims(ar, font) {
    const size = ar.size || font, color = ar.color || C_NOTE, hit = 'ar:' + ar.id, pts = ar.pts, out = [];
    for (let k = 1; k < pts.length; k++) {
      out.push({t: 'line', a: pts[k - 1], b: pts[k], stroke: color, w: 1.4, layer: 'GHICHU', hit});
      out.push({t: 'line', a: pts[k - 1], b: pts[k], stroke: 'transparent', w: 14, layer: 'HIT', hit});
    }
    if (pts.length > 1) {
      const d = unit(sub(pts[1], pts[0])), hl = size * 1.1, sp = .4;
      const wing = s => add(pts[0], mul([d[0] * Math.cos(s) - d[1] * Math.sin(s), d[0] * Math.sin(s) + d[1] * Math.cos(s)], hl));
      out.push({t: 'poly', pts: [pts[0], wing(sp), wing(-sp)], close: true, fill: color, stroke: color, w: 1, layer: 'GHICHU', hit});
      const tail = pts[pts.length - 1], dir = sub(tail, pts[pts.length - 2]), right = dir[0] >= 0;
      if (ar.text) wrapText(ar.text, 40).forEach((s, k) => out.push({t: 'text', p: add(tail, [right ? size * .4 : -size * .4, (k - .0) * size * 1.4 - size * .5]), s, size, anchor: right ? 'start' : 'end', fill: color, layer: 'GHICHU', hit}));
    }
    return out;
  }
  function photoPrims(ph, no, font) {
    const r = font * 1.3, c = [ph.x, ph.y], hit = 'ph:' + ph.id;
    return [{t: 'circle', c, r, fill: '#0ea5e9', stroke: '#ffffff', w: 2, layer: 'ANH', hit},
      {t: 'text', p: c, s: String(no), size: font * 1.2, weight: 700, fill: '#ffffff', layer: 'ANH', hit}];
  }

  // ---------- Cắt phối cảnh ảnh: ma trận chiếu 4 điểm src -> dst (h33 = 1) ----------
  function homography(src, dst) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) {   // khử Gauss có chọn trụ
      let p = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null;   // 4 điểm thẳng hàng / trùng nhau
      [A[c], A[p]] = [A[p], A[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
    }
    return [...A.map((row, i) => row[8] / row[i]), 1];
  }
  const applyH = (h, [x, y]) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

  // ---------- Bảng kê thiết bị ----------
  function scheduleRows(plan, floor, mode) {
    const map = new Map();
    const bump = (key, name, spec) => { const r = map.get(key) || {name, spec, qty: 0}; r.qty++; map.set(key, r); };
    if (mode === 'ceil') for (const it of floor.ceilItems || []) { const s = it.size ?? CEIL[it.type]?.def; bump(it.type + '|' + s, CEIL[it.type]?.label || it.type, sizeText(it.type, s)); }
    else for (const room of floor.rooms) for (const dev of room.devices || []) { const h = dev.h ?? DEVICES[dev.type]?.h; bump(dev.type + '|' + h, DEVICES[dev.type]?.label || dev.type, h ? '+' + h : ''); }
    return [...map.values()];
  }
  function scheduleTable(rows, origin, font, mode) {
    if (!rows.length) return [];
    const hit = 'sched:' + mode, cw = [2.6, 10, 6, 3].map(v => v * font), W = cw.reduce((a, b) => a + b, 0), rh = font * 2, out = [];
    const [x0, y0] = origin, H = (rows.length + 2) * rh;
    const ln = (a, b) => out.push({t: 'line', a, b, stroke: COLOR.text, w: 1, layer: 'BANGKE', hit});
    out.push({t: 'poly', pts: [[x0, y0], [x0 + W, y0], [x0 + W, y0 + H], [x0, y0 + H]], close: true, fill: '#ffffff', stroke: COLOR.text, w: 1.4, layer: 'BANGKE', hit});
    for (let k = 1; k <= rows.length + 1; k++) ln([x0, y0 + k * rh], [x0 + W, y0 + k * rh]);
    let x = x0;
    cw.slice(0, -1).forEach(w => { x += w; ln([x, y0 + rh], [x, y0 + H]); });
    const txt = (s, col, row, bold) => {
      const cx = x0 + cw.slice(0, col).reduce((a, b) => a + b, 0) + (col === 1 ? font * .4 : cw[col] / 2);
      out.push({t: 'text', p: [cx, y0 + (row + .5) * rh], s, size: font * .9, anchor: col === 1 ? 'start' : 'middle', weight: bold ? 700 : 400, fill: COLOR.text, layer: 'BANGKE', hit});
    };
    out.push({t: 'text', p: [x0 + W / 2, y0 + rh / 2], s: mode === 'ceil' ? 'BẢNG KÊ THIẾT BỊ TRẦN' : 'BẢNG KÊ THIẾT BỊ', size: font, weight: 700, fill: COLOR.text, layer: 'BANGKE', hit});
    ['STT', 'Thiết bị', mode === 'ceil' ? 'Quy cách' : 'Cao độ', 'SL'].forEach((s, c) => txt(s, c, 1, true));
    rows.forEach((r, k) => [String(k + 1), r.name, r.spec, String(r.qty)].forEach((s, c) => txt(s, c, k + 2)));
    return out;
  }

  // ---------- "Vẽ một phòng 3m5 nhân 4m, cửa đi phía trước rộng 900 cách trái 300, cửa sổ bên phải 1200, cột góc trên trái" ----------
  // Tường: trên (top) = phía sau, dưới (bottom) = phía trước. pos = khoảng cách từ trái (tường trên/dưới) hoặc từ trên (tường trái/phải)
  function parseRoomDescription(text) {
    let s = ' ' + String(text || '').toLowerCase().normalize('NFC') + ' ';
    s = s.replace(/(một|1)\s+(phòng|căn)/g, ' $2').replace(/phía\s*trước|mặt\s*trước|\btrước\b/g, ' #down ').replace(/phía\s*sau|mặt\s*sau/g, ' #up ').replace(/\bnhân\b|\bx\b|×|\*/g, ' ');
    s = s.replace(/(\d)[.,](?=\d)/g, '$1\u0001');
    const clauses = s.split(/[,;.\n]|\bvà\b|\brồi\b/).map(c => c.replace(/\u0001/g, ','));
    const out = {w: 0, h: 0, openings: [], columns: []};
    for (const raw of clauses) {
      let c = ' ' + raw + ' ';
      for (const [re, tag] of PHRASES) c = c.replace(re, tag);
      const items = lengths(tokens(c.replace(/\bcách\b/g, ' #at ').replace(/\brộng\b|\brong\b|\bdài\b/g, ' #w '))).map(t => t.len != null && t.len < 100 ? {len: Math.round(t.len * 1000)} : t);   // mô tả phòng: số < 100 = mét
      const words = items.filter(t => t.word).map(t => t.word), nums = items.filter(t => t.len != null).map(t => t.len);
      const sideOf = () => words.includes('#down') ? 'bottom' : words.includes('#up') ? 'top' : words.includes('#left') ? 'left' : words.includes('#right') ? 'right' : null;
      const type = words.includes('#window') ? 'window' : words.includes('#door') ? 'door' : words.includes('#open') ? 'open' : null;
      if (!out.w && nums.length >= 2 && (!type || !items.slice(0, items.findIndex(t => t.len != null)).some(t => ['#window', '#door', '#open'].includes(t.word)))) {
        out.w = nums[0]; out.h = nums[1];
        if (!type) continue;
        items.splice(0, items.findIndex((t, k) => t.len != null && k > items.findIndex(x => x.len != null)) + 1);
        nums.splice(0, 2);
      }
      if (type) {
        let w = null, at = null;
        items.forEach((t, k) => { if (t.len == null) return; const prev = items[k - 1]?.word; if (prev === '#at') at = t.len; else if (w == null) w = t.len; else if (at == null) at = t.len; });
        out.openings.push({type, side: sideOf() || 'bottom', w: w || (type === 'window' ? 1200 : 900), pos: at});
      } else if (/\bcột\b|\bcot\b/.test(raw)) {
        const v = words.includes('#up') ? 'top' : 'bottom', hz = words.includes('#left') ? 'left' : 'right';
        out.columns.push({corner: v + '-' + hz, size: nums[0] || 220});
      }
    }
    return out.w && out.h ? out : null;
  }
  // rectRoom: đoạn 0 trên (trái->phải), 1 phải (trên->dưới), 2 dưới (phải->trái), 3 trái (dưới->trên)
  function roomFromDescription(desc, x = 0, y = 0, name) {
    const {w, h} = desc, room = rectRoom(x, y, w, h, name);
    room.openings = [];
    const SEG = {top: 0, right: 1, bottom: 2, left: 3};
    for (const op of desc.openings) {
      const seg = SEG[op.side], L = seg % 2 ? h : w, ow = Math.min(op.w, L), pos = op.pos ?? (L - ow) / 2;
      const at = seg === 0 || seg === 1 ? pos : L - pos - ow;
      room.openings.push({id: uid(), seg, at: Math.max(0, Math.min(L - ow, at)), w: ow, type: op.type, hinge: 'l', swing: 'in'});
    }
    const columns = desc.columns.map(c => {
      const s = c.size, cx = c.corner.endsWith('left') ? x + s / 2 : x + w - s / 2, cy = c.corner.startsWith('top') ? y + s / 2 : y + h - s / 2;
      return {id: uid(), x: cx, y: cy, w: s, h: s};
    });
    return {room, columns};
  }

  // ---------- Mặt đứng 1 tường (nhìn từ trong phòng) ----------
  // Hệ toạ độ: u = 0..L trái->phải theo người nhìn, y = -cao độ (sàn y=0)
  function elevFrame(room, i) {
    const [a, b] = segEnds(room, i), n = normal(room, i), right = [-n[1], n[0]], L = segLen(room, i);
    const flip = dot(right, sub(b, a)) < 0;
    return {L, H: room.ceil || 3000, flip, u: at => flip ? L - at : at};
  }
  function elevPrimitives(plan, room, i, opts = {}) {
    const font = opts.font || plan.font || 150, {L, H, u} = elevFrame(room, i), out = [], st = (hit, extra) => ({stroke: COLOR.wall, w: 1.4, layer: 'MATDUNG', hit, ...extra});
    const box = (x0, y0, x1, y1, hit, extra) => out.push({t: 'poly', pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], close: true, fill: 'none', ...st(hit, extra)});
    box(0, 0, L, -H, 'wall', {w: 2.4, fill: '#ffffff'});
    out.push({t: 'line', a: [-400, 0], b: [L + 400, 0], ...st(null, {w: 2.4})});
    if (room.gyps) {
      out.push({t: 'line', a: [0, -room.gyps], b: [L, -room.gyps], ...st('wall', {stroke: C_CEIL, dash: '14 8'})});
      out.push({t: 'text', p: [L / 2, -room.gyps + font * .8], s: 'Trần thạch cao +' + room.gyps, size: font * .85, fill: C_CEIL, layer: 'MATDUNG', hit: 'wall'});
    }
    if (room.skirt) out.push({t: 'line', a: [0, -room.skirt], b: [L, -room.skirt], ...st('wall', {w: .8})});
    const xMarks = new Set([0, Math.round(L)]), yMarks = new Set([0, H]);
    for (const op of (room.openings || []).filter(o => o.seg === i)) {
      const x0 = Math.min(u(op.at), u(op.at + op.w)), x1 = x0 + op.w, hit = 'op:' + room.id + ':' + op.id;
      const color = op.type === 'window' ? COLOR.window : COLOR.door;
      const bottom = op.type === 'window' ? (op.sill ?? 900) : 0, top = op.type === 'window' ? bottom + (op.hw ?? 1400) : (op.h ?? 2100);
      box(x0, -bottom, x1, -top, hit, {stroke: color, fill: '#ffffff', w: 1.6, dash: op.type === 'open' ? '8 5' : null});
      if (op.type === 'door') { out.push({t: 'line', a: [x0, 0], b: [(x0 + x1) / 2, -top], ...st(hit, {stroke: color, w: .8, dash: '8 6'})}, {t: 'line', a: [x1, 0], b: [(x0 + x1) / 2, -top], ...st(hit, {stroke: color, w: .8, dash: '8 6'})}); }
      if (op.type === 'window') { out.push({t: 'line', a: [(x0 + x1) / 2, -bottom], b: [(x0 + x1) / 2, -top], ...st(hit, {stroke: color, w: .8})}); }
      [x0, x1].forEach(v => xMarks.add(Math.round(v)));
      [bottom, top].forEach(v => yMarks.add(v));
    }
    const ELEV = {dieu_hoa: [null, 280], tu_dien: [null, 400], lavabo: [null, 180], xi_bet: [null, 400], binh_nl: [null, 800], o_cam: [86, 86], cong_tac: [86, 86], mang: [86, 86], den_tuong: [200, 200]};
    for (const dev of (room.devices || []).filter(d => d.seg === i)) {
      const spec = DEVICES[dev.type] || {label: dev.type}, h = dev.h ?? spec.h ?? 0, x = u(dev.at), hit = 'dev:' + room.id + ':' + dev.id;
      const [ew, eh] = ELEV[dev.type] || [80, 80], w = ew || dev.w || spec.w || 80;
      // ổ cắm ghi mép dưới, công tắc mép trên, còn lại đáy
      const y0 = dev.type === 'cong_tac' ? -h + eh : -h;
      box(x - w / 2, y0, x + w / 2, y0 - eh, hit, {stroke: COLOR.dev, w: 1.6});
      out.push({t: 'circle', c: [x, y0 - eh / 2], r: Math.max(w, eh) / 2 + 150, fill: 'transparent', stroke: 'none', layer: 'HIT', hit});
      out.push({t: 'text', p: [x, y0 - eh - font * .8], s: spec.label + (h ? ' +' + h : ''), size: font * .75, fill: COLOR.dev, layer: 'MATDUNG', hit});
      xMarks.add(Math.round(x)); if (h) yMarks.add(h);
    }
    // dim ngang dưới, dim cao bên phải
    const xs = [...xMarks].filter(v => v >= 0 && v <= L + .5).sort((p, q) => p - q), ys = [...yMarks].sort((p, q) => p - q);
    if (xs.length > 2) for (let k = 1; k < xs.length; k++) out.push(...dimLine([xs[k - 1], 0], [xs[k], 0], -350, String(xs[k] - xs[k - 1]), font * .85, 'wall'));
    out.push(...dimLine([0, 0], [L, 0], xs.length > 2 ? -350 - font * 3 : -350, String(Math.round(L)), font, 'wall'));
    if (ys.length > 2) for (let k = 1; k < ys.length; k++) out.push(...dimLine([L, -ys[k - 1]], [L, -ys[k]], -350, String(ys[k] - ys[k - 1]), font * .85, 'wall'));
    out.push(...dimLine([L, 0], [L, -H], ys.length > 2 ? -350 - font * 3 : -350, String(H), font, 'wall'));
    out.push({t: 'text', p: [-450, -font * .6], s: '±0', size: font, anchor: 'end', fill: COLOR.text, layer: 'MATDUNG'});
    out.push({t: 'text', p: [-450, -H], s: '+' + H, size: font, anchor: 'end', fill: COLOR.text, layer: 'MATDUNG'});
    const ev = room.elev?.[i] || {};
    (ev.notes || []).forEach(n => out.push(...notePrims(n, font)));
    (ev.arrows || []).forEach(a => out.push(...arrowPrims(a, font)));
    return out;
  }

  // ---------- Đọc DXF làm nền (LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, INSERT/BLOCK) ----------
  // -> {segs: [x1,y1,x2,y2,...] (y đã lật xuống), mmPerUnit, bounds}; shortcut: bỏ qua bulge cung tròn & chữ, cần thì thêm sau
  function parseDxf(text, maxSegs = 12000) {
    const lines = String(text).split(/\r?\n/), ents = [];
    for (let k = 0; k + 1 < lines.length; k += 2) {
      const c = Number(lines[k].trim()), v = lines[k + 1].trim();
      if (c === 0) ents.push({type: v, g: []}); else if (ents.length) ents[ents.length - 1].g.push([c, v]);
    }
    const get = (e, c) => e.g.find(p => p[0] === c)?.[1];
    const num = (e, c, def = 0) => { const v = get(e, c); return v == null ? def : Number(v); };
    const all = (e, c) => e.g.filter(p => p[0] === c).map(p => Number(p[1]));
    const blocks = {}, top = [];
    let section = null, block = null, units = 0;
    for (const e of ents) {
      if (e.type === 'SECTION') {
        section = get(e, 2);
        if (section === 'HEADER') { const k = e.g.findIndex(p => p[0] === 9 && p[1] === '$INSUNITS'); if (k >= 0) units = Number(e.g[k + 1]?.[1]) || 0; }
        continue;
      }
      if (e.type === 'ENDSEC') { section = null; continue; }
      if (section === 'BLOCKS') {
        if (e.type === 'BLOCK') { block = {base: [num(e, 10), num(e, 20)], ents: []}; blocks[get(e, 2)] = block; }
        else if (e.type === 'ENDBLK') block = null;
        else if (block) block.ents.push(e);
      } else if (section === 'ENTITIES' && num(e, 67) !== 1) top.push(e);
    }
    const segs = [];
    function draw(list, T, depth) {
      const seg = (a, b) => { if (segs.length < 400000) { const p = T(a), q = T(b); segs.push([p[0], -p[1], q[0], -q[1]]); } };
      const path = (pts, closed) => { for (let k = 1; k < pts.length; k++) seg(pts[k - 1], pts[k]); if (closed && pts.length > 2) seg(pts[pts.length - 1], pts[0]); };
      let pl = null;
      for (const e of list) {
        switch (e.type) {
          case 'LINE': seg([num(e, 10), num(e, 20)], [num(e, 11), num(e, 21)]); break;
          case 'LWPOLYLINE': { const xs = all(e, 10), ys = all(e, 20); path(xs.map((x, k) => [x, ys[k]]), num(e, 70) & 1); break; }
          case 'POLYLINE': pl = {pts: [], closed: num(e, 70) & 1}; break;
          case 'VERTEX': if (pl) pl.pts.push([num(e, 10), num(e, 20)]); break;
          case 'SEQEND': if (pl) { path(pl.pts, pl.closed); pl = null; } break;
          case 'CIRCLE': case 'ARC': {
            const c = [num(e, 10), num(e, 20)], r = num(e, 40), a0 = e.type === 'ARC' ? num(e, 50) : 0;
            let a1 = e.type === 'ARC' ? num(e, 51) : 360; if (a1 <= a0) a1 += 360;
            const n = Math.max(4, Math.ceil((a1 - a0) / 15)), pts = [];
            for (let k = 0; k <= n; k++) { const t = (a0 + (a1 - a0) * k / n) * Math.PI / 180; pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); }
            path(pts, false); break;
          }
          case 'INSERT': {
            const b = blocks[get(e, 2)];
            if (!b || depth > 4) break;
            const p = [num(e, 10), num(e, 20)], sx = num(e, 41, 1), sy = num(e, 42, 1), r = num(e, 50) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
            draw(b.ents, q => { const x = (q[0] - b.base[0]) * sx, y = (q[1] - b.base[1]) * sy; return T([p[0] + x * cs - y * sn, p[1] + x * sn + y * cs]); }, depth + 1);
            break;
          }
        }
      }
    }
    draw(top, p => p, 0);
    let list = segs.filter(s => isFinite(s[0] + s[1] + s[2] + s[3]) && (s[0] !== s[2] || s[1] !== s[3]));
    if (list.length > maxSegs) list = list.sort((p, q) => Math.hypot(q[2] - q[0], q[3] - q[1]) - Math.hypot(p[2] - p[0], p[3] - p[1])).slice(0, maxSegs);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of list) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); y1 = Math.max(y1, s[1], s[3]); }
    // gốc về (0,0) để làm tròn gọn; số nguyên theo đơn vị bản vẽ (mm thì 1 mm)
    const q = (x1 - x0) > 5e5 || !(x1 > x0) ? 1 : (x1 - x0) < 200 ? 1000 : 1;
    const flat = [];
    for (const s of list) flat.push(Math.round((s[0] - x0) * q) / q, Math.round((s[1] - y0) * q) / q, Math.round((s[2] - x0) * q) / q, Math.round((s[3] - y0) * q) / q);
    return {segs: flat, mmPerUnit: {1: 25.4, 4: 1, 5: 10, 6: 1000}[units] || 1, w: x1 - x0, h: y1 - y0, count: list.length, total: segs.length};
  }

  // ---------- Dữ liệu ----------
  function newPlan(meta = {}) {
    return {v: 1, name: meta.name || 'Bản vẽ mới', address: meta.address || '', surveyor: meta.surveyor || '', projectId: meta.projectId || '',
      wall: meta.wall || 140, partition: 100, snap: meta.snap || 10, font: 150, showDims: true, devDims: true, grid: true,
      floors: [{id: uid(), name: 'Tầng 1', rooms: [], columns: [], dims: []}], active: 0};
  }
  // Phòng chữ nhật có cửa đi ở tường dưới
  function rectRoom(x, y, w, h, name) {
    return {id: uid(), name: name || 'Phòng', closed: true, ceil: 0, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], segs: [],
      openings: [{id: uid(), seg: 2, at: Math.max(0, w - 600 - 900), w: 900, type: 'door', hinge: 'l', swing: 'in'}], devices: []};
  }
  function samplePlan() {
    const plan = newPlan({name: 'Nhà mẫu – khảo sát hiện trạng'});
    const f = plan.floors[0];
    const p1 = rectRoom(0, 0, 3200, 3600, 'P1 – Phòng ngủ');
    p1.ceil = 3300;
    p1.openings.push({id: uid(), seg: 3, at: 1350, w: 900, type: 'window'});
    p1.devices.push({id: uid(), type: 'o_cam', seg: 1, at: 600, h: 400}, {id: uid(), type: 'o_cam', seg: 1, at: 3000, h: 400}, {id: uid(), type: 'cong_tac', seg: 2, at: 750, h: 1250}, {id: uid(), type: 'dieu_hoa', seg: 3, at: 1800, h: 2350});
    const p2 = {id: uid(), name: 'P2 – Phòng làm việc', closed: true, ceil: 3200, pts: [[4400, 0], [8900, 0], [8900, 3400], [4400, 3400]], segs: [],
      openings: [{id: uid(), seg: 0, at: 1200, w: 1500, type: 'window'}, {id: uid(), seg: 3, at: 1700, w: 900, type: 'door', hinge: 'r', swing: 'in'}], devices: []};
    const p3 = {id: uid(), name: 'P3 – Phòng cạnh chéo', closed: true, ceil: 3300, pts: [[4400, 5400], [7000, 5400], [8000, 6400], [8000, 9400], [4400, 9400]], segs: [], openings: [], devices: []};
    f.rooms.push(p1, p2, p3);
    f.columns.push({id: uid(), x: 4400 + 100 - 30, y: 5400 + 100 - 30, w: 200, h: 200});
    plan.floors.push({id: uid(), name: 'Tầng 2', rooms: [rectRoom(0, 0, 4000, 5000, 'P4 – Phòng khách')], columns: [], dims: []});
    return plan;
  }

  const dimBox = p => { const h = p.size * .7, w = Math.abs(p.rot || 0) > 45 ? h : p.size * p.s.length * .33, v = Math.abs(p.rot || 0) > 45 ? p.size * p.s.length * .33 : h, [x, y] = p.p; return [[x - w, y - v], [x + w, y - v], [x + w, y + v], [x - w, y + v]]; };   // khung chữ

  return {dimBox, uid, add, sub, mul, dot, len, unit, round, wordsToNumber, tokens, parseCommand, stepVector, segCount, segEnds, segLen, signedArea, area, perimeter,
    normal, segInfo, wallQuad, setSegLength, hatchLines, across, backSegs, withShared, placeStruct, structPoly, snapRoom, attachRoom, splitCut, splitRoom, auditFloor, STRUCT, structOnSeg, structPrims, clipOut, centroid, pointInPoly, nearestSeg, simplifySketch, DEVICES, floorPrimitives, dimLine, bounds, toDxf, newPlan, rectRoom, samplePlan, COLOR, readable,
    CEIL, sizeWH, sizeText, wrapText, scheduleRows, parseRoomDescription, roomFromDescription, elevFrame, elevPrimitives, parseDxf, rayDist, homography, applyH};
});
