// Xem 3D các khối tủ (tủ bếp / tủ áo…): nhận danh sách khối {x, y, z: [a, b] mm, k: loại, n: tên, m: mã tủ, on: đang chọn}
// three.js nạp từ CDN lúc bật 3D lần đầu. Chuột trái / giữa xoay (Shift + giữa: kéo), chuột phải kéo, lăn phóng to vào chỗ con trỏ; bấm 1 tủ để chọn (gọi onPick(m)).
// Công cụ kiểu SketchUp (T): Space chọn · M di chuyển · P đẩy/kéo · T thước đo · Shift+Z xem hết; đang thao tác gõ số mm + Enter, Esc huỷ.
(function (root) {
  const CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0';
  let lib = null;
  const load = () => lib || (lib = Promise.all([import(CDN + '/+esm'), import(CDN + '/examples/jsm/controls/OrbitControls.js/+esm')])
    .then(([THREE, oc]) => ({THREE, OrbitControls: oc.OrbitControls})));
  const COLOR = {wall: 0xdcd6cd, body: 0xeee5d6, front: 0xf8f3eb, stone: 0x5b5048, plinth: 0x3d3530, app: 0xb9bdc3, cap: 0xe6ddd0, acc: 0x9aa6b2, splash: 0xd5dfe2, led: 0xffe680, pvc: 0xbcd6e6, glass: 0x9fc2cf};

  // tấm chữ nhật A × Y trừ các ô khấu chạm mép (cuts [{r, y}]) -> 1 đường bao (lưới toạ độ: cạnh giữa ô đặc và ô rỗng / ngoài, ô đặc bên trái)
  function outline(A, Y, cuts) {
    const ax = (lo, hi, k) => [...new Set([lo, hi, ...cuts.flatMap(c => c[k])])].filter(v => v >= lo && v <= hi).sort((p, q) => p - q);
    const xs = ax(A[0], A[1], 'r'), ys = ax(Y[0], Y[1], 'y');
    const solid = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < ys.length - 1 && !cuts.some(c => { const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; return cx > c.r[0] && cx < c.r[1] && cy > c.y[0] && cy < c.y[1]; });
    const nx = new Map(), K = (i, j) => i + ',' + j;
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) if (solid(i, j)) {
      if (!solid(i, j - 1)) nx.set(K(i, j), [i + 1, j]);
      if (!solid(i + 1, j)) nx.set(K(i + 1, j), [i + 1, j + 1]);
      if (!solid(i, j + 1)) nx.set(K(i + 1, j + 1), [i, j + 1]);
      if (!solid(i - 1, j)) nx.set(K(i, j + 1), [i, j]);
    }
    const start = nx.keys().next().value; if (!start) return null;
    const out = []; let k = start;
    do { const [i, j] = k.split(',').map(Number); out.push([xs[i], ys[j]]); const q = nx.get(k); if (!q) return null; k = K(...q); } while (k !== start && out.length <= nx.size);
    return out;
  }

  // el: khung chứa; onPick(m) chọn tủ; nameOf(m) tên tủ cho chế độ R&D. Trả về {update(boxes), fit()}
  // texUrl(tex) -> URL (hoặc Promise) ảnh map vật liệu của khối có b.tex {a, h}; map gỗ thật 1220 × 2440, vân dọc cạnh dài
  function view(el, onPick, nameOf, texUrl, onPush, T = {}) {
    let api = null, boxes = [], fitted = false, noDoor = false, lastK = null;
    const ready = load().then(({THREE, OrbitControls}) => {
      const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
      renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf6f3ee);
      const pcam = new THREE.PerspectiveCamera(35, 1, 50, 200000), ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 50, 200000);
      let cam = pcam, ortho = false, oh = 1500, lastV = 'iso';   // oh: nửa chiều cao khung nhìn ortho (mm) ở zoom 1
      try { ortho = localStorage.getItem('gd-3d-ortho') === '1'; } catch { /* chỉ phiên này */ }
      if (ortho) cam = ocam;
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb8ab98, 2.2));
      const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(4000, 9000, 7000); scene.add(sun);
      const ctl = new OrbitControls(cam, renderer.domElement);
      ctl.enableDamping = false; ctl.screenSpacePanning = true; ctl.zoomToCursor = true;
      ctl.mouseButtons = {LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN};   // như SketchUp: giữa xoay, Shift + giữa kéo
      const group = new THREE.Group(); scene.add(group);
      const geo = new THREE.BoxGeometry(1, 1, 1), edgeGeo = new THREE.EdgesGeometry(geo), lineMat = new THREE.LineBasicMaterial({color: 0x4a4036});
      const mats = {}, mat = (k, on) => mats[k + on] || (mats[k + on] = new THREE.MeshLambertMaterial({color: on ? 0xe8b4a8 : COLOR[k] || 0xdddddd, transparent: k === 'wall' || k === 'acc' || k === 'glass', opacity: k === 'wall' ? .55 : k === 'acc' ? .5 : k === 'glass' ? .5 : 1, depthWrite: k !== 'acc'}));   // phụ kiện trong ruột tủ: mờ 50%
      // vật liệu chọn: ảnh map (nạp xong thì dựng lại) hoặc màu. Ảnh map nằm ngang = tấm thật 2440 × 1220: UV mỗi mặt tính theo mm,
      // chiều dài ảnh chạy theo cạnh dài nhất của tấm (vân dọc tấm), nên 1 ảnh phủ đúng 2440 × 1220 mm trên mọi tấm
      const tx = {}, SHEET = [2440, 1220];
      let rq = 0; const reb = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; build(); draw(); }); };
      const texOf = a => {
        if (a in tx) return tx[a];
        tx[a] = null;
        Promise.resolve(texUrl && texUrl({a})).then(u => {
          if (!u) return;
          const t = new THREE.TextureLoader().load(u, reb);
          t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; tx[a] = t;
        }).catch(() => {});
        return null;
      };
      const tm = {}, texMat = (b, on) => { const base = b.tex.a && texOf(b.tex.a), key = (on ? 'on' : base ? b.tex.a : b.tex.h || b.col || b.k) + (b.dark && !on ? '|d' : '') + (base && !on ? '|t' : '');
        return tm[key] ||= texMat0(b, on, base); };
      const texMat0 = (b, on, base) => {
        if (on || !base) { const c = new THREE.Color(on ? 0xe8b4a8 : b.tex.h || COLOR[b.col || b.k]); if (b.dark && !on) c.multiplyScalar(.55); return new THREE.MeshLambertMaterial({color: c}); }
        return new THREE.MeshLambertMaterial({map: base, color: b.dark ? 0x7a7a7a : 0xffffff});   // dark: thùng PVC – cùng vân gỗ, tối hẳn
      };
      // hộp kích thước thật d [x, y, z] mm, UV theo mm / tấm 2440 × 1220. Thứ tự mặt BoxGeometry: ±x (trục z, y), ±y (x, z), ±z (x, y)
      const AX = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
      // vát: đỉnh nằm ở mặt sau (trục bw, phía bs) và ở đầu sg của trục w dời vào s
      const cham = (g, cf) => { const p = g.attributes.position.array, A = {x: 0, y: 1, z: 2};
        for (let i = 0; i < p.length; i += 3) for (const c of cf) if (p[i + A[c.bw]] * c.bs > 0 && p[i + A[c.w]] * c.sg > 0) p[i + A[c.w]] -= c.sg * c.s;
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); return g; };
      const tg = {}, texGeo = d => tg[d.map(Math.round).join()] ||= texGeo0(d), texGeo0 = d => {
        const g = new THREE.BoxGeometry(d[0], d[1], d[2]), uv = g.attributes.uv, gr = d.indexOf(Math.max(...d));
        AX.forEach(([a, c], f) => { for (let i = f * 4; i < f * 4 + 4; i++) { const p = uv.getX(i), q = uv.getY(i); if (c === gr) uv.setXY(i, q * d[c] / SHEET[0], p * d[a] / SHEET[1]); else uv.setXY(i, p * d[a] / SHEET[0], q * d[c] / SHEET[1]); } });
        return g;
      };
      // khối đùn từ đa giác: UV theo mm, vân (chiều 2440 của ảnh) chạy theo cạnh dài của hình (khung đứng ghép chéo / hồi cao: vân dọc)
      const uvFit = (g, P) => { const e = i => Math.max(...P.map(p => p[i])) - Math.min(...P.map(p => p[i])), sw = e(1) > e(0), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) { const p = uv.getX(i), q = uv.getY(i); if (sw) uv.setXY(i, q / SHEET[0], p / SHEET[1]); else uv.setXY(i, p / SHEET[0], q / SHEET[1]); } };
      const draw = () => { renderer.render(scene, cam); placeTape(); };
      let tool = 'sel', op = null, typed = '', tape = null;   // công cụ kiểu SketchUp (dưới)
      ctl.addEventListener('change', draw);
      function size() {
        const w = el.clientWidth || 600, h = el.clientHeight || 400;
        renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
        pcam.aspect = w / h; pcam.updateProjectionMatrix(); ocam.left = -oh * w / h; ocam.right = oh * w / h; ocam.top = oh; ocam.bottom = -oh; ocam.updateProjectionMatrix(); draw();
      }
      function build() {
        // hình riêng từng khối (g) dựng mới mỗi lần: giải phóng bản cũ; vật liệu / hộp UV dùng chung (tm, tg) giữ lại
        group.children.forEach(o => { if (o.userData.own) { o.material.dispose(); o.geometry.dispose(); } else if (o.userData.g) o.geometry.dispose(); });
        group.clear(); lit = null;
        // sàn: phủ dưới toàn bộ khối
        if (boxes.length) {
          const lo = [Math.min(...boxes.map(b => b.x[0])), Math.min(...boxes.map(b => b.z[0]))], hi = [Math.max(...boxes.map(b => b.x[1])), Math.max(...boxes.map(b => b.z[1]))];
          const fl = new THREE.Mesh(new THREE.PlaneGeometry(hi[0] - lo[0] + 2000, hi[1] - lo[1] + 2000), new THREE.MeshLambertMaterial({color: 0xe9e4dc}));
          fl.userData.own = true; fl.rotation.x = -Math.PI / 2; fl.position.set((lo[0] + hi[0]) / 2, -1, (lo[1] + hi[1]) / 2); group.add(fl);
        }
        for (const b of boxes.filter(b => !(noDoor && (b.k === 'front' || /^(Tay nắm|Khe móc)$/.test(b.n))))) {
          const d = [b.x[1] - b.x[0], b.y[1] - b.y[0], b.z[1] - b.z[0]], own = !!b.tex;
          // cánh vát mép (khe móc): hình hộp riêng, dời đỉnh mặt sau vào trong
          // khối đa giác (bo góc): đùn mặt bằng pl (x, z) lên theo y, toạ độ tuyệt đối
          // khối đa giác / có lỗ khoét (đá: lỗ chậu, bếp) / tấm đứng có khấu (hồi): 1 khối liền, chỉ nét viền thật
          const ol = b.ct && outline(b[b.ct[0].a], b.y, b.ct);
          if (b.fh || b.fp) { const h = b.fh || {ax: b.fp.ax}, T = h.ax === 'x' ? d[2] : d[0], sh = new THREE.Shape((b.fp ? b.fp.w : [[b[h.ax][0], b.y[0]], [b[h.ax][1], b.y[0]], [b[h.ax][1], b.y[1]], [b[h.ax][0], b.y[1]]]).map(([a, y]) => new THREE.Vector2(a, y)));   // fp: mảnh khung đa giác trong mặt cánh (ghép chéo 45°: hình thang)   // cánh pano phẳng: khung liền có cửa sổ lõm
            if (b.fh) sh.holes.push(new THREE.Path([[h.a[0], h.y[0]], [h.a[1], h.y[0]], [h.a[1], h.y[1]], [h.a[0], h.y[1]]].map(([a, y]) => new THREE.Vector2(a, y))));
            const g = new THREE.ExtrudeGeometry(sh, {depth: T, bevelEnabled: false, curveSegments: 1});
            if (h.ax === 'x') g.translate(0, 0, b.z[0]); else { g.rotateY(-Math.PI / 2); g.translate(b.x[1], 0, 0); }
            uvFit(g, sh.getPoints().map(v => [v.x, v.y]));
            const mesh = new THREE.Mesh(g, own ? texMat(b, b.on) : mat(b.col || b.k, b.on ? 1 : 0)); mesh.userData = {m: b.m, b, g: true};
            group.add(mesh); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), lineMat); e.userData.g = true; group.add(e); continue; }
          if (b.pl || b.ho || ol) { let g;
            if (ol) { const ta = b.ct[0].a, T = ta === 'x' ? d[2] : d[0];
              g = new THREE.ExtrudeGeometry(new THREE.Shape(ol.map(([a, y]) => new THREE.Vector2(a, y))), {depth: T, bevelEnabled: false, curveSegments: 1});
              if (ta === 'x') g.translate(0, 0, b.z[0]); else { g.rotateY(-Math.PI / 2); g.translate(b.x[1], 0, 0); } }
            else { const P = b.pl || [[b.x[0], b.z[0]], [b.x[1], b.z[0]], [b.x[1], b.z[1]], [b.x[0], b.z[1]]], sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, z)));
              for (const h of b.ho || []) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, z))));
              g = new THREE.ExtrudeGeometry(sh, {depth: d[1], bevelEnabled: false, curveSegments: 1}); g.rotateX(Math.PI / 2); g.translate(0, b.y[1], 0); }
            uvFit(g, ol || b.pl || [[b.x[0], b.z[0]], [b.x[1], b.z[1]]]);   // UV mm -> tấm 2440 × 1220
            const mesh = new THREE.Mesh(g, own ? texMat(b, b.on) : mat(b.col || b.k, b.on ? 1 : 0)); mesh.userData = {m: b.m, b, g: true};
            group.add(mesh); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), lineMat); e.userData.g = true; group.add(e); continue; }
          if (b.rd) { const ax = d[0] >= d[2] ? 'x' : 'z', g = new THREE.CylinderGeometry(Math.min(d[1], ax === 'x' ? d[2] : d[0]) / 2, Math.min(d[1], ax === 'x' ? d[2] : d[0]) / 2, ax === 'x' ? d[0] : d[2], 24);   // núm tròn: trụ, trục theo chiều nhô khỏi cánh (cạnh dài hơn trên mặt bằng)
            if (ax === 'x') g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2);
            const mesh = new THREE.Mesh(g, mat(b.col || b.k, b.on ? 1 : 0)); mesh.position.set((b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2); mesh.userData = {m: b.m, b, g: true};
            group.add(mesh); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), lineMat); e.userData.g = true; e.position.copy(mesh.position); group.add(e); continue; }
          const g = b.cf ? cham(own ? texGeo0(d) : new THREE.BoxGeometry(...d), b.cf) : own ? texGeo(d) : geo;
          const mesh = new THREE.Mesh(g, own ? texMat(b, b.on) : mat(b.col || b.k, b.on ? 1 : 0));
          if (!own && !b.cf) mesh.scale.set(...d);
          mesh.userData.g = !!b.cf;
          mesh.position.set((b.x[0] + b.x[1]) / 2, (b.y[0] + b.y[1]) / 2, (b.z[0] + b.z[1]) / 2);
          mesh.userData.m = b.m; mesh.userData.b = b;
          group.add(mesh);
          if (b.k !== 'wall') { const e = new THREE.LineSegments(b.cf ? new THREE.EdgesGeometry(g) : edgeGeo, lineMat); if (b.cf) e.userData.g = true; else e.scale.set(...d); e.position.copy(mesh.position); group.add(e); mesh.userData.e = e; }
        }
      }
      // nhìn từ trong phòng, chếch trên – phải về phía tường 1
      const DIR = {iso: [.35, .6, 1], front: [0, 0, 1], top: [0, 1, .001], left: [-1, 0, 0], right: [1, 0, 0], axo: [1, .8, 1]};
      function fit(v) {
        if (!boxes.length) return;
        if (typeof v === 'string') lastV = v;
        const lo = [0, 1, 2].map(i => Math.min(...boxes.map(b => [b.x, b.y, b.z][i][0]))), hi = [0, 1, 2].map(i => Math.max(...boxes.map(b => [b.x, b.y, b.z][i][1])));
        const c = lo.map((v, i) => (v + hi[i]) / 2), L = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 2500);
        const dist = L * .5 / Math.tan(pcam.fov * Math.PI / 360) * 1.25 * Math.max(1, 1.3 / pcam.aspect), d = new THREE.Vector3(...DIR[lastV]).normalize();
        oh = L * .62 * Math.max(1, 1.3 / pcam.aspect); ocam.zoom = 1;
        ctl.target.set(c[0], c[1] * .7, c[2]);
        cam.position.set(c[0] + d.x * dist, c[1] * .7 + d.y * dist, c[2] + d.z * dist);
        size(); ctl.update(); draw();
      }
      function setOrtho(on) {
        if (on === ortho) return;
        ortho = on; cam = on ? ocam : pcam; ctl.object = cam;
        try { localStorage.setItem('gd-3d-ortho', on ? '1' : '0'); } catch { /* chỉ phiên này */ }
        bar.querySelector('[data-pj]').classList.toggle('is-on', on); fit(lastV);
      }
      // thanh nút nổi góc trên phải khung 3D (không đụng góc dưới trái R&D / dưới phải Todo)
      const bar = document.createElement('div');
      bar.className = 'kb-3dbar';
      bar.style.cssText = 'position:absolute;top:6px;right:6px;display:flex;flex-wrap:wrap;gap:3px;justify-content:flex-end;max-width:calc(100% - 12px);z-index:2';
      bar.innerHTML = [['iso', 'Phối cảnh'], ['front', 'Trước'], ['top', 'Trên'], ['left', 'Trái'], ['right', 'Phải'], ['axo', 'Trục đo']].map(([k, t]) => '<button type="button" data-pv="' + k + '">' + t + '</button>').join('') +
        '<button type="button" data-pj title="Chiếu song song (không méo xa gần) / phối cảnh">Ortho</button>';
      bar.querySelector('[data-pj]').classList.toggle('is-on', ortho);
      bar.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.pj !== undefined) setOrtho(!ortho);
        else { if (b.dataset.pv === 'axo') setOrtho(true); fit(b.dataset.pv); }
      });
      bar.addEventListener('pointerdown', e => e.stopPropagation());
      bar.addEventListener('pointerup', e => e.stopPropagation());
      el.appendChild(bar);
      const hitAt = (e, skip) => {
        const r = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
        return ray.intersectObjects(group.children.filter(o => o.isMesh && o.userData.b)).find(h => h.object.userData.b.k !== 'wall' && !skip?.(h.object.userData.b)) || null;
      };
      // chế độ R&D: chỉ thẳng vào từng tấm – rê chuột tô sáng, bấm lấy mô tả tấm (tủ › tấm, kích thước, toạ độ) để ghi góp ý
      const HI = new THREE.MeshLambertMaterial({color: 0xff3b6b});
      let lit = null;
      const light = mesh => { if (lit === mesh) return; if (lit) lit.material = lit.userData.mat; lit = mesh; if (mesh) { mesh.userData.mat = mesh.material; mesh.material = HI; } draw(); };
      const r0 = v => Math.round(v);
      renderer.domElement.rdPick = (e, hover) => {
        const h = hitAt(e);
        light(h ? h.object : null);
        if (!h) return null;
        const b = h.object.userData.b, dx = r0(b.x[1] - b.x[0]), dy = r0(b.y[1] - b.y[0]), dz = r0(b.z[1] - b.z[0]);
        const [t, l, s] = [dx, dy, dz].sort((p, q) => p - q);
        return {selector: '3D › ' + (b.m && nameOf ? nameOf(b.m) : '') + ' › ' + b.n, tag: 'tấm 3D', size: s + ' × ' + l + ' × ' + t + ' mm',
          text: 'x ' + r0(b.x[0]) + '..' + r0(b.x[1]) + ' · cao ' + r0(b.y[0]) + '..' + r0(b.y[1]) + ' · sâu ' + r0(b.z[0]) + '..' + r0(b.z[1]) + ' (mm, gốc góc trái tường 1, sàn)',
          hint: (b.ek && b.m ? 'T' + (b.m[0] + 1) + '-' + (b.m[1] === 'up' ? 'T' : 'D') + (b.m[2] + 1) + '-' + b.ek + ' · ' : '') + 'model() k=' + b.k + ' n=' + b.n + (b.m ? ' m=' + JSON.stringify(b.m) : '')};
      };
      renderer.domElement.addEventListener('pointerleave', () => light(null));
      // kéo mặt tấm đang chỉnh (b.grip): bắt trước OrbitControls (capture) để không xoay cảnh; kéo theo pháp tuyến mặt bấm, xem trước bằng co giãn khối, 1 mm / nấc (Shift: 10 mm)
      let pz = null; const tip = document.createElement('div'); tip.className = 'gd3d-tip'; tip.hidden = true; el.appendChild(tip);
      const ray = e => { const r = renderer.domElement.getBoundingClientRect(), c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam); return c.ray; };
      const along = (e, p0, n) => { const R = ray(e), w = p0.clone().sub(R.origin), b = n.dot(R.direction), q = 1 - b * b; return q < 1e-3 ? null : (b * R.direction.dot(w) - n.dot(w)) / q; };
      const preview = (o, v) => { for (const m of [o.mesh, o.mesh.userData.e].filter(Boolean)) { const k = ['x', 'y', 'z'][o.ai], i = m === o.mesh ? 0 : 1; m.scale[k] = o.s0[i] * (o.d0 + v) / o.d0; m.position[k] = o.p0[k] + o.sg * v / 2; } draw(); };
      renderer.domElement.addEventListener('pointerdown', e => {
        if (!onPush || e.button !== 0 || tool !== 'sel') return; const h = hitAt(e); if (!h?.object.userData.b?.grip || !h.face) return;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld), ai = [0, 1, 2].reduce((p, i) => Math.abs(n.getComponent(i)) > Math.abs(n.getComponent(p)) ? i : p, 0), sg = Math.sign(n.getComponent(ai)) || 1;
        const N = new THREE.Vector3().setComponent(ai, sg), b = h.object.userData.b, d0 = [b.x, b.y, b.z][ai][1] - [b.x, b.y, b.z][ai][0];
        pz = {mesh: h.object, b, ai, sg, N, hp: h.point.clone(), d0, v: 0, p0: h.object.position.clone(), s0: [h.object.scale.getComponent(ai), h.object.userData.e?.scale.getComponent(ai) ?? 1]};
        ctl.enabled = false; renderer.domElement.setPointerCapture?.(e.pointerId); e.stopImmediatePropagation();
      }, true);
      renderer.domElement.addEventListener('pointermove', e => {
        if (!pz) { if (onPush && !e.buttons && tool === 'sel') renderer.domElement.style.cursor = hitAt(e)?.object.userData.b?.grip ? 'move' : ''; return; }
        const t = along(e, pz.hp, pz.N); if (t == null) return; const st = e.shiftKey ? 10 : 1; pz.v = Math.max(-pz.d0 + 1, Math.round(t / st) * st);
        preview(pz, pz.v); const r = renderer.domElement.getBoundingClientRect(); tip.hidden = false; tip.textContent = (pz.v > 0 ? '+' : '') + pz.v + ' mm → ' + Math.round(pz.d0 + pz.v);
        tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px';
      });
      const endPush = () => { if (!pz) return; const o = pz; pz = null; tip.hidden = true; ctl.enabled = true; down = null; if (o.v) onPush(o.b, o.ai, o.sg, o.v); else { preview(o, 0); } };
      renderer.domElement.addEventListener('pointerup', endPush, true); renderer.domElement.addEventListener('pointercancel', endPush, true);
      // bấm (không kéo) vào khối -> chọn tủ
      let down = null;
      renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
      renderer.domElement.addEventListener('pointerup', e => {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || e.button !== 0) return;
        const hit = hitAt(e);
        if (onPick) onPick(hit?.object.userData.m || null, e, hit?.object.userData.b || null);   // e: Ctrl / Shift chọn nhiều; null = bấm khoảng trống -> bỏ chọn
      });
      // ---------- công cụ kiểu SketchUp ----------
      // T.axis(m) -> {h: [ax, az] hướng dọc tường (thế giới), v: dời đứng được} | null (đứng yên) · T.move(m, 'h'|'v', mm) · T.size(m, ai, sg, mm)
      // trả về chuỗi = lời nhắn (không làm được / vì sao). Bấm – rê – bấm hoặc kéo thả; đang thao tác gõ số mm + Enter là đúng số
      const TOOLS = [['sel', '⬚', 'Chọn (Space)'], ...(T.move ? [['move', '✥', 'Di chuyển dọc tường / lên xuống (M)']] : []), ...(T.size ? [['push', '⇕', 'Đẩy / kéo mặt tủ: đổi rộng, cao, sâu (P)']] : []), ['tape', '📏', 'Thước đo: bấm 2 điểm, hít góc / giữa cạnh (T)']];
      const vcb = document.createElement('div'); vcb.className = 'gd3d-vcb'; vcb.hidden = true; el.appendChild(vcb);
      const say = t => { vcb.hidden = !t; vcb.textContent = t || ''; };
      const HINT = {move: 'Di chuyển: bấm tủ, rê dọc tường (tủ treo: lên xuống), bấm lần 2 hoặc thả chuột · gõ số mm + Enter',
        push: 'Đẩy / kéo: bấm gần mép trái / phải mặt tủ = rộng, mép dưới / trên = cao, giữa mặt = sâu · rê hoặc gõ số mm + Enter (âm = thu vào)', tape: 'Thước: bấm điểm đầu, bấm điểm cuối · Esc xoá'};
      const tb = document.createElement('div'); tb.className = 'kb-3dbar gd3d-tools';
      tb.innerHTML = TOOLS.map(([k, i, t]) => '<button type="button" data-tool="' + k + '" title="' + t + '" aria-label="' + t + '">' + i + '</button>').join('') + '<button type="button" data-tool="fit" title="Xem hết (Shift+Z)" aria-label="Xem hết">⤢</button>';
      tb.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) b.dataset.tool === 'fit' ? fit(lastV) : setTool(b.dataset.tool); });
      tb.addEventListener('pointerdown', e => e.stopPropagation()); tb.addEventListener('pointerup', e => e.stopPropagation());
      el.appendChild(tb);
      function setTool(k) {
        if (!TOOLS.some(t => t[0] === k)) return; cancel(); tool = k;
        tb.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.tool === k));
        renderer.domElement.style.cursor = k === 'sel' ? '' : 'crosshair'; say(HINT[k] || '');
      }
      // khung bao 1 tủ (mọi tấm cùng mã, trừ tường / đá / ốp)
      const mk = m => JSON.stringify(m), bboxOf = m => { const L = boxes.filter(b => b.m && mk(b.m) === mk(m) && !/^(wall|stone|splash)$/.test(b.k)); if (!L.length) return null;
        return [[0, 1, 2].map(i => Math.min(...L.map(b => [b.x, b.y, b.z][i][0]))), [0, 1, 2].map(i => Math.max(...L.map(b => [b.x, b.y, b.z][i][1])))]; };
      const gm = new THREE.MeshBasicMaterial({color: 0x7d2025, transparent: true, opacity: .16, depthWrite: false}), ghost = new THREE.Mesh(geo, gm), ghostE = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({color: 0x7d2025, depthTest: false}));
      ghost.visible = ghostE.visible = false; ghost.renderOrder = ghostE.renderOrder = 9; scene.add(ghost, ghostE);
      const setGhost = (lo, hi) => { for (const o of [ghost, ghostE]) { o.visible = true; o.scale.set(...[0, 1, 2].map(i => Math.max(1, hi[i] - lo[i]))); o.position.set(...[0, 1, 2].map(i => (lo[i] + hi[i]) / 2)); } draw(); };
      const Y = new THREE.Vector3(0, 1, 0);
      const num = () => { const v = parseFloat(typed.replace(',', '.')); return isFinite(v) ? Math.round(v) : null; };
      function tpv(e) {
        const st = e?.shiftKey ? 1 : 10;
        if (op.k === 'move') {
          if (e) { const th = along(e, op.hp, op.H), tv = op.V ? along(e, op.hp, Y) : null;
            if (tv != null && (th == null || Math.abs(tv) > Math.abs(th))) { op.dir = 'v'; op.v = Math.round(tv / st) * st; } else if (th != null) { op.dir = 'h'; op.v = Math.round(th / st) * st; } }
          const t = num() != null ? Math.sign(op.v || 1) * Math.abs(num()) : op.v, D = op.dir === 'v' ? Y : op.H;
          setGhost(op.lo.map((v, i) => v + D.getComponent(i) * t), op.hi.map((v, i) => v + D.getComponent(i) * t));
          say((op.dir === 'v' ? 'Lên / xuống ' : 'Dọc tường ') + (t > 0 ? '+' : '') + t + ' mm' + (typed ? ' (gõ ' + typed + ')' : '') + ' · Enter / bấm để đặt, Esc huỷ'); return t;
        }
        if (op.k === 'push') {
          if (e) { const t = along(e, op.hp, op.N); if (t != null) op.v = Math.max(-(op.hi[op.ai] - op.lo[op.ai]) + 1, Math.round(t / st) * st); }
          const v = num() ?? op.v, lo = [...op.lo], hi = [...op.hi]; if (op.sg > 0) hi[op.ai] += v; else lo[op.ai] -= v;
          setGhost(lo, hi); say((op.ai === 1 ? (op.sg > 0 ? 'Cao (kéo đỉnh) ' : 'Cao (kéo đáy) ') : op.ai === op.wa ? 'Rộng ' : 'Sâu ') + (v > 0 ? '+' : '') + v + ' mm' + (typed ? ' · gõ ' + typed : '') + ' · Enter / bấm để đặt'); return v;
        }
      }
      function finish() {
        const o = op; if (!o) return; const v = tpv(null); op = null; typed = ''; ghost.visible = ghostE.visible = false; ctl.enabled = true;
        const r = v ? (o.k === 'move' ? T.move(o.m, o.dir, v) : T.size(o.m, o.ai, o.sg, v)) : null;
        draw(); say(typeof r === 'string' ? r : HINT[tool]);
      }
      function cancel() { if (op?.k === 'tape') { tape = null; } op = null; typed = ''; ghost.visible = ghostE.visible = false; ctl.enabled = true; tape = tape && tape.b ? tape : null; draw(); }
      // thước: hít góc / giữa cạnh của tấm gần con trỏ (≤ 14 px), không thì điểm trên mặt
      const toScreen = p => { const r = renderer.domElement.getBoundingClientRect(), v = p.clone().project(cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
      function snapAt(e) {
        const r = renderer.domElement.getBoundingClientRect(), c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
        const h = c.intersectObjects(group.children.filter(o => o.isMesh && o.userData.b))[0]; if (!h) return null;
        const b = h.object.userData.b, X = [b.x, b.y, b.z], P = [];
        for (let i = 0; i < 8; i++) P.push([X[0][i & 1], X[1][i >> 1 & 1], X[2][i >> 2 & 1]]);
        for (let a = 0; a < 3; a++) for (let i = 0; i < 4; i++) { const q = [0, 1, 2].filter(k => k !== a), p = []; p[a] = (X[a][0] + X[a][1]) / 2; p[q[0]] = X[q[0]][i & 1]; p[q[1]] = X[q[1]][i >> 1]; P.push(p); }
        let best = null, bd = 14; P.forEach((p, i) => { const v = new THREE.Vector3(...p), [sx, sy] = toScreen(v), d = Math.hypot(sx - e.clientX, sy - e.clientY); if (d < bd) { bd = d; best = {p: v, s: i < 8 ? 'góc' : 'giữa cạnh'}; } });
        return best || {p: h.point.clone(), s: 'mặt'};
      }
      const tl = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({color: 0xb0412e, depthTest: false}));
      tl.renderOrder = 10; tl.visible = false; scene.add(tl);
      const tlab = document.createElement('div'); tlab.className = 'gd3d-tip gd3d-tape'; tlab.hidden = true; el.appendChild(tlab);
      function placeTape() {
        if (!tape) { tl.visible = false; tlab.hidden = true; return; }
        const a = tape.a, b = tape.b || tape.c; if (!b) { tl.visible = false; tlab.hidden = true; return; }
        tl.geometry.setFromPoints([a, b]); tl.visible = true;
        const d = b.clone().sub(a), r = renderer.domElement.getBoundingClientRect(), [sx, sy] = toScreen(a.clone().add(b).multiplyScalar(.5));
        tlab.hidden = false; tlab.textContent = Math.round(d.length()) + ' mm' + ' (ngang ' + Math.round(Math.hypot(d.x, d.z)) + ' · đứng ' + Math.round(Math.abs(d.y)) + ')';
        tlab.style.left = (sx - r.left + 8) + 'px'; tlab.style.top = (sy - r.top + 8) + 'px';
      }
      // bắt trước OrbitControls + chọn (capture): công cụ đang bật thì chuột trái là của công cụ
      renderer.domElement.addEventListener('pointerdown', e => {
        if (tool === 'sel' || e.button !== 0) return;
        if (tool === 'tape') { const s = snapAt(e); if (!s) return; e.stopImmediatePropagation();
          if (!op) { op = {k: 'tape'}; tape = {a: s.p, c: null}; say('Điểm đầu: ' + s.s + ' · bấm điểm cuối'); } else { tape.b = s.p; op = null; say('Đo xong · bấm tiếp để đo lại, Esc xoá'); } draw(); return; }
        if (op) { e.stopImmediatePropagation(); finish(); return; }   // bấm lần 2: đặt
        const h = hitAt(e, tool === 'push' ? b => b.rd || /^(Tay nắm|Núm|Bản lề)/.test(b.n) : null), m = h?.object.userData.m; if (!m) return;   // đẩy / kéo: bỏ qua núm, tay nắm (mặt nhỏ, pháp tuyến lệch)
        const bb = bboxOf(m); if (!bb) return;
        e.stopImmediatePropagation();
        if (tool === 'move') { const ax = T.axis?.(m); if (!ax) { say('Tủ này đứng cố định (tủ góc / ô khoá)'); return; }
          op = {k: 'move', m, lo: bb[0], hi: bb[1], hp: h.point.clone(), H: new THREE.Vector3(ax.h[0], 0, ax.h[1]).normalize(), V: !!ax.v, dir: 'h', v: 0}; }
        else { if (!h.face) return; const n = h.face.normal.clone().transformDirection(h.object.matrixWorld), ai0 = [0, 1, 2].reduce((p, i) => Math.abs(n.getComponent(i)) > Math.abs(n.getComponent(p)) ? i : p, 0);
          // mặt trước / sau: bấm gần mép trái / phải (1/5 bề rộng) = kéo mặt bên đó (mặt bên thường bị tủ cạnh che), giữa mặt = sâu
          // mép dưới / trên (1/6 chiều cao) = kéo đáy / đỉnh (đáy tủ trên khó nhìn thấy khi xoay từ trên xuống)
          const ax = T.axis?.(m), wa = ax ? (Math.abs(ax.h[0]) > .5 ? 0 : 2) : -1, outer = Math.min(Math.abs(h.point.getComponent(ai0) - bb[0][ai0]), Math.abs(h.point.getComponent(ai0) - bb[1][ai0])) < 30;   // trúng cạnh cánh trong khe / cạnh ngăn kéo: không phải mặt ngoài khối -> coi là mặt trước
          const front = wa >= 0 && (!outer || (ai0 !== 1 && ai0 !== wa)), frac = i => (h.point.getComponent(i) - bb[0][i]) / (bb[1][i] - bb[0][i]);
          const fr = front ? frac(wa) : .5, fy = front ? frac(1) : .5, eu = Math.min(fr, 1 - fr) / .2, ey = Math.min(fy, 1 - fy) / (1 / 6);
          const da = 2 - wa, ai = front ? (eu < 1 || ey < 1 ? (eu <= ey ? wa : 1) : da) : ai0, sg = !front ? Math.sign(n.getComponent(ai)) || 1 : ai === da ? (frac(da) > .5 ? 1 : -1) : (ai === wa ? fr : fy) > .5 ? 1 : -1;
          op = {k: 'push', wa, m, lo: bb[0], hi: bb[1], hp: new THREE.Vector3(...[0, 1, 2].map(i => i === ai ? (sg > 0 ? bb[1][i] : bb[0][i]) : h.point.getComponent(i))), N: new THREE.Vector3().setComponent(ai, sg), ai, sg, v: 0}; }
        op.x = e.clientX; op.y = e.clientY; op.held = true; ctl.enabled = false; renderer.domElement.setPointerCapture?.(e.pointerId); tpv(e);
      }, true);
      renderer.domElement.addEventListener('pointermove', e => {
        if (tool === 'tape') { if (op && tape) { const s = snapAt(e); if (s) { tape.c = s.p; say('Điểm cuối: ' + s.s); draw(); } } return; }
        if (op) { if (op.held && Math.hypot(e.clientX - op.x, e.clientY - op.y) > 6) op.drag = true; if (!typed) tpv(e); }
      });
      renderer.domElement.addEventListener('pointerup', e => {
        if (!op || op.k === 'tape' || e.button !== 0) return; e.stopImmediatePropagation(); op.held = false;
        if (op.drag) finish(); else ctl.enabled = true;   // bấm không kéo: chờ bấm lần 2 (giữa chừng vẫn xoay bằng chuột giữa)
      }, true);
      // phím tắt khi khung 3D đang hiện, không gõ trong ô nhập
      addEventListener('keydown', e => {
        if (!el.isConnected || el.offsetParent === null || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
        const k = e.key, eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
        if (op && op.k !== 'tape' && /^[0-9.,-]$/.test(k)) { typed += k; tpv(null); return eat(); }
        if (op && k === 'Backspace') { typed = typed.slice(0, -1); tpv(null); return eat(); }
        if (op && k === 'Enter') { finish(); return eat(); }
        if (k === 'Escape' && (op || tape || tool !== 'sel')) { if (op || tape) { op = null; tape = null; cancel(); } else setTool('sel'); return eat(); }
        if (k === 'Z' && e.shiftKey) { fit(lastV); return eat(); }
        const t = {' ': 'sel', m: 'move', p: 'push', t: 'tape'}[k.toLowerCase()];
        if (t && TOOLS.some(x => x[0] === t)) { setTool(t); eat(); }
      }, true);
      setTool('sel'); say('');
      // móc cho test: toạ độ màn hình của tâm mặt khung bao tủ m (ai trục, sg chiều) / của điểm
      renderer.domElement.gd3d = {tool: setTool, face: (m, ai, sg) => { const b = bboxOf(m); if (!b) return null; const p = [0, 1, 2].map(i => i === ai ? (sg > 0 ? b[1][i] - 1 : b[0][i] + 1) : (b[0][i] + b[1][i]) / 2); const [x, y] = toScreen(new THREE.Vector3(...p)); return {x, y}; },
        at: p => { const [x, y] = toScreen(new THREE.Vector3(...p)); return {x, y}; }, bbox: bboxOf};
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(size).observe(el);
      api = {
        update() { build(); size(); if (!fitted) { fitted = true; fit(); } else draw(); },
        fit, png: () => renderer.domElement.toDataURL('image/png'),
      };
      return api;
    });
    return {
      update(list) { const k = JSON.stringify(list); if (k === lastK) return ready; lastK = k; boxes = list; return ready.then(a => a.update()); },
      // ẩn cánh / mặt ngăn kéo / tay nắm / khe móc để nhìn ruột tủ
      doors(hide) { noDoor = !!hide; lastK = null; return ready.then(a => a.update()); },
      fit() { return ready.then(a => a.fit()); },
      ready,
    };
  }

  const api3 = {view};
  if (typeof module !== 'undefined' && module.exports) module.exports = api3;
  else root.GD3D = api3;
})(typeof window !== 'undefined' ? window : globalThis);
