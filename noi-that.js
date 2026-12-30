// Web nội thất GD HOME (demo): 1 trang, chuyển mục bằng #/…; nội dung ở noi-that-data.js. Trang khách, không cần đăng nhập.
(() => {
  const {rooms, types, projects, goods, posts, steps} = NT;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const main = $('#nt-main'), box = $('#nt-box');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const src = (n, small) => '/noi-that/' + n + (small ? '-s' : '') + '.webp';
  const pic = (n, alt, sizes = '100vw', eager) => `<img src="${src(n)}" srcset="${src(n, 1)} 800w, ${src(n)} 1600w" sizes="${sizes}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
  const byId = id => projects.find(p => p.id === id);
  const allImgs = projects.flatMap(p => p.imgs.map(([n, room, alt, tall]) => ({n, room, alt, tall, p})));
  const meta = p => types[p.type] + ', ' + p.place;

  // Hiệu ứng luôn bật, kể cả máy Windows tắt hoạt ảnh (nhiều máy văn phòng tắt sẵn); ai thấy khó chịu thì tắt bằng nút ở chân trang
  const root = document.documentElement, CALM = 'gdhome_noi_that_tinh';
  try { root.classList.toggle('calm', localStorage.getItem(CALM) === '1'); } catch { /* bị chặn bộ nhớ */ }
  const calm = () => root.classList.contains('calm');
  const ARROW = '<svg viewBox="0 0 24 24"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
  const arrows = (what, a, b) => `<span class="nt-arrows"><button type="button" data-${what}="-1" class="back" aria-label="${a}">${ARROW}</button><button type="button" data-${what}="1" aria-label="${b}">${ARROW}</button></span>`;

  // ---- Đã lưu: khoá 'p:<công trình>', 'i:<ảnh>', 'd:<đồ rời>' ----
  const KEY = 'gdhome_noi_that_luu';
  let saved = []; try { saved = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* bộ nhớ hỏng: coi như chưa lưu gì */ }
  function item(key) {
    const [k, id] = String(key).split(':');
    if (k === 'p') { const p = byId(id); return p && {name: p.name, note: meta(p), img: p.imgs[0][0], href: '#/cong-trinh/' + id}; }
    if (k === 'd') { const g = goods.find(g => g.id === id); return g && {name: g.name, note: 'Đồ rời, ' + g.kind.toLowerCase(), img: g.img, href: '#/do-roi'}; }
    if (k === 'i') { const i = allImgs.find(i => i.n === id); return i && {name: i.alt, note: i.p.name, img: i.n, href: '#/cong-trinh/' + i.p.id}; }
  }
  saved = Array.isArray(saved) ? saved.filter(item) : [];
  const saveBtn = key => `<button type="button" class="nt-save" data-save="${key}" aria-pressed="${saved.includes(key)}">${saved.includes(key) ? 'Đã lưu' : 'Lưu lại'}</button>`;
  function paintSaved() {
    $$('[data-save]').forEach(b => { const on = saved.includes(b.dataset.save); b.setAttribute('aria-pressed', on); b.textContent = on ? 'Đã lưu' : 'Lưu lại'; });
    const c = $('#nt-count'); c.hidden = !saved.length; c.textContent = saved.length;
    $('#nt-saved-list').innerHTML = saved.length
      ? saved.map(k => { const i = item(k); return `<div class="nt-row"><a href="${i.href}"><img src="${src(i.img, 1)}" alt=""><span><b>${i.name}</b>${i.note}</span></a><button type="button" data-save="${k}" data-drop aria-label="Bỏ lưu ${esc(i.name)}">Bỏ</button></div>`; }).join('') + '<a class="nt-btn" href="#/lien-he">Gửi kèm khi đặt lịch</a>'
      : '<p class="nt-empty">Chưa có mục nào. Bấm “Lưu lại” ở công trình, ảnh hoặc đồ rời anh chị thích, rồi gửi kèm khi đặt lịch tư vấn.</p>';
    const f = $('#nt-attach'); if (f) f.innerHTML = attach();
  }
  function toggle(key) {
    saved = saved.includes(key) ? saved.filter(k => k !== key) : [...saved, key];
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* chế độ ẩn danh */ }
    paintSaved();
  }

  // ---- Các mảnh dùng lại ----
  const head = (title, sub, link, extra = '') => `<div class="nt-head"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}<div>${extra}${link ? `<a class="nt-link" href="${link[0]}">${link[1]}</a>` : ''}</div></div>`;
  const card = p => `<article class="nt-card"><a href="#/cong-trinh/${p.id}"><figure>${pic(p.imgs[0][0], p.imgs[0][2], '(max-width:700px) 90vw, 45vw')}</figure><h3>${p.name}</h3><p>${meta(p)}</p></a></article>`;
  const good = g => `<article class="nt-good"><figure>${pic(g.img, g.name, '(max-width:700px) 90vw, 25vw')}</figure><h3>${g.name}</h3><p>${g.text}</p>${saveBtn('d:' + g.id)}</article>`;
  const post = p => `<article class="nt-post"><a href="#/cam-hung/${p.id}"><figure>${pic(p.img, '', '(max-width:700px) 90vw, 33vw')}</figure><h3>${p.title}</h3><p>${p.lead}</p></a></article>`;
  // lưới 4 cột: ảnh ngang 2 ô, ảnh đứng 1 ô; hàng cuối thiếu ô thì nới các ảnh cuối cho kín
  function spans(list) {
    const w = list.map(i => i.tall ? 1 : 2);
    let need = (4 - w.reduce((a, b) => a + b, 0) % 4) % 4;
    for (let i = w.length - 1; i >= 0 && need; i--) if (w[i] === 1) { w[i] = 2; need--; }
    if (need === 2) w[w.length - 1] = 4;
    return w.map(n => ({1: 'tall', 2: '', 4: 'full'})[n]);
  }
  const grid = (list, w = spans(list)) => `<div class="nt-wall">${list.map((i, at) => `<button type="button" class="${w[at]}" data-img="${i.n}">${pic(i.n, i.alt, i.tall ? '(max-width:700px) 50vw, 25vw' : '(max-width:700px) 100vw, 50vw')}</button>`).join('')}</div>`;
  const roomNav = cur => `<nav class="nt-filter" aria-label="Chọn không gian">${Object.entries(rooms).map(([k, v]) => `<a href="#/khong-gian/${k}"${k === cur ? ' aria-current="page"' : ''}>${v}</a>`).join('')}</nav>`;
  const attach = () => saved.length ? `<p>Gửi kèm ${saved.length} mục đã lưu:</p><ul>${saved.map(k => '<li>' + item(k).name + '</li>').join('')}</ul>` : '<p>Lưu công trình hoặc ảnh anh chị thích, danh sách sẽ tự kèm vào đây.</p>';

  const contact = () => `<section class="nt-contact" id="lien-he"><figure>${pic('emerald-4', 'Cành mộc lan trên bàn trà', '(max-width:1080px) 100vw, 36vw')}</figure><div class="nt-ask"><div><h2>Kể cho chúng tôi nghe về ngôi nhà</h2><p>Có bản vẽ rồi hay mới chỉ có ý tưởng đều được. Vài dòng là đủ để bắt đầu.</p><div id="nt-attach">${attach()}</div></div>
    <form id="nt-form"><label>Họ và tên<input name="ten" required autocomplete="name"></label><label>Số điện thoại<input name="sdt" type="tel" required pattern="[0-9 +.]{9,15}" title="Số điện thoại từ 9 chữ số" autocomplete="tel"></label>
    <label>Loại nhà<select name="loai"><option value="">Chọn loại nhà</option>${Object.values(types).map(t => `<option>${t}</option>`).join('')}<option>Loại khác</option></select></label>
    <label>Dự kiến đầu tư<select name="tien"><option value="">Chưa xác định</option><option>Dưới 500 triệu</option><option>500 triệu đến 1 tỷ</option><option>1 đến 2 tỷ</option><option>Trên 2 tỷ</option></select></label>
    <label class="wide">Điều anh chị mong muốn<textarea name="note" rows="3"></textarea></label>
    <button class="nt-btn">Soạn lời nhắn</button><div id="nt-out" class="wide" aria-live="polite"></div></form></div></section>`;

  // ---- Các trang ----
  const TONE = {'van-yen': '#d9d5ca', 'vu-yen': '#241f1b', 'ocean-park': '#6c4a2f', emerald: '#8a705a', vic: '#5f6b45', 'quoc-oai': '#a97f4f', chelsea: '#c4a792'};   // màu chính lấy từ ảnh
  const HERO = [['van-yen-1', 'van-yen'], ['vu-yen-1', 'vu-yen'], ['emerald-1', 'emerald']];
  // khung kính trên ảnh bìa: thông tin công trình đang hiện
  const nth = i => `<b>${i + 1}</b> / ${HERO.length}`;
  function info(i) {
    const p = byId(HERO[i][1]), has = [...new Set(p.imgs.map(x => rooms[x[1]]).filter(Boolean))];
    return `<a href="#/cong-trinh/${p.id}"><small data-place="${p.place}">${types[p.type]}</small><strong class="nt-name">${p.name.replace(types[p.type] + ' ', '')}</strong><em>${p.lead}</em>
      <dl><div><dt>Địa điểm</dt><dd>${p.place}</dd></div><div><dt>Tông màu</dt><dd><i style="--c:${TONE[p.id]}"></i>${p.tone}</dd></div><div><dt>Không gian</dt><dd>${has.map((r, n) => n ? r.toLowerCase() : r).join(', ')}</dd></div></dl>
      <span class="nt-see">Xem công trình ${ARROW}</span></a>`;
  }
  const pages = {
    '': () => `
      <section class="nt-hero"><div class="nt-slides">${HERO.map(([n, id], i) => `<a href="#/cong-trinh/${id}" class="${i ? '' : 'on'}"${i ? ' tabindex="-1" aria-hidden="true"' : ''}><img src="${src(n)}" srcset="${src(n, 1)} 800w, ${src(n)} 1600w, ${src(n + '-l')} 2560w" sizes="100vw" alt="${byId(id).name}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></a>`).join('')}<div class="nt-info">${info(0)}</div></div>
        <div class="nt-say"><span class="nt-nth">${nth(0)}</span><h1>Nhà làm kỹ, <em>để ở lâu</em></h1><div class="nt-now">${arrows('hero', 'Công trình trước', 'Công trình kế tiếp')}<i class="nt-bar"><i></i></i><button type="button" class="nt-still" data-still aria-pressed="false">Dừng</button></div></div></section>
      <section class="nt-intro"><p>${'GD HOME thiết kế và thi công nội thất cho biệt thự, nhà phố, căn hộ. Chúng tôi bắt đầu từ nếp sống của gia đình, rồi mới tới màu sơn và vân gỗ.'.split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ')}</p><a class="nt-link" href="#/gioi-thieu">Cách chúng tôi làm việc</a></section>
      <section class="nt-feature"><a href="#/cong-trinh/vu-yen">${pic('vu-yen-3', 'Bàn ăn trong khung vòm đen ở biệt thự Vũ Yên')}<div><h2>Biệt thự Vũ Yên</h2><p>${byId('vu-yen').lead}</p><span class="nt-btn">Xem công trình</span></div></a></section>
      <section class="nt-read">${head('Cảm hứng', 'Ghi chép từ những căn nhà đã làm', ['#/cam-hung', 'Đọc thêm'])}<div class="nt-three">${posts.map(post).join('')}</div></section>
      <section class="nt-craft"><div class="nt-pair"><figure>${pic('van-yen-5', 'Đảo bếp ở biệt thự Văn Yên', '(max-width:900px) 70vw, 30vw')}</figure><figure>${pic('vu-yen-8', 'Hoa lan trên bàn trà', '(max-width:900px) 40vw, 16vw')}</figure></div><div><h2>Một đội, <em>từ bản vẽ tới chìa khoá</em></h2><p>Người vẽ và người thi công ngồi cùng bàn. Chi tiết nào khó làm được bàn từ lúc còn trên giấy, nên ngôi nhà hoàn thiện sát với phối cảnh anh chị đã duyệt.</p><a class="nt-btn" href="#/gioi-thieu/quy-trinh">Xem quy trình</a></div></section>
      <section class="nt-tones">${head('Tông màu', 'Bảy ngôi nhà, bảy gam riêng')}<div class="nt-fold">${projects.map((p, i) => { const im = p.imgs[p.imgs.length > 1 ? 1 : 0]; return `<a href="#/cong-trinh/${p.id}" class="${i === 1 ? 'on' : ''}" style="--c:${TONE[p.id]}">${pic(im[0], '', '(max-width:700px) 100vw, 50vw')}<span class="nt-chip"></span><b>${p.tone}</b><span class="nt-more"><strong>${p.tone}</strong>${p.name}</span></a>`; }).join('')}</div></section>
      <section class="nt-works">${head('Công trình', 'Bảy ngôi nhà, bảy cách sống', ['#/cong-trinh', 'Xem tất cả'], arrows('rail', 'Cuộn về trước', 'Cuộn tiếp'))}<div class="nt-rail" tabindex="0" role="group" aria-label="Công trình, cuộn ngang">${projects.map(card).join('')}${projects.map(card).join('').replace(/<article /g, '<article aria-hidden="true" ').replace(/<a /g, '<a tabindex="-1" ')}</div></section>
      <section class="nt-half"><div>${head('Đồ rời', 'Những món đi cùng căn phòng')}<p>Sofa vải linen, ghế bành, bàn sồi, bàn trà đá. Anh chị lưu món mình thích, chúng tôi báo giá theo kích thước và chất liệu cho căn phòng thật.</p><a class="nt-btn line" href="#/do-roi">Xem đồ rời</a></div><a href="#/do-roi" tabindex="-1" aria-hidden="true">${pic('do-1', '', '(max-width:1080px) 100vw, 50vw')}</a></section>`,
    'cong-trinh': (id) => {
      const p = byId(id);
      if (!p) {
        const t = types[id] ? id : '';
        return `<section class="nt-page"><h1>Công trình</h1><nav class="nt-filter" aria-label="Lọc loại nhà"><a href="#/cong-trinh"${t ? '' : ' aria-current="page"'}>Tất cả</a>${Object.entries(types).map(([k, v]) => `<a href="#/cong-trinh/${k}"${k === t ? ' aria-current="page"' : ''}>${v}</a>`).join('')}</nav><div class="nt-two">${projects.filter(p => !t || p.type === t).map(card).join('')}</div></section>`;
      }
      const next = projects[(projects.indexOf(p) + 1) % projects.length];
      return `<section class="nt-cover">${pic(p.imgs[0][0], p.imgs[0][2], '100vw', 1)}</section>
        <section class="nt-story"><div><h1>${p.name}</h1><p>${meta(p)}${p.real ? '. Ảnh chụp thực tế' : ''}</p>${saveBtn('p:' + p.id)}</div><div><p class="nt-lead">${p.lead}</p><p>${p.text}</p></div></section>
        <section class="nt-gal">${grid(allImgs.filter(i => i.p === p).slice(1))}</section>
        <section class="nt-next"><a href="#/cong-trinh/${next.id}">${pic(next.imgs[0][0], '')}<div><p>Công trình kế tiếp</p><h2>${next.name}</h2></div></a></section>`;
    },
    'khong-gian': id => { const k = rooms[id] ? id : 'phong-khach'; return `<section class="nt-page"><h1>${rooms[k]}</h1>${roomNav(k)}${grid(allImgs.filter(i => i.room === k))}</section>`; },
    'cam-hung': id => {
      const p = posts.find(p => p.id === id);
      if (!p) return `<section class="nt-page"><h1>Cảm hứng</h1><div class="nt-three">${posts.map(post).join('')}</div></section>`;
      const pr = byId(p.project);
      return `<article class="nt-article"><header><h1>${p.title}</h1><p class="nt-lead">${p.lead}</p></header><figure>${pic(p.img, '', '100vw', 1)}</figure><div>${p.body.map(t => `<p>${t}</p>`).join('')}<a class="nt-link" href="#/cong-trinh/${pr.id}">Xem ${pr.name.charAt(0).toLowerCase() + pr.name.slice(1)}</a></div></article><section class="nt-read">${head('Đọc tiếp')}<div class="nt-three">${posts.filter(x => x !== p).map(post).join('')}</div></section>`;
    },
    'do-roi': () => `<section class="nt-page"><h1>Đồ rời</h1><p class="nt-lead">Lưu món anh chị thích, chúng tôi báo giá theo kích thước và chất liệu cho căn phòng thật.</p><div class="nt-four">${goods.map(good).join('')}</div></section>${contact()}`,
    'gioi-thieu': () => `<section class="nt-cover">${pic('van-yen-4', 'Tầng một biệt thự Văn Yên', '100vw', 1)}</section>
      <section class="nt-story"><div><h1>Về GD HOME</h1></div><div><p class="nt-lead">Buổi sáng, cả nhà thường ngồi ở đâu?</p><p>Đó là câu hỏi mở đầu của chúng tôi. Một chiếc bàn sát cửa sổ có thể là nơi uống cà phê, học bài và đón bạn ghé chơi. Từ câu trả lời ấy, GD HOME kết nối thiết kế, thi công và lựa chọn đồ rời trong cùng một không gian.</p></div></section>
      <section class="nt-steps" id="quy-trinh"><h2>Quy trình làm việc</h2><ol>${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol></section>${contact()}`,
    'lien-he': () => contact(),
  };

  // ---- Ảnh mở đầu: thanh tiến trình chạy hết (animationend) thì sang ảnh kế; rê chuột / bấm Dừng thì đứng ----
  let heroAt = 0, still = false;
  const restart = el => { if (!el) return; el.classList.remove('run'); void el.offsetWidth; el.classList.add('run'); };
  function hero(step) {
    const s = $$('.nt-slides>a'); if (!s.length) return;
    const old = s[heroAt]; heroAt = (heroAt + step + s.length) % s.length;
    $('.nt-slides').style.setProperty('--dir', step);
    s.forEach((a, i) => { const on = i === heroAt; a.className = on ? 'on go' : a === old ? 'out' : ''; a.tabIndex = on ? 0 : -1; if (on) a.removeAttribute('aria-hidden'); else a.setAttribute('aria-hidden', 'true'); });
    $('.nt-info').innerHTML = info(heroAt); $('.nt-info a').classList.add('swap'); $('.nt-nth').innerHTML = nth(heroAt);
    restart($('.nt-now .nt-bar'));
  }
  main.addEventListener('animationend', e => { if (e.animationName === 'nt-fill') hero(1); });

  // ---- Dải công trình: tự trôi khi không ai thao tác, vòng lại vô tận (danh sách nhân đôi), kéo chuột / vuốt / mũi tên được ----
  let rail = null;
  // ảnh ở giữa to nhất, càng xa giữa càng nhỏ và mờ tên (như trang McGee)
  function paintRail(r) {
    const x = r.el.scrollLeft, w = r.el.clientWidth; if (x === r.px && w === r.pw) return;
    r.px = x; r.pw = w;
    const cards = [...r.el.children], mid = cards.map(c => c.offsetLeft + c.offsetWidth / 2), pitch = mid[1] - mid[0];
    cards.forEach((c, i) => { const d = Math.min(1, Math.abs(mid[i] - x - w / 2) / pitch), k = d * d * (3 - 2 * d); c.style.transform = `scale(${1 - 0.24 * k})`; c.style.setProperty('--dim', 1 - 0.55 * k); });
  }
  function railStart() {
    const el = $('.nt-rail'); if (!el) return (rail = null);
    const r = rail = {el, pos: 0, glide: 0, wait: 0, drag: null, over: false, pace: 1, seen: false};
    const hold = () => { r.wait = performance.now() + 2500; };
    el.addEventListener('mouseenter', () => { r.over = true; }); el.addEventListener('mouseleave', () => { r.over = false; });
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { hold(); r.glide = 0; } }, {passive: true});
    for (const ev of ['touchstart', 'touchmove', 'keydown', 'focusin']) el.addEventListener(ev, () => { hold(); r.glide = 0; }, {passive: true});
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { r.drag = {x: e.clientX, v: 0, far: 0}; r.glide = 0; } });
    el.addEventListener('click', e => { if (r.moved) { e.preventDefault(); e.stopPropagation(); r.moved = false; } }, true);
    new IntersectionObserver(([x]) => { r.seen = x.isIntersecting; }).observe(el);
    const c1 = el.children[1], L = el.children[projects.length].offsetLeft - el.children[0].offsetLeft;
    r.pos = (c1.offsetLeft + c1.offsetWidth / 2 - el.clientWidth / 2 + L) % L; el.scrollLeft = r.pos;   // mở ra là có 1 ảnh đứng giữa
    let last = performance.now();
    const tick = now => {
      if (rail !== r || !el.isConnected) return;
      const dt = Math.min(now - last, 50); last = now;
      if (r.seen) {
        const loop = el.children[projects.length].offsetLeft - el.children[0].offsetLeft;
        if (Math.abs(el.scrollLeft - r.pos) > 2) r.pos = el.scrollLeft;   // người dùng vừa tự cuộn
        const from = r.pos;
        if (Math.abs(r.glide) > 0.5) { const s = r.glide * (1 - Math.exp(-dt / 130)); r.pos += s; r.glide -= s; hold(); }
        else if (!still && !calm() && !r.drag && now > r.wait && !el.parentElement.querySelector('.nt-rail:focus-visible, .nt-rail :focus-visible')) { r.pace += ((r.over ? 0.35 : 1) - r.pace) * 0.06; r.pos += dt * 0.045 * r.pace; }   // rê chuột vào thì trôi chậm lại chứ không đứng
        if (r.pos !== from || r.pos >= loop) { r.pos = ((r.pos % loop) + loop) % loop; el.scrollLeft = r.pos; }
        paintRail(r);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  addEventListener('pointermove', e => { const d = rail?.drag; if (!d) return; const dx = e.clientX - d.x; d.x = e.clientX; d.v = dx; d.far += Math.abs(dx); rail.glide = 0; rail.pos -= dx; if (rail.pos < 0) rail.pos += rail.el.children[projects.length].offsetLeft - rail.el.children[0].offsetLeft; rail.el.scrollLeft = rail.pos; });
  addEventListener('pointerup', () => { const d = rail?.drag; if (!d) return; rail.drag = null; rail.moved = d.far > 6; setTimeout(() => { if (rail) rail.moved = false; }); rail.glide = -d.v * 9; rail.wait = performance.now() + 2500; });

  // ---- Tông màu: tự mở lần lượt từng dải khi đang nhìn thấy; vừa rê / chạm thì nhường khách vài giây ----
  let foldRest = 0;
  setInterval(() => {
    const f = $('.nt-fold'); if (!f || still || calm() || document.hidden || performance.now() < foldRest || f.matches(':hover') || f.querySelector(':focus-visible')) return;
    const r = f.getBoundingClientRect(); if (r.top > innerHeight * 0.8 || r.bottom < innerHeight * 0.3) return;
    const a = $$('a', f), i = a.findIndex(x => x.classList.contains('on')); a.forEach((x, n) => x.classList.toggle('on', n === (i + 1) % a.length));
  }, 3600);

  // ---- Hiện dần khi cuộn tới ----
  const RISE = '.nt-head,.nt-post,.nt-good,.nt-two .nt-card,.nt-wall button,.nt-story>div,.nt-steps li,.nt-ask>*,.nt-contact>figure,.nt-pair figure,.nt-craft>div:last-child,.nt-fold,.nt-half>*,.nt-article>div>*,.nt-page>h1,.nt-article header';
  const eye = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); eye.unobserve(x.target); } }), {rootMargin: '0px 0px -7% 0px'});
  function rise() {
    eye.disconnect();
    $$(RISE, main).forEach(el => { el.classList.add('rv'); el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) % 4); eye.observe(el); });
  }

  // ---- Ảnh bay: ảnh vừa bấm trượt và nở liền mạch tới đúng khung của ảnh đích (khớp cả phần cắt ảnh), rồi mới trả chỗ cho ảnh thật ----
  let shotFrom = null, flight = null;
  function frameOf(im) {
    const p = im.parentElement, clip = getComputedStyle(p).overflow === 'visible' ? im : p, a = clip.getBoundingClientRect(), b = im.getBoundingClientRect(), g = getComputedStyle(clip);
    const n = v => v.split(' ').map(parseFloat);
    return {
      box: [a.left, a.top, a.width, a.height, ...n(g.borderRadius === '0px' ? getComputedStyle(p.parentElement).borderRadius : g.borderRadius).slice(0, 1)],
      img: [b.left - a.left, b.top - a.top, b.width, b.height, ...n(getComputedStyle(im).objectPosition)],
    };
  }
  // wait: thời gian cho nội dung cũ mờ đi trước khi đổi; host: hộp chứa ảnh bay (hộp xem ảnh nằm trên mọi lớp)
  function fly(from, change, to, wait = 0, host = document.body) {
    flight?.();
    const page = [main, $('.nt-foot')];
    if (calm()) return change();
    const ok = from?.isConnected && from.naturalWidth && from.getBoundingClientRect().width;
    if (!ok) { change(); if (wait) page.forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: 600, easing: 'ease-out'})); return; }
    const A = frameOf(from), p = from.parentElement, clone = document.createElement('div'), im = new Image();
    clone.className = 'nt-fly ' + (from.closest('section')?.className || '');
    const px = (e, v) => { e.style.left = v[0] + 'px'; e.style.top = v[1] + 'px'; e.style.width = v[2] + 'px'; e.style.height = v[3] + 'px'; };
    const place = (B, k) => { const m = (a, b) => a.map((v, i) => v + (b[i] - v) * k), b = m(A.box, B.box), i = m(A.img, B.img); px(clone, b); clone.style.borderRadius = b[4] + 'px'; px(im, i); im.style.objectPosition = `${i[4]}% ${i[5]}%`; };
    place(A, 0); im.src = from.currentSrc || from.src; im.alt = ''; clone.append(im);
    const veil = getComputedStyle(p, '::after'), fades = [];
    if (veil.content !== 'none' && wait) { const i = document.createElement('i'); i.style.background = veil.backgroundImage === 'none' ? veil.backgroundColor : veil.backgroundImage; clone.append(i); fades.push(i); }
    const words = wait && p.querySelector(':scope > div'); if (words) { const w = words.cloneNode(true); clone.append(w); fades.push(w); }
    host.append(clone);
    fades.forEach(e => e.animate([{opacity: 1}, {opacity: 0}], {duration: e.localName === 'i' ? 700 : 260, fill: 'forwards'}));
    const out = wait ? page.map(e => e.animate([{opacity: 1}, {opacity: 0}], {duration: wait, fill: 'forwards'})) : [];
    let target, dead = false;
    const end = () => { if (dead) return; dead = true; if (target) target.style.visibility = ''; clone.remove(); out.forEach(a => a.cancel()); if (flight === end) flight = null; };
    flight = end;
    const go = () => {
      if (dead) return;
      change(); flight = end;
      out.forEach(a => a.cancel());
      if (wait) page.forEach(e => e.animate([{opacity: 0}, {opacity: 1}], {duration: 800, delay: 150, fill: 'backwards', easing: 'ease-out'}));
      target = to(); if (!target) return end();
      target.style.visibility = 'hidden';
      // mỗi khung hình đo lại chỗ đáp: đang bay mà khách lăn chuột thì ảnh vẫn bám đúng ô của nó, không khựng
      const t0 = performance.now(), T = wait ? 950 : 620; let landed = false;
      const step = now => {
        if (dead) return; if (!target.isConnected) return end();
        const t = Math.max(0, Math.min(1, (now - t0) / T)), k = wait ? (t < 0.5 ? 8 * t ** 4 : 1 - (2 - 2 * t) ** 4 / 2) : 1 - (1 - t) ** 4;
        place(frameOf(target), k);
        if (t === 1 && !landed) { landed = true; Promise.race([target.decode?.().catch(() => {}), new Promise(r => setTimeout(r, 1200))]).then(end, end); }
        requestAnimationFrame(step);
      };
      step(t0);
    };
    if (wait) setTimeout(go, wait); else go();
  }
  function render(first) {
    const [, page = '', id = ''] = (location.hash.startsWith('#/') ? location.hash : '#/').split('/');
    const key = Object.hasOwn(pages, page) ? page : '';
    $$('dialog[open]').forEach(d => d.close());
    document.body.classList.remove('menu'); $('.nt-burger').setAttribute('aria-expanded', 'false');
    main.innerHTML = pages[key](id); main.dataset.page = key || 'home';
    $$('#nt-nav a').forEach(a => { if (key && a.hash.split('/')[1] === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const h = $('h1', main) || $('h2', main);
    document.title = (key ? h.textContent + ' · GD HOME' : 'GD HOME · Thiết kế và thi công nội thất');
    heroAt = 0; if (!key && !calm()) restart($('.nt-now .nt-bar'));
    const at = key === 'gioi-thieu' && id === 'quy-trinh' && $('#quy-trinh');
    if (at) at.scrollIntoView(); else scrollTo(0, 0);
    if (!first) main.focus({preventScroll: true});
    paintSaved(); paintStill(); rise(); railStart(); logoFit(); kickLogo();
  }
  function paintStill() { document.body.classList.toggle('still', still); const b = $('[data-still]'); if (b) { b.setAttribute('aria-pressed', still); b.textContent = still ? 'Chạy tiếp' : 'Dừng'; } }

  // ---- Logo trang chủ: lúc mới vào to gấp 4,5–5 lần, tràn xuống ảnh; cuộn thì thu dần về chỗ cũ ----
  // Chạy theo lò xo không nảy (vận tốc liên tục) nên nấc con lăn không làm logo giật; số đo khung chỉ đọc khi đổi trang / đổi cỡ cửa sổ
  const logo = $('.nt-logo'), mark = $('.nt-logo img'), top = $('.nt-top');
  let big = null, speed = 0, logoAt = 0, fit = {s: 1, x: 0, y: 0};
  function logoFit() {
    const w = logo.offsetWidth, left = logo.offsetLeft, full = document.documentElement.clientWidth;
    const wide = full - left * 2, s = Math.max(1, Math.min(full >= 2200 ? 5 : 4.5, wide * (full < 700 ? 0.8 : 0.62) / w));
    // chỗ lơ lửng: tâm logo ở 23% bề ngang, 20% bề cao ảnh mở đầu; điện thoại thì giữa ảnh
    const pic = $('.nt-slides')?.offsetHeight || 0, x = full < 700 ? (wide - w * s) / 2 : Math.max(wide * 0.05, wide * 0.23 - w * s / 2);
    fit = {s, x, y: top.offsetHeight + Math.max(18, pic * 0.2 - logo.offsetHeight * s / 2) - logo.offsetTop};
    logo.style.setProperty('--s', s);
  }
  function sizeLogo(now) {
    // iPhone vuốt mạnh thì trang nảy quá mép, scrollY âm: phải chặn trong 0..1, không thì logo vọt mất
    const t = main.dataset.page === 'home' ? Math.min(1, Math.max(0, 1 - scrollY / (innerHeight * 0.7))) : 0, aim = t * t * (3 - 2 * t);
    if (big === null || calm()) { big = aim; speed = 0; }
    else {
      const h = Math.max(1, Math.min(now - (logoAt || now - 16), 50)) / 1000, W = 13, d = big - aim, k = Math.exp(-W * h), v = (speed + W * d) * h;
      big = aim + (d + v) * k; speed = (speed - W * v) * k;
      if (Math.abs(big - aim) < 0.0005 && Math.abs(speed) < 0.005) { big = aim; speed = 0; }
    }
    const b = Math.max(0, Math.min(1, big)), moving = big !== aim;
    // ảnh logo dựng sẵn ở cỡ lớn rồi thu lại, nên lúc to vẫn nét
    // ngang về trước, dọc về sau: logo lượn theo đường cong lên góc trái
    mark.style.transform = `translate(${fit.x * b * b}px,${fit.y * b}px) scale(${(1 + (fit.s - 1) * b) / fit.s})`;
    mark.style.pointerEvents = b > 0.3 ? 'none' : ''; mark.style.setProperty('--big', b);   // đang nằm trên ảnh: bấm xuyên xuống công trình
    mark.style.willChange = moving ? 'transform' : '';
    $('.nt-slides')?.style.setProperty('--big', b);
    if (moving) { logoAt = now; requestAnimationFrame(sizeLogo); } else logoAt = 0;
  }
  const kickLogo = () => { if (!logoAt) sizeLogo(performance.now()); };
  addEventListener('scroll', kickLogo, {passive: true}); addEventListener('resize', () => { logoFit(); kickLogo(); });

  // ---- Xem ảnh lớn: ảnh nổi trên nền mờ tối; lăn chuột / chụm 2 ngón để phóng, kéo để dời, bấm ra ngoài để thoát ----
  let shots = [], shot = 0;
  const stage = $('.nt-stage', box), photo = $('img', stage), HOME = {z: 1, x: 0, y: 0};
  const thumb = () => $(`[data-img="${shots[shot]}"] img`, main);
  let want = {...HOME}, now3 = {...HOME}, zoomAt = 0;
  function put() { photo.style.transform = now3.z === 1 && !now3.x && !now3.y ? '' : `translate(${now3.x}px,${now3.y}px) scale(${now3.z})`; stage.classList.toggle('zoomed', want.z > 1.01); }
  function ease(t) {
    const k = calm() ? 1 : 1 - Math.exp(-Math.min(t - (zoomAt || t - 16), 50) / 85);
    let far = 0; for (const a of ['z', 'x', 'y']) { const d = want[a] - now3[a]; now3[a] += d * k; far = Math.max(far, Math.abs(d) * (a === 'z' ? 300 : 1)); }
    if (far < 0.4) { now3 = {...want}; zoomAt = 0; } else { zoomAt = t; requestAnimationFrame(ease); }
    put();
  }
  function hold(v) {   // không kéo ảnh ra khỏi màn hình
    const mx = Math.max(0, (photo.offsetWidth * v.z - stage.clientWidth) / 2), my = Math.max(0, (photo.offsetHeight * v.z - stage.clientHeight) / 2);
    want = {z: v.z, x: Math.max(-mx, Math.min(mx, v.x)), y: Math.max(-my, Math.min(my, v.y))};
  }
  function zoom(k, cx, cy) {
    const r = stage.getBoundingClientRect(), z = Math.max(1, Math.min(5, want.z * k)), dx = cx - r.left - r.width / 2, dy = cy - r.top - r.height / 2;
    hold({z, x: dx - (dx - want.x) * z / want.z, y: dy - (dy - want.y) * z / want.z});
    if (!zoomAt) ease(performance.now());
  }
  function show(i, dir) {
    shot = (i + shots.length) % shots.length;
    const s = allImgs.find(x => x.n === shots[shot]), t = thumb();
    const set = (w, h) => {
      if (shots[shot] !== s.n) return;   // đã bấm sang ảnh khác
      want = {...HOME}; now3 = {...HOME}; put();
      photo.src = src(s.n); photo.alt = s.alt; stage.style.setProperty('--ar', w / h);
      if (dir && !calm()) photo.animate([{opacity: 0, transform: `translateX(${dir * 70}px) scale(.97)`}, {opacity: 1, transform: 'none'}], {duration: 560, easing: 'cubic-bezier(.2,.7,.2,1)'});
    };
    if (t?.naturalWidth) set(t.naturalWidth, t.naturalHeight); else { const im = new Image(); im.onload = () => set(im.naturalWidth, im.naturalHeight); im.src = src(s.n); }
    $('span', box).textContent = s.alt + '. ' + s.p.name + ' (' + (shot + 1) + '/' + shots.length + ')';
    $('[data-save]', box).dataset.save = 'i:' + s.n; paintSaved();
  }
  const openBox = t => { shots = $$('[data-img]', main).map(b => b.dataset.img); fly($('img', t), () => { show(shots.indexOf(t.dataset.img)); if (!box.open) box.showModal(); }, () => photo, 0, box); };
  function closeBox() {
    if (!box.open) return;
    const t = thumb(), r = t?.getBoundingClientRect(), seen = r && r.bottom > 76 && r.top < innerHeight;
    fly(seen ? photo : null, () => box.close(), () => t);
  }
  box.addEventListener('cancel', e => { e.preventDefault(); closeBox(); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(shot - 1, -1); if (e.key === 'ArrowRight') show(shot + 1, 1); });
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0018)), e.clientX, e.clientY); }, {passive: false});
  box.addEventListener('dblclick', e => { if (e.target === photo) zoom(want.z > 1.01 ? 0.01 : 2.5, e.clientX, e.clientY); });
  const fingers = new Map(); let far = 0, startX = 0, startY = 0, pinched = false;
  box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('p')) return; if (!fingers.size) { far = 0; startX = e.clientX; startY = e.clientY; pinched = false; } fingers.set(e.pointerId, {x: e.clientX, y: e.clientY, on: e.target === photo}); });
  addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; far += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) {
      pinched = true;
      const o = [...fingers].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(f.x - o.x, f.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      f.x = e.clientX; f.y = e.clientY;
      if (d0) zoom(d1 / d0, (f.x + o.x) / 2, (f.y + o.y) / 2);
    } else { f.x = e.clientX; f.y = e.clientY; if (want.z > 1.01) { hold({z: want.z, x: want.x + dx, y: want.y + dy}); if (!zoomAt) ease(performance.now()); } }
  });
  const lift = e => {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId);
    if (e.type !== 'pointerup' || pinched || fingers.size) return;
    const dx = e.clientX - startX;
    if (want.z <= 1.01 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - startY) * 1.4) return show(shot + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    if (far < 8 && !f.on) closeBox();
  };
  addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  // vuốt ngang ảnh mở đầu
  let swipe = null, swiped = -999, tapClosed = null;
  document.addEventListener('click', e => { if (performance.now() - swiped < 80) { e.preventDefault(); e.stopPropagation(); } }, true);   // vuốt xong không tính là bấm vào ảnh
  addEventListener('pointerdown', e => { const f = e.target.closest?.('.nt-fold a'); if (f) foldRest = performance.now() + 8000; tapClosed = f && e.pointerType === 'touch' && !f.classList.contains('on') ? f : null; swipe = e.target.closest?.('.nt-slides') && {x: e.clientX, y: e.clientY}; });
  addEventListener('pointerup', e => { if (!swipe) return; const dx = e.clientX - swipe.x; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - swipe.y) * 1.4) { hero(dx < 0 ? 1 : -1); swiped = performance.now(); } swipe = null; });
  addEventListener('dragstart', e => { if (e.target.closest?.('.nt-slides, #nt-box')) e.preventDefault(); });

  // ---- Tìm: bỏ dấu, tìm mọi từ ----
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const index = [
    ...projects.map(p => ({t: p.name, n: meta(p), href: '#/cong-trinh/' + p.id, img: p.imgs[0][0], x: p.lead + p.text})),
    ...Object.entries(rooms).map(([k, v]) => ({t: v, n: 'Không gian', href: '#/khong-gian/' + k, img: allImgs.find(i => i.room === k).n, x: ''})),
    ...posts.map(p => ({t: p.title, n: 'Bài viết', href: '#/cam-hung/' + p.id, img: p.img, x: p.lead + p.topic})),
    ...goods.map(g => ({t: g.name, n: 'Đồ rời', href: '#/do-roi', img: g.img, x: g.text})),
  ].map(i => ({...i, key: plain([i.t, i.n, i.x].join(' '))}));
  function find() {
    const words = plain($('#nt-q').value).split(/\s+/).filter(Boolean);
    const hit = words.length ? index.filter(i => words.every(w => i.key.includes(w))) : index.slice(0, 4);
    $('#nt-found').innerHTML = hit.length ? hit.map(i => `<div class="nt-row"><a href="${i.href}"><img src="${src(i.img, 1)}" alt=""><span><b>${i.t}</b>${i.n}</span></a></div>`).join('') : '<p class="nt-empty">Chưa thấy kết quả. Thử “bếp”, “biệt thự” hoặc “Hà Nội”.</p>';
  }
  $('#nt-q').addEventListener('input', find);
  $('#nt-q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#nt-found a')?.click(); } });

  document.addEventListener('click', e => {
    const t = e.target.closest('button, a, dialog'); if (!t) return;
    if (t.dataset.save) return toggle(t.dataset.save);
    if (t.dataset.open) { if (t.dataset.open === 'nt-search') { $('#nt-q').value = ''; find(); } return $('#' + t.dataset.open).showModal(); }
    if (t.dataset.img) return openBox(t);
    if (t.dataset.step) return show(shot + +t.dataset.step, +t.dataset.step);
    if (t.closest('#nt-box') && 'close' in t.dataset) return closeBox();
    if (t !== box && ('close' in t.dataset || t.matches('dialog') && e.target === t)) return t.closest('dialog').close();
    if (t.dataset.hero) return hero(+t.dataset.hero);
    if (t.dataset.rail) { rail.glide += t.dataset.rail * Math.min(rail.el.clientWidth * 0.6, 900); return; }
    if ('calm' in t.dataset) { const on = root.classList.toggle('calm'); try { localStorage.setItem(CALM, on ? '1' : '0'); } catch { /* ẩn danh */ } paintCalm(); return render(); }
    if ('still' in t.dataset) { still = !still; return paintStill(); }
    if (t.matches('.nt-burger')) return t.setAttribute('aria-expanded', document.body.classList.toggle('menu'));
    if ('copy' in t.dataset) return navigator.clipboard.writeText($('#nt-out pre').textContent).then(() => { t.textContent = 'Đã copy'; }, () => { getSelection().selectAllChildren($('#nt-out pre')); });
    // bấm lại đúng mục đang mở: hash không đổi nên tự đóng hộp / về đầu trang
    if (t === tapClosed) { tapClosed = null; $$('.nt-fold a').forEach(x => x.classList.toggle('on', x === t)); return e.preventDefault(); }   // chạm lần đầu: mở dải màu, lần sau mới vào công trình
    if (t.hash && main.contains(t)) shotFrom = $('img', t.closest('.nt-info') ? $('.nt-slides>.on') : t);
    if (t.hash && t.hash === location.hash) { e.preventDefault(); render(); }
  });
  const pick = e => { const f = e.pointerType !== 'touch' && e.target.closest?.('.nt-fold a'); if (f && !f.classList.contains('on')) $$('.nt-fold a').forEach(x => x.classList.toggle('on', x === f)); };
  main.addEventListener('pointerover', pick); main.addEventListener('focusin', pick);

  // Bản demo chưa nối máy chủ nhận tin: soạn sẵn lời nhắn để khách tự gửi, không báo "đã gửi" khi chưa gửi
  main.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const text = ['Chào GD HOME, tôi là ' + f.ten.trim() + ', số điện thoại ' + f.sdt.trim() + '.', f.loai && 'Loại nhà: ' + f.loai, f.tien && 'Dự kiến đầu tư: ' + f.tien, f.note.trim() && 'Mong muốn: ' + f.note.trim(), saved.length && 'Mục đã lưu: ' + saved.map(k => item(k).name).join('; ')].filter(Boolean).join('\n');
    $('#nt-out').innerHTML = `<p>Lời nhắn đã soạn xong, chưa gửi đi. Anh chị copy rồi gửi cho chúng tôi, hoặc gọi thẳng.</p><pre>${esc(text)}</pre><button type="button" class="nt-btn" data-copy>Copy lời nhắn</button> <a class="nt-btn line" href="tel:0859996636">Gọi 0859 996 636</a>`;
  });

  addEventListener('hashchange', () => { if (location.hash && !location.hash.startsWith('#/')) return; const from = shotFrom; shotFrom = null; fly(from, () => render(), () => $('.nt-cover img, .nt-article figure img'), 220); });
  const paintCalm = () => { $('[data-calm]').textContent = calm() ? 'Bật chuyển động' : 'Tắt chuyển động'; };
  paintCalm(); render(true);

  // Windows tắt hoạt ảnh thì trình duyệt cuộn nhảy từng nấc: tự làm mượt con lăn. Máy khác trình duyệt đã tự mượt nên không đụng vào
  let goal = null, wheelAt = 0;
  const roll = t => {
    if (goal === null) return;
    const d = goal - scrollY, step = d * (1 - Math.exp(-Math.min(t - (wheelAt || t - 16), 50) / 110)); wheelAt = t;
    if (Math.abs(d) < 1.5) { scrollTo(0, goal); goal = null; wheelAt = 0; return; }
    scrollTo(0, scrollY + (Math.abs(step) < 1 ? Math.sign(d) : step)); requestAnimationFrame(roll);
  };
  addEventListener('wheel', e => {
    if (calm() || e.ctrlKey || e.shiftKey || e.defaultPrevented || !e.deltaY || $('dialog[open]') || document.body.classList.contains('menu') || !matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    if (!e.deltaMode && Math.abs(e.deltaY) < 50) { goal = null; return; }   // bàn di chuột: đã mượt sẵn
    e.preventDefault();
    const idle = goal === null, px = e.deltaY * (e.deltaMode ? 33 : 1);
    goal = Math.max(0, Math.min(root.scrollHeight - innerHeight, (idle ? scrollY : goal) + px));
    if (idle) requestAnimationFrame(roll);
  }, {passive: false});
  for (const ev of ['keydown', 'pointerdown', 'hashchange']) addEventListener(ev, () => { goal = null; wheelAt = 0; });

  // Người GD HOME đã đăng nhập: nạp shell (Việc cần làm, góp ý R&D). Khách không thấy. CSS shell vào layer để không đè CSS trang này.
  let staff; try { staff = localStorage.getItem('gdhome_session') || localStorage.getItem('gdhome_token'); } catch { /* bị chặn bộ nhớ */ }
  if (staff) {
    document.head.append(Object.assign(document.createElement('style'), {textContent: '@import url(/shell.css) layer(shell);'}));
    for (const s of ['/pages.js', '/shell.js']) document.head.append(Object.assign(document.createElement('script'), {src: s, async: false}));
  }
})();
