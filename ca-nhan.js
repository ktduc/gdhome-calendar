// Khung mục KTD (cá nhân): không chứa nội dung riêng, kể cả tên danh mục. Server chỉ trả khi đúng nick chủ (private-pages.js).
(() => {
  const main = document.getElementById('private-page'), esc = GDHomeShell.escape;
  if (location.pathname.startsWith('/ca-nhan')) history.replaceState(null, '', '/ktd' + location.pathname.slice(8) + location.hash);   // đường dẫn cũ
  const slug = location.pathname.split('/')[2] || '', side = document.getElementById('private-side');
  const say = html => { main.innerHTML = '<p class="gd-no-access">' + html + '</p>'; };
  // Dữ liệu của trang: gửi lần lượt từng thay đổi; hỏng thì trả màn hình về bản server đang giữ. Trang gắn onchange để vẽ lại
  function pageStore(url, first, also) {
    let saved = first, waiting = 0, queue = Promise.resolve();
    const undo = [], redo = [], [undoBtn, redoBtn] = ['kt-undo', 'kt-redo'].map(id => document.getElementById(id));
    const paint = () => { undoBtn.disabled = !undo.length || !!waiting; redoBtn.disabled = !redo.length || !!waiting; };
    const status = (state, detail) => GDHomeShell.saveStatus(document.getElementById('save-status'), state, detail);
    const kho = {
      data: structuredClone(first), also, onchange() {},
      // keep: nhận phần vừa đổi để hoàn tác được về sau
      send(op, keep = patch => { undo.push(patch); if (undo.length > 100) undo.shift(); redo.length = 0; }) {
        waiting++; status('saving'); paint();
        return queue = queue.then(() => GDHomeShell.api(url, {method: 'POST', body: op})).then(({patch, ...next}) => { saved = next; if (patch?.length) keep(patch); return true; }, error => { GDHomeShell.toast('Chưa lưu được: ' + error.message); return false; }).then(ok => {
          if (!--waiting) { paint(); kho.data = structuredClone(saved); kho.onchange(); status(ok ? 'saved' : 'error', ok ? '' : 'Thay đổi vừa rồi chưa lưu, làm lại giúp em.'); }
          return ok;
        });
      },
    };
    // Quay lại trang: lấy bản mới (điện thoại và máy tính cùng dùng); mất mạng thì giữ bản đang xem
    kho.refresh = async () => {
      if (document.hidden || waiting) return;
      const next = await GDHomeShell.api(url).catch(() => null);
      if (next && !waiting) { saved = next; kho.data = structuredClone(next); kho.onchange(); }
    };
    // Việc lưu ở nơi khác (không nằm trong dữ liệu trang): fn lưu xong thì trả về hàm làm ngược lại, hỏng thì tự báo và trả null
    kho.run = async fn => {
      waiting++; status('saving'); paint(); const next = await fn(); waiting--; status(next ? 'saved' : 'error', next ? '' : 'Thay đổi vừa rồi chưa lưu.');
      if (!waiting) { kho.data = structuredClone(saved); kho.onchange(); } paint(); return next;
    };
    kho.did = async fn => { const back = await kho.run(fn); if (back) { undo.push(back); if (undo.length > 100) undo.shift(); redo.length = 0; paint(); } return !!back; };
    // Hoàn tác / làm lại: gửi ngược phần đã đổi. Không được (đã sửa ở máy khác) thì bỏ bước đó và lấy bản mới
    async function step(from, to, done) {
      if (waiting || !from.length) return;
      const last = from.pop();
      if (typeof last === 'function') { const next = await kho.run(last); if (next) { to.push(next); GDHomeShell.toast(done); } return paint(); }
      if (await kho.send({patch: last.map(c => ({...c, was: c.to, to: c.was}))}, patch => to.push(patch))) GDHomeShell.toast(done); else { paint(); kho.refresh(); }
    }
    const back = () => step(undo, redo, 'Đã hoàn tác.'), again = () => step(redo, undo, 'Đã làm lại.');
    undoBtn.onclick = back; redoBtn.onclick = again; undoBtn.parentElement.hidden = false; paint();
    addEventListener('keydown', event => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !['KeyZ', 'KeyY'].includes(event.code) || document.querySelector('dialog[open]') || event.target.closest?.('input:not([type=checkbox],[type=radio]),textarea,[contenteditable]')) return;
      event.preventDefault(); (event.code === 'KeyY' || event.shiftKey ? again : back)();
    });
    document.addEventListener('visibilitychange', kho.refresh);
    setTimeout(status, 0, 'saved');
    return kho;
  }
  function saveFile(copy, date) {
    const file = new Blob([JSON.stringify(copy, null, 1)], {type: 'application/json'}), url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), {href: url, download: 'KTD-sao-luu-' + date + '.json'}).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    GDHomeShell.toast('Đã tải bản sao, ' + Math.max(1, Math.round(file.size / 1024)) + ' KB.');
  }
  // Các bản server tự chép mỗi ngày: chọn 1 bản để khôi phục hoặc tải về. Tên bản: 2026-12-23, hoặc 2026-12-23T153000 = bản lưu ngay trước một lần khôi phục
  const dmy = date => date.slice(0, 10).split('-').reverse().join('/') + (date[10] ? ' ' + date.slice(11, 13) + ':' + date.slice(13, 15) : '');
  const copyList = copies => copies.length ? '<details class="kt-copies"><summary>Tự sao lưu mỗi ngày, bản gần nhất ' + dmy(copies[0].date) + '</summary><label>Chọn bản sao<select>' +
    copies.map(c => '<option value="' + esc(c.date) + '">' + dmy(c.date) + (c.date[10] ? ', trước khi khôi phục' : '') + '</option>').join('') + '</select></label><div class="kt-chips"><button type="button" class="kt-btn" data-copy="restore">Khôi phục bản này</button><button type="button" class="kt-chip" data-copy="save">Tải về máy</button></div></details>' : '';
  async function copyClick(event) {
    const b = event.target.closest('[data-copy]'); if (!b) return;
    const list = b.closest('.kt-copies'), date = list.querySelector('select').value, url = '/api/ca-nhan/sao-luu/' + date, restore = b.dataset.copy === 'restore';
    if (restore && !await GDHomeShell.confirm({title: 'Khôi phục về bản ' + dmy(date) + '?', message: 'Mọi danh mục KTD trở về như trong bản này, những gì nhập sau đó không còn trên trang. Bản hiện tại được lưu lại trước, nên vẫn quay về được.', okText: 'Khôi phục', danger: true})) return;
    b.disabled = true;
    try {
      if (restore) { const {copies} = await GDHomeShell.api(url, {method: 'POST', body: {}}); list.outerHTML = copyList(copies); GDHomeShell.toast('Đã khôi phục về bản ' + dmy(date) + '.'); }
      else saveFile(await GDHomeShell.api(url), date);
    } catch (error) { GDHomeShell.toast((restore ? 'Chưa khôi phục được: ' : 'Chưa tải được: ') + error.message); }
    b.disabled = false;
  }
  // Tải dữ liệu mọi danh mục về máy thành 1 tệp
  async function download(pages, button) {
    button.disabled = true;
    try {
      const data = Object.fromEntries(await Promise.all(pages.map(async p => [p.slug, await GDHomeShell.api('/api/ca-nhan/' + p.slug + '/data')])));
      saveFile({format: 'ktd-backup/v1', createdAt: new Date().toISOString(), data}, new Date().toLocaleDateString('en-CA'));
    } catch (error) { GDHomeShell.toast('Chưa tải được: ' + error.message); }
    button.disabled = false;
  }
  // Thanh bên: danh mục, rồi các màn của danh mục đang mở (và của trang con). Điện thoại hiện thành 2 dòng tab
  function sidebar(pages) {
    const now = pages.find(p => p.slug === slug), top = now?.in ? pages.find(p => p.slug === now.in) : now;
    const link = (href, label, icon, on) => '<a href="' + href + '"' + (on ? ' class="is-on" aria-current="page"' : '') + '>' + icon + '<span>' + esc(label) + '</span></a>';
    const group = (name, links, more = '') => links ? '<details class="sb-collapsible" open' + more + '><summary class="sb-head">' + esc(name) + '</summary><nav class="sb-body sb-nav" aria-label="' + esc(name) + '">' + links + '</nav></details>' : '';
    const views = p => (p.views || []).map(([id, label, icon]) => link((p === now ? '' : '/ktd/' + p.slug) + '#' + id, label, icon)).join('');
    side.innerHTML = group('Danh mục KTD', link('/ktd', 'Tổng quan', '<i data-lucide="layout-dashboard"></i>', !slug) + pages.filter(p => !p.in).map(p => link('/ktd/' + p.slug, p.label, p.icon, p === top)).join('')) +
      (top ? group(top.label, views(top) + pages.filter(p => p.in === top.slug).map(p => link('/ktd/' + p.slug, p.label, p.icon, p === now)).join(''), top === now ? '' : ' data-parent') : '') + (now?.in ? group(now.label, views(now)) : '');
    const strip = side.querySelector('a.is-on'); strip.parentElement.scrollLeft = strip.offsetLeft - 60;
  }
  // Ô thao tác của trang ([data-side] trong .html): máy tính nằm ở menu trái, điện thoại nằm nguyên trong trang.
  // Mỗi thứ một ô riêng bên dưới; data-side="mã màn" = chỉ hiện khi đang mở màn đó (menu bên trên đứng yên)
  const phone = matchMedia('(max-width:860px)'), KEY = 'ktd-menu';
  let tools = [], shut = {}; try { shut = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  function place() {
    for (const {el, home} of tools) if (phone.matches) home.after(el); else side.append(el);
    for (const d of side.querySelectorAll('details.sb-collapsible')) { d.dataset.first ??= d.open; const s = shut[d.firstElementChild.textContent]; d.open = phone.matches || (s === undefined ? d.dataset.first === 'true' : !s); }
    if (phone.matches) for (const {el} of tools) if (el.matches('details')) { el.dataset.first ??= el.open; el.open = true; }
  }
  side.addEventListener('toggle', event => { const d = event.target; if (phone.matches || !d.matches('.sb-collapsible')) return; shut[d.firstElementChild.textContent] = !d.open; localStorage.setItem(KEY, JSON.stringify(shut)); }, true);
  phone.addEventListener('change', () => { place(); route(); });
  // Màn theo #mã trên địa chỉ: hiện đúng phần data-view, tô mục trên thanh bên
  function route() {
    const views = [...main.querySelectorAll('[data-view]')]; if (!views.length) return;
    const want = location.hash.slice(1), view = (views.find(v => v.dataset.view === want) || views[0]).dataset.view;
    for (const v of views) v.hidden = v.dataset.view !== view;
    for (const {el, under} of tools) if (under) el.classList.toggle('is-shut', !phone.matches && under !== view);
    side.querySelectorAll('a[href^="#"]').forEach(a => { const on = a.getAttribute('href') === '#' + view; a.classList.toggle('is-on', on); if (on) { a.setAttribute('aria-current', 'page'); if (a.parentElement.scrollWidth > a.parentElement.clientWidth) a.parentElement.scrollLeft = a.offsetLeft - 60; } else a.removeAttribute('aria-current'); });
    main.scrollTo(0, 0); scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  const run = js => document.body.append(Object.assign(document.createElement('script'), {textContent: js}));
  async function open() {
    try {
      const page = await GDHomeShell.api('/api/ca-nhan' + (slug ? '/' + encodeURIComponent(slug) : ''));
      document.head.append(Object.assign(document.createElement('style'), {textContent: page.css}));
      main.className = 'gd-app-main kt'; sidebar(page.pages);
      main.innerHTML = slug ? page.html : '<div class="kt-home"><h1>Tổng quan</h1><p class="kt-mute">Chỉ nick của anh mở được mục này.</p><div id="kt-soon"></div><div class="kt-tiles">' +
        page.pages.map(p => '<a class="kt-tile" href="/ktd/' + p.slug + '"><span>' + p.icon + '</span><b>' + esc(p.label) + '</b><small>' + esc(p.note) + '</small></a>').join('') + '</div><details class="sb-collapsible kt kt-tool" data-side open><summary class="sb-head">Sao lưu</summary><div class="sb-body"><button type="button" class="kt-chip kt-save"><i data-lucide="download"></i>Tải bản sao về máy</button>' + copyList(page.copies) + '</div></details></div>';
      tools = [...main.querySelectorAll('[data-side]')].map(el => { const home = document.createComment(''); el.before(home); return {el, home, under: el.dataset.side}; }); place();
      if (slug) {
        window.GDHomePrivate = pageStore('/api/ca-nhan/' + slug + '/data', page.data, page.also);
        run(page.js); route();
      } else { window.GDHomePrivate = {also: page.also}; run(page.js); const [{el}] = tools; el.querySelector('.kt-save').onclick = event => download(page.pages, event.currentTarget); el.addEventListener('click', copyClick); }
      GDHomeShell.icons();
    } catch (error) {
      if (error.status === 401) say('Mục này cần đăng nhập. <a href="/tools">Đăng nhập ở Trang chủ</a>');
      else if (error.status === 404) say('Không có trang này. <a href="/tools">Về Trang chủ</a>');
      else { say('Chưa mở được: ' + esc(error.message) + ' <button type="button" class="btn btn-outline">Thử lại</button>'); main.querySelector('button').onclick = open; }
    }
    main.removeAttribute('aria-busy');
  }
  open();
})();
