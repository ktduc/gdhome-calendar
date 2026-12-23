// Trang chủ GD HOME Tools: ảnh bìa (admin đổi), ô công cụ theo nhóm GDHomeShell.TOOL_GROUPS, nền tự chọn (lưu trên máy)
(() => {
  const $ = s => document.querySelector(s), esc = GDHomeShell.escape;
  // Công cụ: cùng nhóm, cùng thứ tự với menu GD HOME Tools
  const tools = $('#home-tools'), groups = GDHomeShell.TOOL_GROUPS.map(g => ({name: g.name, items: g.items.filter(item => item[4])}));
  tools.innerHTML = groups.map(g => '<div class="home-row">' + g.items.map(([href, label, glyph, note]) =>
    '<a class="home-tile" href="' + href + '"><span class="home-tile-icon">' + glyph + '</span><strong>' + esc(label) + '</strong><small>' + esc(note) + '</small></a>').join('') + '</div>').join('');
  const defaultOrder = groups.flatMap(g => ['#' + g.name, ...g.items.map(([href]) => href)]);
  // Xếp lại ô theo thứ tự admin đã kéo thả (giữ nguyên phần tử để không mất trạng thái ẩn theo Phân quyền), 4 ô mỗi hàng.
  // "#Tên" trong thứ tự = bắt đầu nhóm mới (hàng mới, có tiêu đề; "#" trống = chỉ xuống hàng)
  let dragged = null, before = null, bar = null;
  const GROUP = '#';
  const rowOf = (tiles, empty) => { const row = document.createElement('div'); row.className = 'home-row' + (empty ? ' is-empty' : ''); row.append(...tiles); return row; };
  function groupTitle(name) {
    const title = document.createElement('div');
    title.className = 'home-group-title' + (name ? '' : ' is-blank');
    title.innerHTML = '<input class="home-group-name" maxlength="40" placeholder="Tên nhóm (để trống = chỉ xuống hàng)" aria-label="Tên nhóm">' +
      '<button type="button" class="home-group-del" title="Bỏ nhóm (ô gộp vào nhóm trên)" aria-label="Bỏ nhóm">×</button>';
    Object.assign(title.firstChild, {value: name, readOnly: !bar});
    return title;
  }
  function arrange(order) {
    const left = new Map([...tools.querySelectorAll('.home-tile')].map(t => [t.getAttribute('href'), t]));
    const groups = [{name: null, tiles: []}];
    for (const key of order) {
      if (key.startsWith(GROUP)) groups.push({name: key.slice(1), tiles: []});
      else if (left.has(key)) { groups.at(-1).tiles.push(left.get(key)); left.delete(key); }
    }
    // công cụ chưa có trong thứ tự (mới thêm): cuối cùng, theo thứ tự mặc định
    groups.at(-1).tiles.push(...[...left.values()].sort((a, b) => defaultOrder.indexOf(a.getAttribute('href')) - defaultOrder.indexOf(b.getAttribute('href'))));
    const out = [];
    groups.forEach((g, k) => {
      if (g.name !== null) out.push(groupTitle(g.name));
      for (let i = 0; i < g.tiles.length; i += 4) out.push(rowOf(g.tiles.slice(i, i + 4)));
      if (!g.tiles.length && g.name !== null) out.push(rowOf([], true));   // nhóm trống: chỗ thả ô vào
      if (bar && (g.name !== null || g.tiles.length)) { const strip = Object.assign(document.createElement('div'), {className: 'home-new-row', textContent: '＋ Thả ô vào đây để tạo hàng / nhóm mới'}); strip.dataset.after = k; out.push(strip); }
    });
    tools.replaceChildren(...out);
  }
  arrange(defaultOrder);
  const currentOrder = () => [...tools.children].flatMap(el => el.matches('.home-group-title') ? [GROUP + el.querySelector('input').value.trim()]
    : [...el.querySelectorAll('.home-tile')].map(a => a.getAttribute('href')));

  // Ảnh bìa
  const cover = $('#home-cover'), actions = cover.querySelector('.home-cover-actions');
  let state = {cover: '', position: 50};
  function paintCover() {
    cover.classList.toggle('has-image', !!state.cover);
    cover.style.backgroundImage = state.cover ? 'url("' + state.cover + '")' : '';
    cover.style.backgroundPosition = 'center ' + state.position + '%';
  }
  async function save(patch) {
    try { state = await GDHomeShell.api('/api/home', {method: 'POST', body: patch}); paintCover(); GDHomeShell.toast(patch.order ? 'Đã lưu thứ tự trang chủ' : 'Đã lưu ảnh bìa'); }
    catch (error) { GDHomeShell.toast(error.message); }
  }
  async function shrink(file) {
    const bitmap = await createImageBitmap(file), scale = Math.min(1, 2400 / bitmap.width);
    const canvas = Object.assign(document.createElement('canvas'), {width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale)});
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (let q = 0.85; q > 0.3; q -= 0.1) { const url = canvas.toDataURL('image/jpeg', q); if (url.length < 1_400_000) return url; }
    throw new Error('Ảnh quá lớn, chọn ảnh khác.');
  }
  GDHomeShell.api('/api/home').then(data => {
    state = data; paintCover();
    if (data.order?.length) arrange(data.order);
    actions.hidden = !data.canEdit;
    // Mục KTD (cá nhân): khối riêng ngoài #home-tools nên không lẫn vào nhóm công việc và thứ tự ô dùng chung mọi tài khoản
    if (data.privateOwner) tools.insertAdjacentHTML('afterend','<div class="home-tools" id="home-private"><div class="home-row"><a class="home-tile" href="/ca-nhan"><span class="home-tile-icon">' + GDHomeShell.TOOL_ICON.heart + '</span><strong>KTD</strong><small>Chỉ nick của anh mở được.</small></a></div></div>');
  }).catch(() => {});
  actions.onclick = async event => {
    if (event.target.closest('[data-cover-clear]')) return save({cover: ''});
    if (event.target.closest('[data-cover-pick]')) {
      const input = Object.assign(document.createElement('input'), {type: 'file', accept: 'image/*'});
      input.onchange = async () => { try { if (input.files[0]) await save({cover: await shrink(input.files[0])}); } catch (error) { GDHomeShell.toast(error.message); } };
      input.click();
    }
    if (event.target.closest('[data-cover-move]')) {
      cover.classList.add('is-moving');
      GDHomeShell.toast('Kéo ảnh lên / xuống, thả chuột để lưu');
    }
  };
  // Tùy chỉnh (chỉ quản trị): nửa trái của khối tài khoản [Tùy chỉnh | tên + ảnh đại diện] – Phân quyền, Sắp xếp trang chủ
  const custom = document.createElement('details');
  custom.className = 'hdr-dropdown home-custom';
  custom.innerHTML = '<summary class="home-custom-btn" title="Phân quyền, sắp xếp trang chủ">⚙ Tùy chỉnh</summary><div class="hdr-dropdown-menu home-custom-menu">' +
    '<button type="button" class="hdr-menu-item" data-act="access" title="Mail nào được đăng nhập, mỗi người dùng mục nào">🔐 Phân quyền</button>' +
    '<button type="button" class="hdr-menu-item" data-act="arrange" title="Kéo thả các ô công cụ trên trang chủ">⠿ Sắp xếp trang chủ</button></div>';
  custom.onclick = event => {
    const act = event.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    custom.removeAttribute('open');
    if (act === 'access') window.GDHomeAccess?.open();
    if (act === 'arrange') startArrange();
  };
  // Khối tài khoản do shell vẽ (có thể vẽ lại): gắn Tùy chỉnh ngay trước ô tên + ảnh, gộp thành 1 khối dài
  function mountCustom() {
    const account = document.querySelector('.shell-account'), chip = account?.querySelector('.shell-account-dropdown');
    if (!chip) return;
    if (chip.previousElementSibling !== custom) chip.before(custom);
    account.classList.add('has-custom');
  }
  GDHomeShell.api('/api/access').then(data => {
    if (!data.isAdmin) return;
    mountCustom();
    new MutationObserver(mountCustom).observe(document.querySelector('.header-right'), {childList: true, subtree: true});
  }).catch(() => {});

  // Sắp xếp trang chủ: kéo thả ô công cụ, Lưu cho mọi tài khoản (thứ tự lưu trên server cùng ảnh bìa)
  function startArrange() {
    if (bar) return;
    before = currentOrder();
    tools.classList.add('is-arranging');
    tools.querySelectorAll('.home-tile').forEach(tile => { tile.draggable = true; });
    bar = document.createElement('div');
    bar.className = 'home-arrange-bar';
    bar.innerHTML = '<span>Kéo thả ô để đổi chỗ; thả vào dải ＋ để tạo hàng / nhóm mới, bấm tên nhóm để đặt tên</span><button type="button" class="btn btn-outline" data-arr="group">+ Nhóm mới</button>' +
      '<button type="button" class="btn btn-outline" data-arr="reset">Mặc định</button>' +
      '<button type="button" class="btn btn-outline" data-arr="cancel">Huỷ</button><button type="button" class="btn btn-primary" data-arr="save">Lưu</button>';
    tools.before(bar);
    arrange(currentOrder());   // vẽ lại: tên nhóm sửa được, có dải thả tạo hàng mới
    bar.onclick = async event => {
      const act = event.target.closest('[data-arr]')?.dataset.arr;
      if (act === 'group') { arrange([...currentOrder(), GROUP + 'Nhóm mới']); [...tools.querySelectorAll('.home-group-name')].at(-1)?.select(); }
      if (act === 'reset') arrange(defaultOrder);
      if (act === 'cancel') { arrange(before); stopArrange(); }
      if (act === 'save') { await save({order: currentOrder()}); stopArrange(); }
    };
  }
  function stopArrange() {
    tools.classList.remove('is-arranging');
    tools.querySelectorAll('.home-tile').forEach(tile => { tile.draggable = false; });
    bar?.remove(); bar = null;
    arrange(currentOrder());   // vẽ lại: nhóm tên trống thành chỉ xuống hàng, ô tên chỉ đọc
  }
  tools.addEventListener('click', event => {
    const del = event.target.closest('.home-group-del');
    if (bar && del) { del.parentElement.remove(); arrange(currentOrder()); }
  });
  tools.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('.home-group-name')) event.target.blur(); });
  tools.addEventListener('click', event => { if (bar && event.target.closest('.home-tile')) event.preventDefault(); });
  tools.addEventListener('dragstart', event => {
    dragged = event.target.closest?.('.home-tile');
    if (!dragged) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged.getAttribute('href'));
    dragged.classList.add('is-dragging');
  });
  // Thả vào dải "＋" sau nhóm k: ô thành hàng mới (nhóm tên trống, đặt tên được) ngay dưới nhóm đó
  const groupEnd = (order, k) => { const i = order.findIndex((key, j) => key.startsWith(GROUP) && order.slice(0, j).filter(x => x.startsWith(GROUP)).length === k); return i < 0 ? order.length : i; };
  tools.addEventListener('drop', event => {
    const strip = event.target.closest?.('.home-new-row');
    if (!dragged || !strip) return;
    event.preventDefault();
    const href = dragged.getAttribute('href'), order = currentOrder();
    order.splice(order.indexOf(href), 1);
    order.splice(groupEnd(order, +strip.dataset.after), 0, GROUP, href);
    arrange(order);
    tools.querySelector('.home-tile[href="' + CSS.escape(href) + '"]')?.closest('.home-row')?.previousElementSibling?.querySelector('.home-group-name')?.focus();
  });
  tools.addEventListener('dragover', event => {
    if (!dragged) return;
    event.preventDefault();
    if (event.target.closest?.('.home-new-row')) return;
    const target = event.target.closest?.('.home-tile');
    if (target === dragged) return;
    const href = dragged.getAttribute('href'), order = currentOrder();
    order.splice(order.indexOf(href), 1);
    let to;
    if (target) {
      const box = target.getBoundingClientRect();
      to = order.indexOf(target.getAttribute('href')) + (event.clientX > box.left + box.width / 2 ? 1 : 0);
    } else {
      // thả vào chỗ trống của 1 nhóm (hàng / tiêu đề): xuống cuối nhóm đó = trước tiêu đề nhóm kế tiếp
      let next = event.target.closest?.('.home-row, .home-group-title');
      if (!next) return;
      do next = next.nextElementSibling; while (next && !next.matches('.home-group-title'));
      const k = [...tools.querySelectorAll('.home-group-title')].indexOf(next);
      to = groupEnd(order, k);
    }
    order.splice(to, 0, href);
    if (order.join() !== currentOrder().join()) arrange(order);
  });
  tools.addEventListener('dragend', () => { dragged?.classList.remove('is-dragging'); dragged = null; });

  // Căn ảnh: kéo dọc trên ảnh bìa
  cover.addEventListener('pointerdown', event => {
    if (!cover.classList.contains('is-moving') || event.target.closest('button')) return;
    const startY = event.clientY, start = state.position;
    cover.setPointerCapture(event.pointerId);
    const move = e => { state.position = Math.min(100, Math.max(0, start - (e.clientY - startY) / 3)); paintCover(); };
    cover.addEventListener('pointermove', move);
    cover.addEventListener('pointerup', () => {
      cover.removeEventListener('pointermove', move);
      cover.classList.remove('is-moving');
      save({position: Math.round(state.position)});
    }, {once: true});
  });

  // Đăng nhập Gmail từ trang chủ (nút Đăng nhập ở tài khoản gọi window.signIn)
  window.signIn = async () => {
    const config = await fetch('/api/config').then(r => r.json());
    if (config.authMode !== 'google') return;
    const box = $('#login');
    box.className = 'login-overlay active';
    box.innerHTML = GDHomeShell.loginCard('GD HOME Tools');
    box.querySelector('.login-guest-btn').onclick = () => { localStorage.setItem('gdhome_guest', '1'); box.className = ''; box.replaceChildren(); };
    const message = box.querySelector('.login-msg');
    await GDHomeShell.googleSignIn({clientId: config.googleClientId, container: box.querySelector('.google-signin-btn'), onCredential: async ({credential}) => {
      try {
        message.textContent = 'Đang đăng nhập…';
        const {token, user} = await GDHomeShell.api('/api/auth/google', {method: 'POST', body: {credential}});
        localStorage.setItem('gdhome_session', JSON.stringify({token, user}));
        localStorage.removeItem('gdhome_guest');
        location.reload();
      } catch (error) { message.textContent = error.message; }
    }}).catch(error => { message.textContent = error.message; });
  };
  let session; try { session = JSON.parse(localStorage.getItem('gdhome_session')); } catch {}
  if (!session?.token && localStorage.getItem('gdhome_guest') !== '1') window.signIn().catch(() => {});
})();
