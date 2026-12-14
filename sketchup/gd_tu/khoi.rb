# GD Tủ – khối bao: mỗi tủ là 1 group có khối hộp vô hình bao trọn (GD.env, mm, toạ độ trong group). Chọn nhiều khối, tick loại tủ -> dựng tủ
# bên trong theo engine tủ module của web (khoi.js chạy trong hộp thoại). Đổi loại / kéo giãn khối rồi Dựng lại = thay khối nhanh, giữ nguyên khối bao.
module GDHome
  module Tu
    @ksel = []

    def self.solid(ents, p)
      x0, y0, z0, x1, y1, z1 = p.map { |v| v.to_f / MM }
      return nil if x1 - x0 < 0.004 || y1 - y0 < 0.004 || z1 - z0 < 0.004
      f = ents.add_face([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0])
      f.reverse! if f.normal.z > 0
      f.pushpull(-(z1 - z0))
      f
    end

    # mặt cong (hồi bo, chân bo, đá bo…): cạnh giữa 2 mặt gần phẳng nhau làm mềm + mịn -> nhìn liền cung, không lộ từng đoạn
    def self.smooth(ents)
      ents.grep(Sketchup::Edge).each do |e|
        fs = e.faces
        next unless fs.size == 2
        a = fs[0].normal.angle_between(fs[1].normal)
        a = Math::PI - a if a > Math::PI / 2   # 2 mặt ngược hướng pháp tuyến
        e.soft = e.smooth = true if a > 1e-3 && a < 25.degrees
      end
    end

    # mô hình làm hồ sơ: tắt nét Profiles của style (nét viền đậm làm bẩn hình / bản vẽ) – chạy mỗi lần mở / dựng bằng plugin
    def self.styles_off
      ro = Sketchup.active_model.rendering_options
      ro['DrawSilhouettes'] = false if ro['DrawSilhouettes']
    end

    # tấm theo dữ liệu khoi.js / khoang.js: hộp, đa giác mặt bằng đùn theo cao (pl: tấm bo), hộp vát 13 × 13 mép trên / dưới mặt sau (cf: khe móc)
    def self.part(ents, p)
      if p['sub']   # cánh nhiều mảnh (khung huỳnh, lõi pano, ghép chéo): mỗi mảnh 1 group con, không dính mặt nhau
        p['sub'].each do |q|
          g = ents.add_group
          next g.erase! unless part(g.entities, q)
          g.name = q['n']
          g.material = glass_mat if q['gl']
        end
        return ents.size > 0
      end
      x0, y0, z0, x1, y1, z1 = p['p'].map { |v| v.to_f / MM }
      if p['pv']   # đa giác (x, z) đùn theo sâu y: mảnh ghép chéo
        f = ents.add_face(p['pv'].map { |x, z| [x / MM, y0, z / MM] })
        f.reverse! if f.normal.y > 0
        f.pushpull(-(y1 - y0))
        return f
      end
      if p['pl']
        pl = p['pl'].chunk_while { |u, v| (u[0] - v[0]).abs < 0.05 && (u[1] - v[1]).abs < 0.05 }.map(&:first)
        pl.pop if pl.size > 3 && (pl[0][0] - pl[-1][0]).abs < 0.05 && (pl[0][1] - pl[-1][1]).abs < 0.05
        pts = pl.map { |x, y| Geom::Point3d.new(x / MM, y / MM, z0) }
        f = ents.add_face(pts)
        f.reverse! if f.normal.z > 0
        f.pushpull(-(z1 - z0))
        smooth(ents)
        return f
      end
      if p['pf']   # tiết diện (y, z) đùn theo x: hồi khấu chân
        f = ents.add_face(p['pf'].map { |y, z| [x0, y / MM, z / MM] })
        f.reverse! if f.normal.x > 0
        f.pushpull(-(x1 - x0))
        return f
      end
      if p['ho']   # mặt đá khoét lỗ (chậu, bếp): mặt đáy chữ nhật trừ các lỗ rồi đùn
        f = ents.add_face([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0])
        p['ho'].each do |h|
          hf = ents.add_face(h.map { |x, y| [x / MM, y / MM, z0] })
          hf.erase! if hf&.valid?
        end
        f = ents.grep(Sketchup::Face).max_by(&:area)
        f.reverse! if f.normal.z > 0
        f.pushpull(-(z1 - z0))
        return f
      end
      cf = p['cf'] || []
      return solid(ents, p['p']) if cf.empty? || z1 - z0 < 0.6 || y1 - y0 < 0.004
      c = [13 / MM, y1 - y0].min   # vát 45° ở mép sau (y lớn, phía thùng)
      b = cf.include?('b') ? c : 0
      t = cf.include?('t') ? c : 0
      pts = [[y0, z0], [y1 - b, z0], [y1, z0 + b], [y1, z1 - t], [y1 - t, z1], [y0, z1]].chunk_while { |u, v| (u[0] - v[0]).abs < 1e-4 && (u[1] - v[1]).abs < 1e-4 }.map(&:first)
      f = ents.add_face(pts.map { |y, z| [x0, y, z] })
      f.reverse! if f.normal.x > 0
      f.pushpull(-(x1 - x0))
      f
    end

    # khối bao (mm, trong group, đã nhân tỉ lệ kéo giãn)
    def self.env_of(e)
      s = scale3(e.transformation)
      env = e.get_attribute(DICT, 'env')
      unless env
        b = e.definition.bounds
        env = (b.min.to_a + b.max.to_a).map { |v| v * MM }
      end
      env.each_with_index.map { |v, i| (v * s[i % 3]).round(1) }
    end

    # cao độ mặt dưới khối bao so với gốc vùng đang mở (mm) – cho cách sàn tủ treo / trần tủ cao
    def self.zw_of(e)
      v = env_of(e)
      (e.transformation.origin.z * MM + v[2]).round(1)
    end

    def self.cfg_of(e)
      JSON.parse(e.get_attribute(DICT, 'khoi') || 'null')
    rescue StandardError
      nil
    end

    def self.loose_solids
      Sketchup.active_model.selection.grep(Sketchup::Face).map(&:all_connected).uniq { |c| c.map(&:entityID).min }
    end

    # khối = group / component đang chọn, trừ tấm đã phân loại, mặt khoang, khối bao (chọn nhầm khi đang mở vào trong tủ)
    def self.ksel
      sel.reject { |e| %w[loai kh_for bao].any? { |k| e.get_attribute(DICT, k) } }
    end

    def self.sel_info
      @ksel = ksel
      { items: @ksel.each_with_index.map { |e, i| { i: i, name: label(e), env: env_of(e), cfg: cfg_of(e), zw: zw_of(e) } }, loose: loose_solids.size, loai: SCHEMA, mau: mau_sel }
    end

    # khối vẽ rời (mặt chưa group): mỗi cụm mặt liền nhau thành 1 group khối bao
    def self.prep
      op('GD: gom khối bao') do
        model = Sketchup.active_model
        gs = loose_solids.map { |c| model.active_entities.add_group(c) }
        model.selection.add(gs)
      end
    end

    def self.build_one(e, it)
      e.make_unique
      e.transform!(Geom::Transformation.translation([0, 0, it['dz'].to_f / MM])) if it['dz'].to_f.abs > 0.05   # tủ treo: dời tới cách sàn
      t = e.transformation
      if scale3(t).any? { |v| (v - 1).abs > 1e-6 } # kéo giãn: bỏ tỉ lệ, kích thước đã nằm trong env
        e.transformation = Geom::Transformation.axes(t.origin, t.xaxis.normalize, t.yaxis.normalize, t.zaxis.normalize)
      end
      ents = e.definition.entities
      ents.clear!
      env = it['env']
      bx = ents.add_group
      it['bao'] ? part(bx.entities, { 'p' => env, 'pl' => it['bao'] }) : solid(bx.entities, env)   # bo góc: khối bao bo theo đúng đoạn cung hồi bo
      bx.name = 'GD Khối bao'
      bx.set_attribute(DICT, 'bao', 1)
      bx.hidden = true
      it['parts'].each do |p|
        g = ents.add_group
        unless part(g.entities, p)
          g.erase!
          next
        end
        g.name = p['n']
        set_loai(g, p['loai'], p['mo']) if p['loai'] && LOAI[p['loai']]
        g.set_attribute(DICT, 'ao', 1) if p['ao']
        g.set_attribute(DICT, 'ra', p['ra']) if p['ra']
      end
      paint_one(e, it['cfg']['mat']) if it['cfg']['mat']
      e.name = it['name']
      e.set_attribute(DICT, 'khoi', it['cfg'].to_json)
      e.set_attribute(DICT, 'env', env)
      e.delete_attribute(DICT, 'khoang')
      e.layer = Sketchup.active_model.layers[0]
    end

    def self.build(items)
      model = Sketchup.active_model
      sim_reset
      list = items.map { |it| [@ksel[it['i']], it] }.select { |e, _| e&.valid? }
      u = model.options['UnitsOptions']
      if u['LengthUnit'] != 2   # bảng tính mm: model cũng hiện mm
        u['LengthFormat'] = 0
        u['LengthUnit'] = 2
      end
      with_ghost(list.map(&:first)) do   # nét xanh: tấm trước khi chỉnh đã đổi / bỏ
        op('GD: dựng tủ') do
          list.each { |e, it| build_one(e, it) }
          ky_hieu(list.map(&:first), model.active_entities, model.edit_transform, nil, { canh: 0, bl: 0, mo: 0 })
        end
      end
      list.size
    end

    # cả bộ HSKT: mỗi khối đang chọn (không chọn = các tủ GD trong vùng đang mở) 1 tủ; bếp thì từng module (cad.js book)
    def self.hskt_data(list = nil)
      sim_reset
      m = Sketchup.active_model
      list ||= m.selection.select { |e| inst?(e) }
      list = m.active_entities.select { |e| inst?(e) && (kind_of(e) || cfg_of(e) || e.get_attribute(DICT, 'env')) } if list.empty?
      pan = lambda do |ents, tr|
        out = { cabs: [], panels: [] }
        walk(ents, tr, [], nil, nil, nil, out, 0)
        out[:panels]
      end
      @paths = []
      units = list.map do |e|
        nm = label(e).empty? ? 'Tủ' : label(e)
        next { name: nm, panels: pan.call([e], m.edit_transform) } unless kind_of(e) == 'bep'
        t = m.edit_transform * e.transformation
        { name: nm, mods: e.definition.entities.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'env') }.map { |g| { name: label(g), panels: pan.call([g], t) } } }
      end
      { units: units }
    end

    # lệnh AutoCAD chỉ có ký tự ASCII (cadScript mã hoá chữ Việt \U+XXXX) -> clip.exe giữ nguyên
    def self.clip(s)
      IO.popen('clip', 'w') { |f| f.write(s) }
    end

    # ẩn / hiện cánh: tắt tag GD-Canh (cánh, mặt ngăn kéo, ký hiệu bên trong) + ẩn tay nắm (tag phụ kiện dùng chung với ray, bản lề nên ẩn theo khối)
    def self.toggle_canh
      m = Sketchup.active_model
      t = tag('canh')
      on = !t.visible?
      op('GD: ẩn / hiện cánh') do
        t.visible = on
        m.definitions.each { |d| d.entities.each { |e| e.hidden = !on if inst?(e) && loai_of(e) == 'tay_nam' } }
      end
      on
    end

    # khoang trống: tấm của từng khối đang chọn (toạ độ trong khối) -> khoang.js tìm -> draw_khoang vẽ + lưu GD.khoang
    def self.khoang_data
      @ksel = ksel
      @ksel.each_with_index.map do |e, i|
        @paths = []
        out = { cabs: [], panels: [] }
        walk(e.definition.entities, Geom::Transformation.new, [], 0, nil, nil, out, 0)
        { i: i, panels: out[:panels] }
      end
    end

    # khoang bật / tắt: bật = luôn hiện khoang của khối đang chọn, tự tìm lại khi đổi chọn / sửa model; tắt = xoá mọi mặt khoang trong model
    @kon = false
    def self.khoang_groups(d)
      d.entities.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'kh_for') == 'khoang' }
    end

    def self.khoang_toggle
      @kon = !@kon
      unless @kon
        m = Sketchup.active_model
        gs = m.definitions.flat_map { |d| khoang_groups(d) }
        quiet { op('GD: tắt khoang trống') { m.definitions.each { |d| d.entities.erase_entities(khoang_groups(d)) unless khoang_groups(d).empty? } } } unless gs.empty?
      end
      @kon
    end

    def self.quiet
      @kbusy = true
      yield
    ensure
      UI.start_timer(0.3, false) { @kbusy = false }
    end

    def self.khoang_refresh
      return unless @kon && @kdlg&.visible? && !@kbusy
      @kdlg.execute_script("GDKhoiUI.khoang(#{khoang_data.to_json})")
    end

    class TxObs < Sketchup::ModelObserver
      def onTransactionCommit(_m)
        GDHome::Tu.khoang_later
      end

      def onTransactionUndo(_m)
        GDHome::Tu.khoang_later
      end

      def onTransactionRedo(_m)
        GDHome::Tu.khoang_later
      end
    end

    def self.khoang_later
      return unless @kon && !@kbusy && !@kwait
      @kwait = true
      UI.start_timer(0.4, false) { @kwait = false; khoang_refresh }
    end

    def self.draw_khoang(items)
      m = Sketchup.active_model
      mat = m.materials['GD Khoang'] || m.materials.add('GD Khoang').tap { |x| x.color = Sketchup::Color.new(60, 170, 90); x.alpha = 0.3 }
      todo = items.select do |it|
        e = @ksel[it['i']]
        e&.valid? && (e.get_attribute(DICT, 'khoang') != it['ks'].to_json || khoang_groups(e.definition).empty? != it['ks'].empty?)
      end
      return items.sum { |it| it['ks'].size } if todo.empty?
      quiet do
        m.start_operation('GD: khoang trống', true, false, true)   # gộp vào thao tác trước: Ctrl+Z không vướng bước vẽ khoang
        todo.each do |it|
          e = @ksel[it['i']]
          e.make_unique
          ents = e.definition.entities
          ents.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'kh_for') == 'khoang' }.each(&:erase!)
          e.set_attribute(DICT, 'khoang', it['ks'].to_json)
          next if it['ks'].empty?
          g = ents.add_group
          g.name = 'GD Khoang'
          g.set_attribute(DICT, 'kh', 1)
          g.set_attribute(DICT, 'kh_for', 'khoang')
          g.layer = tag('khoang')
          it['ks'].each_with_index do |k, j|
            y = (k['y'][0] + 1) / MM
            x0, x1 = k['x'].map { |v| v / MM }
            z0, z1 = k['z'].map { |v| v / MM }
            f = g.entities.add_face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1])
            f.material = mat
            f.back_material = mat
            g.entities.add_text("K#{j + 1}#{k['nk'] ? ' NK' : ''} · #{k['w']}×#{k['h']}×#{k['d']}", Geom::Point3d.new((x0 + x1) / 2, y, (z0 + z1) / 2))
          end
        end
        m.commit_operation
      end
      items.sum { |it| it['ks'].size }
    end

    # đợt / ngăn kéo vào khoang (khoang.js fill): d = {i, parts, del, yf}; del = vùng cánh [x0, x1, z0, z1] thay bằng mặt ngăn kéo; clear = xoá đồ đã thêm
    def self.fill_khoang(d)
      e = @ksel[d['i']]
      return 0 unless e&.valid?
      m = Sketchup.active_model
      op('GD: đợt / ngăn kéo') do
        e.make_unique
        ents = e.definition.entities
        kx = d['k']   # [x0, x1, z0, z1] khoang đang đặt: đồ đã thêm trước đó trong khoang này bị thay (không chồng 2 lần)
        inside = lambda do |x|
          c = x.bounds.center.to_a.map { |v| v * MM }
          kx && c[0].between?(kx[0], kx[1]) && c[2].between?(kx[2], kx[3])
        end
        old = ents.select { |x| x.is_a?(Sketchup::Group) && (x.get_attribute(DICT, 'kh_for') == 'khoang' || (x.get_attribute(DICT, 'in_k') && (d['clear'] || inside.call(x)))) }
        if (r = d['del'])
          old += ents.select do |x|
            next false unless inst?(x) && %w[canh_mo canh_lat canh_lua ban_le tay_nam].include?(loai_of(x))
            c = x.bounds.center.to_a.map { |v| v * MM }
            c[0].between?(r[0], r[1]) && c[2].between?(r[2], r[3]) && c[1] <= d['yf'] + 1
          end
        end
        ents.erase_entities(old.uniq) unless old.empty?
        (d['parts'] || []).each do |p|
          g = ents.add_group
          next g.erase! unless part(g.entities, p)
          g.name = p['n']
          g.material = warn_mat if p['warn']
          set_loai(g, p['loai']) if LOAI[p['loai']]
          g.set_attribute(DICT, 'in_k', 1)
        end
        e.delete_attribute(DICT, 'khoang')
        ky_hieu([e], m.active_entities, m.edit_transform, nil, { canh: 0, bl: 0, mo: 0 })
      end
      (d['parts'] || []).size
    end

    # bếp từ web: 1 group "Bếp …" (GD.bep = mã link) chứa mỗi module 1 group (GD.env), đặt cạnh phải model
    # dựng các module bếp vào nhóm top (mới hoặc dựng lại tại chỗ – giữ vị trí nhóm)
    def self.bep_fill(top, d)
      top.name = d['name']
      k = d['kind'] == 'mod' ? 'mod' : 'bep'
      top.set_attribute(DICT, k, d['code'])
      top.delete_attribute(DICT, 'khoi')   # khối từ bảng GD Khối cũ chuyển sang tủ module
      over = (JSON.parse(top.get_attribute(DICT, 'tn') || '{}') rescue {})   # tay nắm đã đổi riêng lẻ (tn_swap)
      mats = d['mats'] || {}
      d['mods'].each do |md|
        g = top.entities.add_group
        g.name = md['name']
        g.set_attribute(DICT, 'env', md['env'])
        hi = -1
        md['parts'].each do |p|
          if p['hk']   # tay nắm / núm: component
            k = "#{md['key']}##{hi += 1}"
            tn_put(g.entities, p, over[k], k)
            next
          end
          q = g.entities.add_group
          next q.erase! unless part(q.entities, p)
          vat(q.entities, p) if p['vat']
          q.material = web_mat(mats[p['mt']], p['mt']) if p['mt'] && mats[p['mt']]
          q.name = p['n']
          set_loai(q, p['loai'], p['mo']) if p['loai'] && LOAI[p['loai']]
          q.set_attribute(DICT, 'ao', 1) if p['ao']
          q.set_attribute(DICT, 'ra', p['ra']) if p['ra']
        end
      end
    end

    def self.build_bep(d)
      m = Sketchup.active_model
      top = nil
      op('GD: dựng tủ từ web') do
        bx = m.entities.to_a.empty? ? nil : m.bounds
        ox = bx ? bx.max.x + 1000 / MM : 0
        top = m.entities.add_group
        bep_fill(top, d)
        top.transform!(Geom::Transformation.translation([ox, 0, 0]))
        ky_hieu(top.entities.grep(Sketchup::Group), top.entities, top.transformation, nil, { canh: 0, bl: 0, mo: 0 })
        bep_hinge(top, d['bl'] != false)
      end
      m.selection.clear
      m.selection.add(top) if top
      @bep_top = top
      d['mods'].size
    end

    # khối tủ trong danh sách: bếp (GD.bep) thì lấy từng module bên trong
    def self.cabs(list)
      list.flat_map { |e| kind_of(e) ? e.definition.entities.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'env') } : [e] }
    end

    def self.glass_mat
      m = Sketchup.active_model.materials
      m['GD Kính'] || m.add('GD Kính').tap { |x| x.color = Sketchup::Color.new(170, 210, 220); x.alpha = 0.35 }
    end

    # vật liệu: c mặt cánh (cánh, mặt ngăn kéo), a áo ngoài (phần nhìn thấy: GD.ao), t thùng (tấm còn lại, trừ phụ kiện); tên vật liệu trong model, '' = giữ
    FRONT = %w[canh_mo canh_lat canh_lua mat_nk van_mat].freeze
    SKIP = %w[ban_le ray tay_nam thiet_bi da].freeze
    def self.paint_one(e, mt)
      ms = Sketchup.active_model.materials
      pick = ->(k) { (n = mt[k].to_s).empty? ? nil : ms[n] }
      c, a, t = pick.('c'), pick.('a'), pick.('t')
      e.definition.entities.each do |g|
        next unless g.is_a?(Sketchup::Group) && !g.get_attribute(DICT, 'bao') && !g.get_attribute(DICT, 'kh')
        lo = loai_of(g)
        next if lo.nil? || SKIP.include?(lo) || g.material&.name == 'GD Cảnh báo'   # chưa rõ loại (thiết bị, phụ kiện lạ): giữ nguyên
        v = FRONT.include?(lo) ? c : g.get_attribute(DICT, 'ao') ? a : t
        g.material = v if v
      end
    end

    def self.paint(mt)
      list = ksel
      return 0 if list.empty?
      op('GD: vật liệu tủ') do
        cabs(list).each { |e| paint_one(e, mt) }
        list.each do |e|
          cfg = (JSON.parse(e.get_attribute(DICT, 'khoi') || '{}') rescue {})
          e.set_attribute(DICT, 'khoi', cfg.merge('mat' => mt).to_json)   # Dựng lại giữ vật liệu
        end
      end
      list.size
    end

    def self.mat_names
      Sketchup.active_model.materials.map(&:name).reject { |n| n.start_with?('GD ') }.sort
    end

    # mô phỏng sử dụng: t 0..1 – cánh mở quay quanh mép bản lề (≤ 95°), cánh lật lật lên, ngăn kéo kéo ra 80 % ray (thùng + tay nắm đi theo). t = 0 trả nguyên vị trí.
    def self.sim(t)
      list = ksel
      list = Sketchup.active_model.active_entities.select { |x| inst?(x) && (x.get_attribute(DICT, 'env') || x.get_attribute(DICT, 'bep')) } if list.empty?
      list = cabs(list)
      quiet do
        Sketchup.active_model.start_operation('GD: mô phỏng', true, false, !@sim_new)
        @sim_new = false
        list.each { |e| sim_one(e, t.to_f) }
        Sketchup.active_model.commit_operation
      end
    end

    def self.sim_reset
      @sim_new = true
      m = Sketchup.active_model
      gs = m.definitions.flat_map { |d| d.entities.select { |g| inst?(g) && g.get_attribute(DICT, 't0') } }
      return if gs.empty?
      quiet { op('GD: đóng cánh') { gs.each { |g| g.transformation = Geom::Transformation.new(g.get_attribute(DICT, 't0')); g.delete_attribute(DICT, 't0') } } }
    end

    def self.sim_one(e, t)
      gs = e.definition.entities.select { |g| inst?(g) }   # tay nắm là component
      t0 = ->(g) { a = g.get_attribute(DICT, 't0'); a ? Geom::Transformation.new(a) : g.transformation }
      bb = lambda do |g|   # hộp bao lúc đóng (toạ độ trong khối)
        b = Geom::BoundingBox.new
        tr = t0.(g)
        g.definition.bounds.tap { |d| (0..7).each { |i| b.add(d.corner(i).transform(tr)) } }
        b
      end
      set = lambda do |g, tr|
        g.set_attribute(DICT, 't0', g.transformation.to_a) unless g.get_attribute(DICT, 't0')
        g.transformation = tr * t0.(g)
      end
      fronts = gs.select { |g| FRONT.include?(loai_of(g)) }
      # tâm c nằm trong hình chiếu mặt cánh b (theo trục ngang của mặt + cao)
      ins2 = lambda do |c, b, n|
        h = n.x.abs > 0.5 ? c.y.between?(b.min.y - 0.01, b.max.y + 0.01) : c.x.between?(b.min.x - 0.01, b.max.x + 0.01)
        h && c.z.between?(b.min.z - 0.01, b.max.z + 0.01)
      end
      dep = ->(q, v) { Geom::Vector3d.new(q.to_a).dot(v) }
      # ngăn kéo trong cánh mở: nằm sau 1 cánh mở → mở cánh trước (nửa đầu), kéo ngăn sau (nửa sau)
      doors = fronts.select { |g| loai_of(g) == 'canh_mo' }
      behind = lambda do |f|   # cánh mở đứng trước mặt ngăn kéo f (nil nếu không có)
        r = f.get_attribute(DICT, 'ra') || [0, -1]
        v = Geom::Vector3d.new(r[0].to_f, r[1].to_f, 0).normalize
        c = bb.(f).center
        doors.find { |d| bd = bb.(d); ins2.(c, bd, v) && (0..7).map { |i| dep.(bd.corner(i), v) }.min > dep.(c, v) }
      end
      inner = {}
      fronts.each { |g| (d = loai_of(g) == 'mat_nk' && behind.(g)) && (inner[g] = d) }
      gate = inner.values.uniq
      fronts.each do |f|
        b = bb.(f)
        lo = loai_of(f)
        mo = f.get_attribute(DICT, 'mo')
        ra = f.get_attribute(DICT, 'ra') || [0, -1]
        n = Geom::Vector3d.new(ra[0].to_f, ra[1].to_f, 0)
        n.normalize!
        rt = n.reverse * Z_AXIS   # phải (người nhìn mặt cánh)
        ext = ->(v, mx) { (0..7).map { |i| b.corner(i) }.send(mx ? :max_by : :min_by) { |q| Geom::Vector3d.new(q.to_a).dot(v) } }
        dd = (0..7).map { |i| dep.(b.corner(i), n) }
        knobs = gs.select { |g| loai_of(g) == 'tay_nam' && ins2.(bb.(g).center, b, n) && dep.(bb.(g).center, n).between?(dd.min - 1 / MM, dd.max + 60 / MM) }   # chỉ tay nắm sát trước mặt này (không lấy núm cánh phía trước ngăn kéo trong)
        # xoay quanh trục qua điểm p: chọn chiều để điểm q đi ra phía trước (n)
        turn = lambda do |pt, axis, q, ang|
          r = Geom::Transformation.rotation(pt, axis, ang)
          (q.transform(r) - q).dot(n) >= 0 ? r : Geom::Transformation.rotation(pt, axis, -ang)
        end
        if lo == 'mat_nk'
          box = gs.select { |g| %w[nk_thanh nk_day].include?(loai_of(g)) && ins2.(bb.(g).center, b, n) }
          d = box.map { |g| bx = bb.(g); n.x.abs > 0.5 ? bx.width : bx.height }.max || (300 / MM)   # sâu thùng ngăn kéo theo hướng kéo
          v = n.clone
          v.length = [d * 0.8 * (inner[f] ? [t * 2 - 1, 0].max : t), 0.001].max
          mv = Geom::Transformation.translation(v)
          ([f] + box + knobs).each { |g| set.(g, mv) }
        elsif lo == 'canh_mo' && mo
          hp = ext.(rt, mo != 'trai')          # mép bản lề: trái = cực theo -phải
          fp = ext.(rt, mo == 'trai')          # mép tự do
          pv = ext.(n, true)                   # mặt trước
          pt = Geom::Point3d.new(n.x.abs > 0.5 ? pv.x : hp.x, n.y.abs > 0.5 ? pv.y : hp.y, 0)
          r = turn.(pt, Z_AXIS, Geom::Point3d.new(fp.x, fp.y, 0), 95.degrees * (gate.include?(f) ? [t * 2, 1].min : t))
          ([f] + knobs).each { |g| set.(g, r) }
        elsif lo == 'canh_lat'
          pv = ext.(n, true)
          pt = Geom::Point3d.new(pv.x, pv.y, b.max.z)
          r = turn.(pt, rt, Geom::Point3d.new(pv.x, pv.y, b.min.z), 95.degrees * t)
          ([f] + knobs).each { |g| set.(g, r) }
        end
      end
    end

    def self.warn_mat
      m = Sketchup.active_model.materials
      m['GD Cảnh báo'] || m.add('GD Cảnh báo').tap { |x| x.color = Sketchup::Color.new(220, 40, 40) }
    end

    class SelObs < Sketchup::SelectionObserver
      def onSelectionBulkChange(_s)
        GDHome::Tu.push_sel
      end

      def onSelectionCleared(_s)
        GDHome::Tu.push_sel
      end

      def onSelectionAdded(_s, _e)
        GDHome::Tu.push_sel
      end

      def onSelectionRemoved(_s, _e)
        GDHome::Tu.push_sel
      end
    end

    def self.push_sel
      return unless @kdlg&.visible?
      @kdlg.execute_script("GDKhoiUI.sel(#{sel_info.to_json})")
      khoang_later
    end

    def self.show_khoi
      styles_off
      return @kdlg.bring_to_front if @kdlg&.visible?
      @kdlg = UI::HtmlDialog.new(dialog_title: 'GD Khối tủ', preferences_key: 'GDHome.Khoi', width: 380, height: 640,
                                 style: UI::HtmlDialog::STYLE_DIALOG)
      @kdlg.set_file(File.join(DIR, 'khoi.html'))
      @kdlg.add_action_callback('sel') { |_c| push_sel }
      @kdlg.add_action_callback('prep') { |_c| prep; push_sel }
      @kdlg.add_action_callback('build') do |_c, s|
        n = build(JSON.parse(s))
        @kdlg.execute_script("GDKhoiUI.done(#{n})")
        push_sel
      end
      @kdlg.add_action_callback('cad') { |_c| @kdlg.execute_script("GDKhoiUI.cad(#{hskt_data.to_json})") }
      @kdlg.add_action_callback('canh') { |_c| @kdlg.execute_script("GDKhoiUI.canh(#{toggle_canh})") }
      @kdlg.add_action_callback('khoang') { |_c| khoang_toggle ? khoang_refresh : @kdlg.execute_script('GDKhoiUI.khoangOff()') }
      @kdlg.add_action_callback('khoang_draw') { |_c, s| @kdlg.execute_script("GDKhoiUI.khoangDone(#{draw_khoang(JSON.parse(s))})") }
      @kdlg.add_action_callback('fill') do |_c, s|
        if Sketchup.active_model.definitions.any? { |d| d.entities.any? { |g| g.is_a?(Sketchup::Group) && g.get_attribute(DICT, 't0') } }   # đang mô phỏng: khoang đọc theo cánh đang mở → đóng rồi đọc lại
          sim_reset
          khoang_refresh if @kon
          @kdlg.execute_script("$('sim').value = 0; $('msg').textContent = 'Đã đóng mô phỏng (cánh về vị trí) – chọn khoang và bấm Thêm lại.'")
        else
          @kdlg.execute_script("GDKhoiUI.filled(#{fill_khoang(JSON.parse(s))})")
        end
      end
      @kdlg.add_action_callback('clip') { |_c, s| clip(s) }
      @kdlg.add_action_callback('mats') { |_c| @kdlg.execute_script("GDKhoiUI.mats(#{mat_names.to_json})") }
      @kdlg.add_action_callback('paint') { |_c, s| @kdlg.execute_script("GDKhoiUI.painted(#{paint(JSON.parse(s))})") }
      @kdlg.add_action_callback('bep') { |_c, s| @kdlg.execute_script("GDKhoiUI.bepDone(#{build_bep(JSON.parse(s))})") }
      # quy ước (tab Cài đặt): lưu trong SketchUp của máy này
      @kdlg.add_action_callback('qu_get') { |_c| @kdlg.execute_script("GDKhoiUI.quy(#{(Sketchup.read_default('GDHome', 'quyuoc') || '{}').to_json})") }
      @kdlg.add_action_callback('qu_set') { |_c, s| Sketchup.write_default('GDHome', 'quyuoc', s.to_s) }
      @kdlg.add_action_callback('ghost_clear') { |_c| ghost_clear }
      @kdlg.add_action_callback('bep_ui') { |_c| show_bep }
      @kdlg.add_action_callback('mod_ui') { |_c| show_bep('mod') }
      # mẫu tủ (mau.rb)
      @kdlg.add_action_callback('mau_list') { |_c| @kdlg.execute_script("GDKhoiUI.mauList(#{mau_list.to_json})") }
      @kdlg.add_action_callback('mau_tag') { |_c, s| q = JSON.parse(s); mau_tag(q['ax'], q['v']); push_sel }
      @kdlg.add_action_callback('mau_save') do |_c, s|
        q = JSON.parse(s)
        err = mau_save(q['name'], q['nhom'])
        @kdlg.execute_script("GDKhoiUI.mauSaved(#{err.to_json}, #{mau_list.to_json})")
      end
      @kdlg.add_action_callback('mau_del') { |_c, id| mau_del(id); @kdlg.execute_script("GDKhoiUI.mauList(#{mau_list.to_json})") }
      @kdlg.add_action_callback('mau_build') do |_c, s|
        n = mau_build(JSON.parse(s))
        @kdlg.execute_script("GDKhoiUI.mauDone(#{n.to_i})")
        push_sel
      end
      @kdlg.add_action_callback('sim') { |_c, v| v.to_f <= 0 ? sim_reset : sim(v.to_f / 100) }
      @sobs ||= SelObs.new
      Sketchup.active_model.selection.add_observer(@sobs)
      @tobs ||= TxObs.new
      Sketchup.active_model.remove_observer(@tobs)
      Sketchup.active_model.add_observer(@tobs)
      @kdlg.set_on_closed { @kon = false }
      @kdlg.set_on_closed { Sketchup.active_model.selection.remove_observer(@sobs) }
      @kdlg.show
    end
  end
end
