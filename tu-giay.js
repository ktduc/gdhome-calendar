/* Công năng tủ giày: cùng bộ dựng "tủ chia khoang" với tủ quần áo (tu-ao.js – GDWardrobe.make), khác cấu hình.
   Dùng trong Tool nhỏ (danh mục "Công năng tủ giày") và trang khách /tu-giay. Nạp sau tu-core.js, tu-ao.js. */
(function (root) {
  const W = root.GDWardrobe || (typeof require !== 'undefined' ? require('./tu-ao.js') : null);
  // Quy chuẩn (mm): sâu 350 (giày nam cỡ 44 dài ~300 + cánh 18), chân / len 100, trương 40, kho nóc 500, ván 18, cánh ≤ 450.
  // Đợt giày tự chia 180 (giày thấp / dép 150, cao gót 220, boot 400–450). Ghế ngồi: mặt ngồi 420–480 tính từ sàn.
  // Tủ thấp: mặt tủ 900–1100 để chìa khoá / đồ (nhập "Cao tủ"); kịch trần thì cánh thân ≤ 2400, dư làm kho nóc.
  const M = (root.GDCabinet || require('./tu-core.js')).method;
  const GIAY = {
    key: 'gd-tu-giay', path: '/tu-giay', name: 'TỦ GIÀY', short: 'TỦ GIÀY', low: true,
    H: {chan: M.plinth, cap: M.cap, ceil: M.ceil, top: 500, p: M.panel, doorMax: 2400, door: M.door},
    DEP: {mo: 350},
    rest: {step: 180, s: 'Đợt giày'},
    WS: [300, 350, 400, 450, 500, 600, 700, 800, 900],
    ITEMS: {
      giay: {name: 'Đợt giày (giày thấp, dép)', s: 'Giày', h: 180, hs: [150, 160, 180, 200], min: 140, why: 'giày thể thao không vừa', f: 'shoes'},
      cao: {name: 'Giày cao gót', s: 'Cao gót', h: 220, hs: [200, 220, 250], min: 200, why: 'gót cao không vừa', f: 'shoes'},
      boot: {name: 'Giày cổ cao / boot', s: 'Boot', h: 450, hs: [350, 400, 450, 500], min: 350, why: 'boot không vừa', f: 'shoes', boot: true},
      nghieng: {name: 'Giá giày nghiêng', s: 'Giày nghiêng', h: 200, hs: [180, 200, 250], f: 'shoe'},
      dep: {name: 'Hộc dép hở (sát chân tủ)', s: 'Hộc dép', h: 200, hs: [150, 180, 200, 250, 330], f: 'open', open: true},
      ho: {name: 'Kệ hở (chìa khoá, decor)', s: 'Kệ hở', h: 350, hs: [250, 300, 350, 400, 450], f: 'open', open: true},
      ghe: {name: 'Ghế ngồi đi giày', s: 'Ghế ngồi', h: 500, hs: [450, 500, 600, 700], f: 'bench', open: true},
      treo: {name: 'Treo áo khoác, ô', s: 'Treo áo', h: 1100, hs: [900, 1000, 1100, 1200], min: 900, f: 'hang'},
      nk: {name: 'Ngăn kéo (khẩu trang, xi giày)', s: 'Ngăn kéo', h: 180, hs: [150, 180, 200], f: 'drawer'},
    },
    PRESETS: {
      giay: {name: 'Khoang giày', w: 600, it: []},
      hong: {name: 'Giày + kệ hở ngang hông', w: 600, it: ['dep', 'giay*4', 'ho']},
      boot: {name: 'Boot + giày', w: 450, it: ['boot*2']},
      treo: {name: 'Treo áo khoác + ngăn kéo', w: 600, it: ['nk', 'treo']},
      ghe: {name: 'Ghế ngồi + hộc dép', w: 900, it: ['dep:330', 'ghe']},
      dep: {name: 'Hộc dép + giày', w: 600, it: ['dep']},
    },
    sample: {len: 1800, top: true, cols: ['hong', 'giay', 'treo']},
    hint: 'Kéo khoang mẫu / công năng từ danh sách thả vào hình (hoặc bấm để thêm vào khoang đang chọn) · ô hở (kệ hở, hộc dép, ghế ngồi) tự chừa cánh · nhập "Cao tủ" để làm tủ thấp · kéo khoang trên hình để đổi chỗ',
    warn(st) {
      const out = [];
      if (st.low && (st.low < 850 || st.low > 1200)) out.push('Tủ thấp cao ' + st.low + ' – mặt tủ để đồ nên 900–1100');
      st.cols.forEach((c, i) => {
        let y = this.H.chan + this.H.p;
        c.it.forEach(x => {
          if (x.t === 'ghe' && (y < 400 || y > 520)) out.push('Khoang ' + (i + 1) + ': mặt ngồi cao ' + y + ' – nên 420–480 (đổi cao hộc dép bên dưới)');
          y += x.h;
        });
      });
      return out;
    },
  };
  const api = Object.assign(W.make(GIAY), {GIAY});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.GDShoe = api;
    document.addEventListener('DOMContentLoaded', () => { const el = document.getElementById('sh-root'); if (el) api.mount(el, {mode: 'client'}); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
