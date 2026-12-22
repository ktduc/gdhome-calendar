// Bảng trắng & Sơ đồ tư duy theo dự án (/bang-trang): mỗi dự án có nhiều bảng (mode: 'whiteboard' | 'mindmap').
// Bảng mặc định 'default' giữ nguyên khoá 'board-v1-<hash dataKey>-<hash projectId>' để tương thích 100% dữ liệu cũ.
// Danh sách bảng dự án lưu ở 'board-list-v1-<hash dataKey>-<hash projectId>'.
const crypto = require('node:crypto');
const {MaterialAssets, materialsKey} = require('./material-assets');

const SHARE_INDEX_KEY = 'board-share-index-v1';
const sha = v => crypto.createHash('sha256').update(String(v)).digest('hex');
const keyFor = (dataKey, projectId) => 'board-v1-' + sha(dataKey).slice(0, 16) + '-' + sha(projectId).slice(0, 16);
const boardKeyFor = (dataKey, projectId, boardId = 'default') =>
  boardId === 'default' ? keyFor(dataKey, projectId) : keyFor(dataKey, projectId) + '-' + boardId;
const listKeyFor = (dataKey, projectId) => 'board-list-v1-' + sha(dataKey).slice(0, 16) + '-' + sha(projectId).slice(0, 16);
const assetKeyFor = dataKey => materialsKey(String(dataKey || 'shared').toLowerCase());

const PROJECT_ID = /^[\w.-]{1,80}$/;
const BOARD_ID = /^[\w-]{2,40}$/;
const RESERVED_SEGMENTS = new Set(['list', 'create', 'share']);
const ASSET = /^[\w.-]{1,160}$/;
const TOKEN = /^[A-Za-z0-9_-]{20,64}$/;
const ID_RE = /^[\w-]{2,40}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const SAFE_HREF = /^(https?:\/\/[^\s"'<>]{1,480}|\/[\w./?=&%-]{0,480})$/i;
const MARKER_RE = /^[a-z0-9-]{2,24}$/;

const MODES = ['whiteboard', 'mindmap'];
const TYPES = ['note', 'text', 'img', 'line', 'connector', 'shape', 'pen', 'frame', 'comment', 'survey'];
const SHAPES = ['rect', 'round', 'ellipse', 'triangle', 'diamond', 'star', 'arrow', 'cloud'];
const ROUTES = ['straight', 'elbow', 'curve'];
const PORTS = ['n', 'e', 's', 'w'];
const DASHES = ['solid', 'dashed', 'dotted'];
const ALIGNS = ['left', 'center', 'right'];
const HEADS = ['none', 'arrow', 'circle', 'diamond'];
const PEN_MODES = ['pen', 'highlighter'];

const MM_LAYOUTS = ['mindmap', 'logic', 'org', 'tree', 'timeline', 'fishbone'];
const MM_THEMES = ['islands', 'classic', 'midnight', 'sakura', 'ocean', 'nordic', 'terracotta'];
const MM_TOPIC_SHAPES = ['round', 'rect', 'pill', 'underline', 'none'];
const MM_BRANCH_SHAPES = ['curve', 'straight', 'elbow', 'bracket'];
const MM_FONTS = ['Roboto', 'Serif', 'Mono'];

const MAX_ITEMS = 3000, MAX_TOPICS = 5000, MAX_BYTES = 3_000_000, MAX_PEN_PTS = 600, MAX_REPLIES = 50, MAX_BOARDS = 100;
const num = (v, lo = -1e7, hi = 1e7) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v) * 10) / 10)) : 0;

let writeChain = Promise.resolve();
const exclusiveWrite = fn => { const run = writeChain.then(fn); writeChain = run.catch(() => {}); return run; };

function cleanEnd(end) {
  if (!end || typeof end !== 'object' || !ID_RE.test(end.id) || !PORTS.includes(end.port)) return undefined;
  return {id: end.id, port: end.port};
}

function capPoints(pts, max) {
  if (pts.length <= max) return pts;
  const out = [pts[0]];
  const step = (pts.length - 1) / (max - 1);
  for (let i = 1; i < max - 1; i++) out.push(pts[Math.round(i * step)]);
  out.push(pts[pts.length - 1]);
  return out;
}

function normalizeItem(x) {
  if (!TYPES.includes(x?.t)) return null;
  const it = {id: /^[\w-]{4,40}$/.test(x.id) ? x.id : crypto.randomUUID(), t: x.t, x: num(x.x), y: num(x.y), w: num(x.w, 1), h: num(x.h, 1)};
  if (x.rot != null) { const r = num(x.rot, -360, 360); if (r) it.rot = r; }
  if (typeof x.text === 'string') it.text = x.text.slice(0, 8000);
  if ((x.t === 'shape' || x.t === 'frame') && x.color === 'transparent') it.color = 'transparent';
  else if (COLOR.test(x.color)) it.color = x.color.toLowerCase();
  if (x.bgColor === 'transparent' || COLOR.test(x.bgColor)) it.bgColor = x.bgColor.toLowerCase();
  if (x.borderColor === 'transparent' || COLOR.test(x.borderColor)) it.borderColor = x.borderColor.toLowerCase();
  if (x.borderWidth != null) it.borderWidth = num(x.borderWidth, 0, 24);
  if (DASHES.includes(x.dash) && x.dash !== 'solid') it.dash = x.dash;
  if (x.size != null) it.size = num(x.size, 1, 600);
  if (x.bold === true) it.bold = true;
  if (x.italic === true) it.italic = true;
  if (x.underline === true) it.underline = true;
  if (x.strike === true) it.strike = true;
  if (ALIGNS.includes(x.align)) it.align = x.align;
  if (x.locked === true) it.locked = true;
  if (/^[\w-]{4,40}$/.test(x.groupId)) it.groupId = x.groupId;

  if (x.t === 'img') {
    if (!ASSET.test(x.name)) return null;
    it.name = x.name;
  } else if (x.t === 'shape') {
    it.shape = SHAPES.includes(x.shape) ? x.shape : 'rect';
  } else if (x.t === 'line' || x.t === 'connector') {
    const from = cleanEnd(x.from), to = cleanEnd(x.to);
    if (Array.isArray(x.pts) && x.pts.length === 2) {
      it.pts = x.pts.map(p => [num(p?.[0]), num(p?.[1])]);
    } else if (x.t === 'connector' && (from || to)) {
      it.pts = [[num(x.x), num(x.y)], [num(x.x) + 100, num(x.y)]];
    } else {
      return null;
    }
    it.arrow = x.arrow !== false;
    if (ROUTES.includes(x.route)) it.route = x.route;
    if (HEADS.includes(x.arrowStart)) it.arrowStart = x.arrowStart;
    if (HEADS.includes(x.arrowEnd)) it.arrowEnd = x.arrowEnd;
    if (from) it.from = from;
    if (to) it.to = to;
  } else if (x.t === 'pen') {
    if (!Array.isArray(x.pts) || x.pts.length < 2) return null;
    const raw = x.pts.filter(p => Array.isArray(p) && p.length >= 2).map(p => [num(p[0]), num(p[1])]);
    if (raw.length < 2) return null;
    it.pts = capPoints(raw, MAX_PEN_PTS);
    it.mode = PEN_MODES.includes(x.mode) ? x.mode : 'pen';
  } else if (x.t === 'frame') {
    it.title = typeof x.title === 'string' ? x.title.trim().slice(0, 200) : 'Khung';
  } else if (x.t === 'comment') {
    it.author = typeof x.author === 'string' ? x.author.trim().slice(0, 120) : 'Thành viên';
    it.createdAt = Number.isFinite(Number(x.createdAt)) && Number(x.createdAt) > 0 ? Math.round(Number(x.createdAt)) : Date.now();
    if (x.resolved === true) it.resolved = true;
    if (Array.isArray(x.replies) && x.replies.length) {
      it.replies = x.replies.slice(0, MAX_REPLIES).map(r => ({
        author: typeof r?.author === 'string' ? r.author.trim().slice(0, 120) : 'Thành viên',
        text: typeof r?.text === 'string' ? r.text.slice(0, 2000) : '',
        at: Number.isFinite(Number(r?.at)) && Number(r.at) > 0 ? Math.round(Number(r.at)) : Date.now()
      })).filter(r => r.text.trim());
    }
  }
  return it;
}

// ---------- Chuẩn hoá Sơ đồ tư duy (Mindmap kiểu Xmind) ----------
function cleanTopicStyle(st) {
  if (!st || typeof st !== 'object') return undefined;
  const out = {};
  if (MM_TOPIC_SHAPES.includes(st.shape)) out.shape = st.shape;
  if (st.fill === 'transparent' || COLOR.test(st.fill)) out.fill = st.fill.toLowerCase();
  if (st.borderColor === 'transparent' || COLOR.test(st.borderColor)) out.borderColor = st.borderColor.toLowerCase();
  if (st.borderWidth != null && Number.isFinite(Number(st.borderWidth))) out.borderWidth = num(st.borderWidth, 0, 12);
  if (COLOR.test(st.textColor)) out.textColor = st.textColor.toLowerCase();
  if (MM_FONTS.includes(st.fontFamily)) out.fontFamily = st.fontFamily;
  if (st.fontSize != null && Number.isFinite(Number(st.fontSize))) out.fontSize = num(st.fontSize, 10, 64);
  if (typeof st.bold === 'boolean') out.bold = st.bold;
  if (typeof st.italic === 'boolean') out.italic = st.italic;
  if (MM_BRANCH_SHAPES.includes(st.branchShape)) out.branchShape = st.branchShape;
  if (st.branchWidth != null && Number.isFinite(Number(st.branchWidth))) out.branchWidth = num(st.branchWidth, 1, 8);
  if (COLOR.test(st.branchColor)) out.branchColor = st.branchColor.toLowerCase();
  return Object.keys(out).length ? out : undefined;
}

function defaultMindmap(title = 'CHỦ ĐỀ TRUNG TÂM') {
  return {
    root: {
      id: 'root',
      text: title,
      children: [
        {id: 'tp-1', text: 'Nhánh chính 1', children: []},
        {id: 'tp-2', text: 'Nhánh chính 2', children: []},
        {id: 'tp-3', text: 'Nhánh chính 3', children: []}
      ]
    },
    relationships: [],
    summaries: [],
    boundaries: [],
    mapStyle: {layout: 'timeline', theme: 'islands', branchWidth: 2, coloredBranch: false, compact: false, equalWidth: false, freePositioning: false},
    pitch: {order: []}
  };
}

function normalizeMindmap(raw) {
  if (!raw || typeof raw !== 'object') return defaultMindmap();
  const seenIds = new Set();
  let count = 0;

  function cleanNode(node, isRoot = false) {
    if (!node || typeof node !== 'object' || count >= MAX_TOPICS) return null;
    count++;
    let id = ID_RE.test(node.id) && !seenIds.has(node.id) ? node.id : (isRoot && !seenIds.has('root') ? 'root' : 'tp-' + crypto.randomUUID().slice(0, 8));
    while (seenIds.has(id)) id = 'tp-' + crypto.randomUUID().slice(0, 8);
    seenIds.add(id);

    const out = {
      id,
      text: typeof node.text === 'string' ? node.text.slice(0, 4000) : (isRoot ? 'CHỦ ĐỀ TRUNG TÂM' : 'Chủ đề'),
      children: []
    };
    if (typeof node.note === 'string' && node.note.trim()) out.note = node.note.trim().slice(0, 4000);
    if (Array.isArray(node.markers)) {
      const mks = node.markers.filter(m => typeof m === 'string' && MARKER_RE.test(m)).slice(0, 8);
      if (mks.length) out.markers = mks;
    }
    if (Array.isArray(node.labels)) {
      const lbs = node.labels.filter(l => typeof l === 'string' && l.trim()).map(l => l.trim().slice(0, 60)).slice(0, 8);
      if (lbs.length) out.labels = lbs;
    }
    if (node.image && ASSET.test(node.image.name)) {
      out.image = {name: node.image.name, w: num(node.image.w ?? 180, 24, 1200), h: num(node.image.h ?? 120, 24, 1200)};
    }
    if (typeof node.href === 'string' && SAFE_HREF.test(node.href.trim())) {
      out.href = node.href.trim();
    }
    if (ID_RE.test(node.taskId)) out.taskId = node.taskId;
    if (!isRoot && node.collapsed === true) out.collapsed = true;
    if (!isRoot && Array.isArray(node.freePos) && node.freePos.length >= 2) {
      out.freePos = [num(node.freePos[0], -1e5, 1e5), num(node.freePos[1], -1e5, 1e5)];
    }
    const st = cleanTopicStyle(node.style);
    if (st) out.style = st;

    if (Array.isArray(node.children)) {
      for (const ch of node.children) {
        if (count >= MAX_TOPICS) break;
        const cleaned = cleanNode(ch, false);
        if (cleaned) out.children.push(cleaned);
      }
    }
    return out;
  }

  const root = cleanNode(raw.root || {id: 'root', text: 'CHỦ ĐỀ TRUNG TÂM', children: []}, true);

  const relationships = (Array.isArray(raw.relationships) ? raw.relationships : [])
    .slice(0, 300)
    .filter(r => r && seenIds.has(r.from) && seenIds.has(r.to) && r.from !== r.to)
    .map(r => {
      const rel = {
        id: ID_RE.test(r.id) ? r.id : 'rel-' + crypto.randomUUID().slice(0, 8),
        from: r.from,
        to: r.to
      };
      if (typeof r.text === 'string' && r.text.trim()) rel.text = r.text.trim().slice(0, 300);
      if (COLOR.test(r.color)) rel.color = r.color.toLowerCase();
      if (Array.isArray(r.cp1) && r.cp1.length >= 2) rel.cp1 = [num(r.cp1[0], -5000, 5000), num(r.cp1[1], -5000, 5000)];
      if (Array.isArray(r.cp2) && r.cp2.length >= 2) rel.cp2 = [num(r.cp2[0], -5000, 5000), num(r.cp2[1], -5000, 5000)];
      return rel;
    });

  const summaries = (Array.isArray(raw.summaries) ? raw.summaries : [])
    .slice(0, 200)
    .filter(s => s && seenIds.has(s.parentId))
    .map(s => ({
      id: ID_RE.test(s.id) ? s.id : 'sum-' + crypto.randomUUID().slice(0, 8),
      parentId: s.parentId,
      startIdx: Math.max(0, Math.floor(Number(s.startIdx) || 0)),
      endIdx: Math.max(0, Math.floor(Number(s.endIdx) || 0)),
      text: typeof s.text === 'string' && s.text.trim() ? s.text.trim().slice(0, 500) : 'Tóm tắt'
    }));

  const boundaries = (Array.isArray(raw.boundaries) ? raw.boundaries : [])
    .slice(0, 200)
    .filter(b => b && seenIds.has(b.topicId))
    .map(b => {
      const bd = {
        id: ID_RE.test(b.id) ? b.id : 'bd-' + crypto.randomUUID().slice(0, 8),
        topicId: b.topicId
      };
      if (typeof b.text === 'string' && b.text.trim()) bd.text = b.text.trim().slice(0, 300);
      if (COLOR.test(b.fill)) bd.fill = b.fill.toLowerCase();
      if (COLOR.test(b.borderColor)) bd.borderColor = b.borderColor.toLowerCase();
      return bd;
    });

  const ms = raw.mapStyle || {};
  const mapStyle = {
    layout: MM_LAYOUTS.includes(ms.layout) ? ms.layout : 'mindmap',
    theme: MM_THEMES.includes(ms.theme) ? ms.theme : 'islands',
    branchWidth: num(ms.branchWidth ?? 2, 1, 8),
    coloredBranch: ms.coloredBranch === true,
    compact: ms.compact === true,
    equalWidth: ms.equalWidth === true,
    freePositioning: ms.freePositioning === true
  };
  if (COLOR.test(ms.bgColor)) mapStyle.bgColor = ms.bgColor.toLowerCase();
  if (MM_FONTS.includes(ms.fontFamily)) mapStyle.fontFamily = ms.fontFamily;

  const pitchOrder = (Array.isArray(raw.pitch?.order) ? raw.pitch.order : []).filter(id => seenIds.has(id)).slice(0, MAX_TOPICS);

  return {root, relationships, summaries, boundaries, mapStyle, pitch: {order: pitchOrder}};
}

function collectMindmapAssets(mm, out = new Set()) {
  if (!mm?.root) return out;
  const walk = n => {
    if (n.image?.name) out.add(n.image.name);
    for (const c of n.children || []) walk(c);
  };
  walk(mm.root);
  return out;
}

function normalizeDoc(doc, fallbackMode = 'whiteboard') {
  const mode = MODES.includes(doc?.mode) ? doc.mode : fallbackMode;
  const out = {
    mode,
    name: typeof doc?.name === 'string' && doc.name.trim() ? doc.name.trim().slice(0, 140) : (mode === 'mindmap' ? 'Sơ đồ tư duy' : 'Bảng trắng chính'),
    items: (Array.isArray(doc?.items) ? doc.items : []).slice(0, MAX_ITEMS).map(normalizeItem).filter(Boolean),
    updatedAt: Number(doc?.updatedAt) || 0
  };
  if (mode === 'mindmap' || doc?.mindmap) out.mindmap = normalizeMindmap(doc?.mindmap);
  if (TOKEN.test(doc?.shareToken || '')) out.shareToken = doc.shareToken;
  if (typeof doc?.projectName === 'string' && doc.projectName.trim()) out.projectName = doc.projectName.trim().slice(0, 140);
  return out;
}

async function readBoardList(store, dataKey, projectId) {
  const lKey = listKeyFor(dataKey, projectId);
  const rawList = await store.get(lKey);
  const boards = Array.isArray(rawList?.boards)
    ? rawList.boards.filter(b => b && BOARD_ID.test(b.id) && MODES.includes(b.mode)).map(b => ({
        id: b.id,
        name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 140) : 'Bảng trắng',
        mode: b.mode,
        updatedAt: Number(b.updatedAt) || 0,
        createdAt: Number(b.createdAt) || 0
      }))
    : [];
  if (!boards.some(b => b.id === 'default')) {
    const legacy = await store.get(keyFor(dataKey, projectId));
    const mode = MODES.includes(legacy?.mode) ? legacy.mode : 'whiteboard';
    boards.unshift({
      id: 'default',
      name: typeof legacy?.name === 'string' && legacy.name.trim() ? legacy.name.trim().slice(0, 140) : 'Bảng trắng chính',
      mode,
      updatedAt: Number(legacy?.updatedAt) || 0,
      createdAt: Number(legacy?.updatedAt) || 0
    });
  }
  return boards;
}

async function upsertBoardMeta(store, dataKey, projectId, entry) {
  const boards = await readBoardList(store, dataKey, projectId);
  const idx = boards.findIndex(b => b.id === entry.id);
  if (idx >= 0) boards[idx] = {...boards[idx], ...entry};
  else boards.push({createdAt: entry.updatedAt || Date.now(), ...entry});
  await store.put(listKeyFor(dataKey, projectId), {boards: boards.slice(0, MAX_BOARDS)});
  return boards;
}

const ownerResponse = (boardId, doc, boards) => ({
  id: boardId,
  name: doc.name,
  mode: doc.mode,
  items: doc.items,
  ...(doc.mindmap ? {mindmap: doc.mindmap} : {}),
  updatedAt: doc.updatedAt,
  shareToken: doc.shareToken || null,
  sharePath: doc.shareToken ? '/bang-trang/xem/' + doc.shareToken : '',
  ...(boards ? {boards} : {})
});

async function handleBoards(req, res, urlPath, {store, dataKey, readJsonBody, sendJson}) {
  // 1) Chia sẻ link chỉ xem: POST /api/boards/<projectId>/share hoặc /api/boards/<projectId>/<boardId>/share
  const shareMatch = /^\/api\/boards\/([^/]+)(?:\/([^/]+))?\/share$/.exec(urlPath);
  if (shareMatch) {
    if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
    let projectId = '', boardId = 'default';
    try {
      projectId = decodeURIComponent(shareMatch[1]);
      if (shareMatch[2]) boardId = decodeURIComponent(shareMatch[2]);
    } catch { /* id hỏng */ }
    if (!PROJECT_ID.test(projectId) || !BOARD_ID.test(boardId) || RESERVED_SEGMENTS.has(boardId)) {
      return sendJson(res, 400, {success: false, message: 'Mã dự án hoặc mã bảng không hợp lệ.'});
    }
    const body = await readJsonBody(req);
    const key = boardKeyFor(dataKey, projectId, boardId);
    const result = await exclusiveWrite(async () => {
      const cur = normalizeDoc(await store.get(key));
      const index = (await store.get(SHARE_INDEX_KEY)) || {tokens: {}};
      index.tokens ||= {};
      if (body?.action === 'revoke') {
        if (cur.shareToken) delete index.tokens[sha(cur.shareToken)];
        delete cur.shareToken;
        await store.put(SHARE_INDEX_KEY, index);
        await store.put(key, cur);
        return {shareToken: null, sharePath: ''};
      }
      const projectName = typeof body?.projectName === 'string' ? body.projectName.trim().slice(0, 140) : (cur.projectName || projectId);
      const token = cur.shareToken || crypto.randomBytes(24).toString('base64url');
      cur.shareToken = token;
      cur.projectName = projectName;
      index.tokens[sha(token)] = {boardKey: key, assetKey: assetKeyFor(dataKey), projectName};
      await store.put(SHARE_INDEX_KEY, index);
      await store.put(key, cur);
      return {shareToken: token, sharePath: '/bang-trang/xem/' + token};
    });
    return sendJson(res, 200, result);
  }

  // 2) Danh sách bảng của dự án: GET /api/boards/<projectId>/list
  const listMatch = /^\/api\/boards\/([^/]+)\/list$/.exec(urlPath);
  if (listMatch) {
    let projectId = '';
    try { projectId = decodeURIComponent(listMatch[1]); } catch { /* id hỏng */ }
    if (!PROJECT_ID.test(projectId)) return sendJson(res, 400, {success: false, message: 'Mã dự án không hợp lệ.'});
    if (req.method !== 'GET') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
    return sendJson(res, 200, {boards: await readBoardList(store, dataKey, projectId)});
  }

  // 3) Tạo bảng mới (chọn chế độ whiteboard / mindmap): POST /api/boards/<projectId>/create
  const createMatch = /^\/api\/boards\/([^/]+)\/create$/.exec(urlPath);
  if (createMatch) {
    let projectId = '';
    try { projectId = decodeURIComponent(createMatch[1]); } catch { /* id hỏng */ }
    if (!PROJECT_ID.test(projectId)) return sendJson(res, 400, {success: false, message: 'Mã dự án không hợp lệ.'});
    if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
    const body = await readJsonBody(req);
    const mode = MODES.includes(body?.mode) ? body.mode : 'whiteboard';
    const boardId = 'b-' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    const now = Date.now();
    const name = typeof body?.name === 'string' && body.name.trim()
      ? body.name.trim().slice(0, 140)
      : (mode === 'mindmap' ? 'Sơ đồ tư duy mới' : 'Bảng trắng mới');
    const doc = normalizeDoc({
      mode,
      name,
      items: Array.isArray(body?.items) ? body.items : [],
      mindmap: mode === 'mindmap' ? (body?.mindmap || defaultMindmap(name)) : undefined,
      updatedAt: now
    }, mode);
    const out = await exclusiveWrite(async () => {
      const curBoards = await readBoardList(store, dataKey, projectId);
      if (curBoards.length >= MAX_BOARDS) return {tooMany: true};
      await store.put(boardKeyFor(dataKey, projectId, boardId), doc);
      const boards = await upsertBoardMeta(store, dataKey, projectId, {id: boardId, name: doc.name, mode: doc.mode, updatedAt: now, createdAt: now});
      return {board: ownerResponse(boardId, doc, boards), boards};
    });
    if (out.tooMany) return sendJson(res, 400, {success: false, message: 'Dự án đã đạt giới hạn tối đa ' + MAX_BOARDS + ' bảng.'});
    return sendJson(res, 200, out.board);
  }

  // 4) Đọc / lưu / đổi tên / xoá bảng: /api/boards/<projectId> hoặc /api/boards/<projectId>/<boardId>
  const m = /^\/api\/boards\/([^/]+)(?:\/([^/]+))?$/.exec(urlPath);
  let projectId = '', boardId = 'default';
  try {
    projectId = m ? decodeURIComponent(m[1]) : '';
    if (m?.[2]) boardId = decodeURIComponent(m[2]);
  } catch { /* id hỏng */ }
  if (!PROJECT_ID.test(projectId) || !BOARD_ID.test(boardId) || RESERVED_SEGMENTS.has(boardId)) {
    return sendJson(res, 400, {success: false, message: 'Mã dự án hoặc mã bảng không hợp lệ.'});
  }

  const key = boardKeyFor(dataKey, projectId, boardId);
  if (req.method === 'GET') {
    const boards = await readBoardList(store, dataKey, projectId);
    const meta = boards.find(b => b.id === boardId);
    const raw = await store.get(key);
    if (!raw && boardId !== 'default' && !meta) {
      return sendJson(res, 404, {success: false, message: 'Không tìm thấy bảng này.'});
    }
    const doc = normalizeDoc(raw || {mode: meta?.mode || 'whiteboard', name: meta?.name, mindmap: meta?.mode === 'mindmap' ? defaultMindmap(meta?.name) : undefined}, meta?.mode || 'whiteboard');
    if (meta?.name && !raw?.name) doc.name = meta.name;
    return sendJson(res, 200, ownerResponse(boardId, doc, boards));
  }

  if (req.method !== 'POST') return sendJson(res, 405, {success: false, message: 'Phương thức không hỗ trợ'});
  if (Number(req.headers?.['content-length'] || 0) > MAX_BYTES) return sendJson(res, 413, {success: false, message: 'Bảng quá lớn.'});
  const body = await readJsonBody(req);

  if (body?.action === 'delete') {
    if (boardId === 'default') return sendJson(res, 400, {success: false, message: 'Không thể xoá bảng mặc định của dự án.'});
    const boards = await exclusiveWrite(async () => {
      const cur = await store.get(key);
      if (cur?.shareToken) {
        const index = (await store.get(SHARE_INDEX_KEY)) || {tokens: {}};
        if (index.tokens) { delete index.tokens[sha(cur.shareToken)]; await store.put(SHARE_INDEX_KEY, index); }
      }
      await store.put(key, {deleted: true, items: [], updatedAt: 0});
      const list = (await readBoardList(store, dataKey, projectId)).filter(b => b.id !== boardId);
      await store.put(listKeyFor(dataKey, projectId), {boards: list});
      return list;
    });
    return sendJson(res, 200, {success: true, boards});
  }

  if (body?.action === 'rename') {
    const newName = typeof body?.name === 'string' ? body.name.trim().slice(0, 140) : '';
    if (!newName) return sendJson(res, 400, {success: false, message: 'Tên bảng không được để trống.'});
    const out = await exclusiveWrite(async () => {
      const cur = normalizeDoc(await store.get(key));
      cur.name = newName;
      cur.updatedAt = Date.now();
      await store.put(key, cur);
      const boards = await upsertBoardMeta(store, dataKey, projectId, {id: boardId, name: newName, mode: cur.mode, updatedAt: cur.updatedAt});
      return ownerResponse(boardId, cur, boards);
    });
    return sendJson(res, 200, out);
  }

  const curRaw = await store.get(key);
  const cur = normalizeDoc(curRaw);
  const mode = MODES.includes(body?.mode) ? body.mode : cur.mode;
  if (mode === 'whiteboard') {
    if (!Array.isArray(body?.items) || body.items.length > MAX_ITEMS) {
      return sendJson(res, 400, {success: false, message: 'Bảng không hợp lệ (tối đa ' + MAX_ITEMS + ' đối tượng).'});
    }
  } else if (!body?.mindmap || typeof body.mindmap !== 'object') {
    return sendJson(res, 400, {success: false, message: 'Thiếu dữ liệu sơ đồ tư duy.'});
  }

  if (!body.force && typeof body.baseAt === 'number' && cur.updatedAt > body.baseAt) {
    return sendJson(res, 409, {success: false, message: 'Bảng vừa được sửa ở máy hoặc tab khác.', updatedAt: cur.updatedAt});
  }

  const saved = await exclusiveWrite(async () => {
    const next = normalizeDoc({
      mode,
      name: typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : cur.name,
      items: mode === 'whiteboard' ? body.items : (cur.items || []),
      mindmap: mode === 'mindmap' ? body.mindmap : cur.mindmap
    }, mode);
    const doc = {
      ...next,
      updatedAt: Date.now(),
      ...(cur.shareToken ? {shareToken: cur.shareToken} : {}),
      ...(cur.projectName ? {projectName: cur.projectName} : {})
    };
    await store.put(key, doc);
    const boards = await upsertBoardMeta(store, dataKey, projectId, {id: boardId, name: doc.name, mode: doc.mode, updatedAt: doc.updatedAt});
    return ownerResponse(boardId, doc, boards);
  });
  return sendJson(res, 200, saved);
}

// Route công khai cho KTV / thợ xem bảng trắng hoặc sơ đồ tư duy qua /bang-trang/xem/<token>
async function handleBoardPublic(req, res, urlPath, {store, dataDir, sendJson}) {
  if (req.method !== 'GET') return sendJson(res, 405, {success: false, message: 'Chỉ cho phép xem (chế độ chỉ đọc).'});
  const m = /^\/api\/board-share\/([^/]+)(?:\/assets\/([^/]+))?$/.exec(urlPath);
  if (!m) return sendJson(res, 404, {success: false, message: 'Không tìm thấy.'});
  const [, token, assetName] = m;
  if (!TOKEN.test(token)) return sendJson(res, 404, {success: false, message: 'Liên kết không hợp lệ.'});
  const hit = (await store.get(SHARE_INDEX_KEY))?.tokens?.[sha(token)];
  if (!hit?.boardKey) return sendJson(res, 404, {success: false, message: 'Liên kết bảng trắng không tồn tại hoặc đã bị thu hồi.'});
  const doc = normalizeDoc(await store.get(hit.boardKey));
  if (!doc.shareToken || doc.shareToken !== token) {
    return sendJson(res, 404, {success: false, message: 'Liên kết bảng trắng đã bị thu hồi.'});
  }
  if (assetName) {
    let decoded = '';
    try { decoded = decodeURIComponent(assetName); } catch { /* tên hỏng */ }
    const allowedInBoard = doc.items.some(it => it.t === 'img' && it.name === decoded);
    const allowedInMm = doc.mindmap ? collectMindmapAssets(doc.mindmap).has(decoded) : false;
    if (!ASSET.test(decoded) || (!allowedInBoard && !allowedInMm)) {
      return sendJson(res, 404, {success: false, message: 'Không tìm thấy ảnh trên bảng.'});
    }
    return new MaterialAssets(dataDir, hit.assetKey).send(res, decoded);
  }
  return sendJson(res, 200, {
    readOnly: true,
    mode: doc.mode,
    boardName: doc.name,
    projectName: doc.projectName || hit.projectName || 'Bảng trắng dự án',
    items: doc.items,
    ...(doc.mindmap ? {mindmap: doc.mindmap} : {}),
    updatedAt: doc.updatedAt
  });
}

module.exports = {
  handleBoards, handleBoardPublic, normalizeDoc, normalizeMindmap, defaultMindmap,
  keyFor, boardKeyFor, listKeyFor, MAX_PEN_PTS, MAX_TOPICS, SHARE_INDEX_KEY
};
