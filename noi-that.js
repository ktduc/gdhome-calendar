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

  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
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
  const pages = {
    '': () => `
      <section class="nt-hero"><div class="nt-slides">${HERO.map(([n, id], i) => `<a href="#/cong-trinh/${id}" class="${i ? '' : 'on'}"${i ? ' tabindex="-1" aria-hidden="true"' : ''}><img src="${src(n)}" srcset="${src(n, 1)} 800w, ${src(n)} 1600w, ${src(n + '-l')} 2560w" sizes="100vw" alt="${byId(id).name}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></a>`).join('')}</div>
        <div class="nt-say"><h1>Nhà làm kỹ, <em>để ở lâu</em></h1><div class="nt-now">${arrows('hero', 'Công trình trước', 'Công trình kế tiếp')}<a href="#/cong-trinh/${HERO[0][1]}"><span>${byId(HERO[0][1]).name}</span></a><i class="nt-bar"><i></i></i><button type="button" class="nt-still" data-still aria-pressed="false">Dừng</button></div></div></section>
      <section class="nt-intro"><p>${'GD HOME thiết kế và thi công nội thất cho biệt thự, nhà phố, căn hộ. Chúng tôi bắt đầu từ nếp sống của gia đình, rồi mới tới màu sơn và vân gỗ.'.split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ')}</p><a class="nt-link" href="#/gioi-thieu">Cách chúng tôi làm việc</a></section>
      <section class="nt-works">${head('Công trình', 'Bảy ngôi nhà, bảy cách sống', ['#/cong-trinh', 'Xem tất cả'], arrows('rail', 'Cuộn về trước', 'Cuộn tiếp'))}<div class="nt-rail" tabindex="0" role="group" aria-label="Công trình, cuộn ngang">${projects.map(card).join('')}${projects.map(card).join('').replace(/<article /g, '<article aria-hidden="true" ').replace(/<a /g, '<a tabindex="-1" ')}</div></section>
      <section class="nt-feature"><a href="#/cong-trinh/vu-yen">${pic('vu-yen-3', 'Bàn ăn trong khung vòm đen ở biệt thự Vũ Yên')}<div><h2>Biệt thự Vũ Yên</h2><p>${byId('vu-yen').lead}</p><span class="nt-btn">Xem công trình</span></div></a></section>
      <section class="nt-rooms">${head('Không gian', 'Bắt đầu từ một căn phòng')}<div class="nt-pick"><ul>${Object.entries(rooms).map(([k, v], i) => `<li><a href="#/khong-gian/${k}" data-room="${k}" class="${i ? '' : 'on'}">${v}<i class="nt-bar"><i></i></i></a></li>`).join('')}</ul><div class="nt-frame">${Object.keys(rooms).map((k, i) => { const im = {'phong-khach': 'emerald-3', bep: 'ocean-park-1', 'phong-an': 'ocean-park-2', 'phong-ngu': 'vu-yen-5', 'phong-tam': 'vic-5'}[k]; return `<div data-pic="${k}" class="${i ? '' : 'on'}">${pic(im, allImgs.find(x => x.n === im).alt, '(max-width:900px) 100vw, 60vw')}</div>`; }).join('')}</div></div></section>
      <section class="nt-craft"><div class="nt-pair"><figure>${pic('van-yen-5', 'Đảo bếp ở biệt thự Văn Yên', '(max-width:900px) 70vw, 30vw')}</figure><figure>${pic('vu-yen-8', 'Hoa lan trên bàn trà', '(max-width:900px) 40vw, 16vw')}</figure></div><div><h2>Một đội, <em>từ bản vẽ tới chìa khoá</em></h2><p>Người vẽ và người thi công ngồi cùng bàn. Chi tiết nào khó làm được bàn từ lúc còn trên giấy, nên ngôi nhà hoàn thiện sát với phối cảnh anh chị đã duyệt.</p><a class="nt-btn" href="#/gioi-thieu/quy-trinh">Xem quy trình</a></div></section>
      <section class="nt-tones">${head('Tông màu', 'Bảy ngôi nhà, bảy gam riêng')}<div class="nt-fold">${projects.map((p, i) => { const im = p.imgs[p.imgs.length > 1 ? 1 : 0]; return `<a href="#/cong-trinh/${p.id}" class="${i === 1 ? 'on' : ''}" style="--c:${TONE[p.id]}">${pic(im[0], '', '(max-width:700px) 100vw, 50vw')}<span class="nt-chip"></span><b>${p.tone}</b><span class="nt-more">${p.name}<br>${p.lead}</span></a>`; }).join('')}</div></section>
      <section class="nt-read">${head('Cảm hứng', 'Ghi chép từ những căn nhà đã làm', ['#/cam-hung', 'Đọc thêm'])}<div class="nt-three nt-mag">${posts.map(post).join('')}</div></section>
      <section class="nt-shop">${head('Đồ rời', 'Những món đi cùng căn phòng', ['#/do-roi', 'Xem đồ rời'])}<div class="nt-four">${goods.map(good).join('')}</div></section>
      ${contact()}`,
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
    const s = $$('.nt-slides a'); if (!s.length) return;
    const old = s[heroAt]; heroAt = (heroAt + step + s.length) % s.length;
    $('.nt-slides').style.setProperty('--dir', step);
    s.forEach((a, i) => { const on = i === heroAt; a.className = on ? 'on go' : a === old ? 'out' : ''; a.tabIndex = on ? 0 : -1; if (on) a.removeAttribute('aria-hidden'); else a.setAttribute('aria-hidden', 'true'); });
    const p = byId(HERO[heroAt][1]); $('.nt-now a').href = '#/cong-trinh/' + p.id; $('.nt-now a').innerHTML = '<span class="swap">' + p.name + '</span>';
    restart($('.nt-now .nt-bar'));
  }
  function room(k, auto) {
    $$('[data-room], [data-pic]').forEach(x => { const on = (x.dataset.room || x.dataset.pic) === k; if (x.dataset.pic) x.classList.toggle('out', !on && x.classList.contains('on')); x.classList.toggle('on', on); });
    if (auto) restart($('[data-room].on .nt-bar')); else $$('[data-room] .nt-bar').forEach(b => b.classList.remove('run'));
  }
  main.addEventListener('animationend', e => {
    if (e.animationName !== 'nt-fill') return;
    if (e.target.closest('.nt-hero')) return hero(1);
    const keys = Object.keys(rooms); room(keys[(keys.indexOf($('[data-room].on').dataset.room) + 1) % keys.length], true);
  });

  // ---- Dải công trình: tự trôi khi không ai thao tác, vòng lại vô tận (danh sách nhân đôi), kéo chuột / vuốt / mũi tên được ----
  let rail = null;
  function railStart() {
    const el = $('.nt-rail'); if (!el) return (rail = null);
    const r = rail = {el, pos: 0, glide: 0, wait: 0, drag: null, over: false, seen: false};
    const hold = () => { r.wait = performance.now() + 2500; };
    el.addEventListener('mouseenter', () => { r.over = true; }); el.addEventListener('mouseleave', () => { r.over = false; });
    for (const ev of ['wheel', 'touchstart', 'touchmove', 'keydown', 'focusin']) el.addEventListener(ev, () => { hold(); r.glide = 0; }, {passive: true});
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !e.button) { r.drag = {x: e.clientX, v: 0, far: 0}; r.glide = 0; } });
    el.addEventListener('click', e => { if (r.moved) { e.preventDefault(); e.stopPropagation(); r.moved = false; } }, true);
    new IntersectionObserver(([x]) => { r.seen = x.isIntersecting; }).observe(el);
    let last = performance.now();
    const tick = now => {
      if (rail !== r || !el.isConnected) return;
      const dt = Math.min(now - last, 50); last = now;
      if (r.seen) {
        const loop = el.children[projects.length].offsetLeft - el.children[0].offsetLeft;
        if (Math.abs(el.scrollLeft - r.pos) > 2) r.pos = el.scrollLeft;   // người dùng vừa tự cuộn
        const from = r.pos;
        if (Math.abs(r.glide) > 0.5) { const s = r.glide * (1 - Math.exp(-dt / 130)); r.pos += s; r.glide -= s; hold(); }
        else if (!still && !calm() && !r.over && !r.drag && now > r.wait && !el.parentElement.querySelector('.nt-rail:focus-visible, .nt-rail :focus-visible')) r.pos += dt * 0.035;
        if (r.pos !== from || r.pos >= loop) { r.pos = ((r.pos % loop) + loop) % loop; el.scrollLeft = r.pos; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  addEventListener('pointermove', e => { const d = rail?.drag; if (!d) return; const dx = e.clientX - d.x; d.x = e.clientX; d.v = dx; d.far += Math.abs(dx); rail.glide = 0; rail.pos -= dx; if (rail.pos < 0) rail.pos += rail.el.children[projects.length].offsetLeft - rail.el.children[0].offsetLeft; rail.el.scrollLeft = rail.pos; });
  addEventListener('pointerup', () => { const d = rail?.drag; if (!d) return; rail.drag = null; rail.moved = d.far > 6; setTimeout(() => { if (rail) rail.moved = false; }); rail.glide = -d.v * 9; rail.wait = performance.now() + 2500; });

  // ---- Hiện dần khi cuộn tới ----
  const RISE = '.nt-head,.nt-post,.nt-good,.nt-two .nt-card,.nt-wall button,.nt-story>div,.nt-steps li,.nt-ask>*,.nt-contact>figure,.nt-pair figure,.nt-craft>div:last-child,.nt-fold,.nt-frame,.nt-pick li,.nt-article>div>*,.nt-page>h1,.nt-article header';
  const eye = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); eye.unobserve(x.target); } }), {rootMargin: '0px 0px -7% 0px'});
  const live = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { live.unobserve(x.target); if (!calm()) restart($('[data-room].on .nt-bar')); } }), {threshold: 0.4});
  function rise() {
    eye.disconnect(); live.disconnect();
    $$(RISE, main).forEach(el => { el.classList.add('rv'); el.style.setProperty('--d', [...el.parentElement.children].indexOf(el) % 4); eye.observe(el); });
    if ($('.nt-pick')) live.observe($('.nt-pick'));
  }

  // ---- Chuyển trang: ảnh vừa bấm phóng thành ảnh lớn của trang mới (View Transitions; trình duyệt cũ thì đổi ngay) ----
  let shotFrom = null;
  function morph(from, change, to) {
    if (!document.startViewTransition || calm()) return change();
    if (from?.isConnected) from.style.viewTransitionName = 'nt-shot';
    const vt = document.startViewTransition(async () => {
      if (from) from.style.viewTransitionName = '';
      change();
      const el = from && to(); if (!el) return;
      el.style.viewTransitionName = 'nt-shot';
      await Promise.race([el.decode?.().catch(() => {}), new Promise(r => setTimeout(r, 350))]);
      vt.finished.finally(() => { el.style.viewTransitionName = ''; }).catch(() => {});
    });
    vt.ready.catch(() => {}); vt.finished.catch(() => {}); vt.updateCallbackDone.catch(() => {});   // bấm nhanh: lượt trước bị bỏ, không phải lỗi
  }
  function render(first) {
    const [, page = '', id = ''] = (location.hash.startsWith('#/') ? location.hash : '#/').split('/');
    const key = Object.hasOwn(pages, page) ? page : '';
    $$('dialog[open]').forEach(d => d.close());
    document.body.classList.remove('menu', 'up'); $('.nt-burger').setAttribute('aria-expanded', 'false');
    main.innerHTML = pages[key](id); main.dataset.page = key || 'home';
    $$('#nt-nav a').forEach(a => { if (key && a.hash.split('/')[1] === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const h = $('h1', main) || $('h2', main);
    document.title = (key ? h.textContent + ' · GD HOME' : 'GD HOME · Thiết kế và thi công nội thất');
    heroAt = 0; if (!key && !calm()) restart($('.nt-now .nt-bar'));
    const at = key === 'gioi-thieu' && id === 'quy-trinh' && $('#quy-trinh');
    if (at) at.scrollIntoView(); else scrollTo(0, 0);
    if (!first) main.focus({preventScroll: true});
    paintSaved(); paintStill(); rise(); railStart(); kickLogo();
  }
  function paintStill() { document.body.classList.toggle('still', still); const b = $('[data-still]'); if (b) { b.setAttribute('aria-pressed', still); b.textContent = still ? 'Chạy tiếp' : 'Dừng'; } }

  // ---- Logo trang chủ: lúc mới vào to gấp 4,5–5 lần, tràn xuống ảnh; cuộn nửa màn hình thì thu dần về chỗ cũ ----
  const logo = $('.nt-logo'), top = $('.nt-top');
  let big = null, bigLoop = 0;
  function sizeLogo(now) {
    const t = main.dataset.page === 'home' ? Math.max(0, 1 - scrollY / (innerHeight * 0.55)) : 0, aim = t * t * (3 - 2 * t);
    big = big === null || calm() ? aim : big + (aim - big) * (1 - Math.exp(-Math.min(now - (bigLoop || now - 16), 50) / 95));
    if (Math.abs(aim - big) < 0.001) big = aim;
    const w = logo.offsetWidth, left = logo.offsetLeft, full = document.documentElement.clientWidth;
    const s = Math.max(1, Math.min(full >= 2200 ? 5 : 4.5, (full - left * 2) / w));
    // đụng menu (màn hẹp) thì đặt logo xuống hẳn trên ảnh, đủ chỗ thì vắt từ thanh đầu xuống ảnh
    const clash = left + w * s + 24 > Math.min(...$$('.nt-top nav a, .nt-tools button').map(e => e.getBoundingClientRect()).filter(r => r.width && r.top < 76).map(r => r.left));
    const y = clash ? top.offsetHeight + 24 - logo.offsetTop : 0;
    logo.style.transform = big ? `translateY(${y * big}px) scale(${1 + (s - 1) * big})` : '';
    document.documentElement.style.setProperty('--big', big);
    if (big !== aim) { bigLoop = now; requestAnimationFrame(sizeLogo); } else bigLoop = 0;
  }
  const kickLogo = () => { if (!bigLoop) sizeLogo(performance.now()); };
  addEventListener('scroll', kickLogo, {passive: true}); addEventListener('resize', kickLogo);

  // Thanh đầu ẩn khi cuộn xuống, hiện khi cuộn lên
  let lastY = 0;
  addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) < 6) return; document.body.classList.toggle('up', y > lastY && y > (main.dataset.page === 'home' ? innerHeight * 0.9 : 260) && !document.body.classList.contains('menu')); lastY = y; }, {passive: true});

  // ---- Xem ảnh lớn ----
  let shots = [], shot = 0;
  function show(i, dir) {
    shot = (i + shots.length) % shots.length;
    const s = allImgs.find(x => x.n === shots[shot]), im = $('img', box);
    im.src = src(s.n); im.alt = s.alt;
    if (dir && !calm()) im.animate([{opacity: 0, transform: `translateX(${dir * 90}px) scale(.985)`}, {opacity: 1, transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.2,.7,.2,1)'});
    $('span', box).textContent = s.alt + '. ' + s.p.name + ' (' + (shot + 1) + '/' + shots.length + ')';
    $('[data-save]', box).dataset.save = 'i:' + s.n; paintSaved();
  }
  box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(shot - 1, -1); if (e.key === 'ArrowRight') show(shot + 1, 1); });
  // vuốt ngang: ảnh mở đầu và ảnh lớn
  let swipe = null, swiped = -999, tapClosed = null;
  document.addEventListener('click', e => { if (performance.now() - swiped < 80) { e.preventDefault(); e.stopPropagation(); } }, true);   // vuốt xong không tính là bấm vào ảnh
  addEventListener('pointerdown', e => { const f = e.target.closest?.('.nt-fold a'); tapClosed = f && e.pointerType === 'touch' && !f.classList.contains('on') ? f : null; swipe = e.target.closest?.('.nt-slides, #nt-box img') && {x: e.clientX, y: e.clientY, box: box.contains(e.target)}; });
  addEventListener('pointerup', e => { if (!swipe) return; const dx = e.clientX - swipe.x, go = Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - swipe.y) * 1.4, dir = dx < 0 ? 1 : -1; if (go) { if (swipe.box) show(shot + dir, dir); else { hero(dir); swiped = performance.now(); } } swipe = null; });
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
    if (t.dataset.img) { shots = $$('[data-img]', main).map(b => b.dataset.img); const im = $('img', t); return morph(im, () => { show(shots.indexOf(t.dataset.img)); if (!box.open) box.showModal(); }, () => $('img', box)); }
    if (t.dataset.step) return show(shot + +t.dataset.step, +t.dataset.step);
    if ('close' in t.dataset || t.matches('dialog') && e.target === t) return t.closest('dialog').close();
    if (t.dataset.hero) return hero(+t.dataset.hero);
    if (t.dataset.rail) { rail.glide += t.dataset.rail * Math.min(rail.el.clientWidth * 0.6, 900); return; }
    if ('still' in t.dataset) { still = !still; return paintStill(); }
    if (t.matches('.nt-burger')) return t.setAttribute('aria-expanded', document.body.classList.toggle('menu'));
    if ('copy' in t.dataset) return navigator.clipboard.writeText($('#nt-out pre').textContent).then(() => { t.textContent = 'Đã copy'; }, () => { getSelection().selectAllChildren($('#nt-out pre')); });
    // bấm lại đúng mục đang mở: hash không đổi nên tự đóng hộp / về đầu trang
    if (t === tapClosed) { tapClosed = null; $$('.nt-fold a').forEach(x => x.classList.toggle('on', x === t)); return e.preventDefault(); }   // chạm lần đầu: mở dải màu, lần sau mới vào công trình
    if (t.hash && main.contains(t)) shotFrom = $('img', t);
    if (t.hash && t.hash === location.hash) { e.preventDefault(); render(); }
  });
  const pick = e => { const a = e.target.closest?.('[data-room]'); if (a && !a.classList.contains('on')) room(a.dataset.room); const f = e.pointerType !== 'touch' && e.target.closest?.('.nt-fold a'); if (f && !f.classList.contains('on')) $$('.nt-fold a').forEach(x => x.classList.toggle('on', x === f)); };
  main.addEventListener('pointerover', pick); main.addEventListener('focusin', pick);

  // Bản demo chưa nối máy chủ nhận tin: soạn sẵn lời nhắn để khách tự gửi, không báo "đã gửi" khi chưa gửi
  main.addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const text = ['Chào GD HOME, tôi là ' + f.ten.trim() + ', số điện thoại ' + f.sdt.trim() + '.', f.loai && 'Loại nhà: ' + f.loai, f.tien && 'Dự kiến đầu tư: ' + f.tien, f.note.trim() && 'Mong muốn: ' + f.note.trim(), saved.length && 'Mục đã lưu: ' + saved.map(k => item(k).name).join('; ')].filter(Boolean).join('\n');
    $('#nt-out').innerHTML = `<p>Lời nhắn đã soạn xong, chưa gửi đi. Anh chị copy rồi gửi cho chúng tôi, hoặc gọi thẳng.</p><pre>${esc(text)}</pre><button type="button" class="nt-btn" data-copy>Copy lời nhắn</button> <a class="nt-btn line" href="tel:0859996636">Gọi 0859 996 636</a>`;
  });

  addEventListener('hashchange', () => { if (location.hash && !location.hash.startsWith('#/')) return; const from = shotFrom; shotFrom = null; morph(from, () => render(), () => $('.nt-cover img, .nt-article figure img')); });
  render(true);

  // Người GD HOME đã đăng nhập: nạp shell (Việc cần làm, góp ý R&D). Khách không thấy. CSS shell vào layer để không đè CSS trang này.
  let staff; try { staff = localStorage.getItem('gdhome_session') || localStorage.getItem('gdhome_token'); } catch { /* bị chặn bộ nhớ */ }
  if (staff) {
    document.head.append(Object.assign(document.createElement('style'), {textContent: '@import url(/shell.css) layer(shell);'}));
    for (const s of ['/pages.js', '/shell.js']) document.head.append(Object.assign(document.createElement('script'), {src: s, async: false}));
  }
})();
