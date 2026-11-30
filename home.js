// Trang chủ GD HOME Tools: ảnh bìa (admin đổi), 2 hàng công cụ theo GDHomeShell.TOOL_ROWS, nền tự chọn (lưu trên máy)
(() => {
  const $ = s => document.querySelector(s), esc = GDHomeShell.escape;
  // Công cụ: 2 hàng, cùng thứ tự với menu GD HOME Tools
  const tools = $('#home-tools');
  tools.innerHTML = GDHomeShell.TOOL_ROWS.map(row => '<div class="home-row">' + row.map(([href, label, glyph, note]) =>
    '<a class="home-tile" href="' + href + '"><span class="home-tile-icon">' + glyph + '</span><strong>' + esc(label) + '</strong><small>' + esc(note) + '</small></a>').join('') + '</div>').join('');
  const defaultOrder = GDHomeShell.TOOL_ROWS.flat().map(([href]) => href);
  // Xếp lại ô theo thứ tự admin đã kéo thả (giữ nguyên phần tử để không mất trạng thái ẩn theo Phân quyền), 4 ô mỗi hàng
  function arrange(order) {
    const tiles = [...tools.querySelectorAll('.home-tile')], rank = href => { const i = order.indexOf(href); return i < 0 ? 999 + defaultOrder.indexOf(href) : i; };
    tiles.sort((a, b) => rank(a.getAttribute('href')) - rank(b.getAttribute('href')));
    const rows = [];
    for (let i = 0; i < tiles.length; i += 4) { const row = document.createElement('div'); row.className = 'home-row'; row.append(...tiles.slice(i, i + 4)); rows.push(row); }
    tools.replaceChildren(...rows);
  }
  const currentOrder = () => [...tools.querySelectorAll('.home-tile')].map(a => a.getAttribute('href'));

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
  let dragged = null, before = null, bar = null;
  function startArrange() {
    if (bar) return;
    before = currentOrder();
    tools.classList.add('is-arranging');
    tools.querySelectorAll('.home-tile').forEach(tile => { tile.draggable = true; });
    bar = document.createElement('div');
    bar.className = 'home-arrange-bar';
    bar.innerHTML = '<span>Kéo thả các ô để đổi thứ tự trang chủ</span><button type="button" class="btn btn-outline" data-arr="reset">Mặc định</button>' +
      '<button type="button" class="btn btn-outline" data-arr="cancel">Huỷ</button><button type="button" class="btn btn-primary" data-arr="save">Lưu</button>';
    tools.before(bar);
    bar.onclick = async event => {
      const act = event.target.closest('[data-arr]')?.dataset.arr;
      if (act === 'reset') arrange(defaultOrder);
      if (act === 'cancel') { arrange(before); stopArrange(); }
      if (act === 'save') { await save({order: currentOrder()}); stopArrange(); }
    };
  }
  function stopArrange() {
    tools.classList.remove('is-arranging');
    tools.querySelectorAll('.home-tile').forEach(tile => { tile.draggable = false; });
    bar?.remove(); bar = null;
  }
  tools.addEventListener('click', event => { if (bar && event.target.closest('.home-tile')) event.preventDefault(); });
  tools.addEventListener('dragstart', event => {
    dragged = event.target.closest?.('.home-tile');
    if (!dragged) return;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', dragged.getAttribute('href'));
    dragged.classList.add('is-dragging');
  });
  tools.addEventListener('dragover', event => {
    const target = event.target.closest?.('.home-tile');
    if (!dragged || !target || target === dragged) return event.preventDefault();
    event.preventDefault();
    const order = currentOrder(), from = order.indexOf(dragged.getAttribute('href'));
    order.splice(from, 1);
    const box = target.getBoundingClientRect(), to = order.indexOf(target.getAttribute('href')) + (event.clientX > box.left + box.width / 2 ? 1 : 0);
    order.splice(to, 0, dragged.getAttribute('href'));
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
