/* Ghép ảnh 3D (/tool-nho): 1 bộ ghép = dãy bìa + ảnh theo thứ tự (items). Truyền thống: mỗi bìa / ảnh 1 trang.
   Hiện đại: cùng dãy đó tự xếp nhiều ảnh / tờ theo mẫu, ảnh giữ nguyên tỉ lệ (không cắt), tờ luôn rộng W.
   Thuần (test bằng Node): chỉ trả HTML / số đo, tool-nho-app.js lo thao tác và xuất PDF. */
(function (root) {
  const P = root.GDHomeToolPages || require('./tool-nho-page.js');
  const W = 2000, DPI = 240, MAX_ITEMS = 200, PER_MAX = 6;
  // m: lề, gap: khe giữa ảnh (âm = chồng mép), head / foot: dải tiêu đề / chân tờ, hero: [x, y, rộng, cao] ảnh lớn ở bìa tổng
  const STYLES = {
    'tap-chi': {name: 'Tạp chí', note: 'Nền kem, chữ có chân, lề rộng', m: 110, gap: 22, head: 210, foot: 130, hero: [860, 0, 1140, 1250]},
    'bo-goc': {name: 'Lưới bo góc', note: 'Ô bo tròn khít nhau, chữ đậm', m: 48, gap: 22, head: 150, foot: 100, hero: [48, 48, 1904, 800]},
    'moodboard': {name: 'Moodboard', note: 'Ảnh xáo trộn, nghiêng, chồng mép', m: 130, gap: -34, head: 220, foot: 170, tilt: 2.6, hero: [900, 190, 960, 820]},
    'dien-anh': {name: 'Điện ảnh', note: 'Nền tối, ảnh tràn viền', m: 0, gap: 10, head: 140, foot: 90, hero: [0, 0, 2000, 1250]}
  };
  const COVER_H = 1250, SECTION_H = 620;
  const LOGO_AT = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
  const LOGO = {w: 12, x: 3, y: 3, o: 100, at: 'tr'};
  const LOGO_GD = '/tool-nho/logo-gd.png';   // logo mặc định, luôn hiện khi chưa tải logo khác
  const INF = {o: 100, b: 60};   // thông tin trên ảnh: độ đậm chữ, độ đậm nền tối sau chữ (%)

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ h >>> 13) >>> 0; };
  const dmy = iso => String(iso || '').split('-').reverse().join('-');
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };

  // ---------- chữ tự điền ----------
  const isPhoto = i => i.tpl === 'anh';
  // tên không gian của ảnh = bìa phòng gần nhất phía trước; chưa tới phòng nào thì lấy tầng
  function roomOf(items, item) {
    let floor = '', room = '';
    for (const i of items) {
      if (i === item) break;
      if (i.tpl === 'bia-tang') { floor = P.value(i, 't'); room = ''; }
      if (i.tpl === 'bia-phong') room = P.value(i, 't');
    }
    return (room || floor).replace(/\s+/g, ' ').trim();
  }
  // công trình – tên khách: lấy từ bìa tổng, ô còn chữ mẫu "…" thì bỏ
  function projectText(items) {
    const cover = items.find(i => i.tpl === 'bia-du-an');
    return !cover ? '' : ['v3', 'v1'].map(k => P.value(cover, k).replace(/\s+/g, ' ').trim()).filter(v => v && !v.includes('…')).join(' – ');
  }
  const paText = a => [a.pa, dmy(a.date)].filter(Boolean).join(' · ');
  const AUTO = {room: (a, item) => roomOf(a.items, item), project: a => projectText(a.items), pa: paText};

  function newAlbum(id, cover, from) {
    return {id, title: '', style: from?.style || '', per: from?.per || 0, seed: 0, v: {}, c: {}, pa: 'PA1', date: today(), pos: from?.pos || 'bottom',
      show: {pa: false, project: false, room: false, ...from?.show}, logo: {...LOGO, ...from?.logo}, inf: {...INF, ...from?.inf}, items: [cover]};
  }

  // ---------- xếp ảnh: cây hàng / cột, không cắt ảnh ----------
  // Cây: số = ảnh thứ mấy, mảng = nhóm; mỗi tầng đổi chiều hàng <-> cột. Với mỗi nhóm: rộng = a·cao + b.
  const treeCache = new Map();
  function trees(from, to) {
    if (to - from === 1) return [from];
    const key = from + '-' + to;
    if (treeCache.has(key)) return treeCache.get(key);
    const out = [];
    const split = (at, parts) => {
      if (at === to) { if (parts.length > 1) out.push(parts); return; }
      for (let end = at + 1; end <= to; end++) if (at !== from || end !== to) for (const t of trees(at, end)) split(end, [...parts, t]);
    };
    split(from, []);
    treeCache.set(key, out);
    return out;
  }
  function measure(t, row, ratios, gap) {
    if (typeof t === 'number') return {a: ratios[t], b: 0};
    const kids = t.map(c => measure(c, !row, ratios, gap)), G = gap * (t.length - 1);
    if (row) return {a: kids.reduce((s, k) => s + k.a, 0), b: kids.reduce((s, k) => s + k.b, 0) + G, kids};
    const S = kids.reduce((s, k) => s + 1 / k.a, 0), T = kids.reduce((s, k) => s + k.b / k.a, 0);
    return {a: 1 / S, b: (T - G) / S, kids};
  }
  function place(t, m, row, x, y, w, h, gap, out) {
    if (typeof t === 'number') { out[t] = {x, y, w, h}; return out; }
    t.forEach((c, i) => {
      const k = m.kids[i];
      if (row) { const kw = k.a * h + k.b; place(c, k, false, x, y, kw, h, gap, out); x += kw + gap; }
      else { const kh = (w - k.b) / k.a; place(c, k, true, x, y, w, kh, gap, out); y += kh + gap; }
    });
    return out;
  }
  // Các cách xếp tốt nhất cho 1 nhóm ảnh (đã xếp hạng): gần tỉ lệ tờ mong muốn, không ô nào quá bé
  function layouts(ratios, width, gap, want = 1.55) {
    if (ratios.length === 1) return [{h: width / ratios[0], cells: [{x: 0, y: 0, w: width, h: width / ratios[0]}]}];
    const all = [], seen = new Set();
    for (const t of trees(0, ratios.length)) for (const row of [true, false]) {
      const m = measure(t, row, ratios, gap), h = (width - m.b) / m.a;
      if (!(h > 0)) continue;
      const cells = place(t, m, row, 0, 0, width, h, gap, []);
      const key = cells.map(c => [c.x, c.y, c.w].map(Math.round)).join('|');
      if (seen.has(key)) continue;   // cùng 1 hình, chỉ khác cách chia
      seen.add(key);
      const areas = cells.map(c => c.w * c.h), minW = Math.min(...cells.map(c => c.w)) / width;
      if (cells.some(c => !(c.w > 0 && c.h > 0))) continue;
      all.push({h, cells, score: Math.abs(Math.log(width / h / want)) + (minW < .2 ? 1 : 0) + .08 * Math.log(Math.max(...areas) / Math.min(...areas))});
    }
    return all.sort((x, y) => x.score - y.score).slice(0, 8);
  }

  // ---------- chia tờ (hiện đại) ----------
  const AUTO_PER = [3, 4, 1, 3, 5, 2, 4, 3];
  function pagesOf(album) {
    const pages = [], st = STYLES[album.style];
    let room = null, photos = [];
    const flush = () => {
      if (room && !photos.length) pages.push({kind: 'section', item: room});
      for (let i = 0; i < photos.length;) {
        const first = photos[i], left = photos.length - i, own = album.c[first.id] || album.per;
        let n = Math.min(left, own || AUTO_PER[(album.seed ? hash(album.seed + first.id) : pages.filter(p => p.kind === 'photos').length) % AUTO_PER.length]);
        if (!own && left - n === 1 && n < PER_MAX) n++;   // không để lẻ 1 ảnh ở tờ cuối phòng
        const items = photos.slice(i, i + n);
        const list = layouts(items.map(p => W / p.h), W - 2 * st.m, st.gap);
        const at = ((album.seed ? hash(album.seed + '/' + first.id) : 0) + (album.v[first.id] || 0)) % list.length;
        pages.push({kind: 'photos', room, items, layout: list[at], choices: list.length, left});
        i += n;
      }
      room = null; photos = [];
    };
    for (const item of album.items) {
      if (isPhoto(item)) { photos.push(item); continue; }
      flush();
      if (item.tpl === 'bia-phong') room = item;
      else pages.push({kind: item.tpl === 'bia-du-an' ? 'cover' : 'section', item});
    }
    flush();
    return pages;
  }

  // ---------- HTML 1 trang (px thật) ----------
  const edit = (item, key, cls) => '<div class="' + cls + '" data-f="' + key + '" contenteditable="plaintext-only" spellcheck="false">' + esc(P.value(item, key)) + '</div>';
  const auto = (album, key, cls, item) => '<div class="' + cls + '" data-auto="' + key + '">' + esc(AUTO[key](album, item)) + '</div>';
  const img = (item, url, style = '') => { const u = url(item.img?.a); return '<img class="tn-photo" alt="" style="' + style + '" data-asset="' + esc(item.img?.a) + '"' + (u ? ' src="' + esc(u) + '"' : '') + '>'; };
  // Logo đóng dấu kiểu Lightroom: 9 điểm neo, cỡ và khoảng cách theo % bề rộng trang
  function logoStyle(l) {
    const [v, h] = l.at, pad = n => Math.round(W * n / 100);
    return 'padding:' + pad(l.y) + 'px ' + pad(l.x) + 'px;align-items:' + {t: 'flex-start', m: 'center', b: 'flex-end'}[v] + ';justify-content:' + {l: 'flex-start', c: 'center', r: 'flex-end'}[h] + ';--tn-lw:' + pad(l.w) + 'px;opacity:' + l.o / 100;
  }
  const logo = (album, url) => { const l = album.logo; return l.on === false ? '' : '<div class="tn-lg" style="' + logoStyle(l) + '"><img alt="" ' + (l.img ? 'data-asset="' + esc(l.img) + '" src="' + esc(url(l.img)) : 'src="' + LOGO_GD) + '"></div>'; };

  const infStyle = i => '--tn-io:' + i.o / 100 + ';--tn-ib:' + i.b / 100;
  function photoPage(album, item, url) {
    const s = album.show, right = s.pa ? auto(album, 'pa', 'tn-inf-pa') : '';
    const left = (s.room ? '<div class="tn-inf-room" data-f="r"' + (item.f?.r ? '' : ' data-auto="room"') + ' contenteditable="plaintext-only" spellcheck="false">' + esc(item.f?.r || AUTO.room(album, item)) + '</div>' : '') +
      (s.project ? auto(album, 'project', 'tn-inf-pr') : '');
    return '<div class="tn-page tn-anh" style="width:' + W + 'px;height:' + item.h + 'px">' + img(item, url) +
      (left || right ? '<div class="tn-inf tn-inf-' + album.pos + '" style="' + infStyle(album.inf) + '"><div class="tn-inf-l">' + left + '</div>' + right + '</div>' : '') + logo(album, url) + '</div>';
  }
  function traditional(album, item, url) {
    return isPhoto(item) ? photoPage(album, item, url) : P.render(item, url, album.logo.bia ? logo(album, url) : '');
  }
  // Ảnh lấp kín khung [w, h] (chỉ dùng cho ảnh lớn ở bìa tổng)
  function fill(item, w, h, url) {
    const r = W / item.h, iw = Math.max(w, h * r), ih = iw / r;
    return img(item, url, 'position:absolute;width:' + Math.round(iw) + 'px;height:' + Math.round(ih) + 'px;left:' + Math.round((w - iw) / 2) + 'px;top:' + Math.round((h - ih) / 2) + 'px');
  }
  const box = (x, y, w, h) => 'left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px';
  // Ô ảnh, có thể nghiêng; bóng là 1 ô riêng lệch xuống (bộ xuất ảnh vẽ hỏng box-shadow của ô đang xoay)
  function tilted(item, x, y, w, h, deg, cls, attrs, url, shade = true) {
    const turn = deg ? ';transform:rotate(' + deg.toFixed(2) + 'deg)' : '';
    return (shade ? '<div class="tn-sh" style="' + box(x + 7, y + 11, w, h) + turn + '"></div>' : '') + '<div class="' + cls + '"' + attrs + ' style="' + box(x, y, w, h) + turn + '">' + img(item, url) + '</div>';
  }
  function modern(album, page, no, total, url) {
    const st = STYLES[album.style], s = album.show;
    const open = (cls, h, item) => '<div class="tn-page tn-m tn-m-' + album.style + ' ' + cls + '"' + (item ? ' data-id="' + esc(item.id) + '"' : '') + ' style="width:' + W + 'px;height:' + Math.round(h) + 'px">';
    const stamp = page.kind === 'photos' || album.logo.bia ? logo(album, url) : '';
    if (page.kind === 'cover') {
      const hero = album.items.find(isPhoto);
      let [x, y, w, h] = st.hero;
      if (st.tilt && hero) {   // ảnh nghiêng thì để nguyên tỉ lệ: bộ xuất ảnh cắt sai khung đang xoay
        const k = Math.min(w / W, 900 / hero.h);
        [x, y, w, h] = [x + (w - W * k) / 2, (COVER_H - hero.h * k) / 2, W * k, hero.h * k];
      }
      return open('tn-m-cover', COVER_H, page.item) + (st.tilt && hero ? tilted(hero, x, y, w, h, 2, 'tn-m-hero', '', url) : '<div class="tn-m-hero" style="' + box(x, y, w, h) + '">' + (hero ? fill(hero, w, h, url) : '') + '</div>') + '<div class="tn-m-cv">' +
        edit(page.item, 'v2', 'tn-m-work') + edit(page.item, 'v1', 'tn-m-owner') + edit(page.item, 'v3', 'tn-m-addr') + auto(album, 'pa', 'tn-m-pa') + '</div>' + stamp + '</div>';
    }
    if (page.kind === 'section') return open('tn-m-section', SECTION_H, page.item) + edit(page.item, 't', 'tn-m-big') + stamp + '</div>';
    const head = page.room ? st.head : Math.max(st.m, st.gap, 0), {layout, items} = page;
    return open('tn-m-photos', head + layout.h + st.foot) +
      (page.room ? '<div class="tn-m-head" data-id="' + esc(page.room.id) + '" style="height:' + st.head + 'px;padding:0 ' + (st.m || 60) + 'px">' + edit(page.room, 't', 'tn-m-room') + '</div>' : '') +
      items.map((p, i) => { const c = layout.cells[i];
        return tilted(p, st.m + c.x, head + c.y, c.w, c.h, st.tilt && items.length > 1 ? (hash(p.id) % 100 / 50 - 1) * st.tilt : 0, 'tn-ph',
          ' draggable="true" data-id="' + esc(p.id) + '" title="Kéo thả lên ảnh khác để đổi chỗ"', url, !!st.tilt); }).join('') +
      '<div class="tn-m-foot" style="height:' + st.foot + 'px;padding:0 ' + (st.m || 60) + 'px">' + (s.project ? auto(album, 'project', 'tn-m-pr') : '<i></i>') +
      '<div class="tn-m-no">' + (s.pa ? '<span data-auto="pa">' + esc(paText(album)) + '</span> &nbsp;·&nbsp; ' : '') + no + ' / ' + total + '</div></div>' + stamp + '</div>';
  }

  function fileName(album, ext = 'pdf') {
    const cover = album.items.find(i => i.tpl === 'bia-du-an'), who = cover ? P.value(cover, 'v1') : '';
    return [album.title || (who.includes('…') ? '' : who) || 'Ghép ảnh 3D', album.pa, dmy(album.date)].filter(Boolean).join(' - ').replace(/\s+/g, ' ').replace(/[\\/:*?"<>|]+/g, '').slice(0, 120) + '.' + ext;
  }

  // ---------- cột tuỳ chọn bên phải ----------
  function panel(a) {
    const l = a.logo, check = (key, label, on) => '<label class="tn-check"><input type="checkbox" data-g="' + key + '"' + (on ? ' checked' : '') + '> ' + label + '</label>';
    const range = (group, key, label, max, min = 0) => '<label class="tn-g-range"><span>' + label + '</span><input type="range" min="' + min + '" max="' + max + '" step="0.5" data-g="' + group + '.' + key + '" value="' + a[group][key] + '"><output>' + a[group][key] + '%</output></label>';
    const card = (key, name, note) => '<button type="button" data-style="' + key + '" aria-pressed="' + (a.style === key) + '"><i class="tn-g-pic tn-g-' + (key || 'cu') + '" aria-hidden="true"><b></b><b></b><b></b></i><span>' + name + '<small>' + note + '</small></span></button>';
    return '<section><h3>Bộ ghép</h3><input class="tn-g-in" data-g="title" value="' + esc(a.title) + '" placeholder="Tên bộ (tự điền theo công trình)" aria-label="Tên bộ ghép" maxlength="120">' +
      '<button type="button" class="btn btn-outline btn-sm" data-g-act="project" title="Chỉ các công trình đang thiết kế, thi công; điền vào bìa tổng">⇩ Điền từ công trình…</button>' +
      '<div class="tn-g-two"><label>Phương án<input class="tn-g-in" data-g="pa" value="' + esc(a.pa) + '" list="tn-g-pa" maxlength="20"></label><label>Ngày ghép<input class="tn-g-in" type="date" data-g="date" value="' + esc(a.date) + '"></label></div>' +
      '<datalist id="tn-g-pa">' + [1, 2, 3, 4, 5].map(n => '<option value="PA' + n + '">').join('') + '</datalist>' +
      '<button type="button" class="btn btn-primary" data-g-act="pdf">Tải PDF</button>' +
      '<button type="button" class="btn btn-outline" data-g-act="luu" title="Mỗi trang thành 1 ảnh trong Phối cảnh 3D của dự án, như khi tải PDF 3D lên">Lưu vào dự án…</button></section>' +
      '<section><h3>Kiểu ghép</h3><div class="tn-g-styles">' + card('', 'Truyền thống', 'Mỗi bìa, mỗi ảnh 1 trang') + Object.entries(STYLES).map(([k, v]) => card(k, v.name, v.note)).join('') + '</div>' +
      '<div class="tn-g-mix' + (a.style ? '' : ' is-off') + '"><label>Ảnh / tờ<select class="tn-g-in" data-g="per"' + (a.style ? '' : ' disabled') + '>' + [0, 1, 2, 3, 4, 5, 6].map(n => '<option value="' + n + '"' + (a.per === n ? ' selected' : '') + '>' + (n || 'Tự động') + '</option>').join('') + '</select></label>' +
      '<button type="button" class="btn btn-outline btn-sm" data-g-act="mix"' + (a.style ? '' : ' disabled') + '>Xáo trộn</button></div></section>' +
      '<section><h3>Thông tin trên ảnh</h3>' + check('show.pa', 'Phương án + ngày', a.show.pa) + check('show.project', 'Công trình – tên khách', a.show.project) + check('show.room', 'Tên không gian', a.show.room) +
      '<label class="tn-g-line">Vị trí<select class="tn-g-in" data-g="pos"><option value="bottom">Dưới ảnh</option><option value="top"' + (a.pos === 'top' ? ' selected' : '') + '>Trên ảnh</option></select></label>' + range('inf', 'o', 'Độ đậm chữ', 100, 10) + range('inf', 'b', 'Nền tối', 100) + '</section>' +
      '<section class="tn-g-logo' + (l.on === false ? ' is-off' : '') + '"><h3>Logo</h3>' + check('logo.on', 'Hiện logo', l.on !== false) + '<div class="tn-g-two"><label class="btn btn-outline btn-sm">' + 'Đổi logo' + '<input type="file" accept="image/png,image/jpeg,image/webp" data-g-logo hidden></label>' +
      '<button type="button" class="btn btn-outline btn-sm" data-g-act="no-logo"' + (l.img ? '' : ' disabled') + ' title="Dùng lại logo GD HOME mặc định">Về mặc định</button></div>' +
      '<div class="tn-g-at" role="group" aria-label="Vị trí logo">' + LOGO_AT.map(p => '<button type="button" data-at="' + p + '" aria-pressed="' + (l.at === p) + '" aria-label="Logo ' + {t: 'trên', m: 'giữa', b: 'dưới'}[p[0]] + ' ' + {l: 'trái', c: 'giữa', r: 'phải'}[p[1]] + '"></button>').join('') + '</div>' +
      range('logo', 'w', 'Cỡ', 60, 2) + range('logo', 'x', 'Cách ngang', 40) + range('logo', 'y', 'Cách dọc', 40) + range('logo', 'o', 'Độ đậm', 100, 5) + check('logo.bia', 'Cả trên trang bìa', l.bia) + '</section>' +
      '<button type="button" class="tn-link" data-g-act="del">Xoá bộ ghép này</button>';
  }

  const api = {W, DPI, MAX_ITEMS, PER_MAX, STYLES, LOGO, LOGO_AT, INF, infStyle, AUTO, newAlbum, roomOf, projectText, paText, dmy, today, trees, layouts, pagesOf, isPhoto, traditional, modern, logoStyle, fileName, panel};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDHomeToolGhep = api;
})(typeof window !== 'undefined' ? window : globalThis);
