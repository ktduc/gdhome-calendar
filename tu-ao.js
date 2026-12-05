/* Bộ dựng "tủ chia khoang": khoang đứng cạnh nhau, công năng xếp chồng trong khoang (từ dưới lên), phần trên còn trống tự chia đợt.
   Dùng cho tủ quần áo (cấu hình AO ở file này, trang khách /tu-ao) và tủ giày (tu-giay.js gọi GDWardrobe.make(cấu hình)).
   Vẽ chung 1 SVG cùng tỉ lệ: mặt đứng ngoài (đóng cánh, chừa ô hở), mặt đứng trong (bố trí công năng), mặt bằng gióng dưới, mặt cắt cấu tạo.
   Khung giao diện + thao tác dùng tu-core.js (nạp trước). Phương án nằm trong link #p=…, khách chỉnh rồi Chốt gửi lại. */
(function (root) {
  const C = root.GDCabinet || (typeof require !== 'undefined' ? require('./tu-core.js') : null);
  const {n, clamp, esc, dim, chainH, chainV, uniq, evenW, toggle} = C;
  const M = C.method;   // luật sản xuất chung (tu-core.js METHOD)
  const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

  // ---------- cấu hình tủ quần áo ----------
  // Quy chuẩn (mm): chân / len 100, trương 40 lên trần, kho nóc 500 (để cánh thân ≤ 2400 không cong vênh), ván 18.
  // Sâu 600 cánh mở, 650 cánh lùa (ray + cánh 2 lớp). Khoang 400–1200; thanh treo > 1000 dễ võng; cánh mở ≤ 500 / cánh.
  // Công năng: h cao vùng (gồm đợt / nóc vùng); min cao tối thiểu để treo không chạm đáy; open: ô hở không cánh
  // Khoang mẫu: it = danh sách 'mã', 'mã:cao', 'mã*số lần'
  const AO = {
    key: 'gd-tu-ao', path: '/tu-ao', name: 'TỦ QUẦN ÁO', short: 'TỦ ÁO', lua: true,
    H: {chan: M.plinth, cap: M.cap, ceil: M.ceil, top: 500, p: M.panel, doorMax: 2400, door: 500},
    DEP: {mo: 600, lua: 650},
    rest: {step: 350, s: 'Kệ đợt'},
    WS: [400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000, 1100, 1200],
    ITEMS: {
      td: {name: 'Treo dài (váy, áo khoác)', s: 'Treo dài', h: 1500, hs: [1300, 1400, 1500, 1600, 1700], min: 1300, f: 'hang'},
      tn: {name: 'Treo ngắn (sơ mi, vest)', s: 'Treo ngắn', h: 1000, hs: [850, 900, 950, 1000, 1100], min: 850, f: 'hang'},
      nk: {name: 'Ngăn kéo', s: 'Ngăn kéo', h: 200, hs: [150, 180, 200, 250, 300], f: 'drawer'},
      ke: {name: 'Kệ đợt', s: 'Kệ', h: 350, hs: [250, 300, 350, 400, 450], f: 'shelf'},
      quan: {name: 'Giá quần kéo', s: 'Giá quần', h: 700, hs: [600, 700, 800], f: 'pants'},
      ket: {name: 'Két sắt', s: 'Két sắt', h: 500, hs: [400, 500, 600], f: 'safe', minW: 450},
      giay: {name: 'Giá giày nghiêng', s: 'Giày', h: 200, hs: [180, 200, 250], f: 'shoe'},
      pk: {name: 'Khay phụ kiện (cà vạt, trang sức)', s: 'Phụ kiện', h: 150, hs: [100, 150, 200], f: 'tray'},
    },
    PRESETS: {
      dai: {name: 'Khoang treo dài', w: 600, it: ['td']},
      hai: {name: 'Treo 2 tầng', w: 800, it: ['tn', 'tn:950']},
      tnk: {name: 'Treo + ngăn kéo', w: 900, it: ['nk*3', 'tn']},
      nkk: {name: 'Ngăn kéo + kệ', w: 450, it: ['nk*4']},
      ke: {name: 'Kệ đợt', w: 450, it: []},
      ket: {name: 'Treo + két sắt', w: 600, it: ['ket', 'tn']},
      quan: {name: 'Giá quần + treo', w: 800, it: ['quan', 'tn']},
      giay: {name: 'Giày + phụ kiện', w: 500, it: ['giay*4', 'pk']},
    },
    sample: {len: 2400, top: true, cols: ['dai', 'tnk', 'ke', 'nkk']},
    need: {t: 'td', msg: 'Chưa có khoang treo dài (váy, áo khoác)'},
    hint: 'Kéo khoang mẫu / công năng từ danh sách thả vào hình (hoặc bấm để thêm vào khoang đang chọn) · kéo khoang trên hình để đổi chỗ',
  };

  function make(cfg) {
  const {H, DEP, ITEMS, PRESETS, WS} = cfg, KEY = cfg.key;
  const it = (t, h) => ({t, h: h || ITEMS[t].h});
  const items = spec => spec.flatMap(s => { const [a, k] = s.split('*'), [t, h] = a.split(':'); return Array.from({length: +k || 1}, () => it(t, +h)); });
  const col = (k, w) => ({w: w || PRESETS[k].w, it: items(PRESETS[k].it)});
  const sample = () => ({len: cfg.sample.len, ceil: H.ceil, door: 'mo', top: !!cfg.sample.top, khe: false, low: cfg.sample.low || 0, cols: cfg.sample.cols.map(k => col(k))});
  // cao độ: thân từ chân đến đáy kho nóc (hoặc trương); tủ thấp (low) thì thân đến mặt tủ, không kho nóc / trương. Lòng thân trừ đáy + nóc 18
  function lv(st) {
    const top = st.low || st.ceil - H.cap, body = st.top && !st.low ? top - H.top : top;
    return {top, body, inner: body - H.chan - 2 * H.p, D: DEP[st.door]};
  }
  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const cols = (Array.isArray(s.cols) ? s.cols : []).slice(0, 20).map(c => ({
      w: clamp(c?.w, 300, 1500), lo: c?.lo ? clamp(c.lo, 0, 2) : 0,
      it: (Array.isArray(c?.it) ? c.it : []).slice(0, 20).filter(x => Object.hasOwn(ITEMS, x?.t)).map(x => ({t: x.t, h: clamp(x.h, 80, 2400)})),
    }));
    const ceil = clamp(s.ceil || H.ceil, M.ceilMin, M.ceilMax);
    return {len: clamp(s.len || 2400, 600, 9000), ceil, door: cfg.lua && s.door === 'lua' ? 'lua' : 'mo', top: s.top !== false && s.top !== 0, khe: !!s.khe, low: cfg.low && +s.low ? clamp(s.low, 600, ceil - 100) : 0, cols};
  }
  function encode(st) {
    const o = {l: st.len, c: st.ceil, d: st.door === 'lua' ? 1 : 0, k: st.top ? 1 : 0, e: st.khe ? 1 : 0, h: st.low || undefined, w: st.cols.map(c => c.w + (c.lo ? '~' + c.lo : '') + ':' + c.it.map(x => x.t + '.' + x.h).join(','))};
    return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decode(code) {
    try {
      const o = JSON.parse(atob(String(code).replace(/-/g, '+').replace(/_/g, '/')));
      return normalize({len: o.l, ceil: o.c, door: o.d ? 'lua' : 'mo', top: !!o.k, khe: !!o.e, low: o.h, cols: (o.w || []).map(s => { const [wl, r] = String(s).split(':'), [w, lo] = wl.split('~'); return {w: +w, lo: +lo || 0, it: String(r || '').split(',').filter(Boolean).map(x => { const [t, h] = x.split('.'); return {t, h: +h}; })}; })});
    } catch { return null; }
  }
  const used = c => sum(c.it, x => x.h);
  // treo trên cùng khoang tự kéo sát nóc (thanh treo cách nóc 60, không chừa hộc trống phía trên); đủ cao thì thành treo dài
  function eff(c, V) {
    const r = c.it.map(x => ({...x})), top = r.at(-1), rest = V.inner - used(c);
    if (top && ITEMS[top.t].f === 'hang' && rest > 0) {
      top.h += rest;
      const best = Object.entries(ITEMS).filter(([, I]) => I.f === 'hang' && (I.min || 0) <= top.h).sort((a, b) => b[1].min - a[1].min)[0];
      if (best) top.t = best[0];
    }
    return r;
  }
  // số ngăn kéo lộ mặt (không cánh che) ở đáy khoang: tối đa c.lo, chỉ tính các ngăn kéo liền nhau từ dưới lên
  const loN = c => { let k = 0; while (k < (c.lo || 0) && c.it[k] && ITEMS[c.it[k].t].f === 'drawer') k++; return k; };
  // khoang đang chọn: sel.cs khi Ctrl chọn nhiều, không thì sel.c
  const colSel = (sel, ci) => !!sel && sel.k == null && (sel.cs ? sel.cs.includes(ci) : sel.c === ci);
  // chia đều tổng rộng các khoang (giữ tổng, lệch tối đa 1 mm)
  function even(st, idxs) {
    evenW(idxs.map(i => st.cols[i]).filter(Boolean));
    return st;
  }
  // FIT: tổng rộng khoang khớp dài tường – chia phần chênh theo tỉ lệ rộng, làm tròn 5, khoang 300–1500; lẻ dồn khoang rộng nhất
  function autoFit(st) {
    for (let k = 0; k < 12; k++) {
      const rest = st.len - sum(st.cols, c => c.w), free = st.cols.filter(c => rest > 0 ? c.w < 1500 : c.w > 300), ft = sum(free, c => c.w);
      if (!rest || !free.length) break;
      // vòng cuối (phần lẻ do làm tròn): dồn hết vào 1 khoang còn chỗ
      if (Math.abs(rest) < 5 * free.length || k > 8) { const c = free[0]; c.w = clamp(c.w + rest, 300, 1500); continue; }
      free.forEach(c => { c.w = clamp(Math.round((c.w + rest * c.w / ft) / 5) * 5, 300, 1500); });
    }
    return st;
  }
  function warnings(st) {
    const out = [], V = lv(st), tot = sum(st.cols, c => c.w);
    if (tot > st.len) out.push('Tổng các khoang ' + tot + ' dài hơn tường ' + st.len + ' mm (thừa ' + (tot - st.len) + ') – bấm FIT');
    if (tot < st.len) out.push('Còn trống ' + (st.len - tot) + ' mm so với tường – bấm FIT hoặc thêm khoang / nẹp bù');
    if (st.door === 'mo' && V.body - H.chan > H.doorMax && !st.low) out.push('Cánh thân cao ' + (V.body - H.chan) + ' > ' + H.doorMax + ' dễ cong vênh – bật kho nóc');
    st.cols.forEach((c, i) => {
      const T = 'Khoang ' + (i + 1) + ': ', u = used(c);
      if (u > V.inner) out.push(T + 'công năng cao ' + u + ' > lòng tủ ' + V.inner + ' mm (thừa ' + (u - V.inner) + ')');
      if (c.w > 1000 && c.it.some(x => ITEMS[x.t].f === 'hang')) out.push(T + 'thanh treo dài ' + c.w + ' > 1000 dễ võng – thêm đỡ giữa hoặc chia khoang');
      let y = H.chan + H.p;
      eff(c, V).forEach(x => {
        const I = ITEMS[x.t];
        if (I.min && x.h < I.min) out.push(T + I.s.toLowerCase() + ' cao ' + x.h + ' < ' + I.min + ' – ' + (I.why || 'đồ treo chạm đáy'));
        if (I.minW && c.w < I.minW) out.push(T + 'két sắt cần khoang ≥ ' + I.minW);
        if (I.f === 'drawer' && y + x.h > 1250) out.push(T + 'ngăn kéo cao tới ' + (y + x.h) + ' – trên 1250 khó nhìn, nên đặt thấp');
        y += x.h;
      });
    });
    if (st.door === 'lua' && st.cols.some(c => c.it.some(x => ['drawer', 'pants', 'tray'].includes(ITEMS[x.t].f)))) out.push('Cánh lùa: ngăn kéo / giá kéo phải lùi sau ray và tránh chỗ 2 cánh chồng nhau');
    if (cfg.need && !st.cols.some(c => c.it.some(x => x.t === cfg.need.t))) out.push(cfg.need.msg);
    if (cfg.warn) out.push(...cfg.warn(st, V));
    return out;
  }
  function summary(st) {
    const V = lv(st), lines = ['PHƯƠNG ÁN CÔNG NĂNG ' + cfg.name + ' – dài ' + st.len + (st.low ? ' · tủ thấp cao ' + st.low : ' · trần ' + st.ceil) + ' · sâu ' + V.D + ' · ' + (st.door === 'lua' ? 'cánh lùa' : 'cánh mở' + (st.khe ? ' khe móc' : ' tay nắm')) + (st.top && !st.low ? ' · kho nóc ' + H.top : '')];
    st.cols.forEach((c, i) => lines.push('Khoang ' + (i + 1) + ' rộng ' + c.w + ': ' + [...eff(c, V).map(x => ITEMS[x.t].s + ' ' + x.h), ...(st.door === 'mo' && loN(c) ? ['lộ mặt ' + loN(c) + ' ngăn kéo'] : []), ...(V.inner - sum(eff(c, V), x => x.h) > 150 ? [cfg.rest.s.toLowerCase() + ' ' + (V.inner - used(c))] : [])].join(' + ')));
    const w = warnings(st);
    if (w.length) lines.push('Lưu ý: ' + w.join('; '));
    return lines.join('\n');
  }

  // ---------- vẽ (mm, y SVG xuống; mặt đứng gốc trần y = 0, sàn y = trần) ----------
  const xs = st => { let x = 0; return st.cols.map(c => { const a = x; x += c.w; return a; }); };
  function elev(st, inner, sel) {
    const V = lv(st), C = st.ceil, Y = y => C - y, o = [], X = xs(st), W = st.len, kn = V.body < V.top;
    const R = (x, y0, w, h, cls) => '<rect x="' + n(x) + '" y="' + n(Y(y0 + h)) + '" width="' + n(Math.max(0, w)) + '" height="' + n(Math.max(0, h)) + '" class="' + cls + '"/>';
    const L = (x1, y1, x2, y2, cls) => '<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>';
    const T = (x, y, s, f, cls) => '<text x="' + n(x) + '" y="' + n(Y(y)) + '" class="' + (cls || 'kb-t') + '" style="font-size:' + n(f) + 'px">' + s + '</text>';
    const sym = (...p) => '<path class="kb-sym" d="' + p.map(([c, x, y]) => c + n(x) + ' ' + n(Y(y))).join('') + '"/>';
    o.push('<rect x="0" y="0" width="' + W + '" height="' + C + '" class="kb-wall"/>');
    o.push(T(W / 2, -560, inner ? 'MẶT ĐỨNG TRONG (CÔNG NĂNG)' : 'MẶT ĐỨNG NGOÀI', 90, 'kb-dim kb-ttl'));
    const door = (x, w, y0, y1, side) => {
      const a = [R(x, y0, w, y1 - y0, 'kb-door')];
      if (st.khe) a.push(R(side === 'l' ? x : x + w - 20, y0, 20, y1 - y0, 'kb-khe'));
      else {
        // tay nắm trong mặt cánh: cánh thân cao 750–1050; cánh kho nóc (cao trên đầu) tay nắm sát mép dưới
        const hx = side === 'l' ? x + 50 : x + w - 50, hy = y0 > 1200 ? y0 + 80 : Math.min(y1 - 100, 1050) - 300;
        a.push(L(hx, hy, hx, hy + (y0 > 1200 ? Math.min(150, y1 - y0 - 160) : 300), 'kb-handle'));
      }
      const xh = side === 'l' ? x + 16 : x + w - 16, xg = side === 'l' ? x + w - 16 : x + 16;
      a.push(sym(['M', xh, y0 + 16], ['L', xg, (y0 + y1) / 2], ['L', xh, y1 - 16]));
      return a.join('');
    };
    const doors = (x, w, y0, y1) => { const k = Math.max(1, Math.ceil(w / H.door)), lw = w / k; let a = ''; for (let i = 0; i < k; i++) a += door(x + i * lw, lw, y0, y1, k === 1 ? 'r' : i % 2 ? 'l' : 'r'); return a; };
    st.cols.forEach((c, ci) => {
      const x = X[ci], isSel = colSel(sel, ci);
      o.push('<g class="kb-m kb-g-lo' + (isSel ? ' is-sel' : '') + (x + c.w > W ? ' is-over' : '') + '" data-m data-col="' + ci + '"><title>Khoang ' + (ci + 1) + ' rộng ' + c.w + '</title>');
      o.push(R(x + 20, 0, c.w - 40, H.chan, 'kb-plinth'), R(x, H.chan, c.w, V.body - H.chan, 'kb-box'));
      if (kn) o.push(R(x, V.body, c.w, V.top - V.body, 'kb-box'));
      if (!st.low) o.push(R(x, V.top, c.w, C - V.top, 'kb-cap'));
      if (!inner) {
        if (st.door === 'mo') {
          // cánh chừa các ô hở (kệ hở, hộc dép, chỗ ngồi): cánh chia theo từng đoạn kín
          // đoạn kín thấp < 150 (sát ô hở) làm ván che liền, không cánh
          const seg = (a, b) => b - a >= 150 ? doors(x, c.w, a, b) : b - a > 0 ? R(x, a, c.w, b - a, 'kb-door') : '';
          let y = H.chan + H.p, a0 = H.chan;
          const nl = loN(c);
          c.it.forEach((t, j) => {
            const I = ITEMS[t.t];
            if (j < nl) {   // ngăn kéo lộ mặt: mặt hộc liền từ đáy, cánh bắt đầu phía trên
              const b = y + t.h, m = (a0 + b) / 2;
              o.push(R(x + 2, a0 + 2, c.w - 4, b - a0 - 4, 'kb-door'), st.khe ? R(x, b - 22, c.w, 20, 'kb-khe') : L(x + c.w / 2 - Math.min(150, c.w / 4), m, x + c.w / 2 + Math.min(150, c.w / 4), m, 'kb-handle'));
              a0 = b;
            } else if (I.open) {
              o.push(seg(a0, y));
              o.push(R(x + H.p, y, c.w - 2 * H.p, t.h - H.p, 'wd-niche'), T(x + c.w / 2, y + t.h / 2, I.s, Math.min(55, c.w / 6), 'kb-dim'));
              if (I.f === 'bench') o.push(R(x + H.p, y, c.w - 2 * H.p, 60, 'wd-cushion'));
              a0 = y + t.h - H.p;
            }
            y += t.h;
          });
          o.push(seg(a0, V.body));
          if (kn) o.push(doors(x, c.w, V.body, V.top));
        }
      } else {
        o.push(R(x, H.chan, H.p, V.body - H.chan, 'kb-panel'), R(x + c.w - H.p, H.chan, H.p, V.body - H.chan, 'kb-panel'), R(x, H.chan, c.w, H.p, 'kb-panel'), R(x, V.body - H.p, c.w, H.p, 'kb-panel'));
        if (kn) o.push(R(x, V.top - H.p, c.w, H.p, 'kb-panel'), L(x + H.p, (V.body + V.top) / 2, x + c.w - H.p, (V.body + V.top) / 2, 'kb-shelf'), T(x + c.w / 2, V.body + 90, 'Kho nóc', Math.min(60, c.w / 6), 'kb-dim'));
        const xi = x + H.p, wi = c.w - 2 * H.p, ys = [H.chan + H.p];
        let y = H.chan + H.p;
        eff(c, V).forEach((t, k) => {
          const I = ITEMS[t.t], y1 = y + t.h, s = sel && sel.c === ci && sel.k === k, a = [];
          a.push(R(xi, y, wi, t.h, 'kb-box wd-zone'));
          if (I.f === 'hang') {
            const ry = y1 - H.p - 60, ln = I.min === 1300 ? t.h - 250 : t.h - 300;
            a.push(L(xi + 10, ry, xi + wi - 10, ry, 'wd-rail'));
            for (let gx = xi + 70; gx < xi + wi - 50; gx += 110) a.push(sym(['M', gx, ry], ['L', gx - 40, ry - 60], ['L', gx - 40, ry - ln], ['L', gx + 40, ry - ln], ['L', gx + 40, ry - 60], ['L', gx, ry]));   // móc + áo treo
          } else if (I.f === 'drawer') a.push(R(xi + 10, y + 8, wi - 20, t.h - 16, 'kb-door'), L(xi + wi / 2 - 80, y + t.h - 50, xi + wi / 2 + 80, y + t.h - 50, 'kb-handle'));
          else if (I.f === 'pants') { for (let k2 = 1; k2 <= 6; k2++) a.push(L(xi + 40, y + 40 + k2 * (t.h - 80) / 7, xi + wi - 40, y + 40 + k2 * (t.h - 80) / 7, 'wd-rail')); }
          else if (I.f === 'safe') { const sw = Math.min(wi - 40, 420); a.push(R(xi + (wi - sw) / 2, y + 10, sw, t.h - 40, 'kb-app'), '<circle cx="' + n(xi + wi / 2) + '" cy="' + n(Y(y + t.h / 2)) + '" r="40" class="kb-knob"/>'); }
          else if (I.f === 'shoe') a.push(L(xi + 20, y + 30, xi + wi - 20, y + t.h - 40, 'wd-rail'));
          else if (I.f === 'shoes') { const sh = Math.min(t.h - 40, I.boot ? 380 : 110); for (let gx = xi + 30; gx + 200 < xi + wi; gx += 230) a.push(sym(['M', gx, y + 2], ['L', gx + 200, y + 2], ['L', gx + 200, y + 40], ['L', gx + 110, y + 50], ['L', gx + 60, y + sh], ['L', gx, y + sh], ['Z', gx, y + 2])); }
          else if (I.f === 'bench') a.push(R(xi, y, wi, 60, 'wd-cushion'));
          else if (I.f === 'tray') { a.push(R(xi + 10, y + 8, wi - 20, t.h - 16, 'kb-door')); for (let gx = xi + wi / 4; gx < xi + wi - 10; gx += wi / 4) a.push(L(gx, y + 20, gx, y + t.h - 30, 'kb-sym')); }
          a.push(R(xi, y1 - H.p, wi, H.p, 'kb-panel'));   // đợt trên mỗi vùng
          a.push(T(x + c.w / 2, y + t.h / 2 + (I.f === 'hang' ? -100 : 0), I.s + ' ' + t.h, Math.min(I.f === 'drawer' || I.f === 'shoe' || I.f === 'tray' ? 50 : 70, wi / 6)));
          o.push('<g class="kb-m wd-it' + (s ? ' is-sel' : '') + (y1 > V.body - H.p ? ' is-over' : '') + '" data-it="' + k + '" data-col="' + ci + '"><title>' + I.name + ' ' + t.h + '</title>' + a.join('') + '</g>');
          y = y1; ys.push(y);
        });
        // phần còn lại phía trên: kệ đợt tự chia ~350
        const rest = V.body - H.p - y;
        if (rest > 150) { const k = Math.max(1, Math.round(rest / cfg.rest.step)); for (let i = 1; i < k; i++) o.push(R(xi, y + i * rest / k - H.p / 2, wi, H.p, 'kb-panel')); o.push(T(x + c.w / 2, y + rest / 2, cfg.rest.s + ' ' + k + ' tầng', Math.min(55, wi / 6), 'kb-dim')); }
        ys.push(V.body - H.p);
        o.push(chainV(uniq(ys).map(Y), x + H.p, x + H.p + 70, 40));
      }
      if (!inner) o.push(T(x + c.w / 2, V.body + 120 > V.top ? V.body - 150 : Math.min((H.chan + V.body) / 2 + 500, V.body - 150), 'K' + (ci + 1), 70));
      o.push('</g>');
    });
    // cánh lùa: các tấm cánh chồng nhau suốt chiều dài (mặt ngoài)
    if (!inner && st.door === 'lua') {
      const k = Math.max(2, Math.ceil(W / 1100)), pw = (W + (k - 1) * 40) / k;
      for (let i = 0; i < k; i++) o.push(R(i * (pw - 40), H.chan, pw, V.body - H.chan, 'kb-door wd-slide' + (i % 2 ? ' wd-slide2' : '')), L(i * (pw - 40) + (i % 2 ? 60 : pw - 60), 800, i * (pw - 40) + (i % 2 ? 60 : pw - 60), 1300, 'kb-handle'));
      if (kn) o.push(st.cols.map((c, ci) => doors(X[ci], c.w, V.body, V.top)).join(''));   // kho nóc vẫn cánh mở
    }
    o.push('<line x1="-100" y1="' + C + '" x2="' + (W + 100) + '" y2="' + C + '" class="kb-floor"/>');
    o.push(chainH(uniq([0, ...X.map((x, i) => x + st.cols[i].w)]), Y(0), Y(-200)), dim(0, Y(C), W, Y(C), 'h', Y(C + 300)));
    o.push(chainV(uniq([0, H.chan, V.body, V.top, ...(st.low ? [] : [C])]).map(Y), W, W + 200) + dim(W, Y(0), W, Y(C), 'v', W + 350));
    return o.join('');
  }
  // mặt bằng: tường phía trên, thân sâu D; chia khoang nét mờ; cánh mở vẽ cung 90° (gấp khúc để sang CAD), cánh lùa 2 ray
  function plan(st, sel) {
    const V = lv(st), D = V.D, W = st.len, X = xs(st), o = [];
    const rect = (x, y, w, h, cls) => '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" class="' + cls + '"/>';
    o.push(rect(-650, -650, W + 1300, D + 1400, 'kb-floorp'), rect(-150, -150, W + 300, 150, 'kb-wallp'));
    o.push('<text x="' + n(W / 2) + '" y="' + n(D + 900) + '" class="kb-dim kb-ttl" style="font-size:90px">MẶT BẰNG ' + cfg.name + '</text>');
    st.cols.forEach((c, ci) => {
      const x = X[ci];
      o.push('<g class="kb-m kb-g-lo' + (colSel(sel, ci) ? ' is-sel' : '') + '" data-m data-col="' + ci + '"><title>Khoang ' + (ci + 1) + ' rộng ' + c.w + '</title>' + rect(x, 0, c.w, D, 'kb-box kb-pdiv'));
      if (c.it.some(t => ITEMS[t.t].f === 'hang')) o.push('<line x1="' + n(x + 40) + '" y1="' + n(D / 2 - 20) + '" x2="' + n(x + c.w - 40) + '" y2="' + n(D / 2 - 20) + '" class="wd-rail"/>');
      o.push('<text x="' + n(x + c.w / 2) + '" y="' + n(D / 2 + 90) + '" class="kb-t" style="font-size:' + n(Math.min(70, c.w / 6)) + 'px">K' + (ci + 1) + '</text></g>');
      if (st.door === 'mo') {
        const k = Math.max(1, Math.ceil(c.w / H.door)), lw = c.w / k;
        for (let i = 0; i < k; i++) {
          const l = x + i * lw, hingeL = !(k === 1 || i % 2 === 0), hx = hingeL ? l : l + lw, dir = hingeL ? 1 : -1, pts = [];
          for (let a = 0; a <= 90; a += 10) pts.push([hx + dir * lw * Math.cos(a * Math.PI / 180), D + lw * Math.sin(a * Math.PI / 180)]);
          o.push('<path class="kb-sym" d="M' + n(hx) + ' ' + n(D) + 'L' + n(hx) + ' ' + n(D + lw) + 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + '"/>');
        }
      }
    });
    o.push(rect(0, 0, W, D, 'kb-ctop'));
    if (st.door === 'lua') o.push('<line x1="0" y1="' + (D - 30) + '" x2="' + W + '" y2="' + (D - 30) + '" class="kb-door"/><line x1="0" y1="' + (D - 60) + '" x2="' + W + '" y2="' + (D - 60) + '" class="kb-door"/>');
    o.push(chainH(uniq([0, ...X.map((x, i) => x + st.cols[i].w), W]), 0, -330), dim(0, 0, W, 0, 'h', -560), dim(W, 0, W, D, 'v', W + 300));
    return o.join('');
  }
  // mặt cắt cấu tạo: chân + len lùi 50, đáy / nóc / hậu 8, thanh treo ống ô van, kho nóc + trương lên trần, cánh 18 (lùa: 2 ray)
  function section(st) {
    const V = lv(st), C = st.ceil, D = V.D, P = H.p, CB = D - (st.door === 'lua' ? 80 : P), a = [], labs = [], Y = y => -y, kn = V.body < V.top;
    const hang = st.cols.some(c => c.it.some(x => ITEMS[x.t].f === 'hang')), sp = cfg.rest.step;
    const R = (x0, y0, x1, y1, cls) => a.push('<rect x="' + n(Math.min(x0, x1)) + '" y="' + n(Y(Math.max(y0, y1))) + '" width="' + n(Math.abs(x1 - x0)) + '" height="' + n(Math.abs(y1 - y0)) + '" class="' + cls + '"/>');
    const Ln = (x1, y1, x2, y2, cls) => a.push('<line x1="' + n(x1) + '" y1="' + n(Y(y1)) + '" x2="' + n(x2) + '" y2="' + n(Y(y2)) + '" class="' + cls + '"/>');
    R(-150, 0, 0, C, 'kb-wallp'); Ln(-150, 0, D + 200, 0, 'kb-floor'); Ln(-150, C, D + 200, C, 'kb-floor');
    R(CB - M.plinthSetback - P, 0, CB - M.plinthSetback, H.chan, 'kb-cut'); R(60, 0, 100, H.chan, 'kb-sv');
    R(0, H.chan, CB, V.body, 'kb-sv'); R(0, H.chan, CB, H.chan + P, 'kb-cut'); R(0, V.body - P, CB, V.body, 'kb-cut'); R(M.back.inset, H.chan + P, M.back.inset + M.back.t, V.body - P, 'kb-cut');
    const ry = V.body - P - 60;
    if (hang) { a.push('<ellipse cx="' + n(CB / 2) + '" cy="' + n(Y(ry)) + '" rx="15" ry="12" class="kb-cut"/>'); R(0, ry - 1000, CB, ry - 1000 + P, 'kb-cut'); }
    else for (let y = H.chan + P + sp; y < V.body - P - 60; y += sp) R(0, y - P, CB, y, 'kb-cut');
    if (kn) { R(0, V.body, CB, V.top, 'kb-sv'); R(0, V.top - P, CB, V.top, 'kb-cut'); R(0, (V.body + V.top) / 2, CB, (V.body + V.top) / 2 + P, 'kb-cut'); }
    if (!st.low) R(CB, V.top, D, C, 'kb-cut');
    if (st.door === 'mo') { R(CB, H.chan + 3, D, V.body - 2, 'kb-cut'); if (kn) R(CB, V.body + 2, D, V.top - 3, 'kb-cut'); }
    else { R(CB + 10, H.chan + 3, CB + 28, V.body - 3, 'kb-cut'); R(CB + 45, H.chan + 3, CB + 63, V.body - 3, 'kb-cut'); R(CB, V.body - 40, D, V.body, 'kb-sv'); R(CB, H.chan, D, H.chan + 20, 'kb-sv'); if (kn) R(CB, V.body + 2, CB + P, V.top - 3, 'kb-cut'); }
    labs.push(...(hang ? [[CB / 2, ry, 'Thanh treo ô van, cách nóc 60'], [CB / 2, ry - 1000 + 9, 'Đợt 18 (treo ngắn 1000)']] : [[CB / 2, H.chan + P + sp - 9, 'Đợt 18 · khoảng ' + sp]]), [CB / 2, V.body - 9, st.low ? 'Mặt tủ 18' : 'Nóc thân 18'], [16, (H.chan + V.body) / 2, 'Hậu 8 lùi 12'], [CB / 2, H.chan + 9, 'Đáy 18'],
      [CB - 59, 50, 'Len chân 18 lùi 50'], [80, 20, 'Chân tăng chỉnh 100'], ...(st.low ? [] : [[(CB + D) / 2, (V.top + C) / 2, 'Trương 18 lên trần (' + (C - V.top) + ')']]),
      [st.door === 'mo' ? CB + 9 : CB + 20, Math.min(1300, (H.chan + V.body) / 2), st.door === 'mo' ? 'Cánh mở 18 · bản lề giảm chấn' : 'Cánh lùa 2 lớp · ray trên + dưới']);
    if (kn) labs.push([CB / 2, (V.body + V.top) / 2 + 9, 'Kho nóc ' + H.top + ' · đợt giữa']);
    const LX = D + 260;
    let prev = Infinity;
    labs.sort((p, q) => q[1] - p[1]).forEach(([x, y, s]) => { const ly = Math.min(y, prev - 80); prev = ly; Ln(x, y, LX - 30, ly, 'kb-lead'); a.push('<circle cx="' + n(x) + '" cy="' + n(Y(y)) + '" r="8" class="kb-leaddot"/><text x="' + n(LX) + '" y="' + n(Y(ly)) + '" class="kb-lab">' + s + '</text>'); });
    a.push(chainV(uniq([0, H.chan, V.body, V.top, ...(st.low ? [] : [C])]).map(Y), 0, -330, 45), dim(0, Y(0), 0, Y(st.low ? V.top : C), 'v', -520));
    a.push(chainH(uniq([0, CB, D]), Y(0), Y(-110), 40), dim(0, Y(0), D, Y(0), 'h', Y(-200)));
    a.push('<text x="' + n(D / 2) + '" y="' + n(Y(-340)) + '" class="kb-dim kb-ttl" style="font-size:80px">MẶT CẮT ' + cfg.short + '</text>');
    return a.join('');
  }
  function drawSvg(st, sel) {
    const W = st.len, C = st.ceil, E = C + 1300, gap = 1500, ix = W + gap, sx = 2 * W + gap + 1300, D = lv(st).D;
    const x0 = -900, x1 = sx + D + 1500, y0 = -E - 500, y1 = D + 1050;
    const edges = [...new Set(xs(st).flatMap((x, i) => [x, x + st.cols[i].w]))];
    return '<svg viewBox="' + x0 + ' ' + y0 + ' ' + (x1 - x0) + ' ' + (y1 - y0) + '" role="img" aria-label="Mặt đứng, mặt bằng, mặt cắt ' + cfg.name.toLowerCase() + '">' +
      '<g data-layer="plan">' + plan(st, sel) + '</g>' +
      '<path class="kb-gio" d="' + edges.map(a => 'M' + n(a) + ' -150V' + (C - E)).join('') + '"/>' +
      '<g data-layer="elev" data-view="out" transform="translate(0 ' + -E + ')">' + elev(st, false, sel) + '</g>' +
      '<g data-layer="elev" data-view="in" transform="translate(' + ix + ' ' + -E + ')">' + elev(st, true, sel) + '</g>' +
      '<g class="kb-secd" transform="translate(' + sx + ' ' + -E + ' ) translate(0 ' + C + ')">' + section(st) + '</g></svg>';
  }

  // ---------- giao diện (khung + CSS dùng chung tủ bếp) ----------
  function mount(rootEl, opts = {}) {
    const client = opts.mode === 'client';
    let st, sel = null, drag = null, swallow = false;
    const U = C.ui(rootEl, {
      key: KEY, path: cfg.path, client, toast: opts.toast, plan: opts.plan, cls: 'wd', normalize, decode, encode, summary, palLabel: 'Khoang và công năng', title: 'Mặt đứng ngoài + trong · mặt bằng · mặt cắt',
      hint: cfg.hint,
      bar: '<label>Dài tường <input type="number" data-len step="50" min="600" max="9000"> mm</label>' +
      '<label>Trần <input type="number" data-ceil step="50" min="' + M.ceilMin + '" max="' + M.ceilMax + '"> mm</label>' +
      (cfg.lua ? '<div class="kb-seg" role="group" aria-label="Kiểu cánh"><button type="button" data-door="mo">Cánh mở</button><button type="button" data-door="lua">Cánh lùa</button></div>' : '') +
      (cfg.low ? '<label title="Tủ thấp: nhập cao mặt tủ. Để trống = kịch trần">Cao tủ <input type="number" data-low step="50" min="600" max="2400" placeholder="kịch trần"> mm</label>' : '') +
      '<div class="kb-seg" role="group" aria-label="Tay nắm"><button type="button" data-khe="0">Tay nắm</button><button type="button" data-khe="1">Khe móc</button></div>' +
      '<button type="button" class="btn btn-outline btn-sm kb-det" data-act="top" title="Kho nóc 500 trên thân tủ – cánh thân không quá 2400">Kho nóc</button>',
      state: () => st, full: () => drawSvg(st, null), onDelete: () => { if (sel) del(); },
      load: x => { st = normalize(x); sel = null; commit(); },
      reset: () => { st = normalize(sample()); sel = null; commit(); },
    });
    st = U.initial() || normalize(sample());
    const {q, draw, menu, say} = U;
    function render() {
      if (sel && (!st.cols[sel.c] || (sel.k != null && !st.cols[sel.c].it[sel.k]) || sel.cs?.some(i => !st.cols[i]))) sel = null;
      q('[data-len]').value = st.len; q('[data-ceil]').value = st.ceil; if (cfg.low) q('[data-low]').value = st.low || '';
      rootEl.querySelectorAll('[data-door]').forEach(b => b.classList.toggle('is-on', b.dataset.door === st.door));
      rootEl.querySelectorAll('[data-khe]').forEach(b => b.classList.toggle('is-on', (b.dataset.khe === '1') === st.khe));
      q('[data-act=top]').classList.toggle('is-on', st.top);
      q('.kb-pal').innerHTML = '<h4>Khoang mẫu</h4><div class="kb-pal-list kb-pal-tall">' + Object.entries(PRESETS).map(([k, p]) => '<button type="button" draggable="true" data-preset="' + k + '" title="Kéo thả vào hình hoặc bấm để thêm khoang">' + p.name + '<small>' + p.w + '</small></button>').join('') + '</div>' +
        '<h4>Công năng trong khoang</h4><div class="kb-pal-list kb-pal-lo">' + Object.entries(ITEMS).map(([k, t]) => '<button type="button" draggable="true" data-item="' + k + '" title="Kéo thả vào khoang hoặc bấm để thêm vào khoang đang chọn">' + t.name + '<small>' + t.h + '</small></button>').join('') + '</div>';
      const V = lv(st);
      if (sel && sel.k != null) {
        const t = st.cols[sel.c].it[sel.k];
        q('.kb-insp').innerHTML = '<b>Khoang ' + (sel.c + 1) + ' · công năng #' + (sel.k + 1) + ' (từ dưới lên)</b><select data-it-type aria-label="Loại công năng">' + Object.entries(ITEMS).map(([k, x]) => '<option value="' + k + '"' + (k === t.t ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select>' +
          '<label>Cao <input type="number" data-it-h step="10" min="80" max="2400" value="' + t.h + '" list="wd-hs"> mm</label><datalist id="wd-hs">' + ITEMS[t.t].hs.map(v => '<option value="' + v + '">').join('') + '</datalist>' +
          '<button type="button" class="btn btn-outline btn-sm" data-up="-1" title="Xuống dưới">▼</button><button type="button" class="btn btn-outline btn-sm" data-up="1" title="Lên trên">▲</button><button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá</button>';
      } else if (sel?.cs) {
        q('.kb-insp').innerHTML = U.multi('Tủ áo', sel.cs.length + ' khoang', sum(sel.cs, i => st.cols[i].w));
      } else if (sel) {
        const c = st.cols[sel.c];
        q('.kb-insp').innerHTML = '<b>Khoang ' + (sel.c + 1) + '</b><label>Rộng <input type="number" data-w step="50" min="300" max="1500" value="' + c.w + '" list="wd-ws"> mm</label><datalist id="wd-ws">' + WS.map(v => '<option value="' + v + '">').join('') + '</datalist>' +
          (c.it[0] && ITEMS[c.it[0].t].f === 'drawer' && st.door === 'mo' ? '<div class="kb-seg" role="group" aria-label="Ngăn kéo lộ mặt">' + [0, 1, 2].map(k => '<button type="button" data-lo="' + k + '"' + (loN(c) === k ? ' class="is-on"' : '') + '>' + (k ? 'Lộ ' + k + ' ngăn kéo' : 'Cánh che hết') + '</button>').join('') + '</div>' : '') +
          '<span class="kb-muted">công năng ' + used(c) + ' / lòng ' + V.inner + '</span><button type="button" class="btn btn-outline btn-sm" data-move="-1">◀</button><button type="button" class="btn btn-outline btn-sm" data-move="1">▶</button><button type="button" class="btn btn-outline btn-sm" data-dup>⧉ Nhân đôi</button><button type="button" class="btn btn-outline btn-sm" data-del>✕ Xoá khoang</button>';
      } else q('.kb-insp').innerHTML = '<span class="kb-muted">Chưa chọn – bấm vào khoang (hoặc công năng ở mặt đứng trong) để sửa, chuột phải để đổi nhanh.</span>';
      const tot = sum(st.cols, c => c.w);
      U.show({warn: warnings(st), svg: drawSvg(st, sel), fit: tot !== st.len && st.cols.length && '⤢ FIT – chia lại rộng khoang cho khớp ' + st.len,
        info: 'Khoang ' + tot + '/' + st.len + (tot < st.len ? ' (trống ' + (st.len - tot) + ')' : tot > st.len ? ' (thừa ' + (tot - st.len) + ')' : '') + ' · lòng tủ cao ' + V.inner + ' · sâu ' + V.D});
      q('.kb-sum').innerHTML = '<table class="kb-table"><thead><tr><th>Khoang</th><th>Rộng</th><th>Công năng (dưới → trên)</th></tr></thead><tbody>' +
        st.cols.map((c, i) => '<tr class="kb-w' + (i % 2) + '"><td>' + (i + 1) + '</td><td>' + c.w + '</td><td>' + (eff(c, V).map(x => esc(ITEMS[x.t].s) + ' ' + x.h).join(' · ') || '—') + (V.inner - sum(eff(c, V), x => x.h) > 150 ? ' · ' + cfg.rest.s.toLowerCase() : '') + '</td></tr>').join('') + '</tbody></table>';
    }
    function commit() {
      U.save(st);
      render();
    }
    const addCol = (k, at) => { at = at ?? (sel ? sel.c + 1 : st.cols.length); st.cols.splice(at, 0, col(k)); sel = {c: at}; commit(); };
    const addItem = (t, c, k) => { if (!st.cols[c]) return say('Chọn 1 khoang trước (hoặc kéo thả vào khoang)'); const list = st.cols[c].it; k = k ?? list.length; list.splice(k, 0, it(t)); sel = {c, k}; commit(); };
    function del() { if (!sel) return; if (sel.k != null) st.cols[sel.c].it.splice(sel.k, 1); else (sel.cs || [sel.c]).sort((a, b) => b - a).forEach(i => st.cols.splice(i, 1)); sel = null; commit(); }
    // toạ độ trong lớp mặt đứng / mặt bằng -> khoang + chỗ chèn theo chiều cao
    function locate(layer, e) {
      const pt = layer.ownerSVGElement.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(layer.getScreenCTM().inverse()), X = xs(st), h = layer.dataset.layer === 'elev' ? st.ceil - p.y : 0;
      const c = X.findIndex((x, i) => p.x >= x && p.x < x + st.cols[i].w), at = X.filter((x, i) => x + st.cols[i].w / 2 < p.x).length;
      let k = 0;
      if (c >= 0) { let y = H.chan + H.p; for (const t of st.cols[c].it) { if (y + t.h / 2 > h) break; y += t.h; k++; } }
      return {c, at, k, x: p.x};
    }
    rootEl.addEventListener('dragstart', e => { const b = e.target.closest?.('[data-preset], [data-item]'); if (b) { e.dataTransfer.setData('text/x-wd', b.dataset.preset ? 'p:' + b.dataset.preset : 'i:' + b.dataset.item); e.dataTransfer.effectAllowed = 'copy'; } });
    draw.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-wd')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
    draw.addEventListener('drop', e => {
      const [kind, key] = (e.dataTransfer.getData('text/x-wd') || '').split(':'), layer = e.target.closest?.('[data-layer]') || draw.querySelector('[data-layer=plan]');
      if (!kind) return;
      e.preventDefault();
      const a = locate(layer, e);
      if (kind === 'p' && Object.hasOwn(PRESETS, key)) addCol(key, a.at);
      else if (kind === 'i' && Object.hasOwn(ITEMS, key)) addItem(key, a.c, a.k);
    });
    // kéo khoang trên hình để đổi chỗ
    draw.addEventListener('pointerdown', e => {
      const g = e.button === 0 && e.target.closest('[data-col]');
      if (!g || g.hasAttribute('data-it')) return;
      const layer = g.closest('[data-layer]');
      drag = {c: +g.dataset.col, layer, x: e.clientX, y: e.clientY, start: locate(layer, e).x, d: 0, moved: false};
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.moved = true; drag.d = locate(drag.layer, e).x - drag.start;
      draw.querySelectorAll('[data-col="' + drag.c + '"]:not([data-it])').forEach(g => { g.setAttribute('transform', 'translate(' + n(drag.d) + ' 0)'); g.classList.add('is-drag'); });
    });
    addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) return;
      swallow = true; setTimeout(() => { swallow = false; }, 0);
      const X = xs(st), mid = X[d.c] + st.cols[d.c].w / 2 + d.d, c = st.cols.splice(d.c, 1)[0], to = X.filter((x, i) => i !== d.c && x + st.cols[i > d.c ? i - 1 : i].w / 2 < mid).length;
      st.cols.splice(Math.min(to, st.cols.length), 0, c); sel = {c: st.cols.indexOf(c)}; commit();
    });
    function openMenu(x, y) {
      const isIt = sel.k != null, cur = isIt ? st.cols[sel.c].it[sel.k] : st.cols[sel.c];
      U.openMenu(isIt
        ? '<div class="kb-menu-h">Cao (mm)</div><div class="kb-menu-ws">' + ITEMS[cur.t].hs.map(v => '<button type="button" data-mh="' + v + '"' + (v === cur.h ? ' class="is-on"' : '') + '>' + v + '</button>').join('') + '</div><div class="kb-menu-h">Đổi loại</div>' + Object.entries(ITEMS).map(([k, t]) => '<button type="button" data-mt="' + k + '"' + (k === cur.t ? ' class="is-on"' : '') + '>' + t.name + '</button>').join('')
        : '<div class="kb-menu-h">Rộng khoang (mm)</div><div class="kb-menu-ws">' + WS.map(v => '<button type="button" data-mw="' + v + '"' + (v === cur.w ? ' class="is-on"' : '') + '>' + v + '</button>').join('') + '</div><div class="kb-menu-h">Đổi theo khoang mẫu</div>' + Object.entries(PRESETS).map(([k, p]) => '<button type="button" data-mp="' + k + '">' + p.name + '</button>').join(''), x, y);
    }
    draw.addEventListener('contextmenu', e => {
      const g = e.target.closest('[data-col]');
      if (!g) return;
      e.preventDefault(); sel = {c: +g.dataset.col, k: g.hasAttribute('data-it') ? +g.dataset.it : null}; if (sel.k == null) delete sel.k;
      render(); openMenu(e.clientX, e.clientY);
    });
    menu.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !sel) return;
      const c = st.cols[sel.c], t = sel.k != null ? c.it[sel.k] : null;
      if (b.dataset.mh) t.h = +b.dataset.mh;
      else if (b.dataset.mt) { t.t = b.dataset.mt; if (!ITEMS[t.t].hs.includes(t.h)) t.h = ITEMS[t.t].h; }
      else if (b.dataset.mw) c.w = +b.dataset.mw;
      else if (b.dataset.mp) c.it = items(PRESETS[b.dataset.mp].it);
      menu.hidden = true; commit();
    });
    rootEl.addEventListener('click', e => {
      if (swallow) return;
      const t = e.target, b = t.closest('button');
      if (menu.contains(t)) return;
      if (b?.dataset.door) { st.door = b.dataset.door; return commit(); }
      if (b?.dataset.khe) { st.khe = b.dataset.khe === '1'; return commit(); }
      if (b?.dataset.preset) return addCol(b.dataset.preset);
      if (b?.dataset.item) return addItem(b.dataset.item, sel?.c);
      const act = b?.dataset.act;
      if (act === 'top') { st.top = !st.top; return commit(); }
      if (act === 'fit') { autoFit(st); return commit(); }
      if (sel && b?.hasAttribute('data-del')) return del();
      if (sel && b?.dataset.lo != null) { st.cols[sel.c].lo = +b.dataset.lo; return commit(); }
      if (sel?.cs && b?.hasAttribute('data-even')) { even(st, sel.cs); return commit(); }
      if (sel && b?.hasAttribute('data-dup')) { if (sel.k != null) { const l = st.cols[sel.c].it; l.splice(sel.k + 1, 0, {...l[sel.k]}); sel.k++; } else { st.cols.splice(sel.c + 1, 0, JSON.parse(JSON.stringify(st.cols[sel.c]))); sel.c++; } return commit(); }
      if (sel && b?.dataset.move) { const j = sel.c + +b.dataset.move; if (j < 0 || j >= st.cols.length) return; [st.cols[sel.c], st.cols[j]] = [st.cols[j], st.cols[sel.c]]; sel.c = j; return commit(); }
      if (sel && b?.dataset.up) { const l = st.cols[sel.c].it, j = sel.k + +b.dataset.up; if (j < 0 || j >= l.length) return; [l[sel.k], l[j]] = [l[j], l[sel.k]]; sel.k = j; return commit(); }
      const g = t.closest('[data-col]');
      if (g && !g.hasAttribute('data-it') && (e.ctrlKey || e.metaKey) && sel && sel.k == null) {
        const cs = toggle(sel.cs || [sel.c], +g.dataset.col, (a, b) => a === b);
        sel = cs.length ? {c: cs.at(-1)} : null; if (cs.length > 1) sel.cs = cs;
        return render();
      }
      if (g) { sel = {c: +g.dataset.col}; if (g.hasAttribute('data-it')) sel.k = +g.dataset.it; return render(); }
    });
    rootEl.addEventListener('change', e => {
      const t = e.target;
      if (t.hasAttribute('data-len')) { st.len = clamp(t.value, 600, 9000); return commit(); }
      if (t.hasAttribute('data-ceil')) { st.ceil = clamp(t.value, M.ceilMin, M.ceilMax); return commit(); }
      if (t.hasAttribute('data-low')) { st = normalize({...st, low: t.value}); return commit(); }
      if (sel && t.hasAttribute('data-w')) { st.cols[sel.c].w = clamp(t.value, 300, 1500); return commit(); }
      if (sel && t.hasAttribute('data-it-h')) { st.cols[sel.c].it[sel.k].h = clamp(t.value, 80, 2400); return commit(); }
      if (sel && t.hasAttribute('data-it-type')) { const x = st.cols[sel.c].it[sel.k]; x.t = t.value; if (!ITEMS[x.t].hs.includes(x.h)) x.h = ITEMS[x.t].h; return commit(); }
    });
    render();
    return {get state() { return st; }};
  }

  return {cfg, ITEMS, PRESETS, H, DEP, lv, sample, normalize, encode, decode, autoFit, even, warnings, summary, drawSvg, mount};
  }

  const api = Object.assign(make(AO), {make, AO});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDWardrobe = api;
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('wd-root'); if (el) api.mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
