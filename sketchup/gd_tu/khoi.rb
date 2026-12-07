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
      { items: @ksel.each_with_index.map { |e, i| { i: i, name: label(e), env: env_of(e), cfg: cfg_of(e) } }, loose: loose_solids.size, loai: SCHEMA }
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
      t = e.transformation
      if scale3(t).any? { |v| (v - 1).abs > 1e-6 } # kéo giãn: bỏ tỉ lệ, kích thước đã nằm trong env
        e.transformation = Geom::Transformation.axes(t.origin, t.xaxis.normalize, t.yaxis.normalize, t.zaxis.normalize)
      end
      ents = e.definition.entities
      ents.clear!
      env = it['env']
      bx = ents.add_group
      solid(bx.entities, env)
      bx.name = 'GD Khối bao'
      bx.set_attribute(DICT, 'bao', 1)
      bx.hidden = true
      it['parts'].each do |p|
        g = ents.add_group
        unless solid(g.entities, p['p'])
          g.erase!
          next
        end
        g.name = p['n']
        set_loai(g, p['loai'], p['mo']) if p['loai'] && LOAI[p['loai']]
      end
      e.name = it['name']
      e.set_attribute(DICT, 'khoi', it['cfg'].to_json)
      e.set_attribute(DICT, 'env', env)
      e.delete_attribute(DICT, 'khoang')
      e.layer = Sketchup.active_model.layers[0]
    end

    def self.build(items)
      model = Sketchup.active_model
      list = items.map { |it| [@ksel[it['i']], it] }.select { |e, _| e&.valid? }
      op('GD: dựng tủ') do
        list.each { |e, it| build_one(e, it) }
        ky_hieu(list.map(&:first), model.active_entities, model.edit_transform, nil, { canh: 0, bl: 0, mo: 0 })
      end
      list.size
    end

    # xuất CAD: tấm của các khối đang chọn (không chọn = cả vùng đang mở) cho cad.js
    def self.cad_data
      m = Sketchup.active_model
      list = m.selection.select { |e| inst?(e) }
      list = m.active_entities.select { |e| inst?(e) } if list.empty?
      @paths = []
      out = { cabs: [], panels: [] }
      walk(list, m.edit_transform, [], nil, nil, nil, out, 0)
      { panels: out[:panels], cabs: out[:cabs] }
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

    # bấm lần 2 = tắt: khối đang chọn (không chọn = cả vùng đang mở) đã có khoang thì xoá mặt khoang
    def self.khoang_off
      m = Sketchup.active_model
      list = ksel
      list = m.active_entities.select { |e| inst?(e) } if list.empty?
      gs = list.flat_map { |e| e.definition.entities.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'kh_for') == 'khoang' } }
      return false if gs.empty?
      op('GD: tắt khoang trống') { gs.each { |g| g.erase! if g.valid? } }
      true
    end

    def self.draw_khoang(items)
      m = Sketchup.active_model
      mat = m.materials['GD Khoang'] || m.materials.add('GD Khoang').tap { |x| x.color = Sketchup::Color.new(60, 170, 90); x.alpha = 0.3 }
      op('GD: khoang trống') do
        items.each do |it|
          e = @ksel[it['i']]
          next unless e&.valid?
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
        old = ents.select { |x| x.is_a?(Sketchup::Group) && (x.get_attribute(DICT, 'kh_for') == 'khoang' || (d['clear'] && x.get_attribute(DICT, 'in_k'))) }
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
          next g.erase! unless solid(g.entities, p['p'])
          g.name = p['n']
          set_loai(g, p['loai']) if LOAI[p['loai']]
          g.set_attribute(DICT, 'in_k', 1)
        end
        e.delete_attribute(DICT, 'khoang')
        ky_hieu([e], m.active_entities, m.edit_transform, nil, { canh: 0, bl: 0, mo: 0 })
      end
      (d['parts'] || []).size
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
      @kdlg&.visible? && @kdlg.execute_script("GDKhoiUI.sel(#{sel_info.to_json})")
    end

    def self.show_khoi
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
      @kdlg.add_action_callback('cad') { |_c| @kdlg.execute_script("GDKhoiUI.cad(#{cad_data.to_json})") }
      @kdlg.add_action_callback('canh') { |_c| @kdlg.execute_script("GDKhoiUI.canh(#{toggle_canh})") }
      @kdlg.add_action_callback('khoang') { |_c| @kdlg.execute_script(khoang_off ? 'GDKhoiUI.khoangOff()' : "GDKhoiUI.khoang(#{khoang_data.to_json})") }
      @kdlg.add_action_callback('khoang_draw') { |_c, s| @kdlg.execute_script("GDKhoiUI.khoangDone(#{draw_khoang(JSON.parse(s))})") }
      @kdlg.add_action_callback('fill') { |_c, s| @kdlg.execute_script("GDKhoiUI.filled(#{fill_khoang(JSON.parse(s))})") }
      @kdlg.add_action_callback('clip') { |_c, s| clip(s) }
      @sobs ||= SelObs.new
      Sketchup.active_model.selection.add_observer(@sobs)
      @kdlg.set_on_closed { Sketchup.active_model.selection.remove_observer(@sobs) }
      @kdlg.show
    end
  end
end
