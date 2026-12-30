/* Shared browser UI for GD HOME Tools. Load before the page script. */
window.GDHomeShell = (() => {
  const toastTimers = new WeakMap();
  let googleLoader;

  async function googleSignIn({clientId,container,onCredential,autoSelect = false}) {
    if (!window.google?.accounts?.id) {
      googleLoader ||= new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.onload = resolve;
        script.onerror = () => { googleLoader = null; script.remove(); reject(new Error('Không tải được đăng nhập Google.')); };
        document.head.append(script);
      });
      await googleLoader;
    }
    if (!container.isConnected) return;
    const google = window.google.accounts.id;
    google.initialize({client_id:clientId,callback:onCredential,auto_select:autoSelect,cancel_on_tap_outside:false});
    container.replaceChildren();
    google.renderButton(container,{theme:'outline',size:'large',text:'signin_with',shape:'pill',locale:'vi',width:280});
    if (autoSelect) google.prompt();
  }

  function loginCard(title) {
    return '<div class="login-card"><img src="gdhome-logo.png" class="login-logo" alt="GD HOME"><h2>' + escape(title) +
      '</h2><p>Đăng nhập bằng Gmail để xem và lưu dự án của bạn trên mọi máy.</p>' +
      '<div class="google-signin-btn"></div><div class="login-guest-divider"><span>hoặc</span></div>' +
      '<button type="button" class="btn btn-outline login-guest-btn">👤 Dùng thử – chế độ khách (không cần đăng nhập)</button>' +
      '<div class="login-msg" role="status"></div></div>';
  }
  // Ô chọn dự án ở các trang: chỉ dự án đang Thi công / Thiết kế (và giai đoạn chờ tự đặt), Thi công lên đầu.
  // Dự án đã xong (Hoàn thành, Tạm dừng, TC/TK xong chưa QT) ẩn, trừ dự án đang mở (keep).
  const stageKey = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
  const DONE_STAGES = ['hoanthanh', 'tamdung', 'tcxongchuaqt', 'tkxongchuaqt'];
  const stage = p => stageKey(p.profile?.stage || (p.profile?.constructionSignedAt ? 'Thi công' : 'Thiết kế'));
  const isBuilding = p => stage(p) === 'thicong';
  function activeProjects(list, keep = []) {
    const rank = p => ({thicong: 0, thietke: 1}[stage(p)] ?? 2);
    return (list || []).filter(p => !DONE_STAGES.includes(stage(p)) || keep.includes(p.id)).sort((a, b) => rank(a) - rank(b));
  }
  // Dự án đang chọn, dùng chung mọi trang (nhớ trên máy này): project() đọc – link ?project= được ưu tiên, nhận cả tên cũ id / p / du-an;
  // project(id) ghi khi người dùng đổi dự án. Trang gọi tự kiểm tra dự án còn trong danh sách của mình không.
  function project(id) {
    try {
      if (id) return localStorage.setItem('gdhome_project',id);
      const query = new URLSearchParams(location.search);
      return ['project','id','p','du-an'].map(key => query.get(key)).find(Boolean) || localStorage.getItem('gdhome_project') || '';
    } catch { return ''; }
  }
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const icon = (name,fallback = '') => '<i data-lucide="' + escape(name) + '" aria-hidden="true">' + escape(fallback) + '</i>';
  const icons = () => window.lucide?.createIcons();
  // Phần vẽ bằng JS có <i data-lucide> thì tự đổi thành icon, trang không phải gọi icons() sau mỗi lần vẽ
  let iconFrame = 0;
  const iconWatch = new MutationObserver(() => { iconFrame ||= requestAnimationFrame(() => { iconFrame = 0; if (document.querySelector('i[data-lucide]')) icons(); }); });
  if (document.documentElement) iconWatch.observe(document.documentElement,{childList:true,subtree:true});
  const MENU_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  // Giao diện: tone màu (7 tone dịu mắt) + thanh trượt Sáng ↔ Tối, dùng chung mọi trang (nhớ trên trình duyệt, đồng bộ giữa các tab)
  // Độ sáng 100 = bản gốc; 50–99 = nền dịu xuống, chữ vẫn tối; dưới 50 = giao diện tối (nền xám than ánh màu tone, chữ sáng).
  // Không đảo màu: đọc mọi quy tắc CSS của trang rồi sinh bản đã chỉnh (#gd-dark-sheet); màu nhấn nền và ảnh giữ nguyên.
  const THEME_KEY = 'gdhome_theme', TONE_KEY = 'gdhome_tone', LIGHT_KEY = 'gdhome_light';
  const hexRgb = h => { h = h.slice(1); if (h.length < 6) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1); };
  function darkColor(css, role, level = 0, base = false) {
    const rgba = css[0] === '#' ? hexRgb(css) : css === 'white' ? [255, 255, 255, 1] : css === 'black' ? [0, 0, 0, 1] : css.match(/[\d.]+%?/g).map((v, i) => i === 3 && v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v));
    const [r, g, b] = rgba.map((v, i) => i < 3 ? v / 255 : v), a = rgba[3] ?? 1;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    let s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    let L = l;
    if (level >= 50) {   // dịu: nền / viền sáng tối đi tối đa 16%, chữ giữ nguyên
      const k = (100 - level) / 50;
      if ((role === 'bg' || role === 'line') && l > 0.62) L = l * (1 - 0.16 * k); else return css;
    } else {             // tối: kéo càng về 0 nền càng sâu
      const t = level / 50;
      // nền trang, thanh bên (base) sâu nhất; thẻ, ô nhập, bảng nổi lên 1 bậc, xám than như mục KTD; màu nhạt chỉ còn ánh nhẹ
      if (role === 'bg' && l > 0.62) { L = (base ? 0.08 + 0.09 * t : 0.158 + 0.06 * t) + (1 - l) * 0.45; if (base) s *= 0.55; else if (d < 0.03) { h = 230; s = 0.06; } else s = Math.min(s * 0.55, d * 2.2); }
      else if (role === 'line' && l > 0.62) { L = 0.24 + 0.06 * t + (1 - l) * 0.35; s = d < 0.12 ? 0.05 : s * 0.5; if (d < 0.12) h = 230; }
      else if (role === 'text' && l < 0.62) { L = 0.94 - l * 0.42; s *= 0.8; }
      else return css;
    }
    const out = 'hsl(' + h.toFixed(0) + ' ' + (s * 100).toFixed(0) + '% ' + (L * 100).toFixed(1) + '%';
    return out + (a < 1 ? ' / ' + +a.toFixed(3) + ')' : ')');
  }
  const COLOR_RE = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b/gi;
  // Biến màu của từng trang (--hub-text, --tk-bg…) cũng xét theo tên, để chữ/nền dùng var() không bị tối trên tối
  const ROLE = prop => /^(background|--[\w-]*(bg|background|surface|ios-glass|-fill))/.test(prop) ? 'bg'
    : /^(color|fill|stroke|caret-color|-webkit-text-fill-color|--[\w-]*(ink|-text|-fg|muted)[\w-]*)$/.test(prop) ? 'text' : /(border|outline|column-rule|box-shadow|^--[\w-]*(line|border))/.test(prop) ? 'line' : '';
  // Chế độ đêm, màu ghi bằng biến chung: màu nhấn làm chữ / viền / nút thì dùng bản sáng của tone; biến chữ dùng làm nền (nút nâu, hàng đậm)
  // và biến nền dùng làm chữ (chữ trắng trên hàng đậm) giữ màu ban ngày. Biến có bản đêm ghi sẵn ở shell.css (html[data-theme=dark]) thì không tính lại
  const DAY = {ink: '#1e293b', 'ink-strong': '#0f172a', 'text-2': '#334155', muted: '#475569', 'muted-2': '#56637a', faint: '#94a3b8', 'warm-text': '#5a4e41', 'warm-muted': '#6b6155', 'bg-soft': '#f8fafc', 'bg-muted': '#f1f5f9', 'warm-soft': '#ece7df', 'section-border': '#e2e8f0', line: '#cbd5e1', danger: '#d93025', 'danger-hover': '#b31412', success: '#188038', 'success-hover': '#137333'};
  const VAR_RE = /var\((--[\w-]+)(?:,[^()]*(?:\([^()]*\))?[^()]*)?\)/g, BASE = /^--gd-(page-bg|sidebar-background|overlay-bg|dialog-bg|ios-glass)$/;
  const accents = new Set(['--gd-primary', '--gd-primary-hover']), night = new Set();
  function darkVars(value, role) {
    return value.replace(VAR_RE, (all, name) => {
      if (accents.has(name)) return /hover/.test(name) && role === 'bg' ? 'color-mix(in srgb,var(--gd-tone-accent) 86%,#fff)' : 'var(--gd-tone-accent)';
      const key = name.slice(5), day = name.startsWith('--gd-') && DAY[key]; if (!day) return all;
      return role === (/^(bg|warm-soft|section|line)/.test(key) ? 'text' : 'bg') ? day : all;
    });
  }
  // Chỉ đọc quy tắc 1 lần, mỗi lần kéo thanh trượt chỉ tính lại màu
  let colorRules = null;
  function collectRules(rules, out, media) {
    for (const rule of rules) {
      if (rule.cssRules && rule.media) { if (!/print/.test(rule.media.mediaText)) collectRules(rule.cssRules, out, rule.media.mediaText); continue; }
      if (rule.cssRules && !rule.selectorText) { collectRules(rule.cssRules, out, media); continue; }
      const own = /^html\[data-theme="dark"\]\s*(.*)$/.exec(rule.selectorText || ''); if (own) for (const prop of rule.style) if (prop.startsWith('--')) night.add(own[1] + prop);
      if (rule.style && /^(:root|body|\.[\w-]*body|\.[\w-]*page)$/.test(rule.selectorText)) for (const prop of rule.style) if (prop.startsWith('--') && /^\s*var\(--gd-primary(-hover)?\)\s*$/.test(rule.style.getPropertyValue(prop))) accents.add(prop);
      if (!rule.style || !rule.selectorText || /data-theme|gd-look|\.cs-|#cs-sheet|@page/.test(rule.selectorText)) continue;   // .cs-* là tờ giấy Bảng so sánh, giữ màu in
      const decls = [];
      // background / border viết gọn có var() thì trình duyệt không tách được từng phần: lấy cả cụm
      const props = new Set([...rule.style].map(p => rule.style.getPropertyValue(p) ? p : /^background/.test(p) ? 'background' : /^outline/.test(p) ? 'outline' : ['border', p.replace(/^(border-\w+)-.*/, '$1'), 'border-color'].find(q => rule.style.getPropertyValue(q)) || p));
      for (const prop of props) {
        const role = ROLE(prop), value = role && rule.style.getPropertyValue(prop);
        if (!value || !(COLOR_RE.test(value) || value.includes('var(--'))) continue;
        COLOR_RE.lastIndex = 0;
        decls.push([prop, role, value, rule.style.getPropertyPriority(prop) ? ' !important' : '']);
      }
      if (decls.length) out.push({media, decls, raw: rule.selectorText, sel: rule.selectorText.split(/,(?![^(]*\))/).map(x => { x = x.trim(); return /^(html|:root)\b/.test(x) ? x.replace(/^(html|:root)/, '$1:where(.gd-look)') : ':where(html.gd-look) ' + x; }).join(',')});
    }
  }
  function buildLookSheet(level) {
    if (!colorRules) { colorRules = []; for (const sheet of document.styleSheets) { try { collectRules(sheet.cssRules, colorRules); } catch { /* CSS khác tên miền (Google Fonts) */ } } }
    const css = [];
    for (const {media, decls, sel, raw} of colorRules) {
      let decl = '', onAccent = '';
      const dark = level < 50, tint = v => v.replace(COLOR_RE, c => darkColor(c.toLowerCase(), 'bg', level));
      // nền đậm giữ nguyên ban đêm (nút cam, nhãn màu) thì chữ trên nó cũng giữ nguyên
      const fill = dark && decls.some(([prop, role, value]) => role === 'bg' && !prop.startsWith('--') && /^(#|rgb\()/.test(value) && tint(value) === value);
      for (const [prop, role, value, imp] of decls) {
        if (dark && (night.has(prop) && /^(:root|html)/.test(raw) || night.has(raw + prop))) continue;
        const next = fill && role === 'text' ? value : value.replace(COLOR_RE, c => darkColor(c.toLowerCase(), role, level, BASE.test(prop))), done = dark && !(role === 'bg' && sel.includes('.sb-nav')) ? darkVars(next, role) : next;
        decl += prop + ':' + done + imp + ';';   // ghi cả màu không đổi để giữ đúng thứ tự đè của CSS gốc
        if (role === 'bg' && done !== next && done.includes('--gd-tone-accent') && !prop.startsWith('--')) onAccent = 'color:#1c1d20' + imp + ';';
      }
      decl += onAccent;   // nền là màu nhấn (đã sáng lên) thì chữ trên nút tối lại, đè cả màu chữ trắng cùng quy tắc
      if (decl) css.push(media ? '@media ' + media + '{' + sel + '{' + decl + '}}' : sel + '{' + decl + '}');
    }
    let el = document.getElementById('gd-dark-sheet');
    if (!el) { el = Object.assign(document.createElement('style'), {id: 'gd-dark-sheet'}); document.head.append(el); }
    el.textContent = css.join('\n');
  }
  const TONES = ['sand','mist','sage','dusk','peach','teal','stone'];
  const TONE_INFO = {sand:['Cát','#efe9df'],mist:['Sương','#e6ecf3'],sage:['Lá','#e3ece3'],dusk:['Hoàng hôn','#ece3f0'],peach:['Đào','#f3e6de'],teal:['Ngọc','#ddecea'],stone:['Ghi','#e6e6e2']};
  let look = {tone: 'sand', light: 100}, lookFrame = 0;
  function applyLook(next = look) {
    // tone cũ "Đêm" / "Giảm sáng" = tone Cát + thanh trượt
    const legacy = {night: 0, dim: 72}[next.tone];
    look = {tone: TONES.includes(next.tone) ? next.tone : 'sand', light: Math.max(0, Math.min(100, Math.round(legacy ?? (Number.isFinite(+next.light) ? +next.light : 100))))};
    const root = document.documentElement;
    if (root.dataset.look === 'day') look.light = 100;   // trang có màu riêng (web nội thất): không theo chế độ tối
    root.dataset.tone = look.tone;
    root.dataset.theme = look.light < 50 ? 'dark' : 'light';
    root.classList.toggle('gd-look', look.light < 100);
    cancelAnimationFrame(lookFrame);
    if (look.light < 100) lookFrame = requestAnimationFrame(() => buildLookSheet(look.light));
    document.querySelectorAll('.shell-tone-dot').forEach(dot => { dot.style.background = TONE_INFO[look.tone][1]; dot.style.filter = 'brightness(' + (0.35 + look.light * 0.0065) + ')'; });
    document.querySelectorAll('[data-tone-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tonePick === look.tone));
    document.querySelectorAll('[data-light-range]').forEach(r => { if (+r.value !== look.light) r.value = look.light; });
    return look.tone;
  }
  const saveLook = () => { try { localStorage.setItem(TONE_KEY, look.tone); localStorage.setItem(LIGHT_KEY, look.light); localStorage.setItem(THEME_KEY, look.light < 50 ? 'dark' : 'light'); } catch {} };
  const readLook = () => { try { const tone = localStorage.getItem(TONE_KEY) || localStorage.getItem('gdhome-home-bg'), light = localStorage.getItem(LIGHT_KEY); return {tone, light: light ?? (localStorage.getItem(THEME_KEY) === 'dark' ? 0 : 100)}; } catch { return {}; } };
  function setTone(tone) { applyLook({tone, light: tone === 'night' || tone === 'dim' ? undefined : look.light}); saveLook(); return look.tone; }
  function setLight(light) { applyLook({tone: look.tone, light}); saveLook(); return look.light; }
  const getTone = () => applyLook(readLook());
  const applyTheme = theme => setLight(theme === 'dark' ? 0 : 100);   // giữ cho mã cũ gọi bật/tắt tối
  getTone();
  // In / lưu PDF luôn theo màu ban ngày, in xong trả lại chế độ đang xem
  if (typeof addEventListener === 'function') {
    addEventListener('beforeprint', () => { document.documentElement.classList.remove('gd-look'); document.documentElement.dataset.theme = 'light'; });
    addEventListener('afterprint', () => applyLook());
  }
  const toneMenu = () => '<details class="hdr-dropdown shell-tone" data-popup><summary class="icon-btn shell-tone-btn" title="Tone màu toàn web" aria-label="Tone màu toàn web"><span class="shell-tone-dot"></span></summary>' +
    '<div class="hdr-dropdown-menu shell-tone-menu"><div class="shell-tone-title">Tone màu (mọi trang)</div><div class="shell-tone-grid">' +
    TONES.map(t => '<button type="button" class="shell-tone-pick" data-tone-pick="' + t + '" title="' + TONE_INFO[t][0] + '"><span class="shell-tone-swatch" style="background:' + TONE_INFO[t][1] + '"></span><span>' + TONE_INFO[t][0] + '</span></button>').join('') +
    '</div><label class="shell-light"><span>Sáng</span><input type="range" min="0" max="100" step="1" data-light-range aria-label="Độ sáng giao diện"><span>Tối</span></label>' +
    '<button type="button" class="shell-light-reset" data-light-reset>Về mặc định</button></div></details>';
  document.addEventListener('click',event => {
    const pick = event.target.closest?.('[data-tone-pick]');
    if (pick) return setTone(pick.dataset.tonePick);
    if (event.target.closest?.('[data-light-reset]')) { applyLook({tone: 'sand', light: 100}); saveLook(); }
  });
  // Thanh trượt: trái = sáng, phải = tối (ô range đảo chiều bằng CSS direction: rtl)
  document.addEventListener('input',event => { if (event.target.matches?.('[data-light-range]')) setLight(+event.target.value); });
  // Icon nét đơn sắc (cùng kiểu Lucide) cho các công cụ
  const SVG = paths => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  const TOOL_ICON = {
    board: SVG('<rect x="3" y="3" width="18" height="18" rx="2.5"/><rect x="6.5" y="6.5" width="5.5" height="5.5" rx="1"/><circle cx="16.5" cy="16.5" r="2"/><path d="M12 9.5h2.5a2 2 0 0 1 2 2v3"/>'),
    plan: SVG('<path d="M3 3h18v18H3z"/><path d="M3 12h7v9M14 3v8h7"/>'),
    chart: SVG('<path d="M3 3v18h18"/><path d="M8 17v-6"/><path d="M13 17V7"/><path d="M18 17v-3"/>'),
    chat: SVG('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/>'),
    calendar: SVG('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h2M14 14h2M8 18h2"/>'),
    tag: SVG('<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    folder: SVG('<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>'),
    clipboard: SVG('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 12h6M9 16h4"/>'),
    sofa: SVG('<path d="M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4"/><path d="M3 11a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v7H3z"/><path d="M6 18v2M18 18v2"/>'),
    compare: SVG('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M6.5 8h3M14.5 8h3M6.5 12h3M14.5 12h3M6.5 16h3M14.5 16h3"/>'),
    layers: SVG('<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/>'),
    home: SVG('<path d="M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>'),
    users: SVG('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
    heart: SVG('<path d="M12 20.5l-8.4-8.3a5.3 5.3 0 0 1 7.5-7.5l.9.9.9-.9a5.3 5.3 0 0 1 7.5 7.5z"/>'),
    wrench: SVG('<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>'),
    gear: SVG('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9L7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>')
  };  window.addEventListener('storage', event => { if ([THEME_KEY, TONE_KEY, LIGHT_KEY].includes(event.key)) getTone(); });

  function menu(element) {
    if (!element) return;
    element.onkeydown = event => {
      if (event.key === 'Escape' && element.open) { element.open = false; element.querySelector('summary').focus(); event.stopPropagation(); }
    };
    const here = location.pathname.replace(/\.html$/,'').replace(/^\/index$/,'/');
    const link = ([href,label,glyph]) => '<a href="' + href + '"' + (here === href ? ' aria-current="page"' : '') + '><span class="gd-menu-glyph">' + glyph + '</span>' + label + '</a>';
    element.innerHTML = '<summary>GD HOME Tools</summary><nav aria-label="GD HOME Tools">' +
      '<div class="gd-menu-groups">' + TOOL_GROUPS.map(group => '<div class="gd-menu-group"><b>' + group.name + '</b>' + group.items.map(link).join('') + '</div>').join('') + '</div>' +
      '<div class="gd-menu-row">' + link(['/tools','Trang chủ',TOOL_ICON.home]) +
      (element.dataset.shellMenu === 'public' ? '' : '<button type="button" data-open-connections><span class="gd-menu-glyph">' + TOOL_ICON.gear + '</span>Kết nối</button>') + '</div></nav>';
  }
  // Nhóm công cụ dùng chung cho trang chủ và menu GD HOME Tools
  const PG = window.GDHomePages;   // sổ trang pages.js (server tự nạp trước shell.js)
  const TOOL_GROUPS = PG ? PG.groups().map(g => ({name: g.name, items: g.pages.map(p => [p.path, p.label, TOOL_ICON[p.icon] || '', p.note, p.home !== false])})) : [];

  function dropdown(command,label,glyph,body,variant = 'outline') {
    return '<details class="hdr-dropdown"><summary class="btn btn-' + escape(variant) + '" data-header-command="' +
      escape(command) + '">' + icon(glyph) + '<span class="btn-label">' + escape(label) +
      '</span><span class="hdr-caret">▾</span></summary><div class="hdr-dropdown-menu">' + body + '</div></details>';
  }

  function closeMenus() {
    const open = [...document.querySelectorAll('.hdr-dropdown.open, .hdr-dropdown[open], .gd-tools-menu[open]')]
      .filter(element => element.getClientRects().length);
    const top = open.findLast(element => element.contains(document.activeElement)) || open.at(-1);
    if (!top) return false;
    top.classList.remove('open');
    top.removeAttribute('open');
    top.querySelector('summary, .hdr-dropdown-toggle')?.focus({preventScroll:true});
    return true;
  }

  function toast(message,element) {
    if (!element) {
      element = document.querySelector('[data-shell-toast]') || document.createElement('div');
      element.dataset.shellToast = '';
    }
    element.classList.add('toast-notification');
    element.setAttribute('role','status');
    const layer = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    layer.append(element);
    element.textContent = message;
    element.classList.add('show');
    clearTimeout(toastTimers.get(element));
    toastTimers.set(element,setTimeout(() => element.classList.remove('show'),3200));
  }

  const statuses = {
    saved:['✓ Đã lưu','saved','Dữ liệu đã được lưu lên server'],
    connecting:['Đang kết nối máy chủ…','offline','Hiển thị bản lưu gần nhất trên máy. Bấm để thử kết nối lại.'],
    pending:['● Chưa lưu…','pending','Đang chờ gửi thay đổi lên server'],
    saving:['⟳ Đang lưu…','saving','Đang gửi thay đổi lên server'],
    error:['⚠ Lỗi lưu server','error','Không gửi được lên server. Bấm để thử lại ngay.'],
    offline:['💾 Chỉ lưu trên máy này','offline','Dữ liệu chỉ lưu trong trình duyệt này'],
    guest:['💾 Chế độ khách – chỉ lưu trên máy này','offline','Dữ liệu khách chỉ lưu trong trình duyệt này'],
    conflict:['⚠ Xung đột dữ liệu','error','Dữ liệu trên server đã bị sửa từ máy khác']
  };

  function saveStatus(element,state,detail,shortLabel) {
    if (!element) return;
    const [label,style,title] = statuses[state] || statuses.saved;
    element.textContent = shortLabel || label;
    element.classList.add('save-status');
    for (const name of ['saved','pending','saving','error','offline']) element.classList.toggle('is-' + name,name === style);
    element.title = detail || title;
    element.dataset.saveState = state;
  }

  // Nút Hoàn tác / Làm lại + phím tắt cho 1 trang. step(entry, back) làm ngược (back) hoặc làm lại 1 bước, trả false / lỗi thì bỏ bước đó.
  // Chỉ nhớ trong lúc mở trang, tối đa 100 bước.
  function undoBar(toolbar,step) {
    const undo = [], redo = [];
    let busy = false;
    const button = (label,name,key) => '<button type="button" class="btn btn-outline hdr-icon-sq" title="' + label + ' (' + key + ')" aria-label="' + label + '" disabled>' + icon(name) + '</button>';
    toolbar.insertAdjacentHTML('afterbegin','<div class="hdr-undo-group" role="group" aria-label="Hoàn tác, làm lại">' + button('Hoàn tác','undo-2','Ctrl+Z') + button('Làm lại','redo-2','Ctrl+Y') + '</div>');
    const [undoBtn,redoBtn] = toolbar.firstElementChild.children;
    const paint = () => { undoBtn.disabled = busy || !undo.length; redoBtn.disabled = busy || !redo.length; };
    async function move(from,to,back) {
      if (busy || !from.length) return;
      const entry = from.pop();
      busy = true; paint();
      try { if (await step(entry,back) !== false) { to.push(entry); toast(back ? 'Đã hoàn tác.' : 'Đã làm lại.'); } }
      catch (error) { toast((back ? 'Chưa hoàn tác được: ' : 'Chưa làm lại được: ') + error.message); }
      busy = false; paint();
    }
    undoBtn.onclick = () => move(undo,redo,true);
    redoBtn.onclick = () => move(redo,undo,false);
    addEventListener('keydown',event => {
      const box = event.target;
      if (!(event.ctrlKey || event.metaKey) || event.altKey || !['KeyZ','KeyY'].includes(event.code) || document.querySelector('dialog[open]')) return;
      // ô chữ đang gõ dở thì để trình duyệt tự hoàn tác chữ; ô chưa sửa gì thì hoàn tác thao tác của trang
      if (box.matches?.('input:not([type=checkbox],[type=radio]),textarea') && box.value !== box.defaultValue) return;
      event.preventDefault();
      if (event.code === 'KeyY' || event.shiftKey) redoBtn.click(); else undoBtn.click();
    });
    return {
      push(entry) { undo.push(entry); if (undo.length > 100) undo.shift(); redo.length = 0; paint(); },
      clear() { undo.length = redo.length = 0; paint(); }
    };
  }

  function dialog(element,markup) {
    element.classList.add('shell-dialog');
    element.innerHTML = '<form method="dialog"><button class="close-dialog" aria-label="Đóng">×</button></form>' + markup;
    element.showModal();
    return element;
  }

  // Hộp xác nhận / thông báo / nhập chữ theo giao diện web (thay confirm/alert/prompt của Chrome)
  // ask({title,message,groups:[{title,items:[...]}],okText,cancelText,danger,input:{value,type,placeholder}})
  // -> Promise: true/false (xác nhận), chuỗi/null (nhập chữ)
  function ask(options) {
    const opts = typeof options === 'string' ? {message:options} : (options || {});
    return new Promise(resolve => {
      const element = document.createElement('dialog');
      element.className = 'shell-dialog gd-ask' + (opts.danger ? ' is-danger' : '');
      element.setAttribute('aria-label',opts.title || 'Thông báo');
      const groups = (opts.groups || []).filter(group => group && group.items && group.items.length);
      const total = groups.reduce((sum,group) => sum + group.items.length,0);
      element.innerHTML =
        (opts.title ? '<h2>' + escape(opts.title) + '</h2>' : '') +
        (opts.message ? '<p class="gd-ask-message">' + escape(opts.message) + '</p>' : '') +
        (groups.length ? '<div class="gd-ask-list">' + groups.map(group =>
          (group.title ? '<div class="gd-ask-group">' + escape(group.title) + (groups.length > 1 || total > group.items.length ? ' <span>(' + group.items.length + ')</span>' : '') + '</div>' : '') +
          '<ul>' + group.items.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul>').join('') + '</div>' : '') +
        (opts.input ? '<input class="gd-ask-input" type="' + (opts.input.type === 'password' ? 'password' : 'text') + '" placeholder="' + escape(opts.input.placeholder || '') + '">' : '') +
        '<div class="gd-ask-actions">' +
        (opts.alert ? '' : '<button type="button" class="gd-ask-btn" data-ask="cancel">' + escape(opts.cancelText || 'Huỷ') + '</button>') +
        '<button type="button" class="gd-ask-btn is-primary" data-ask="ok">' + escape(opts.okText || (opts.alert ? 'Đã hiểu' : 'Đồng ý')) + '</button></div>';
      document.body.append(element);
      const input = element.querySelector('.gd-ask-input');
      if (input) input.value = opts.input.value == null ? '' : String(opts.input.value);
      let result = opts.input ? null : false;
      const done = value => { result = value; element.close(); };
      element.querySelector('[data-ask="ok"]').onclick = () => done(opts.input ? input.value : true);
      const cancel = element.querySelector('[data-ask="cancel"]');
      if (cancel) cancel.onclick = () => done(opts.input ? null : false);
      if (input) input.addEventListener('keydown',event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); done(input.value); } });
      element.addEventListener('close',() => { element.remove(); resolve(opts.alert ? undefined : result); },{once:true});
      element.showModal();
      (input || element.querySelector(opts.danger && cancel ? '[data-ask="cancel"]' : '[data-ask="ok"]')).focus();
      if (input) input.select();
    });
  }
  // Câu hỏi dạng chữ: tự nhận câu xoá / thu hồi / huỷ -> nút đỏ ghi đúng việc
  const confirmBox = options => {
    if (typeof options !== 'string') return ask(options);
    const verb = /^(?:bạn (?:có )?chắc(?: chắn)? muốn )?(xoá|xóa|bỏ|thu hồi|huỷ|hủy|dừng)/i.exec(options.trim());
    const okText = verb ? verb[1].charAt(0).toUpperCase() + verb[1].slice(1).toLowerCase() : undefined;
    // "Huỷ phân tích?" -> tránh 2 nút cùng chữ "Huỷ"
    return ask({message:options,danger:!!verb,okText,cancelText:verb && /^h[uủ]ỷ|^hủy/i.test(verb[1]) ? 'Không' : undefined});
  };
  const alertBox = options => ask({...(typeof options === 'string' ? {message:options} : options),alert:true});
  const promptBox = (message,value = '',extra = {}) => ask({message,input:{value,...extra},okText:extra.okText || 'Lưu'});

  function aiNotice(id,{state,body,label,onAction,onClose}) {
    let panel = document.getElementById(id);
    if (!panel) {
      panel = document.createElement('aside');
      panel.id = id;
      panel.setAttribute('aria-live','polite');
      document.body.append(panel);
    }
    panel.className = 'ai-bg-panel is-' + state;
    panel.innerHTML = '<div class="ai-bg-icon" aria-hidden="true">' +
      (state === 'running' ? '<span class="ai-spinner"></span>' : state === 'done' ? '✅' : '⚠') +
      '</div><div class="ai-bg-body"><div>' + body + '</div></div><button type="button" class="ai-bg-close" aria-label="Ẩn">×</button>';
    panel.querySelector('.ai-bg-close').onclick = () => { panel.style.display = 'none'; onClose?.(); };
    if (label) {
      const button = document.createElement('button');
      button.className = 'btn btn-primary btn-sm';
      button.textContent = label;
      button.onclick = onAction;
      panel.querySelector('.ai-bg-body').append(button);
    }
    panel.style.display = 'flex';
    return panel;
  }

  function lightbox({title,count,render,crop,remove,onClose,onError,extraClass = '',initialIndex = 0,cropLabel = 'Cắt ảnh'}) {
    if (!count()) return;
    const element = document.createElement('dialog');
    element.className = 'shell-dialog shell-lightbox ' + extraClass;
    element.setAttribute('aria-label',title);
    element.innerHTML = '<h2>' + escape(title) + '</h2><button class="lightbox-close" aria-label="Đóng" autofocus>×</button>' +
      '<div class="lightbox-stage"><button data-lightbox="prev" aria-label="Ảnh trước">←</button>' +
      '<figure></figure><button data-lightbox="next" aria-label="Ảnh tiếp theo">→</button></div>' +
      '<div class="lightbox-actions"><output aria-live="polite"></output>' +
      (crop ? '<button data-lightbox="crop">' + escape(cropLabel) + '</button>' : '') +
      (remove ? '<button data-lightbox="remove">Xoá ảnh</button>' : '') + '</div>';
    const figure = element.querySelector('figure');
    let index = Math.min(count()-1,Math.max(0,initialIndex));
    function show() {
      render(index,figure);
      element.querySelector('output').value = (index+1) + ' / ' + count();
      element.querySelectorAll('[data-lightbox="prev"],[data-lightbox="next"]').forEach(button => {
        button.disabled = count() < 2;
      });
    }
    function move(step) {
      if (count() < 2) return;
      index = (index+step+count()) % count();
      show();
    }
    element.onkeydown = event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    };
    element.onclick = async event => {
      if (event.target === element || event.target.closest('.lightbox-close')) return element.close();
      const command = event.target.closest('[data-lightbox]')?.dataset.lightbox;
      if (command === 'prev' || command === 'next') move(command === 'prev' ? -1 : 1);
      if (command === 'crop') {
        try { await crop(index,element,show); } catch (error) { onError?.(error); }
      }
      if (command === 'remove' && await remove(index)) {
        if (!count()) return element.close();
        index = Math.min(index,count()-1);
        show();
      }
    };
    element.onclose = () => { element.remove(); onClose?.(); };
    show();
    document.body.append(element);
    element.showModal();
    return element;
  }

  // ---------------------------------------------------------------------------
  // B3: Theo dõi Background Job AI ở mọi trang và báo tiến trình qua aiNotice
  // ---------------------------------------------------------------------------
  let hubJobPollTimer = null;
  function getShellAuthHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    try {
      let token = localStorage.getItem('gdhome_token');
      if (!token) {
        const sess = JSON.parse(localStorage.getItem('gdhome_session'));
        token = sess?.token;
      }
      if (token) headers['Authorization'] = 'Bearer ' + token;
      const appKey = localStorage.getItem('gdhome_app_key');
      if (appKey) headers['x-app-key'] = appKey;
    } catch {}
    return headers;
  }

  // Gọi API chung cho mọi trang: gửi phiên đăng nhập / mật khẩu, đọc JSON, lỗi thì ném Error có status.
  // body là object -> gửi JSON; FormData / Blob / chuỗi gửi nguyên. Hết phiên (401) báo đăng nhập lại 1 lần.
  let expiredNotified = false;
  async function api(url,options = {}) {
    const {body} = options, headers = getShellAuthHeaders();
    const plain = body && typeof body === 'object' && !(body instanceof FormData) && !(body instanceof Blob) && !(body instanceof URLSearchParams);
    if (body && !plain && typeof body !== 'string') delete headers['Content-Type'];
    const response = await fetch(url,{...options,headers:{...headers,...options.headers},body:plain ? JSON.stringify(body) : body});
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && headers.Authorization && !expiredNotified) {
      expiredNotified = true;
      toast('Phiên đăng nhập đã hết hạn – bấm Đăng nhập để tiếp tục (dữ liệu đang làm vẫn giữ trên máy).');
    }
    if (!response.ok) throw Object.assign(new Error(data.message || 'Lỗi máy chủ (' + response.status + ').'),{status:response.status,data});
    return data;
  }

  // GĐ18B.4: nội dung thông báo tiến trình dùng chung (tên dự án, bước, trang đang đọc, %).
  const JOB_DONE_TEXT = {
    review:'AI đã hoàn thành soát bản vẽ & tự động tạo đề xuất!',
    schedule:'AI đã lập xong đề xuất tiến độ.',
    'review-timeline':'AI đã soát xong tiến độ.'
  };
  function hubJobBody(job) {
    const name = '<strong>' + escape(job.projectName || 'Dự án') + '</strong>: ';
    if (job.status === 'running') return name + escape(job.step || 'Đang xử lý...') + ' (' + (job.progress || 0) + '%)' +
      '<div class="ai-bg-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + (job.progress || 0) + '"><span style="width:' + (job.progress || 0) + '%"></span></div>';
    if (job.status === 'done') return name + escape(JOB_DONE_TEXT[job.kind] || JOB_DONE_TEXT.review) +
      (job.warnings?.length ? '<br><small>⚠ ' + job.warnings.length + ' phần chưa đọc được: ' + escape(job.warnings.map(w => w.name).slice(0,3).join(', ')) + '</small>' : '');
    return name + escape(job.error || 'Lỗi khi chạy AI.');
  }
  // Thử lại: lỗi khoá/thiếu khoá thì mở ⚙ Kết nối, còn lại chạy lại đúng tiến trình đó.
  function hubJobRetryAction(job,restart) {
    if (['no_key','bad_key'].includes(job.errorCode)) {
      return {label:'⚙ Mở Kết nối AI',onAction:() => window.GDHomeConnections ? GDHomeConnections.open('ai') : (location.href = '/tools')};
    }
    return {label:'Thử lại',onAction:async () => {
      if (restart) return restart();
      if (job.kind !== 'review' || !job.params) { location.href = job.kind === 'review' ? '/du-an' : '/'; return; }
      const res = await fetch('/api/project-hub/jobs/start',{method:'POST',headers:getShellAuthHeaders(),body:JSON.stringify(job.params)});
      if (res.ok) { if (!hubJobPollTimer) hubJobPollTimer = setInterval(checkHubActiveJob,2500); checkHubActiveJob(); }
      else toast((await res.json().catch(() => ({}))).message || 'Không chạy lại được tiến trình.');
    }};
  }

  async function checkHubActiveJob() {
    try {
      const res = await fetch('/api/project-hub/jobs/active', {
        headers: getShellAuthHeaders()
      });
      if (!res.ok) return;
      const data = await res.json();
      const job = data.job;
      const noticeId = 'shell-hub-active-job';

      if (!job) {
        if (hubJobPollTimer) {
          clearInterval(hubJobPollTimer);
          hubJobPollTimer = null;
        }
        return;
      }

      if (job.status === 'running') {
        aiNotice(noticeId, {
          state: 'running',
          body: hubJobBody(job),
          label: 'Huỷ',
          onAction: async () => {
            if (!await confirmBox({title:'Huỷ phân tích AI',message:'Bạn muốn huỷ tiến trình phân tích AI đang chạy?',okText:'Huỷ tiến trình',cancelText:'Tiếp tục chạy',danger:true})) return;
            await fetch('/api/project-hub/jobs/cancel', {
              method: 'POST',
              headers: getShellAuthHeaders(),
              body: JSON.stringify({ jobId: job.id })
            });
            const p = document.getElementById(noticeId);
            if (p) p.style.display = 'none';
          }
        });
        if (!hubJobPollTimer) {
          hubJobPollTimer = setInterval(checkHubActiveJob, 2500);
        }
      } else if (job.status === 'done') {
        if (hubJobPollTimer) {
          clearInterval(hubJobPollTimer);
          hubJobPollTimer = null;
        }
        // Chỉ hiện nếu vừa xong trong vòng 2 phút
        const finishedMs = job.finishedAt ? Date.now() - new Date(job.finishedAt).getTime() : 0;
        if (finishedMs < 120000) {
          aiNotice(noticeId, {
            state: 'done',
            body: hubJobBody(job),
            label: job.kind === 'review' || !job.kind ? 'Xem kết quả' : 'Đóng',
            onAction: () => {
              if (job.kind && job.kind !== 'review') { const p = document.getElementById(noticeId); if (p) p.style.display = 'none'; return; }
              window.location.href = `/du-an?project=${encodeURIComponent(job.projectId)}`;
            }
          });
        }
      } else if (job.status === 'error') {
        if (hubJobPollTimer) {
          clearInterval(hubJobPollTimer);
          hubJobPollTimer = null;
        }
        const finishedMs = job.finishedAt ? Date.now() - new Date(job.finishedAt).getTime() : 0;
        if (finishedMs < 60000) {
          aiNotice(noticeId, {
            state: 'error',
            body: hubJobBody(job),
            ...hubJobRetryAction(job)
          });
        }
      }
    } catch {}
  }

  function initHubJobTracker() {
    setTimeout(checkHubActiveJob, 1000);
  }

  document.querySelectorAll('[data-shell-menu]').forEach(menu);

  // Mọi menu thả xuống (File ▾, GD HOME Tools, Copy ảnh ▾…) tự đóng khi bấm ra ngoài hoặc nhấn Esc.
  const popupSelector = 'details.hdr-dropdown[open],details.gd-tools-menu[open],details.export-print-columns[open],details[data-popup][open],.hdr-dropdown.open,[data-popup-open]';
  function closeOutside(target) {
    let closed = false;
    document.querySelectorAll(popupSelector).forEach(element => {
      if (element.contains(target)) return;
      if (target?.closest?.('dialog[open]') && !element.closest('dialog')) return;
      element.removeAttribute('open');
      element.classList.remove('open');
      element.removeAttribute('data-popup-open');
      closed = true;
    });
    return closed;
  }
  // Đóng khi bấm (click) chứ không phải lúc nhấn chuột xuống, để bố cục không dịch chuyển giữa chừng làm trượt cú bấm.
  document.addEventListener('click',event => closeOutside(event.target),true);
  // Rời menu bằng phím Tab cũng đóng; chuột thì đã xử lý ở sự kiện click.
  let pointerFocus = false;
  document.addEventListener('pointerdown',() => { pointerFocus = true; setTimeout(() => { pointerFocus = false; },0); },true);
  document.addEventListener('keydown',event => {
    if (event.key !== 'Tab') return;
    pointerFocus = false;
    const overlay = [...document.querySelectorAll('.modal-overlay.active')].at(-1);
    if (!overlay || document.querySelector('dialog[open]')) return;
    const controls = [...overlay.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]')]
      .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && control.getClientRects().length);
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (edge && (document.activeElement === edge || !overlay.contains(document.activeElement))) {
      event.preventDefault();
      (event.shiftKey ? controls.at(-1) : controls[0]).focus();
    }
  },true);
  document.addEventListener('focusin',event => {
    if (!pointerFocus && event.target !== document.body && event.target.ownerDocument?.hasFocus()) {
      if (event.target.matches?.(':focus-visible')) closeOutside(event.target);
    }
  });
  document.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (closeMenus()) { event.preventDefault(); event.stopPropagation(); }
  });
  // Bấm vùng tối ngoài hộp thoại thì đóng (hộp có thao tác dở dang đặt data-no-backdrop-close).
  let backdropDown = null;
  document.addEventListener('pointerdown',event => {
    const dialog = event.target;
    backdropDown = dialog?.tagName === 'DIALOG' && dialog.open && !dialog.matches('[data-no-backdrop-close],.crop-dialog') ? dialog : null;
  },true);
  document.addEventListener('click',event => {
    const dialog = event.target;
    if (dialog !== backdropDown || dialog.tagName !== 'DIALOG' || !dialog.open) return;
    backdropDown = null;
    const rect = dialog.getBoundingClientRect();
    const outside = event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    if (outside) dialog.close();
  });
  document.addEventListener('click',event => {
    const button = event.target.closest?.('[data-open-library]');
    if (!button) return;
    button.closest('details')?.removeAttribute('open');
    location.href = '/du-lieu';
  });
  // Chế độ R&D (chỉ tài khoản admin): chọn thành phần giao diện, ghi góp ý, copy thành prompt
  const RD_KEY = 'gdhome_rd_on';
  function loadRd() {
    if (window.GDHomeRd) return window.GDHomeRd.start();
    const script = document.createElement('script');
    script.src = '/rd-mode.js';
    script.onload = () => window.GDHomeRd?.start();
    document.head.append(script);
  }
  setTimeout(() => {
    if (/^\/(khao-sat|duyet)\//.test(location.pathname) && location.pathname !== '/khao-sat/mau') return;   // trang công khai cho khách (trừ phiếu mẫu)
    // Việc cần làm luôn có ở mọi trang nội bộ (trang nào chưa tự nạp thì nạp ở đây)
    // chờ đọc hết trang: trang Lịch nạp timeline-todo.js ở cuối body, kiểm tra sớm sẽ nạp trùng
    const addTodo = () => {
      if (document.querySelector('script[src*="timeline-todo.js"]')) return;
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/timeline-todo.css';
      const js = document.createElement('script'); js.src = '/timeline-todo.js';
      document.head.append(css, js);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addTodo); else addTodo();
    api('/api/home').then(data => {
      // Mục KTD (cá nhân): chỉ hiện với nick chủ (server quyết), ở hàng dưới menu, tách khỏi 4 nhóm công việc
      if (data.privateOwner) document.querySelectorAll('.gd-tools-menu .gd-menu-row > a').forEach(home => home.insertAdjacentHTML('afterend','<a href="/ktd"' + (/^\/(ktd|ca-nhan)(\/|$)/.test(location.pathname) ? ' aria-current="page"' : '') + '><span class="gd-menu-glyph">' + TOOL_ICON.heart + '</span>KTD</a>'));
      if (!data.rd) return;   // chế độ R&D chỉ cho nick anh Đức (server quyết)
      document.querySelectorAll('.shell-rd-item').forEach(item => { item.hidden = false; });
      new MutationObserver(() => document.querySelectorAll('.shell-rd-item[hidden]').forEach(item => { item.hidden = false; })).observe(document.querySelector('.shell-account') || document.body,{childList:true,subtree:true});
      let on; try { on = localStorage.getItem(RD_KEY) === '1'; } catch {}
      if (on) loadRd();
    }).catch(() => {});
  },0);
  // Hộp thoại modal làm cả trang không bấm được: nhấc nút tài khoản (bật R&D) + giao diện R&D vào hộp thoại đang mở (top layer)
  const liftLayer = document.createElement('div');
  liftLayer.className = 'gd-lift';
  // popover nằm trong hộp thoại: lên top layer trên hộp thoại, không bị hộp thoại cắt (overflow) và không bị khoá như phần còn lại
  liftLayer.popover = 'manual';
  let lifted = null;   // {el, holder}: khối tài khoản đang nhấc + chỗ giữ trên thanh trên
  function relift() {
    const top = [...document.querySelectorAll('dialog[open]')].filter(d => d.matches(':modal')).pop();
    const host = top || document.body;
    if (liftLayer.parentNode !== host) host.append(liftLayer);
    try { if (!liftLayer.matches(':popover-open')) liftLayer.showPopover(); } catch { /* trình duyệt cũ không có popover */ }
    const account = lifted?.el || document.querySelector('.app-header .shell-account');
    if (top && account && !lifted) {
      const r = account.getBoundingClientRect();
      if (!r.width) return;
      const holder = Object.assign(document.createElement('span'), {className: 'gd-lift-holder'});
      holder.style.cssText = 'display:inline-block;width:' + r.width + 'px;height:' + r.height + 'px;flex:none';
      account.replaceWith(holder);
      for (const [k, v] of [['position', 'fixed'], ['left', r.left + 'px'], ['top', r.top + 'px'], ['margin', '0']]) account.style.setProperty(k, v, 'important');
      liftLayer.append(account);
      lifted = {el: account, holder};
    } else if (!top && lifted) {
      for (const k of ['position', 'left', 'top', 'margin']) lifted.el.style.removeProperty(k);
      lifted.holder.replaceWith(lifted.el);
      lifted = null;
    }
  }
  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function (...args) { const out = showModal.apply(this, args); relift(); return out; };
  document.addEventListener('close', () => setTimeout(relift), true);
  // hộp thoại bị gỡ khỏi trang mà không đóng: lớp nhấc rơi theo -> gắn lại
  new MutationObserver(() => { if (!liftLayer.isConnected || (liftLayer.parentNode !== document.body && !liftLayer.parentNode.open)) relift(); }).observe(document.body, {childList: true, subtree: true});
  relift();

  // Phân quyền: ẩn mục chưa được cấp (menu + trang chủ), mở thẳng link mục đó thì báo không có quyền
  setTimeout(() => {
    if (/^\/(khao-sat|duyet)\//.test(location.pathname)) return;
    api('/api/access').then(data => {
      if (!data.tools) return;
      const allowed = new Set(data.tools), managed = new Set(data.allTools);
      const hide = () => document.querySelectorAll('.gd-tools-menu nav a[href], #home-tools a[href]').forEach(a => { const href = a.getAttribute('href'); const k = PG ? PG.permOf(href) : href; if (managed.has(k) && !allowed.has(k)) a.style.display = 'none'; });
      hide();
      document.querySelectorAll('.gd-tools-menu').forEach(m => m.addEventListener('toggle',hide));
      if (data.guest && !data.tools.length) document.querySelector('#home-tools')?.insertAdjacentHTML('beforebegin','<p class="gd-no-access">Đăng nhập Gmail để dùng các công cụ GD HOME.</p>');
      const here = location.pathname.replace(/\.html$/,'').replace(/^\/index$/,'/');
      const hk = PG ? PG.permOf(here) : here;
      if (managed.has(hk) && !allowed.has(hk)) {
        const main = document.querySelector('main') || document.body;
        main.innerHTML = '<p class="gd-no-access">' + (data.guest ? 'Mục này cần đăng nhập Gmail để dùng.' : 'Tài khoản này chưa được cấp quyền dùng mục này. Nhờ quản trị bật quyền ở Trang chủ → Phân quyền.') + '</p><p class="gd-no-access"><a href="/tools">← Về Trang chủ</a></p>';
      }
    }).catch(() => {});
  },0);
  // Bấm logo ở mọi trang về Trang chủ
  document.querySelectorAll('.app-logo').forEach(logo => {
    if (logo.tagName === 'A') { logo.href = '/tools'; return; }
    logo.setAttribute('role','link');
    logo.tabIndex = 0;
    logo.style.cursor = 'pointer';
    logo.onclick = () => { location.href = '/tools'; };
    logo.onkeydown = event => { if (event.key === 'Enter') location.href = '/tools'; };
  });
  // Rê chuột vào ô ngày (input type=date) ở mọi trang: hiện ngày âm nhỏ ngay bên dưới
  const lunarOf = value => {
    try {
      const parts = new Intl.DateTimeFormat('vi-VN-u-ca-chinese',{day:'numeric',month:'numeric'}).formatToParts(new Date(value + 'T12:00:00'));
      const get = type => parts.find(p => p.type === type)?.value;
      return get('day') ? 'Âm lịch ' + get('day') + '/' + get('month') : '';
    } catch { return ''; }
  };
  let lunarTip = null;
  document.addEventListener('mouseover',event => {
    const input = event.target.closest?.('input[type=date]');
    if (!input || !input.value) { lunarTip?.remove(); lunarTip = null; return; }
    const text = lunarOf(input.value);
    if (!text) return;
    lunarTip ||= Object.assign(document.createElement('div'),{className:'gd-lunar-tip'});
    lunarTip.textContent = text;
    document.body.append(lunarTip);
    const r = input.getBoundingClientRect();
    lunarTip.style.left = Math.round(r.left) + 'px';
    lunarTip.style.top = Math.round(r.bottom + 2) + 'px';
  });
  // GĐ18B.2: Đồng bộ kênh BroadcastChannel('gdhome-assets') sang GDHomeAssets (để tab Chốt mã tự cập nhật khi Quản lý dự án thêm/xoá/đổi thứ tự ảnh)
  try {
    if (typeof BroadcastChannel === 'function') {
      const assetsBc = new BroadcastChannel('gdhome-assets');
      assetsBc.onmessage = event => {
        const pid = event?.data?.projectId || (typeof event?.data === 'string' ? event.data : null);
        if (pid && window.GDHomeAssets?.invalidateRenders) window.GDHomeAssets.invalidateRenders(pid, false);
      };
    }
  } catch {}

  
  // ---------------------------------------------------------------------------
  // GĐ18B.1: Quản lý nút ẩn/hiện thanh bên trái đồng bộ và nhớ trạng thái per-page
  // ---------------------------------------------------------------------------
  // Điện thoại (≤860px): thanh bên của Lịch, Dự án, Giao việc, So sánh là ngăn kéo nổi, mở trang thì đóng, bấm ☰ để mở, bấm ra ngoài để đóng
  const phoneWidth = matchMedia('(max-width:860px)');
  const isDrawer = () => phoneWidth.matches && !!document.querySelector('.app-body-layout,.hub-app-layout,.work-app-layout,.cmp-layout');
  const sidebarHidden = () => { try { return isDrawer() || localStorage.getItem('gdhome_sidebar_hidden:' + location.pathname) === '1'; } catch { return isDrawer(); } };
  phoneWidth.addEventListener('change',() => toggleSidebar(sidebarHidden(),false));
  document.addEventListener('click',event => {
    if (isDrawer() && !document.body.classList.contains('is-sidebar-collapsed') &&
      !event.target.closest('.app-sidebar,.shell-sidebar,#btn-toggle-sidebar,dialog,.modal-overlay')) toggleSidebar(true,false);
  },true);   // bắt trước: nút menu trên thanh đầu tự chặn sự kiện bấm
  function initSidebarToggle() {
    const hasSidebar = document.querySelector('.app-sidebar, .material-sidebar, .shell-sidebar, [data-library-page]');
    const headerLeft = document.querySelector('.app-header .header-left');
    if (!hasSidebar || !headerLeft) return;

    let toggleBtn = document.getElementById('btn-toggle-sidebar');
    if (!toggleBtn) {
      toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'icon-btn shell-sidebar-toggle';
      toggleBtn.id = 'btn-toggle-sidebar';
      toggleBtn.title = 'Ẩn/Hiện thanh bên trái';
      toggleBtn.setAttribute('aria-label', 'Ẩn/Hiện thanh bên trái');
      toggleBtn.innerHTML = MENU_SVG;
      headerLeft.prepend(toggleBtn);
      icons();
    }
    function applyState(hidden) {
      document.body.classList.toggle('is-sidebar-collapsed', hidden);
      document.querySelectorAll('.app-sidebar, .material-sidebar, .shell-sidebar').forEach(sb => sb.classList.toggle('collapsed', hidden));
      toggleBtn.setAttribute('aria-expanded', String(!hidden));
    }
    // Thanh bên được vẽ lại bởi từng trang: áp lại trạng thái đã nhớ, nhưng chỉ gắn sự kiện một lần.
    if (!toggleBtn.dataset.shellBound) {
      toggleBtn.dataset.shellBound = '1';
      document.body.classList.toggle('is-sidebar-collapsed', sidebarHidden());
      toggleBtn.addEventListener('click', event => {
        event.preventDefault();
        toggleSidebar();
      });
    }
    applyState(document.body.classList.contains('is-sidebar-collapsed'));
  }

  function renderAccount(container) {
    if (!container) return;
    let sess = null;
    try {
      const raw = localStorage.getItem('gdhome_session');
      if (raw) sess = JSON.parse(raw);
    } catch {}
    const token = localStorage.getItem('gdhome_token') || sess?.token;
    const isGuest = localStorage.getItem('gdhome_guest') === '1' || !token;
    const user = sess?.user;

    const shortName = !isGuest && user
      ? (user.name ? user.name.trim().split(/\s+/).pop() : (user.email ? user.email.split('@')[0] : 'Tài khoản'))
      : 'Khách';
    const email = user?.email || (isGuest ? 'Chế độ khách' : '');
    const initial = !isGuest && user ? (user.name || user.email || 'U').trim().charAt(0).toUpperCase() : '👤';
    const avatarHtml = !isGuest && user?.picture
      ? '<img src="' + escape(user.picture) + '" alt="" referrerpolicy="no-referrer">'
      : escape(initial);

    // Chỉ vẽ lại khi thông tin tài khoản đổi: ghi DOM ở đây sẽ kích MutationObserver và tạo vòng lặp làm nút không bấm được.
    const signature = [isGuest, shortName, email, user?.picture || ''].join('|');
    if (container.dataset.accountSig === signature && container.querySelector('.shell-account-dropdown')) return;
    container.dataset.accountSig = signature;
    let dropdown = container.querySelector('.shell-account-dropdown');
    if (!dropdown) {
      container.innerHTML =
        toneMenu() +
        '<button type="button" class="btn btn-outline btn-sm shell-guest-login-btn" data-shell-account-action="login" style="display:' + (isGuest ? 'inline-flex' : 'none') + ';">Đăng nhập</button>' +
        '<details class="hdr-dropdown shell-account-dropdown" data-shell-account>' +
          '<summary class="shell-user-chip" title="' + escape(email || 'Tài khoản') + '">' +
            '<span class="shell-user-name">' + escape(shortName) + '</span>' +
            '<span class="shell-user-avatar user-chip-avatar">' + avatarHtml + '</span>' +
          '</summary>' +
          '<div class="hdr-dropdown-menu shell-account-menu">' +
            '<div class="shell-account-header"><strong>' + escape(isGuest ? 'Chế độ khách' : (user?.name || shortName)) + '</strong><span>' + escape(email) + '</span></div>' +
            (isGuest
              ? '<button type="button" class="hdr-menu-item" data-shell-account-action="login"><i data-lucide="log-in">🔑</i><span>Đăng nhập Gmail</span></button>'
              : '') +
            '<button type="button" class="hdr-menu-item" data-shell-account-action="connections"><i data-lucide="settings">⚙</i><span>Kết nối</span></button>' +
            '<button type="button" class="hdr-menu-item" data-shell-account-action="backup"><i data-lucide="hard-drive">💾</i><span>Sao lưu</span></button>' +
            '<button type="button" class="hdr-menu-item shell-rd-item" data-shell-account-action="rd" hidden><span>🧪</span><span>Chế độ R&amp;D – góp ý giao diện</span></button>' +
            '<hr style="margin:4px 0;border:none;border-top:1px solid var(--gd-overlay-border,#d8d2c8);">' +
            '<button type="button" class="hdr-menu-item" data-shell-account-action="logout" style="color:var(--gd-danger,#d93025);"><i data-lucide="log-out">🚪</i><span>Đăng xuất</span></button>' +
          '</div>' +
        '</details>' +
        '<strong id="identity" style="display:none;">' + escape(email) + '</strong>';
      getTone();
    } else {
      const loginBtn = container.querySelector('.shell-guest-login-btn');
      if (loginBtn) loginBtn.style.display = isGuest ? 'inline-flex' : 'none';
      const nameEl = container.querySelector('.shell-user-name');
      if (nameEl) nameEl.textContent = shortName;
      const avatarEl = container.querySelector('.shell-user-avatar');
      if (avatarEl) avatarEl.innerHTML = avatarHtml;
      const idEl = container.querySelector('#identity');
      if (idEl) idEl.textContent = email;
    }

    if (!container.dataset.shellAccountBound) {
      container.dataset.shellAccountBound = '1';
      container.addEventListener('click', async event => {
        const actionBtn = event.target.closest('[data-shell-account-action]');
        if (!actionBtn) return;
        const action = actionBtn.dataset.shellAccountAction;
        const parentDetails = actionBtn.closest('details');
        if (parentDetails) parentDetails.removeAttribute('open');

        if (action === 'theme') {
          const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
          applyTheme(next);
          return;
        }
        if (action === 'rd') {
          try { localStorage.setItem(RD_KEY,'1'); } catch {}
          return loadRd();
        }
        if (action === 'connections') {
          if (window.GDHomeConnections) window.GDHomeConnections.open();
          else location.href = '/tools#connections';
        } else if (action === 'backup') {
          const exportBackupBtn = document.getElementById('btn-export-json-backup');
          if (exportBackupBtn) exportBackupBtn.click();
          else if (window.GDHomeConnections) window.GDHomeConnections.open('drive');
          else toast('Bản sao lưu tự động được lưu trên máy chủ.');
        } else if (action === 'logout') {
          if (await confirmBox({title:'Đăng xuất',message:'Bạn muốn đăng xuất khỏi tài khoản này?',okText:'Đăng xuất'})) {
            localStorage.removeItem('gdhome_token');
            localStorage.removeItem('gdhome_session');
            localStorage.removeItem('gdhome_guest');
            location.reload();
          }
        } else if (action === 'login') {
          if (typeof window.promptLoginFromGuest === 'function') {
            window.promptLoginFromGuest();
          } else if (typeof window.showLoginOverlay === 'function') {
            window.showLoginOverlay();
          } else if (typeof window.signIn === 'function') {
            window.signIn();
          } else {
            const loginCardEl = document.getElementById('login');
            if (loginCardEl) loginCardEl.scrollIntoView({ behavior: 'smooth' });
            else location.href = '/tools';
          }
        }
      });
    }
  }

  function layout() {
    const header = document.querySelector('.app-header');
    if (header) {
      const headerLeft = header.querySelector('.header-left');
      if (headerLeft) {
        let toggleBtn = document.getElementById('btn-toggle-sidebar');
        if (!toggleBtn) {
          toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'icon-btn shell-sidebar-toggle';
          toggleBtn.id = 'btn-toggle-sidebar';
          toggleBtn.title = 'Ẩn/Hiện thanh bên trái';
          toggleBtn.setAttribute('aria-label', 'Ẩn/Hiện thanh bên trái');
          toggleBtn.innerHTML = MENU_SVG;
        }
        if (!toggleBtn.querySelector('svg[data-shell-menu-icon]')) { toggleBtn.innerHTML = MENU_SVG.replace('<svg ','<svg data-shell-menu-icon '); }
        const hasSidebar = document.querySelector('.app-sidebar, .material-sidebar, .shell-sidebar, [data-library-page]');
        const show = hasSidebar ? 'visible' : 'hidden';
        if (toggleBtn.style.visibility !== show) {
          toggleBtn.style.visibility = show;
          toggleBtn.style.pointerEvents = hasSidebar ? 'auto' : 'none';
        }
        // Chỉ di chuyển khi sai vị trí: prepend/after lặp lại sẽ gỡ và gắn lại nút mỗi khung hình (cú bấm bị mất).
        if (headerLeft.firstElementChild !== toggleBtn) headerLeft.prepend(toggleBtn);

        const logo = headerLeft.querySelector('.app-logo');
        if (logo) {
          if (toggleBtn.nextElementSibling !== logo) toggleBtn.after(logo);
          const menuEl = headerLeft.querySelector('.gd-tools-menu');
          if (menuEl && logo.nextElementSibling !== menuEl) logo.after(menuEl);
        }
      }

      const headerRight = header.querySelector('.header-right');
      if (headerRight) {
        let account = headerRight.querySelector('.shell-account') || lifted?.el;   // đang nhấc lên hộp thoại: không tạo nút thứ 2
        if (!account) {
          account = document.createElement('div');
          account.className = 'shell-account';
          headerRight.append(account);
        }
        renderAccount(account);
      }
    }
    initSidebarToggle();
  }

  
  // ---------------------------------------------------------------------------
  // GĐ23B.2: Huy hiệu nhà thầu trên trang Lịch (msp-contractor-badge)
  // ---------------------------------------------------------------------------
  let workAssignmentsMap = new Map();
  let lastWorkRefresh = 0;
  async function refreshWorkBadges() {
    if (typeof window === 'undefined') return;
    const isSchedulePage = location.pathname === '/' || location.pathname.endsWith('index.html');
    if (!isSchedulePage) return;
    if (Date.now() - lastWorkRefresh < 8000) return;
    lastWorkRefresh = Date.now();
    try {
      const res = await fetch('/api/work/assignments', { headers: getShellAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.assignments)) {
        workAssignmentsMap = new Map();
        for (const a of data.assignments) {
          if (a.taskId && a.contractorName) {
            workAssignmentsMap.set(a.taskId, a);
          }
        }
        decorateAllWorkBadges();
      }
    } catch {}
  }

  function decorateWorkBadge(row) {
    if (!row || !row.dataset?.taskId) return;
    row.querySelector('.msp-contractor-badge')?.remove();
    const assignment = workAssignmentsMap.get(row.dataset.taskId);
    if (!assignment) return;

    const badge = document.createElement('a');
    badge.href = '/giao-viec?project=' + encodeURIComponent(assignment.projectId || '');
    badge.className = 'msp-contractor-badge';
    badge.title = 'Nhà thầu: ' + assignment.contractorName + (assignment.status ? ' (' + assignment.status + ')' : '');
    badge.innerHTML = '👷 ' + escape(assignment.contractorName);
    badge.onclick = e => e.stopPropagation();

    const targetCell = row.querySelector('.col-name') || row;
    targetCell.append(badge);
  }

  function decorateAllWorkBadges() {
    document.querySelectorAll('.msp-tr.task-row[data-task-id]').forEach(decorateWorkBadge);
  }

  function toggleSidebar(forcedState,remember = !isDrawer()) {
    document.body.style.setProperty('--gd-drawer-top',Math.max(0,document.querySelector('.app-header')?.getBoundingClientRect().bottom || 0) + 'px');
    const isCurrentlyCollapsed = document.body.classList.contains('is-sidebar-collapsed');
    const nextHidden = typeof forcedState === 'boolean' ? forcedState : !isCurrentlyCollapsed;
    document.body.classList.toggle('is-sidebar-collapsed', nextHidden);
    const sidebars = document.querySelectorAll('.app-sidebar, .material-sidebar, .shell-sidebar');
    sidebars.forEach(sb => sb.classList.toggle('collapsed', nextHidden));
    const btn = document.getElementById('btn-toggle-sidebar');
    if (btn) btn.setAttribute('aria-expanded', String(!nextHidden));
    try {
      if (remember) localStorage.setItem('gdhome_sidebar_hidden:' + location.pathname, nextHidden ? '1' : '0');
    } catch {}
    return nextHidden;
  }

  // ---------------------------------------------------------------------------
  // Ctrl+V ảnh chung cho mọi trang: chỗ nào có ô tải ảnh (input file / nút "Tải ảnh") thì dán được,
  // không cần viết riêng từng chỗ. Chạy SAU các bộ dán riêng (lắng nghe ở window): chỗ nào đã tự nhận thì bỏ qua.
  // Chọn ô gần chuột nhất (hoặc ô đang chọn) trong hộp thoại đang mở; ngoài hộp thoại chỉ nhận khi chuột ở gần ô ảnh.
  // ---------------------------------------------------------------------------
  const PASTE_TARGETS = 'input[type=file]:not([webkitdirectory]):not(:disabled),[data-paste-pick],[data-upload],[data-brand-upload],.asset-drop';
  let pointer = null, pastedFiles = null;
  const imageInput = el => !el.matches('input') || !el.accept || /image|\.(png|jpe?g|webp|gif)/i.test(el.accept);
  function clipboardFiles(data) {
    const stamp = Date.now();
    const files = [...(data?.files || [])];
    if (!files.length) for (const item of data?.items || []) if (item.kind === 'file') { const f = item.getAsFile(); if (f) files.push(f); }
    return files.filter(file => /^image\//.test(file.type) || file.type === 'application/pdf')
      .map((file,i) => !file.name || /^image\.\w+$/.test(file.name)
        ? new File([file],'dan-anh-' + stamp + '-' + (i + 1) + '.' + (file.type.split('/')[1] || 'png'),{type:file.type}) : file);
  }
  function pasteTarget() {
    const dialogs = [...document.querySelectorAll('dialog[open]')], scope = dialogs[dialogs.length - 1] || document.body;
    const under = pointer && document.elementFromPoint(pointer.x,pointer.y);
    let node = under && scope.contains(under) ? under : (scope.contains(document.activeElement) ? document.activeElement : null);
    for (; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
      const list = [...node.querySelectorAll(PASTE_TARGETS)].concat(node.matches?.(PASTE_TARGETS) ? [node] : []).filter(imageInput);
      if (list.length) {
        const center = el => { const r = (el.getBoundingClientRect().width ? el : el.parentElement).getBoundingClientRect(); return [r.x + r.width / 2,r.y + r.height / 2]; };
        const dist = el => pointer ? Math.hypot(...center(el).map((v,i) => v - [pointer.x,pointer.y][i])) : 0;
        return list.sort((a,b) => dist(a) - dist(b))[0];
      }
      if (node === scope) break;
    }
    return null;
  }
  // filePicker() (Dữ liệu dùng chung, Chốt mã…) lấy ảnh vừa dán thay vì mở hộp chọn tệp
  const takePastedFiles = () => { const files = pastedFiles; pastedFiles = null; return files; };
  function onPaste(event) {
    if (event.defaultPrevented) return;
    const files = clipboardFiles(event.clipboardData);
    if (!files.length) return;
    const text = event.clipboardData.getData('text/plain');
    if (text && event.target.closest?.('input:not([type=file]),textarea,[contenteditable=""],[contenteditable=true]')) return;
    const target = pasteTarget();
    if (!target) return toast('Rê chuột vào ô ảnh (hoặc bấm chọn ô) rồi Ctrl+V để dán ảnh.');
    event.preventDefault();
    if (target.matches('input[type=file]')) {
      const transfer = new DataTransfer();
      (target.multiple ? files : files.slice(0,1)).forEach(file => transfer.items.add(file));
      target.files = transfer.files;
      target.dispatchEvent(new Event('input',{bubbles:true}));
      target.dispatchEvent(new Event('change',{bubbles:true}));
    } else {
      pastedFiles = files;
      target.click();
      setTimeout(() => { pastedFiles = null; },1000);    // nút không mở hộp chọn tệp: bỏ ảnh tạm
    }
  }
  if (typeof window !== 'undefined') {
    document.addEventListener('pointermove',event => { pointer = {x:event.clientX,y:event.clientY}; },{passive:true});
    window.addEventListener('paste',onPaste);
  }

  if (typeof window !== 'undefined') {
    const start = () => {
      initHubJobTracker(); layout(); refreshWorkBadges(); window.addEventListener("focus", refreshWorkBadges);
      // Các trang vẽ thanh bên sau khi tải xong (Chốt mã, Tools...): theo dõi để gắn nút ngay khi có.
      let queued = false;
      new MutationObserver(records => {
        // Bỏ qua thay đổi bên trong header (do chính layout() tạo ra) để không tự kích vòng lặp.
        if (records.every(record => (record.target.nodeType === 1 ? record.target : record.target.parentElement)?.closest?.('.app-header'))) return;
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; layout(); if (workAssignmentsMap.size) decorateAllWorkBadges(); else refreshWorkBadges(); });
      }).observe(document.body,{childList:true,subtree:true});
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start);
    else start();
  }

  // Bảng màu dịu mắt dùng chung (= "default_soft" của Lịch, app-core.js): 2 hàng × 10
  const SOFT_COLORS = ['#C85A5A','#D06D4E','#D9884E','#C9A24D','#528C62','#478982','#4A86B0','#5B68A6','#825D9E','#B05574',
    '#9E4747','#A8643B','#B3863E','#658546','#3E756F','#3E6E91','#465E9C','#5D5499','#734C96','#526071'];
  // Menu chuột phải dùng chung (điện thoại Android: giữ tay). Giữ Shift khi bấm chuột phải thì ra menu gốc của trình duyệt
  let quick = null, quickBack = null, typingAt = null;
  document.addEventListener('pointerdown', event => { typingAt = document.activeElement; if (quick && !quick.contains(event.target)) closeQuick(); }, true);
  document.addEventListener('keydown', event => { if (event.key === 'ContextMenu') typingAt = document.activeElement; }, true);
  document.addEventListener('wheel', event => { if (quick && !quick.contains(event.target)) closeQuick(); }, {capture:true,passive:true});
  window.addEventListener('resize', () => closeQuick()); window.addEventListener('blur', () => closeQuick());
  function closeQuick(back) { if (!quick) return; quick.remove(); quick = null; if (back && quickBack?.isConnected) quickBack.focus({preventScroll:true}); }
  // list: [nhãn, hàm hoặc đường dẫn, {danger, on}]; '-' = vạch ngăn; rỗng = bỏ qua. Mục xoá luôn nằm cuối
  function quickMenu(event, title, list) {
    const all = list.filter(Boolean), danger = all.filter(x => x[2]?.danger);
    const rows = [...all.filter(x => !x[2]?.danger), ...(danger.length ? ['-', ...danger] : [])].filter((x, i, l) => x !== '-' || i && l[i - 1] !== '-' && i < l.length - 1);
    if (!rows.length) return false;
    event.preventDefault(); event.stopPropagation(); closeQuick(); closeMenus();
    quickBack = document.activeElement; quick = document.createElement('div'); quick.className = 'gd-quick'; quick.setAttribute('role','menu'); quick.setAttribute('aria-label',title || 'Thao tác nhanh');
    quick.innerHTML = (title ? '<p>' + escape(title) + '</p>' : '') + rows.map((x, i) => x === '-' ? '<hr>' : (typeof x[1] === 'string' ? '<a href="' + escape(x[1]) + '"' : '<button type="button"') + ' data-i="' + i + '" role="' + (x[2]?.on === undefined ? 'menuitem"' : 'menuitemcheckbox" aria-checked="' + !!x[2].on + '"') + (x[2]?.danger ? ' class="is-danger"' : '') + '>' + escape(x[0]) + (typeof x[1] === 'string' ? '</a>' : '</button>')).join('');
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(quick);
    const box = event.target?.getBoundingClientRect?.() || {left:0,top:0}, r = quick.getBoundingClientRect(), x = event.clientX || box.left + 20, y = event.clientY || box.top + 20;
    quick.style.left = Math.max(8,Math.min(x,innerWidth - r.width - 8)) + 'px'; quick.style.top = Math.max(8,Math.min(y,innerHeight - r.height - 8)) + 'px';
    const items = [...quick.querySelectorAll('[role^=menuitem]')]; items[0].focus({preventScroll:true});
    quick.oncontextmenu = e => e.preventDefault();
    quick.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-i]'), go = b && rows[b.dataset.i][1]; if (!b) return; closeQuick(typeof go === 'function'); if (typeof go === 'function') go(); };
    quick.onkeydown = e => {
      const step = {ArrowDown:1,ArrowUp:-1}[e.key]; e.stopPropagation();
      if (step) { e.preventDefault(); items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeQuick(true); }
    };
    return true;
  }
  const TYPING = 'textarea,select,[contenteditable]:not([contenteditable=false]),input:not([type=checkbox]):not([type=radio])';
  // make(hàng, sự kiện) -> [tiêu đề, danh sách]; true = trang tự mở menu; rỗng = để menu trình duyệt. Đang gõ trong ô hoặc đang bôi đen chữ thì cũng để menu trình duyệt (copy, dán)
  function onMenu(root, selector, make) {
    root?.addEventListener('contextmenu', event => {
      const el = event.target.closest?.(selector), field = event.target.closest?.(TYPING), picked = getSelection();
      if (!el || event.defaultPrevented || event.shiftKey || field && field === typingAt || !picked.isCollapsed && picked.containsNode(event.target,true)) return;
      const out = make(el, event); if (out === true) event.preventDefault(); if (!Array.isArray(out)) return;
      const img = event.target.closest('img');
      quickMenu(event, out[0], [...out[1], ...(img && !out[1].some(x => x?.[0] === 'Copy ảnh') ? ['-', ['Copy ảnh', () => copyImage(img)]] : [])]);
    });
  }
  // Nút sẵn có trong 1 hàng thành mục menu: bấm hộ chính nút đó, nên quyền và hộp hỏi vẫn nằm 1 chỗ
  function rowActs(el, selector = 'button,a[href]') {
    return [...(el?.querySelectorAll(selector) || [])].filter(b => !b.disabled && !b.closest('[hidden]') && b.style.display !== 'none').map(b => {
      const text = b.textContent.replace(/\s+/g,' ').trim(), name = (/\p{L}{2}/u.test(text) ? text : b.getAttribute('aria-label') || b.title).replace(/^[^\p{L}\p{N}]+/u,''), href = b.matches('a') && b.getAttribute('href');
      return name && [name[0].toUpperCase() + name.slice(1), href && href !== '#' ? href : () => b.isConnected ? b.click() : toast('Danh sách vừa cập nhật, bấm chuột phải lại.'), {danger:/^(xoá|xóa|bỏ (dòng|nhóm|tờ))/i.test(name)}];
    }).filter(Boolean);
  }
  // Các lựa chọn của 1 ô chọn thành mục menu
  const pickActs = (select, label) => !select || select.disabled || select.options.length > 16 ? [] : [...select.options].map(o => [label + ': ' + o.textContent.trim(), () => { select.value = o.value; select.dispatchEvent(new Event('change',{bubbles:true})); }, {on:o.selected}]);
  async function copyText(text, done = 'Đã copy.') { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('Trình duyệt chặn copy.'); } }
  async function copyImage(img) {
    try {
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img,0,0);
      await navigator.clipboard.write([new ClipboardItem({'image/png':new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('ảnh trống')),'image/png'))})]); toast('Đã copy ảnh.');
    } catch { toast('Không copy được ảnh này. Giữ Shift rồi bấm chuột phải để dùng menu trình duyệt.'); }
  }
  return { quickMenu,onMenu,rowActs,pickActs,copyText,copyImage,TOOL_ICON,activeProjects,project,isBuilding,SOFT_COLORS,TOOL_GROUPS,TONES,getTone,setTone,setLight,escape,icon,icons,googleSignIn,loginCard,menu,dropdown,closeMenus,toast,saveStatus,undoBar,dialog,ask,confirm:confirmBox,alert:alertBox,prompt:promptBox,aiNotice,lightbox,initHubJobTracker,checkHubActiveJob,hubJobBody,hubJobRetryAction,api,authHeaders:getShellAuthHeaders,takePastedFiles,clipboardFiles,initSidebarToggle,toggleSidebar,layout,renderAccount,account:renderAccount,liftLayer };
})();
