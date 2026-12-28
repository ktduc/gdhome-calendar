// GD HOME Quản lý dự án - Client Script
(() => {
  let projects = [];
  let currentProjectId = null;
  let currentProject = null;
  let annotatedAssetKey = null;

  const byId = id => document.getElementById(id);
  const escape = s => window.GDHomeShell ? GDHomeShell.escape(s) : String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function toast(msg) {
    if (window.GDHomeShell?.toast) GDHomeShell.toast(msg, byId('hub-toast'));
    else GDHomeShell.alert(msg);
  }

  function getAuthToken() {
    try {
      const sess = JSON.parse(localStorage.getItem('gdhome_session'));
      return sess?.token || '';
    } catch (e) {
      return '';
    }
  }

  function authHeaders(isJson = true) {
    const headers = {};
    if (isJson) headers['Content-Type'] = 'application/json';
    const token = getAuthToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    const appKey = localStorage.getItem('gdhome_app_key');
    if (appKey) headers['x-app-key'] = appKey;
    return headers;
  }

  const api = (path, body, method = 'POST') => GDHomeShell.api(path, body ? {method, body} : {});

  async function fetchAssetBlobUrl(assetKey) {
    const res = await fetch(`/api/project-hub/assets/${encodeURIComponent(assetKey)}`, {
      headers: authHeaders(false)
    });
    if (!res.ok) throw new Error(`Không tải được tệp (${res.status})`);
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  }

  window.downloadAsset = async (assetKey, downloadName) => {
    try {
      toast('Đang chuẩn bị tải tệp...');
      const blobUrl = await fetchAssetBlobUrl(assetKey);
      const a = document.createElement('a');
      a.href = blobUrl;
      const newExt = assetKey.startsWith('render-') && assetKey.split('.').at(-1);
      const name = downloadName || assetKey;
      a.download = newExt ? name.replace(/\.[^.]+$/,'')+'.'+newExt : name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      toast('Lỗi tải tệp: ' + err.message);
    }
  };

  function getQueryProjectId() {
    return GDHomeShell.project();
  }

  function updateStorageWarning(storageInfo) {
    const warnEl = byId('storage-warning');
    if (!warnEl) return;
    const isConfigured = storageInfo && (storageInfo.configured || storageInfo.r2);
    if (!isConfigured) {
      warnEl.style.display = 'block';
      warnEl.textContent = '⚠️ ' + (storageInfo?.warning || 'Lưu tạm – sẽ mất khi server khởi động lại (chưa cấu hình Backblaze B2 / Cloudflare R2)');
    } else {
      warnEl.style.display = 'none';
    }
  }

  // ---------------------------------------------------------------------------
  // Khởi tạo & nạp danh sách dự án
  // ---------------------------------------------------------------------------
  async function init() {
    initTabs();
    initDropzone();
    initProfileModal();
    initAssignRenderForm();
    initReviewActions();
    initPushActions();
    initQuoteActions();
    initHeaderActions();

    byId('btn-refresh').onclick = () => loadProjects(currentProjectId);

    const queryProj = getQueryProjectId();
    await loadProjects(queryProj);
  }

  function initHeaderActions() {
    const btnNew = byId('btn-file-new-project');
    if (btnNew) btnNew.onclick = () => byId('btn-create-project').click();

    const btnUpload = byId('btn-file-upload');
    if (btnUpload) btnUpload.onclick = () => byId('file-input').click();

    const btnExport = byId('btn-file-export-pdf');
    if (btnExport) btnExport.onclick = () => byId('btn-download-annotated-pdf').click();

    const btnAiRev = byId('btn-ai-review');
    if (btnAiRev) btnAiRev.onclick = () => runReview();

    const btnMainRev = byId('btn-main-review');
    if (btnMainRev) btnMainRev.onclick = () => runReview();

    const btnCopyMatrix = byId('btn-copy-matrix');
    if (btnCopyMatrix) {
      btnCopyMatrix.onclick = () => {
        const findings = currentProject?.hub?.reviewFindings || [];
        if (!findings.length) return toast('Chưa có kết quả soát để sao chép.');
        const lines = [
          `KẾT QUẢ SOÁT BẢN VẼ HSKT & PHỐI CẢNH 3D - ${currentProject?.name || 'Dự án'}`,
          `Ngày soát: ${new Date().toLocaleDateString('vi-VN')}`,
          `Tổng số điểm lưu ý: ${findings.length}`,
          '----------------------------------------',
          ...findings.map((f, i) => `${i + 1}. [${f.severity === 'high' ? 'CAO' : 'TB'}] [${f.room}] ${f.title}\n   ${f.detail}`)
        ];
        navigator.clipboard.writeText(lines.join('\n')).then(() => toast('Đã sao chép kết quả soát vào bộ nhớ tạm!'));
      };
    }

    const btnCopyQuote = byId('btn-copy-quote');
    if (btnCopyQuote) {
      btnCopyQuote.onclick = () => {
        const items = currentProject?.hub?.quoteItems || [];
        if (!items.length) return toast('Chưa có báo giá để sao chép.');
        const total = items.reduce((s, it) => s + (it.amount || 0), 0);
        const lines = [
          `TỔNG HỢP BÁO GIÁ - ${currentProject?.name || 'Dự án'}`,
          `Số hạng mục: ${items.length} | Tổng tiền: ${total.toLocaleString('vi-VN')} đ`,
          '----------------------------------------',
          ...items.map((it, i) => `${i + 1}. ${it.name} (${it.room}) - SL: ${it.qty} ${it.unit} - TT: ${(it.amount || 0).toLocaleString('vi-VN')} đ`)
        ];
        navigator.clipboard.writeText(lines.join('\n')).then(() => toast('Đã sao chép tóm tắt báo giá vào bộ nhớ tạm!'));
      };
    }
  }

  async function loadProjects(preferredId) {
    try {
      const res = await api('/api/project-hub/overview', null, 'GET');
      projects = res.projects || [];
      updateStorageWarning(res.storageInfo);

      const sel = byId('project-select');
      sel.innerHTML = '';

      if (projects.length === 0) {
        sel.innerHTML = '<option value="">-- Chưa có dự án (Bấm + Tạo mới) --</option>';
        currentProjectId = null;
        renderEmptyState();
        return;
      }

      let shown = GDHomeShell.activeProjects(projects, [preferredId, currentProjectId]);   // chỉ dự án đang làm
      if (!shown.length) shown = projects;
      shown.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name || 'Dự án không tên';
        sel.appendChild(opt);
      });

      const targetId = preferredId && projects.some(p => p.id === preferredId)
        ? preferredId
        : (shown[0] || projects[0]).id;

      sel.value = targetId;
      sel.onchange = () => selectProject(sel.value);
      await selectProject(targetId);
    } catch (err) {
      toast('Lỗi tải danh sách dự án: ' + err.message);
    }
  }

  const loadNotes = () => currentProjectId && window.GDHomeToolNote.projectView({tab: document.querySelector('[data-tab=tab-notes]'), root: byId('tab-notes'), Shell: GDHomeShell, projectId: currentProjectId});

  async function selectProject(projectId) {
    if (!projectId) return;
    currentProjectId = projectId;
    GDHomeShell.project(projectId);
    loadNotes();
    history.replaceState(null, '', `/du-an?project=${encodeURIComponent(projectId)}`);

    try {
      const res = await api(`/api/project-hub/project?id=${encodeURIComponent(projectId)}`, null, 'GET');
      currentProject = res.project;
      updateStorageWarning(res.storageInfo);

      renderOverview(currentProject);
      renderDocuments(currentProject.hub?.documents || []);
      render3DGallery(currentProject.hub?.documents || []);
      renderQuoteItems(currentProject.hub?.quoteItems || []);
      renderFindings(currentProject.hub?.reviewFindings || [], currentProject.hub?.reviewSummary);
      resetProposals();
      cachedProfileSuggestions = currentProject.hub?.profileSuggestions || null;
      updateProfileSuggestDot(!!cachedProfileSuggestions?.hasSuggestions);
    } catch (err) {
      toast('Lỗi tải chi tiết dự án: ' + err.message);
    }
  }

  function renderEmptyState() {
    byId('view-project-name').textContent = 'Chưa chọn dự án';
    byId('overview-building-type').textContent = '-';
    byId('view-building-type').textContent = '-';
    byId('view-customer').textContent = '-';
    byId('view-phone').textContent = '-';
    if (byId('view-email')) byId('view-email').textContent = '-';
    byId('view-address').textContent = '-';
    byId('view-contract').textContent = '-';
    updateProfileSuggestDot(false);
    clearDocumentThumbnails(byId('documents-tbody'));
    byId('documents-tbody').innerHTML = '<tr><td colspan="7" class="empty-cell">Chưa có dự án nào.</td></tr>';
    const gal = byId('renders-gallery-container');
    if (gal) gal.innerHTML = '<p class="empty-cell">Chưa có dự án nào.</p>';
    byId('quote-tbody').innerHTML = '<tr><td colspan="11" class="empty-cell">Chưa có dự án nào.</td></tr>';
    byId('findings-tbody').innerHTML = '<tr><td colspan="7" class="empty-cell">Chưa có dự án nào.</td></tr>';
    updateSidebarDocs([]);
  }

  function renderOverview(proj) {
    byId('view-project-name').textContent = proj.name || 'Dự án không tên';
    const prof = proj.profile || {};
    const bType = proj.buildingType || prof.buildingType || 'Chung cư';
    const viewBType = byId('view-building-type');
    if (viewBType) viewBType.textContent = bType;
    const overBType = byId('overview-building-type');
    if (overBType) overBType.textContent = 'Loại: ' + bType;

    byId('view-customer').textContent = prof.customer || '-';
    byId('view-phone').textContent = prof.phone || '-';
    if (byId('view-email')) byId('view-email').textContent = prof.email || '-';
    byId('view-address').textContent = prof.address || '-';
    byId('view-contract').textContent = prof.contract || '-';

    byId('link-to-schedule').href = `/?project=${encodeURIComponent(proj.id)}`;
    byId('link-to-materials').href = `/chot-ma?project=${encodeURIComponent(proj.id)}`;

    const stats = proj.stats || {};
    const sch = stats.schedule || {};
    byId('stat-schedule-pct').textContent = (sch.percentComplete || 0) + '%';
    byId('stat-schedule-bar').style.width = (sch.percentComplete || 0) + '%';
    byId('stat-schedule-tasks').textContent = `${sch.taskCount || 0} công việc`;
    byId('stat-schedule-end').textContent = sch.endDate ? `HT: ${sch.endDate}` : 'Chưa có lịch';

    const mat = stats.materials || {};
    byId('stat-materials-badge').textContent = `${mat.confirmedCount || 0}/${mat.totalRows || 0}`;
    byId('stat-materials-detail').textContent = `Đã chốt ${mat.confirmedCount || 0} mục`;
    byId('stat-materials-overdue').textContent = `${mat.overdueCount || 0} mục quá hạn`;
    byId('stat-materials-overdue').style.display = mat.overdueCount > 0 ? 'inline-block' : 'none';

    const hub = stats.hub || {};
    byId('stat-docs-badge').textContent = (hub.totalDocuments || 0) + ' tệp';
    byId('stat-docs-summary').textContent = `${hub.quoteDocuments || 0} báo giá · ${hub.drawingDocuments || 0} bản vẽ · ${hub.renderDocuments || 0} 3D`;
    byId('stat-docs-issues').textContent = `${hub.openIssueCount || 0} vấn đề cần xử lý`;
  }

  // ---------------------------------------------------------------------------
  // Tabs Navigation
  // ---------------------------------------------------------------------------
  function initTabs() {
    const tabs = document.querySelectorAll('.tab-button');
    tabs.forEach(tab => {
      tab.onclick = () => {
        tabs.forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        const target = byId(tab.dataset.tab);
        if (target) target.classList.add('active');
        if (tab.dataset.tab === 'tab-notes') loadNotes();   // vừa sửa ở Tool nhỏ thì thấy ngay
      };
    });
  }

  // ---------------------------------------------------------------------------
  // Hồ sơ: Upload nhị phân thô tới 60MB & Quản lý file (11.2 & Claude Review 3)
  // ---------------------------------------------------------------------------
  function initDropzone() {
    const dropzone = byId('upload-dropzone');
    const input = byId('file-input');

    dropzone.ondragover = e => { e.preventDefault(); dropzone.classList.add('drag-over'); };
    dropzone.ondragleave = () => dropzone.classList.remove('drag-over');
    dropzone.ondrop = e => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
    };

    input.onchange = () => {
      if (input.files?.length) handleFiles([...input.files]);
      input.value = '';
    };

    // Hỗ trợ Ctrl+V dán ảnh trực tiếp
    document.addEventListener('paste', e => {   // document: chạy trước bộ dán chung của shell.js (window)
      if (!currentProjectId || e.defaultPrevented) return;   // hộp khác (vd Phối cảnh 3D) đã nhận ảnh dán
      const items = e.clipboardData?.items;
      if (!items) return;
      const files = [...items].filter(item => item.kind === 'file' && item.type.startsWith('image/'))
        .map(item => item.getAsFile()).filter(Boolean);
      if (files.length) {
        e.preventDefault();
        handleFiles(files,'render');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // B1: Tách trang PDF 3D bằng pdf.js trên trình duyệt & nén WebP 1600px
  // ---------------------------------------------------------------------------
  async function splitAndUploadPdfRenders(projectId, file) {
    if (!window.pdfjsLib) {
      toast('Đang chuẩn bị thư viện đọc PDF...');
      await new Promise(r => setTimeout(r, 600));
    }
    if (!window.pdfjsLib) {
      throw new Error('Thư viện pdf.js chưa sẵn sàng.');
    }
    toast(`Đang mở file PDF 3D: ${file.name}...`);
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const numPages = pdf.numPages;
    toast(`Tìm thấy ${numPages} trang 3D. Bắt đầu tách và nén WebP 1600px...`);

    for (let pageNum = 1; pageNum <= numPages; pageNum++) {
      toast(`Đang xử lý trang 3D ${pageNum}/${numPages}...`);
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      let full = blob, thumb = blob;
      if (window.GDHomeImages?.compress) {
        const compressed = await GDHomeImages.compress(blob);
        full = compressed.full;
        thumb = compressed.thumb;
      }

      const body = new FormData();
      body.set('full', full);
      if (thumb !== full) body.set('thumb', thumb);

      const baseName = file.name.replace(/\.pdf$/i, '');
      const pageName = `${baseName}_trang_${pageNum}.webp`;
      const uploadUrl = `/api/project-hub/documents/upload?projectId=${encodeURIComponent(projectId)}&name=${encodeURIComponent(pageName)}&type=render&room=${encodeURIComponent('Cả nhà')}&pageNumber=${pageNum}&sourcePdf=${encodeURIComponent(file.name)}`;
      const headers = authHeaders(false);
      const res = await fetch(uploadUrl, { method: 'POST', headers, body });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Lỗi tải trang ${pageNum}`);
      }
    }
    broadcastAssetsChange('upload', { count: numPages, sourcePdf: file.name });
    toast(`Đã tách và tải lên thành công ${numPages} trang phối cảnh 3D!`);
  }

  async function handleFiles(files, forcedType) {
    const projectId = currentProjectId;
    if (!projectId) {
      toast('Vui lòng chọn hoặc tạo dự án trước khi tải hồ sơ.');
      return;
    }
    for (const file of files) {
      const isPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
      const is3D = forcedType === 'render' || /3d|phoi[-_ ]?canh|render/i.test(file.name);
      if (isPdf && is3D) {
        try {
          await splitAndUploadPdfRenders(projectId, file);
        } catch (err) {
          toast(`Lỗi tách file PDF 3D: ${err.message}`);
        }
      } else {
        const type = forcedType || (file.type.startsWith('image/') ? 'render' : detectDocType(file.name));
        await uploadSingleFile(projectId, file, type);
      }
    }
    if (projectId === currentProjectId) await selectProject(projectId);
  }


  function detectDocType(name) {
    const lower = name.toLowerCase();
    if (/\.(xlsx|xls|csv)$/.test(lower)) return 'quote';
    if (/\.(jpg|jpeg|png|webp)$/.test(lower)) return 'render';
    if (/\.pdf$/.test(lower)) {
      if (/bao[-_ ]?gia|quote|du[-_ ]?toan/i.test(lower)) return 'quote';
      return 'drawing';
    }
    return 'drawing';
  }

  async function uploadSingleFile(projectId,file,type) {
    try {
      const uploadUrl = `/api/project-hub/documents/upload?projectId=${encodeURIComponent(projectId)}&name=${encodeURIComponent(file.name)}&type=${encodeURIComponent(type)}&room=${encodeURIComponent('Cả nhà')}`;
      const headers = authHeaders(false);
      let body = file, reduction;
      if (type === 'render' && !/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        const {full,thumb} = await GDHomeImages.compress(file);
        body = new FormData();
        body.set('full',full);
        if (thumb !== full) body.set('thumb',thumb);
        reduction = GDHomeImages.reduction(file,full);
      } else headers['Content-Type'] = file.type || 'application/octet-stream';

      const res = await fetch(uploadUrl,{method:'POST',headers,body});
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || `Lỗi tải tệp (${res.status})`);
      if (type === 'render') broadcastAssetsChange('upload', { name: file.name });
      toast(reduction ? 'Đã tải ảnh · ' + reduction : `Đã tải lên: ${file.name}`);
      if (type === 'quote' || /hop[-_ ]?dong|contract|bao[-_ ]?gia|quote/i.test(file.name)) {
        runSilentProfileAutofill(projectId);
      }
    } catch (err) {
      toast(`Lỗi tải tệp ${file.name}: ${err.message}`);
    }
  }

  // GĐ18B.2: Kênh đồng bộ tức thì sang tab Chốt mã và các tab khác khi thêm/xoá/đổi thứ tự ảnh 3D
  const assetsChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('gdhome-assets') : null;
  function broadcastAssetsChange(action, detail = {}) {
    window.GDHomeAssets?.invalidateRenders?.(currentProjectId);
    try {
      assetsChannel?.postMessage({ type: action, projectId: currentProjectId, ...detail, at: Date.now() });
    } catch {}
  }
  if (assetsChannel) {
    assetsChannel.onmessage = event => {
      const msg = event?.data;
      if (msg && msg.projectId === currentProjectId && currentProjectId) {
        selectProject(currentProjectId);
      }
    };
  }

  function isImageOrRenderDoc(d) {
    if (!d) return false;
    return d.type === 'render' || !!d.sourcePdf || /^image\//i.test(d.mime || '') || /\.(jpg|jpeg|png|webp|gif)$/i.test(d.name || '');
  }

  function updateSidebarDocs(docs) {
    const sumEl = byId('sidebar-doc-summary');
    if (sumEl) sumEl.textContent = `${docs.length} tài liệu`;
    const listEl = byId('sidebar-docs-list');
    if (!listEl) return;
    if (!docs.length) {
      listEl.innerHTML = '<div style="font-size: 11px; color: var(--gd-muted-2);">Chưa có tài liệu</div>';
      return;
    }
    const listDocs = docs.filter(d => !isImageOrRenderDoc(d));
    const renderDocs = docs.filter(d => isImageOrRenderDoc(d));
    let html = listDocs.map(d => `
      <div class="sidebar-doc-pill" title="${escape(d.name)}">
        <span>${GDHomeShell.icon(d.type === 'quote' ? 'clipboard-list' : 'ruler')}</span>
        <span style="overflow: hidden; text-overflow: ellipsis;">${escape(d.name)}</span>
      </div>
    `).join('');
    if (renderDocs.length) {
      html += `<div class="sidebar-doc-pill" title="Nhóm ảnh 3D & trang tách từ PDF"><span>${GDHomeShell.icon('palette')}</span><span>${renderDocs.length} ảnh 3D / trang tách PDF</span></div>`;
    }
    listEl.innerHTML = html;
  }

  const renderThumbnails = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      renderThumbnails.unobserve(target);
      fetchAssetBlobUrl(target.dataset.hubThumbnail).then(url => {
        if (target.isConnected) target.src = url;
        else URL.revokeObjectURL(url);
      }).catch(() => { target.hidden = true; });
    }
  });
  function clearDocumentThumbnails(root) {
    if (!root) return;
    for (const image of root.querySelectorAll('[data-hub-thumbnail]')) {
      renderThumbnails.unobserve(image);
      if (image.src.startsWith('blob:')) URL.revokeObjectURL(image.src);
    }
  }

  function applyLocalDocumentsUpdate(nextDocs) {
    if (!currentProject) return;
    currentProject.hub ||= {};
    currentProject.hub.documents = nextDocs;
    if (currentProject.stats?.hub) {
      currentProject.stats.hub.totalDocuments = nextDocs.length;
      currentProject.stats.hub.quoteDocuments = nextDocs.filter(d => d.type === 'quote').length;
      currentProject.stats.hub.drawingDocuments = nextDocs.filter(d => d.type === 'drawing').length;
      currentProject.stats.hub.renderDocuments = nextDocs.filter(d => d.type === 'render').length;
      renderOverview(currentProject);
    }
    renderDocuments(nextDocs);
    render3DGallery(nextDocs);
  }

  function renderDocuments(docs) {
    const tbody = byId('documents-tbody');
    clearDocumentThumbnails(tbody);
    byId('docs-count-label').textContent = `${docs.length} tài liệu`;
    updateSidebarDocs(docs);

    const listDocs = docs.filter(d => !isImageOrRenderDoc(d));
    const renderDocs = docs.filter(d => isImageOrRenderDoc(d));

    if (!listDocs.length) {
      tbody.innerHTML = renderDocs.length
        ? '<tr><td colspan="7" class="empty-cell">Chưa có tệp hợp đồng, báo giá hoặc bản vẽ HSKT (các ảnh 3D / trang tách từ PDF hiển thị ở lưới bên dưới).</td></tr>'
        : '<tr><td colspan="7" class="empty-cell">Chưa có tài liệu nào được tải lên.</td></tr>';
      return;
    }

    const typeBadges = {
      quote: '<span class="badge badge-quote">Báo giá / HĐ</span>',
      drawing: '<span class="badge badge-drawing">Bản vẽ HSKT</span>',
      render: '<span class="badge badge-render">Phối cảnh 3D</span>'
    };

    tbody.innerHTML = listDocs.map(d => {
      const sizeStr = (d.size / (1024 * 1024) >= 1)
        ? (d.size / (1024 * 1024)).toFixed(2) + ' MB'
        : (d.size / 1024).toFixed(1) + ' KB';
      const timeStr = new Date(d.uploadedAt).toLocaleString('vi-VN');
      const verBadge = `<span class="badge badge-version" title="Xem lịch sử phiên bản">v${d.version || 1}</span>`;
      return `
        <tr data-doc-id="${escape(d.id)}">
          <td>${typeBadges[d.type] || d.type}</td>
          <td>${d.thumbAssetKey ? '<img class="hub-render-thumbnail" alt="" data-hub-thumbnail="' + escape(d.thumbAssetKey) + '">' : ''}<strong>${escape(d.name)}</strong>${d.aiSkipped ? '<br><small style="color:#b45309">⚠ ' + escape(d.aiSkipped) + '</small>' : ''}</td>
          <td>${escape(d.room || 'Cả nhà')}</td>
          <td>${sizeStr}</td>
          <td>${verBadge}</td>
          <td>${timeStr}</td>
          <td style="text-align: center;">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.viewDoc('${d.assetKey}', '${escape(d.name)}', '${d.type}')">Xem</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.downloadAsset('${d.assetKey}', '${escape(d.name)}')">Tải</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.deleteDoc('${d.id}')">Xoá</button>
          </td>
        </tr>
      `;
    }).join('');
    tbody.querySelectorAll('[data-hub-thumbnail]').forEach(img => renderThumbnails.observe(img));
  }

  window.openRenderLightbox = docId => {
    const docs = (currentProject?.hub?.documents || []).filter(isImageOrRenderDoc);
    if (!docs.length) return;
    const initialIndex = Math.max(0, docs.findIndex(d => d.id === docId));
    const blobUrls = new Set();
    if (window.GDHomeShell?.lightbox) {
      let currentTitleEl = null;
      const dlg = GDHomeShell.lightbox({
        title: docs[initialIndex]?.name || 'Ảnh phối cảnh 3D',
        count: () => docs.length,
        initialIndex,
        render(idx, figure) {
          const item = docs[idx];
          if (!item) return;
          if (currentTitleEl) currentTitleEl.textContent = item.name;
          figure.innerHTML = '<p style="color:#cbd5e1;padding:20px">Đang tải ảnh...</p>';
          fetchAssetBlobUrl(item.assetKey).then(url => {
            blobUrls.add(url);
            figure.innerHTML = `<img src="${url}" alt="${escape(item.name)}">`;
          }).catch(err => {
            figure.innerHTML = `<p style="color:#fca5a5;padding:20px">Lỗi tải ảnh: ${escape(err.message)}</p>`;
          });
        },
        async remove(idx) {
          const item = docs[idx];
          if (!item) return false;
          if (!await GDHomeShell.confirm(`Xoá ảnh "${item.name}"?`)) return false;
          docs.splice(idx, 1);
          window.deleteDoc(item.id, true);
          return true;
        },
        onClose() {
          blobUrls.forEach(u => URL.revokeObjectURL(u));
          blobUrls.clear();
        }
      });
      currentTitleEl = dlg?.querySelector('h2') || null;
      return;
    }
    const target = docs[initialIndex];
    if (target) window.viewDoc(target.assetKey, target.name, 'render');
  };

  window.viewDoc = async (assetKey, name, type) => {
    if (type === 'render') {
      const match = (currentProject?.hub?.documents || []).find(d => d.assetKey === assetKey);
      if (match && window.GDHomeShell?.lightbox) return window.openRenderLightbox(match.id);
    }
    const dialog = byId('preview-dialog');
    byId('preview-title').textContent = name;
    const body = byId('preview-body');
    body.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--gd-muted-2);">Đang mở tệp...</p>';
    dialog.showModal();

    try {
      const blobUrl = await fetchAssetBlobUrl(assetKey);
      if (type === 'render' || /\.(jpg|jpeg|png|webp)$/i.test(name)) {
        body.innerHTML = `<img src="${blobUrl}" alt="${escape(name)}" style="max-width: 100%; max-height: 75vh; display: block; margin: auto; object-fit: contain;">`;
      } else if (type === 'drawing' || /\.pdf$/i.test(name)) {
        body.innerHTML = `<iframe src="${blobUrl}" frameborder="0" style="width: 100%; height: 75vh;"></iframe>`;
      } else {
        body.innerHTML = `<div style="padding: 20px; text-align: center;"><p>Tệp bảng tính / báo giá.</p><button type="button" class="btn btn-primary" onclick="window.downloadAsset('${assetKey}', '${escape(name)}')"><i data-lucide="download"></i> Tải xuống ${escape(name)}</button></div>`;
      }
    } catch (err) {
      body.innerHTML = `<p style="padding: 20px; text-align: center; color: var(--gd-danger);">Lỗi: ${escape(err.message)}</p>`;
    }
  };

  window.deleteDoc = async (docId, skipConfirm = false) => {
    if (!skipConfirm && !await GDHomeShell.confirm('Bạn chắc chắn muốn xoá tài liệu này?')) return;
    const prevDocs = [...(currentProject?.hub?.documents || [])];
    const removed = prevDocs.find(d => d.id === docId);
    const nextDocs = prevDocs.filter(d => d.id !== docId);
    // Cập nhật giao diện NGAY lập tức, không chờ F5
    applyLocalDocumentsUpdate(nextDocs);
    broadcastAssetsChange('delete', { documentId: docId, assetKey: removed?.assetKey });
    try {
      const res = await api('/api/project-hub/documents/delete', { projectId: currentProjectId, documentId: docId });
      if (Array.isArray(res?.documents)) applyLocalDocumentsUpdate(res.documents);
      toast('Đã xoá tài liệu.');
    } catch (err) {
      applyLocalDocumentsUpdate(prevDocs);
      toast('Lỗi xoá tài liệu: ' + err.message);
    }
  };

  async function reorderRenderDocs(draggedId, targetId) {
    if (!draggedId || !targetId || draggedId === targetId) return;
    const allDocs = [...(currentProject?.hub?.documents || [])];
    const fromIdx = allDocs.findIndex(d => d.id === draggedId);
    const toIdx = allDocs.findIndex(d => d.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = allDocs.splice(fromIdx, 1);
    allDocs.splice(toIdx, 0, moved);
    applyLocalDocumentsUpdate(allDocs);
    broadcastAssetsChange('reorder', { documentIds: allDocs.map(d => d.id) });
    try {
      await api('/api/project-hub/documents/reorder', {
        projectId: currentProjectId,
        documentIds: allDocs.map(d => d.id)
      });
    } catch (err) {
      toast('Lỗi lưu thứ tự ảnh: ' + err.message);
    }
  }

  // ---------------------------------------------------------------------------
  // GĐ18B.2: Lưới Thumbnail 120px cho ảnh 3D & trang tách từ PDF (lightbox, xoá ngay, kéo đổi thứ tự)
  // ---------------------------------------------------------------------------
  function render3DGallery(docs) {
    const container = byId('renders-gallery-container');
    const countLabel = byId('renders-count-label');
    if (!container) return;
    clearDocumentThumbnails(container);

    const renderDocs = docs.filter(isImageOrRenderDoc);
    if (countLabel) countLabel.textContent = `${renderDocs.length} ảnh 3D`;

    if (!renderDocs.length) {
      container.innerHTML = '<p class="empty-cell">Chưa có ảnh phối cảnh 3D hoặc trang tách từ PDF nào. Kéo thả file ảnh (.jpg, .png, .webp) hoặc file PDF 3D cả căn vào khung phía trên.</p>';
      return;
    }

    // Gom theo nguồn PDF hoặc theo phòng
    const groupMap = new Map();
    renderDocs.forEach(d => {
      const key = d.sourcePdf ? `Tách từ PDF: ${d.sourcePdf}` : (d.room || 'Phối cảnh 3D');
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key).push(d);
    });

    let html = '';
    for (const [groupTitle, items] of groupMap.entries()) {
      html += `
        <div class="renders-room-group">
          <div class="renders-room-title">
            <span>${escape(groupTitle)} (${items.length} ảnh)</span>
            <small class="renders-drag-hint">Kéo thả để đổi thứ tự · Bấm ảnh để xem lớn</small>
          </div>
          <div class="renders-card-grid hub-thumb-grid-120">
            ${items.map(d => {
              const detected = d.extractedPages?.[0]?.items || d.detectedItems || [];
              const subStr = detected.length > 0
                ? `AI: ${detected.join(', ')}`
                : (d.sourcePdf ? `Trang ${d.pageNumber || 1}` : (d.room || '3D'));
              const thumbKey = d.thumbAssetKey || d.assetKey;
              return `
                <div class="render-card hub-thumb-card" draggable="true" data-render-doc-id="${escape(d.id)}">
                  <div class="render-card-thumb-wrap hub-thumb-120" onclick="window.openRenderLightbox('${escape(d.id)}')">
                    <img class="render-card-thumb" alt="${escape(d.name)}" data-hub-thumbnail="${escape(thumbKey)}">
                    <button type="button" class="hub-thumb-del" title="Xoá ảnh này" aria-label="Xoá ${escape(d.name)}" onclick="event.stopPropagation(); window.deleteDoc('${escape(d.id)}')">×</button>
                  </div>
                  <div class="render-card-info">
                    <div class="render-card-name" title="${escape(d.name)}">${escape(d.name)}</div>
                    <div class="render-card-items" title="${escape(subStr)}">${escape(subStr)}</div>
                    <button type="button" class="btn btn-outline btn-sm render-card-btn" onclick="window.openAssignRenderModal('${escape(d.assetKey)}', '${escape(thumbKey)}')">
                      <i data-lucide="tag"></i> Gắn Chốt mã
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    container.innerHTML = html;
    container.querySelectorAll('[data-hub-thumbnail]').forEach(img => renderThumbnails.observe(img));

    // Gắn sự kiện kéo đổi thứ tự (drag & drop)
    let draggedId = null;
    container.querySelectorAll('[data-render-doc-id]').forEach(card => {
      card.ondragstart = e => {
        draggedId = card.dataset.renderDocId;
        card.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          try { e.dataTransfer.setData('text/plain', draggedId); } catch {}
        }
      };
      card.ondragend = () => {
        draggedId = null;
        container.querySelectorAll('.is-dragging,.is-drop-target').forEach(el => el.classList.remove('is-dragging', 'is-drop-target'));
      };
      card.ondragover = e => {
        e.preventDefault();
        if (draggedId && draggedId !== card.dataset.renderDocId) card.classList.add('is-drop-target');
      };
      card.ondragleave = () => card.classList.remove('is-drop-target');
      card.ondrop = e => {
        e.preventDefault();
        card.classList.remove('is-drop-target');
        const fromId = draggedId || e.dataTransfer?.getData('text/plain');
        const toId = card.dataset.renderDocId;
        if (fromId && toId && fromId !== toId) reorderRenderDocs(fromId, toId);
      };
    });
  }

  let activeAssignAssetKey = null;
  window.openAssignRenderModal = async (assetKey, thumbKey) => {
    activeAssignAssetKey = assetKey;
    const dialog = byId('assign-render-dialog');
    if (!dialog) return;

    byId('assign-render-asset-key').value = assetKey;
    const previewImg = byId('assign-render-preview');
    try {
      const url = await fetchAssetBlobUrl(thumbKey || assetKey);
      previewImg.src = url;
    } catch {}

    const sheets = currentProject?.materialsSheets || [];
    const sheetSel = byId('assign-render-sheet-select');
    sheetSel.innerHTML = '';

    if (!sheets.length) {
      sheetSel.innerHTML = '<option value="">-- Dự án chưa có bảng Chốt mã --</option>';
      toast('Dự án chưa có bảng Chốt mã nào. Hãy tạo bảng chốt mã ở bước 4 trước.');
      dialog.showModal();
      return;
    }

    sheets.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.title || 'Bảng chốt mã';
      sheetSel.appendChild(opt);
    });

    const updateTargetOptions = () => {
      const selSheetId = sheetSel.value;
      const targetSheet = sheets.find(s => s.id === selSheetId);
      const rowSel = byId('assign-render-row-select');
      const grpSel = byId('assign-render-group-select');
      rowSel.innerHTML = '';
      grpSel.innerHTML = '';

      if (!targetSheet) return;

      const groups = targetSheet.groups || [];
      groups.forEach(g => {
        const gOpt = document.createElement('option');
        gOpt.value = g.name;
        gOpt.textContent = `Nhóm: ${g.name} (${g.rows?.length || 0} mục)`;
        grpSel.appendChild(gOpt);

        (g.rows || []).forEach(r => {
          const rOpt = document.createElement('option');
          rOpt.value = r.id;
          rOpt.textContent = `[${g.name}] ${r.name}`;
          rowSel.appendChild(rOpt);
        });
      });
    };

    sheetSel.onchange = updateTargetOptions;
    updateTargetOptions();

    const modeSel = byId('assign-render-mode');
    const rowField = byId('assign-row-field');
    const grpField = byId('assign-group-field');

    modeSel.onchange = () => {
      if (modeSel.value === 'group') {
        rowField.style.display = 'none';
        grpField.style.display = 'block';
      } else {
        rowField.style.display = 'block';
        grpField.style.display = 'none';
      }
    };
    modeSel.value = 'row';
    rowField.style.display = 'block';
    grpField.style.display = 'none';

    dialog.showModal();
  };

  function initAssignRenderForm() {
    const form = byId('assign-render-form');
    if (!form) return;
    form.onsubmit = async e => {
      e.preventDefault();
      const sheetId = byId('assign-render-sheet-select').value;
      if (!sheetId) return toast('Vui lòng chọn bảng Chốt mã.');

      const mode = byId('assign-render-mode').value;
      const payload = {
        projectId: currentProjectId,
        assetKey: activeAssignAssetKey,
        sheetId
      };
      if (mode === 'group') {
        payload.groupName = byId('assign-render-group-select').value;
      } else {
        payload.rowId = byId('assign-render-row-select').value;
      }

      try {
        const res = await api('/api/project-hub/renders/assign-to-materials', payload);
        byId('assign-render-dialog').close();
        toast(`Đã gắn ảnh vào ${res.assignedCount || 1} hạng mục Chốt mã thành công!`);
        await selectProject(currentProjectId);
      } catch (err) {
        toast('Lỗi gắn ảnh: ' + err.message);
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Báo giá: Danh sách hạng mục chuẩn hoá (11.3)
  // ---------------------------------------------------------------------------
  function initQuoteActions() {
    byId('btn-parse-from-doc').onclick = async () => {
      const docs = currentProject?.hub?.documents || [];
      const quoteDoc = docs.find(d => d.type === 'quote');
      if (!quoteDoc) {
        toast('Chưa có tệp Báo giá nào trong Hồ sơ. Hãy tải lên file Excel hoặc CSV ở bước 1.');
        return;
      }
      toast('Đang đọc tệp báo giá...');
      try {
        const res = await fetch(`/api/project-hub/assets/${quoteDoc.assetKey}`, { headers: authHeaders(false) });
        const buf = await res.arrayBuffer();

        let rows = [];
        if (window.XLSX) {
          const book = window.XLSX.read(buf, { type: 'array' });
          const firstSheet = book.Sheets[book.SheetNames[0]];
          rows = window.XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
        } else {
          const txt = new TextDecoder().decode(buf);
          rows = txt.split(/\r?\n/).map(l => l.split(/[,\t;]/));
        }

        const parsed = await api('/api/project-hub/quote/parse', { rows });
        renderQuoteItems(parsed.items || []);
        toast(`Đã đọc được ${parsed.items?.length || 0} hạng mục từ báo giá! Nhớ bấm Lưu để đồng bộ.`);
      } catch (err) {
        toast('Lỗi đọc file báo giá: ' + err.message);
      }
    };

    GDHomeShell.onMenu(document, 'tr[data-doc-id]', el => { const d = (currentProject?.hub?.documents || []).find(x => x.id === el.dataset.docId); return d && [d.name, [...GDHomeShell.rowActs(el), ['Copy tên tệp', () => GDHomeShell.copyText(d.name)]]]; });
    GDHomeShell.onMenu(document, '[data-render-doc-id]', el => {
      const d = (currentProject?.hub?.documents || []).find(x => x.id === el.dataset.renderDocId); if (!d) return;
      return [d.name, [['Xem lớn', () => window.openRenderLightbox(d.id)], ['Tải ảnh gốc', () => window.downloadAsset(d.assetKey, d.name)], ['Copy tên ảnh', () => GDHomeShell.copyText(d.name)], ...GDHomeShell.rowActs(el)]];
    });
    GDHomeShell.onMenu(byId('findings-tbody'), 'tr[data-finding-id]', el => [el.cells[2].textContent, [...GDHomeShell.pickActs(el.querySelector('select'), 'Chuyển'), '-', ['Copy nội dung', () => GDHomeShell.copyText([1, 2, 3, 4].map(i => el.cells[i].textContent.trim()).join(' · '))]]]);
    GDHomeShell.onMenu(byId('quote-tbody'), 'tr:not(.empty-row)', el => {
      const fields = el.querySelectorAll('input,select'); if (fields.length < 10) return;
      const row = keep => { const next = el.cloneNode(true); delete next.dataset.id; next.querySelectorAll('input,select').forEach((x, i) => { x.value = keep || [3, 4, 7].includes(i) ? fields[i].value : i === 6 ? 1 : i > 7 ? 0 : ''; }); el.after(next); next.querySelectorAll('input')[2].focus(); };
      return [fields[2].value || 'Dòng báo giá', [['Thêm dòng bên dưới', () => row(false)], ['Nhân đôi dòng', () => row(true)], el.previousElementSibling && ['Đưa lên', () => el.previousElementSibling.before(el)], el.nextElementSibling && ['Đưa xuống', () => el.nextElementSibling.after(el)], ['Xoá dòng', () => el.remove(), {danger: true}]]];
    });
    byId('btn-add-quote-item').onclick = () => {
      const tbody = byId('quote-tbody');
      const emptyRow = tbody.querySelector('.empty-row');
      if (emptyRow) tbody.innerHTML = '';

      const count = tbody.querySelectorAll('tr').length + 1;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><input type="text" value="${count}" style="width: 40px;"></td>
        <td><input type="text" value="" style="width: 80px;" placeholder="Mã"></td>
        <td><input type="text" value="" style="width: 100%; min-width: 140px;" placeholder="Tên hạng mục"></td>
        <td><input type="text" value="Phòng khách" style="width: 100px;"></td>
        <td>
          <select style="width: 130px;">
            <option value="Đồ gỗ nội thất">Đồ gỗ nội thất</option>
            <option value="Phần thô & Xây trát">Phần thô & Xây trát</option>
            <option value="Điện nước (MEP)">Điện nước (MEP)</option>
            <option value="Trần & Sơn bả">Trần & Sơn bả</option>
            <option value="Ốp lát đá & gạch">Ốp lát đá & gạch</option>
            <option value="Đồ rời & Sofa/Rèm">Đồ rời & Sofa/Rèm</option>
            <option value="Thiết bị & Phụ kiện">Thiết bị & Phụ kiện</option>
            <option value="Nhôm kính & Cửa">Nhôm kính & Cửa</option>
          </select>
        </td>
        <td><input type="text" value="" style="width: 100%; min-width: 120px;" placeholder="Quy cách"></td>
        <td><input type="number" step="any" value="1" style="width: 60px;"></td>
        <td><input type="text" value="bộ" style="width: 50px;"></td>
        <td><input type="number" step="any" value="0" style="width: 80px;"></td>
        <td><input type="number" step="any" value="0" style="width: 90px;"></td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('tr').remove()">×</button>
        </td>
      `;
      tbody.appendChild(tr);
    };

    byId('btn-save-quote-items').onclick = async () => {
      if (!currentProjectId) return;
      const trs = byId('quote-tbody').querySelectorAll('tr');
      const items = [];
      trs.forEach(tr => {
        const inputs = tr.querySelectorAll('input, select');
        if (inputs.length < 10) return;
        const name = inputs[2].value.trim();
        if (!name) return;
        items.push({
          id: tr.dataset.id || undefined,
          stt: inputs[0].value.trim(),
          code: inputs[1].value.trim(),
          name,
          room: inputs[3].value.trim() || 'Cả nhà',
          category: inputs[4].value,
          spec: inputs[5].value.trim(),
          qty: parseFloat(inputs[6].value) || 1,
          unit: inputs[7].value.trim() || 'bộ',
          unitPrice: parseFloat(inputs[8].value) || 0,
          amount: parseFloat(inputs[9].value) || 0
        });
      });

      try {
        await api('/api/project-hub/quote/save', { projectId: currentProjectId, items });
        toast('Đã lưu bảng báo giá thành công!');
        await selectProject(currentProjectId);
      } catch (err) {
        toast('Lỗi lưu báo giá: ' + err.message);
      }
    };
  }

  function renderQuoteItems(items) {
    const tbody = byId('quote-tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="11" class="empty-cell">Chưa có danh sách hạng mục. Bấm "Đọc từ Báo giá đã tải" hoặc "+ Thêm dòng mới".</td></tr>';
      return;
    }

    tbody.innerHTML = items.map((it, idx) => `
      <tr data-id="${it.id}">
        <td><input type="text" value="${escape(it.stt || idx + 1)}" style="width: 40px;"></td>
        <td><input type="text" value="${escape(it.code || '')}" style="width: 80px;"></td>
        <td><input type="text" value="${escape(it.name || '')}" style="width: 100%; min-width: 140px;"></td>
        <td><input type="text" value="${escape(it.room || 'Cả nhà')}" style="width: 100px;"></td>
        <td>
          <select style="width: 130px;">
            <option value="Đồ gỗ nội thất" ${it.category === 'Đồ gỗ nội thất' ? 'selected' : ''}>Đồ gỗ nội thất</option>
            <option value="Phần thô & Xây trát" ${it.category === 'Phần thô & Xây trát' ? 'selected' : ''}>Phần thô & Xây trát</option>
            <option value="Điện nước (MEP)" ${it.category === 'Điện nước (MEP)' ? 'selected' : ''}>Điện nước (MEP)</option>
            <option value="Trần & Sơn bả" ${it.category === 'Trần & Sơn bả' ? 'selected' : ''}>Trần & Sơn bả</option>
            <option value="Ốp lát đá & gạch" ${it.category === 'Ốp lát đá & gạch' ? 'selected' : ''}>Ốp lát đá & gạch</option>
            <option value="Đồ rời & Sofa/Rèm" ${it.category === 'Đồ rời & Sofa/Rèm' ? 'selected' : ''}>Đồ rời & Sofa/Rèm</option>
            <option value="Thiết bị & Phụ kiện" ${it.category === 'Thiết bị & Phụ kiện' ? 'selected' : ''}>Thiết bị & Phụ kiện</option>
            <option value="Nhôm kính & Cửa" ${it.category === 'Nhôm kính & Cửa' ? 'selected' : ''}>Nhôm kính & Cửa</option>
          </select>
        </td>
        <td><input type="text" value="${escape(it.spec || '')}" style="width: 100%; min-width: 120px;"></td>
        <td><input type="number" step="any" value="${it.qty || 1}" style="width: 60px;"></td>
        <td><input type="text" value="${escape(it.unit || 'bộ')}" style="width: 50px;"></td>
        <td><input type="number" step="any" value="${it.unitPrice || 0}" style="width: 80px;"></td>
        <td><input type="number" step="any" value="${it.amount || 0}" style="width: 90px;"></td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-danger btn-sm" onclick="this.closest('tr').remove()">×</button>
        </td>
      </tr>
    `).join('');
  }

  // ---------------------------------------------------------------------------
  // B3: AI phân tích chạy nền (background job) phía server, không ngắt khi chuyển trang
  // ---------------------------------------------------------------------------
  let activeReviewPollTimer = null;

  async function pollReviewJob(jobId, projectId) {
    if (activeReviewPollTimer) clearInterval(activeReviewPollTimer);

    const btnAi = byId('btn-ai-review');
    const btnMain = byId('btn-main-review');
    const updateBtnText = (text, disabled) => {
      const set = btn => { if (btn) { btn.innerHTML = (disabled ? '' : GDHomeShell.icon('scan-search')) + escape(text); btn.disabled = disabled; } };
      set(btnAi); set(btnMain);
    };

    activeReviewPollTimer = setInterval(async () => {
      try {
        const res = await api(`/api/project-hub/jobs/status?jobId=${encodeURIComponent(jobId)}`, null, 'GET');
        const job = res.job;
        if (!job) return;

        if (job.status === 'running') {
          updateBtnText(`⏳ Đang soát (${job.progress}%)...`, true);
          if (window.GDHomeShell?.aiNotice) {
            GDHomeShell.aiNotice('shell-hub-active-job', {
              state: 'running',
              body: GDHomeShell.hubJobBody ? GDHomeShell.hubJobBody(job) : `<strong>${escape(job.projectName || 'Dự án')}</strong>: ${escape(job.step)} (${job.progress}%)`,
              label: 'Huỷ',
              onAction: async () => {
                if (!await GDHomeShell.confirm('Huỷ phân tích AI?')) return;
                await api('/api/project-hub/jobs/cancel', { jobId });
              }
            });
          }
        } else if (job.status === 'done') {
          clearInterval(activeReviewPollTimer);
          activeReviewPollTimer = null;
          updateBtnText('Soát bản vẽ', false);
          toast(job.warnings?.length ? `AI đã soát xong, còn ${job.warnings.length} phần chưa đọc được (xem chi tiết ở thông báo).` : 'AI đã hoàn tất soát hồ sơ và tự động tạo đề xuất Tiến độ & Chốt mã!');
          if (window.GDHomeShell?.aiNotice) {
            GDHomeShell.aiNotice('shell-hub-active-job', {
              state: 'done',
              body: GDHomeShell.hubJobBody ? GDHomeShell.hubJobBody(job) : `<strong>${escape(job.projectName || 'Dự án')}</strong>: AI đã hoàn tất soát bản vẽ & tự động tạo đề xuất!`,
              label: 'Xem kết quả',
              onAction: () => {
                const tab = document.querySelector('[data-tab="tab-review"]');
                if (tab) tab.click();
              }
            });
          }
          if (projectId === currentProjectId) {
            await selectProject(projectId);
            const tabBtn = document.querySelector('[data-tab="tab-review"]');
            if (tabBtn) tabBtn.click();
          }
        } else if (job.status === 'error') {
          clearInterval(activeReviewPollTimer);
          activeReviewPollTimer = null;
          updateBtnText('Soát bản vẽ', false);
          toast('Lỗi khi soát bản vẽ: ' + (job.error || ''));
          if (window.GDHomeShell?.aiNotice) {
            GDHomeShell.aiNotice('shell-hub-active-job', {
              state: 'error',
              body: GDHomeShell.hubJobBody ? GDHomeShell.hubJobBody(job) : `<strong>${escape(job.projectName || 'Dự án')}</strong>: ${escape(job.error || 'Lỗi phân tích')}`,
              ...(GDHomeShell.hubJobRetryAction ? GDHomeShell.hubJobRetryAction(job,() => runReview()) : {label:'Thử lại',onAction:() => runReview()})
            });
          }
        } else if (job.status === 'cancelled') {
          clearInterval(activeReviewPollTimer);
          activeReviewPollTimer = null;
          updateBtnText('Soát bản vẽ', false);
          toast('Đã huỷ tiến trình phân tích AI.');
        }
      } catch (err) {
        // Tiến trình đã mất (máy chủ khởi động lại) thì dừng thăm dò, không lặp mãi.
        if (err?.status === 404 || /không còn|Không tìm thấy job/i.test(err?.message || '')) {
          clearInterval(activeReviewPollTimer);
          activeReviewPollTimer = null;
          updateBtnText('Soát bản vẽ', false);
          toast(err.message || 'Tiến trình soát đã dừng. Hãy chạy lại.');
          const notice = document.getElementById('shell-hub-active-job');
          if (notice) notice.style.display = 'none';
        }
      }
    }, 2000);
  }

  async function runReview() {
    if (!currentProjectId) {
      toast('Vui lòng chọn hoặc tạo dự án trước.');
      return;
    }
    toast('Đang khởi động tiến trình AI phân tích chạy nền...');

    try {
      const res = await api('/api/project-hub/jobs/start', {
        projectId: currentProjectId,
        autoPush: true
      });
      const job = res.job;
      toast('AI đang bắt đầu phân tích trong nền. Bạn có thể chuyển trang thoải mái.');
      pollReviewJob(job.id, currentProjectId);
    } catch (err) {
      toast('Lỗi khởi động AI: ' + err.message);
      if (window.GDHomeShell?.aiNotice) {
        GDHomeShell.aiNotice('shell-hub-active-job', {
          state: 'error',
          body: err.message,
          label: 'Thử lại',
          onAction: () => runReview()
        });
      }
    }
  }

  function initReviewActions() {
    byId('btn-run-review').onclick = () => runReview();

    byId('btn-download-annotated-pdf').onclick = () => {
      if (!annotatedAssetKey) return;
      const projName = currentProject?.name || 'du-an';
      window.downloadAsset(annotatedAssetKey, `GDHOME-Bao-Cao-Soat-${projName}.pdf`);
    };
  }

  function renderFindings(findings, summary) {
    const tbody = byId('findings-tbody');
    annotatedAssetKey = summary?.annotatedAssetKey || null;
    byId('btn-download-annotated-pdf').disabled = !annotatedAssetKey;
    const btnFileExport = byId('btn-file-export-pdf');
    if (btnFileExport) btnFileExport.disabled = !annotatedAssetKey;

    const highCount = findings.filter(f => f.severity === 'high').length;
    const medCount = findings.filter(f => f.severity === 'medium').length;
    const okCount = (currentProject?.hub?.quoteItems?.length || 0) - highCount - medCount;

    byId('badge-count-high').textContent = `${highCount} thiếu bản vẽ / sai lệch`;
    byId('badge-count-med').textContent = `${medCount} thiếu phối cảnh 3D`;
    byId('badge-count-ok').textContent = `${Math.max(0, okCount)} hợp lệ`;

    if (!findings.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Chưa có phát hiện nào. Hãy bấm "Chạy Soát Bằng AI" để đối chiếu bản vẽ & 3D.</td></tr>';
      return;
    }

    const sevLabels = {
      high: '<span class="badge badge-high">Cao</span>',
      medium: '<span class="badge badge-med">Trung bình</span>',
      low: '<span class="badge">ℹ Thấp</span>'
    };

    tbody.innerHTML = findings.map(f => `
      <tr data-finding-id="${f.id}">
        <td>${sevLabels[f.severity] || f.severity}</td>
        <td><strong>${escape(f.room || 'Cả nhà')}</strong></td>
        <td>${escape(f.title)}</td>
        <td style="font-size: 13px; color: var(--gd-text-2);">${escape(f.detail)}</td>
        <td style="text-align: center;">Trang ${f.pageNumber || 1}</td>
        <td>
          <select class="form-select form-select-sm" onchange="window.updateFindingStatus('${f.id}', this.value)">
            <option value="open" ${f.status === 'open' ? 'selected' : ''}>Chưa xử lý</option>
            <option value="resolved" ${f.status === 'resolved' ? 'selected' : ''}>Đã xử lý</option>
            <option value="ignored" ${f.status === 'ignored' ? 'selected' : ''}>Bỏ qua</option>
          </select>
        </td>
        <td>
          <input type="text" value="${escape(f.note || '')}" placeholder="Ghi chú phản hồi..." style="width: 100%; font-size: 12px;" onblur="window.updateFindingNote('${f.id}', this.value)">
        </td>
      </tr>
    `).join('');
  }

  window.updateFindingStatus = async (id, status) => {
    try {
      await api('/api/project-hub/review/update', { projectId: currentProjectId, findingId: id, status });
      toast('Đã cập nhật trạng thái.');
    } catch (err) {
      toast('Lỗi cập nhật: ' + err.message);
    }
  };

  window.updateFindingNote = async (id, note) => {
    try {
      await api('/api/project-hub/review/update', { projectId: currentProjectId, findingId: id, note });
    } catch (err) {
      toast('Lỗi lưu ghi chú: ' + err.message);
    }
  };

  // ---------------------------------------------------------------------------
  // Đề xuất 2 chiều: Tiến độ & Chốt mã (11.5)
  // ---------------------------------------------------------------------------
  function initPushActions() {
    byId('btn-preview-schedule').onclick = async () => {
      if (!currentProjectId) return;
      try {
        const res = await api('/api/project-hub/push/schedule', { projectId: currentProjectId, apply: false });
        renderScheduleProposal(res.proposal);
        byId('btn-apply-schedule').disabled = false;
      } catch (err) {
        toast('Lỗi tạo đề xuất tiến độ: ' + err.message);
      }
    };

    byId('btn-apply-schedule').onclick = async () => {
      if (!currentProjectId) return;
      if (!await GDHomeShell.confirm('Đẩy danh sách công việc này vào Lập tiến độ của dự án?')) return;
      try {
        await api('/api/project-hub/push/schedule', { projectId: currentProjectId, apply: true });
        toast('Đã đẩy thành công sang Tiến độ thi công!');
        byId('btn-apply-schedule').disabled = true;
        await selectProject(currentProjectId);
      } catch (err) {
        toast('Lỗi đẩy sang tiến độ: ' + err.message);
      }
    };

    byId('btn-preview-materials').onclick = async () => {
      if (!currentProjectId) return;
      try {
        const res = await api('/api/project-hub/push/materials', { projectId: currentProjectId, apply: false });
        renderMaterialsProposal(res.proposal);
        byId('btn-apply-materials').disabled = false;
      } catch (err) {
        toast('Lỗi tạo đề xuất vật liệu: ' + err.message);
      }
    };

    byId('btn-apply-materials').onclick = async () => {
      if (!currentProjectId) return;
      if (!await GDHomeShell.confirm('Tạo bảng Chốt mã vật liệu mới cho dự án này từ các nhóm đã đề xuất?')) return;
      try {
        await api('/api/project-hub/push/materials', { projectId: currentProjectId, apply: true });
        toast('Đã đẩy thành công sang Chốt mã vật liệu!');
        byId('btn-apply-materials').disabled = true;
        await selectProject(currentProjectId);
      } catch (err) {
        toast('Lỗi đẩy sang chốt mã: ' + err.message);
      }
    };
  }

  function resetProposals() {
    byId('schedule-proposal-list').innerHTML = '<p class="empty-cell">Bấm "Xem trước đề xuất tiến độ" để tạo danh sách công việc.</p>';
    byId('btn-apply-schedule').disabled = true;
    byId('materials-proposal-list').innerHTML = '<p class="empty-cell">Bấm "Xem trước đề xuất vật liệu" để lọc và nhóm danh mục.</p>';
    byId('btn-apply-materials').disabled = true;
  }

  function renderScheduleProposal(proposal) {
    const list = byId('schedule-proposal-list');
    const tasks = proposal?.tasks || [];
    if (!tasks.length) {
      list.innerHTML = '<p class="empty-cell">Không có công việc nào được tạo.</p>';
      return;
    }

    list.innerHTML = `
      <div style="margin-bottom: 10px; font-weight: 600; color: var(--gd-ink);">Giai đoạn: ${escape(proposal.calendar?.name)}</div>
      <table class="data-table" style="font-size: 13px;">
        <thead>
          <tr>
            <th style="width: 40px;">STT</th>
            <th>Tên công việc</th>
            <th style="width: 90px;">Bắt đầu</th>
            <th style="width: 90px;">Kết thúc</th>
            <th style="width: 80px;">Liên kết</th>
            <th style="width: 90px;">Hạng mục gắn</th>
          </tr>
        </thead>
        <tbody>
          ${tasks.map((t, idx) => `
            <tr>
              <td>${idx + 1}</td>
              <td><strong>${escape(t.title)}</strong></td>
              <td>${t.startDate}</td>
              <td>${t.endDate}</td>
              <td>${t.linkType ? `<span class="badge">${t.linkType}</span>` : '-'}</td>
              <td>${(t.sourceQuoteItemIds || []).length} mục</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function renderMaterialsProposal(proposal) {
    const list = byId('materials-proposal-list');
    const groups = proposal?.groups || [];
    if (!groups.length) {
      list.innerHTML = '<p class="empty-cell">Không có nhóm vật liệu nào được tạo.</p>';
      return;
    }

    list.innerHTML = groups.map(g => `
      <div class="proposal-group-box">
        <h4><i data-lucide="tag"></i> ${escape(g.name)} (${g.rows.length} dòng)</h4>
        <ul class="proposal-items-list">
          ${g.rows.map(r => `<li><strong>${escape(r.name)}</strong> (${escape(r.room)}) - KL: ${r.qty} ${escape(r.unit)}</li>`).join('')}
        </ul>
      </div>
    `).join('');
  }

  // ---------------------------------------------------------------------------
  // Profile modal: Tạo & Sửa dự án (B2: Loại công trình)
  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // GĐ18B.3: Tự điền Hồ sơ dự án từ Notion & hợp đồng/báo giá (so sánh Hiện tại → Đề xuất)
  // ---------------------------------------------------------------------------
  let cachedProfileSuggestions = null;

  function updateProfileSuggestDot(show) {
    const dot1 = byId('profile-suggest-dot');
    const dot2 = byId('btn-autofill-dot');
    if (dot1) dot1.hidden = !show;
    if (dot2) dot2.hidden = !show;
  }

  async function runSilentProfileAutofill(projectId) {
    if (!projectId) return;
    try {
      const res = await api('/api/project-hub/profile/autofill', { projectId });
      if (projectId === currentProjectId) {
        cachedProfileSuggestions = res;
        updateProfileSuggestDot(!!res?.hasSuggestions);
        if (res?.hasSuggestions) {
          toast('✨ Đã tìm thấy đề xuất Tự điền Hồ sơ dự án! Bấm nút "Tự điền" để xem.');
        }
      }
    } catch {}
  }

  function renderAutofillModal(data) {
    const dialog = byId('autofill-profile-dialog');
    const tbody = byId('autofill-compare-tbody');
    const noteEl = byId('autofill-sources-note');
    if (!dialog || !tbody) return;

    const sources = Array.isArray(data?.sources) && data.sources.length
      ? 'Nguồn phát hiện: ' + data.sources.join(' · ')
      : 'Chưa tìm thấy dữ liệu mới từ Notion hoặc tệp hợp đồng/báo giá.';
    if (noteEl) noteEl.textContent = sources;

    const fields = data?.fields || [];
    tbody.innerHTML = fields.map(f => {
      const hasProposed = !!f.proposed;
      const isDiff = hasProposed && f.proposed !== f.current;
      // Trường đang có giá trị thì không tự tích ghi đè (f.checked đã false từ server)
      const checkedAttr = f.checked ? 'checked' : '';
      const disabledAttr = !isDiff ? 'disabled' : '';
      return `
        <tr>
          <td style="text-align: center;">
            <input type="checkbox" name="apply_${escape(f.key)}" data-field-key="${escape(f.key)}" data-proposed-val="${escape(f.proposed || '')}" ${checkedAttr} ${disabledAttr}>
          </td>
          <td><strong>${escape(f.label)}</strong></td>
          <td>${f.current ? escape(f.current) : '<span style="color:var(--gd-muted-2)">(Trống)</span>'}</td>
          <td>${hasProposed ? `<strong style="color:${isDiff ? 'var(--gd-success)' : 'var(--gd-muted)'}">→ ${escape(f.proposed)}</strong>` : '<span style="color:var(--gd-muted-2)">—</span>'}</td>
          <td><small style="color:var(--gd-muted-2)">${escape(f.source || '—')}</small></td>
        </tr>
      `;
    }).join('');

    if (!dialog.open) dialog.showModal();
  }

  function initAutofillProfileModal() {
    const btn = byId('btn-autofill-profile');
    const form = byId('autofill-profile-form');
    const dialog = byId('autofill-profile-dialog');
    if (!btn || !form) return;

    btn.onclick = async () => {
      if (!currentProjectId) return toast('Vui lòng chọn hoặc tạo dự án trước.');
      btn.disabled = true;
      const origText = btn.innerHTML;
      btn.textContent = '⏳ Đang dò Notion & hợp đồng...';
      try {
        const res = await api('/api/project-hub/profile/autofill', { projectId: currentProjectId });
        cachedProfileSuggestions = res;
        updateProfileSuggestDot(!!res?.hasSuggestions);
        renderAutofillModal(res);
      } catch (err) {
        toast('Lỗi tự điền hồ sơ: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.innerHTML = origText;
        updateProfileSuggestDot(!!cachedProfileSuggestions?.hasSuggestions);
      }
    };

    form.onsubmit = async e => {
      e.preventDefault();
      if (!currentProject) return;
      const checkboxes = [...form.querySelectorAll('input[type="checkbox"][data-field-key]:checked')];
      if (!checkboxes.length) {
        dialog?.close();
        return;
      }
      const prof = { ...(currentProject.profile || {}) };
      const nextProfile = {
        project: currentProject.name || prof.project || '',
        buildingType: currentProject.buildingType || prof.buildingType || 'Chung cư',
        customer: prof.customer || '',
        address: prof.address || '',
        phone: prof.phone || '',
        email: prof.email || '',
        contract: prof.contract || ''
      };
      checkboxes.forEach(cb => {
        const key = cb.dataset.fieldKey;
        const val = cb.dataset.proposedVal || '';
        if (key && val) nextProfile[key] = val;
      });
      try {
        await api('/api/project-hub/project', {
          create: false,
          projectId: currentProjectId,
          buildingType: nextProfile.buildingType,
          profile: nextProfile
        });
        dialog?.close();
        updateProfileSuggestDot(false);
        cachedProfileSuggestions = null;
        toast('Đã áp dụng thông tin tự điền vào Hồ sơ dự án!');
        await selectProject(currentProjectId);
      } catch (err) {
        toast('Lỗi áp dụng hồ sơ: ' + err.message);
      }
    };
  }

  function guessBuildingType(name = '', address = '') {
    const text = (String(name || '') + ' ' + String(address || '')).toLowerCase();
    if (/văn\s*phòng|office|co-working|trụ\s*sở/i.test(text)) return 'Văn phòng nhỏ';
    if (/chung\s*cư|căn\s*hộ|apartment|condo|masteri|vinhomes|smart\s*city|ocean\s*park|tòa|toà|tầng|block|tower/i.test(text)) return 'Chung cư';
    if (/nhà\s*phố|liền\s*kề|shophouse|biệt\s*thự|villa|ngõ|ngách|hẻm|phố|số\s*nhà|thổ\s*cư/i.test(text)) return 'Nhà phố';
    return 'Khác';
  }

  function initProfileModal() {
    const dialog = byId('profile-dialog');
    const form = byId('profile-form');

    const autoGuess = () => {
      if (form.dataset.mode === 'create' || !form.elements.buildingType?.dataset.manual) {
        const guessed = guessBuildingType(form.elements.project.value, form.elements.address.value);
        if (guessed && form.elements.buildingType) form.elements.buildingType.value = guessed;
      }
    };
    form.elements.project.addEventListener('input', autoGuess);
    form.elements.address.addEventListener('input', autoGuess);
    if (form.elements.buildingType) {
      form.elements.buildingType.addEventListener('change', () => {
        form.elements.buildingType.dataset.manual = '1';
      });
    }

    byId('btn-create-project').onclick = () => {
      byId('profile-dialog-title').textContent = 'Tạo dự án mới';
      form.reset();
      if (form.elements.buildingType) {
        form.elements.buildingType.value = 'Chung cư';
        delete form.elements.buildingType.dataset.manual;
      }
      form.dataset.mode = 'create';
      dialog.showModal();
    };

    byId('btn-edit-profile').onclick = () => {
      if (!currentProject) return;
      byId('profile-dialog-title').textContent = 'Sửa hồ sơ dự án';
      const prof = currentProject.profile || {};
      form.elements.project.value = currentProject.name || prof.project || '';
      if (form.elements.buildingType) {
        form.elements.buildingType.value = currentProject.buildingType || prof.buildingType || 'Chung cư';
        form.elements.buildingType.dataset.manual = '1';
      }
      form.elements.customer.value = prof.customer || '';
      form.elements.phone.value = prof.phone || '';
      if (form.elements.email) form.elements.email.value = prof.email || '';
      form.elements.address.value = prof.address || '';
      form.elements.contract.value = prof.contract || '';
      form.dataset.mode = 'edit';
      dialog.showModal();
    };

    form.onsubmit = async e => {
      e.preventDefault();
      const isCreate = form.dataset.mode === 'create';
      const buildingType = form.elements.buildingType?.value || 'Chung cư';
      const values = {
        project: form.elements.project.value.trim(),
        buildingType,
        customer: form.elements.customer.value.trim(),
        phone: form.elements.phone.value.trim(),
        email: (form.elements.email?.value || '').trim(),
        address: form.elements.address.value.trim(),
        contract: form.elements.contract.value.trim()
      };

      try {
        const payload = {
          create: isCreate,
          projectId: isCreate ? undefined : currentProjectId,
          buildingType,
          profile: values
        };
        const res = await api('/api/project-hub/project', payload);
        dialog.close();
        toast(isCreate ? 'Đã tạo dự án thành công!' : 'Đã cập nhật hồ sơ!');
        await loadProjects(res.project?.id);
        if (isCreate && res.project?.id) runSilentProfileAutofill(res.project.id);
      } catch (err) {
        toast('Lỗi lưu dự án: ' + err.message);
      }
    };
    initAutofillProfileModal();
  }

  // Chạy khi trang sẵn sàng
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
