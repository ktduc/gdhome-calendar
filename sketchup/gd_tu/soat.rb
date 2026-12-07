# GD Tủ – soát: đọc model, gửi danh sách tấm cho hộp thoại (su-soat.js + tu-core.js), bấm cảnh báo thì chọn + zoom tấm lỗi. Chỉ đọc.
module GDHome
  module Tu
    @paths = []

    def self.aligned?(t)
      axes(t).all? { |v| v.to_a.map(&:abs).max > 0.999 * v.length }
    end

    # tấm không phải hộp (bo cong, cánh vát, hồi khấu): lăng trụ đùn theo 1 trục thế giới -> {ax, p: tiết diện mm theo 2 trục còn lại}
    # để bản vẽ CAD lấy hình thật của khối (không nội suy từ hộp bao)
    def self.prism(d, t)
      fs = d.entities.grep(Sketchup::Face)
      [[0, 'x'], [1, 'y'], [2, 'z']].each do |i, ax|
        caps = fs.select { |f| f.normal.transform(t).normalize.to_a[i].abs > 0.999 }
        next unless caps.size == 2 && (fs - caps).all? { |f| f.normal.transform(t).normalize.to_a[i].abs < 1e-3 }
        o = [0, 1, 2] - [i]
        pts = caps[0].outer_loop.vertices.map { |v| q = v.position.transform(t).to_a; o.map { |j| (q[j] * MM).round(1) } }
        return { ax: ax, p: pts }
      end
      nil
    end

    # lo = loại kế thừa từ khối cha đã gán (hồi ghép nhiều mảnh: mảnh theo loại khối)
    def self.walk(ents, tr, path, cab, mat, lo, out, depth, own = nil)   # own: [id, mo] khối có loại gần nhất (cánh nhiều mảnh: mảnh biết thuộc cánh nào)
      ents.each do |e|
        next unless inst?(e) && !e.hidden? && e.layer.visible? && !e.get_attribute(DICT, 'kh')
        d = e.definition
        t = tr * e.transformation
        m = e.material || mat
        p = path + [e]
        c = cab || out[:cabs].push(label(e)).size - 1
        l = loai_of(e) || lo
        ow = loai_of(e) ? [e.entityID, e.get_attribute(DICT, 'mo')] : own
        faces = d.entities.count { |x| x.is_a?(Sketchup::Face) }
        if faces > 0
          b = Geom::BoundingBox.new
          d.entities.each { |x| b.add(x.bounds) if x.is_a?(Sketchup::Face) }
          wb = Geom::BoundingBox.new
          (0..7).each { |i| wb.add(b.corner(i).transform(t)) }
          s = scale3(t)
          sz = [b.width * s[0], b.height * s[1], b.depth * s[2]].map { |v| (v * MM).round(1) }
          @paths << p
          out[:panels] << { i: @paths.size - 1, n: label(e), cab: c, t: sz.min, sz: sz, loai: l, k: l && LOAI[l] && LOAI[l]['k'], mo: e.get_attribute(DICT, 'mo') || ow&.last, g: ow&.first,
                            w: { min: wb.min.to_a.map { |v| (v * MM).round(1) }, max: wb.max.to_a.map { |v| (v * MM).round(1) } },
                            f: faces, ax: aligned?(t), mat: m && m.display_name }
          pr = faces != 6 && aligned?(t) && prism(d, t)
          out[:panels].last[:pr] = pr if pr
        end
        walk(d.entities, t, p, c, m, l, out, depth + 1, ow) if depth < 20
      end
    end

    def self.collect(model = Sketchup.active_model)
      @paths = []
      out = { cabs: [], panels: [] }
      walk(model.entities, Geom::Transformation.new, [], nil, nil, nil, out, 0)
      out
    end

    def self.pick(ids)
      model = Sketchup.active_model
      ps = ids.map { |i| @paths[i] }.compact
      return if ps.empty?
      parent = ps.first[0..-2]
      begin
        model.active_path = parent.empty? ? nil : parent
      rescue ArgumentError
        model.active_path = nil
      end
      model.selection.clear
      ps.each { |p| model.selection.add(p[0..-2] == parent ? p.last : p.first) }
      model.active_view.zoom(model.selection)
    end

    def self.show
      dlg = UI::HtmlDialog.new(dialog_title: 'GD Soát', preferences_key: 'GDHome.Soat', width: 460, height: 720,
                               style: UI::HtmlDialog::STYLE_DIALOG)
      dlg.set_file(File.join(DIR, 'dialog.html'))
      dlg.add_action_callback('scan') { |_c| dlg.execute_script("GDSoatUI.show(#{collect.to_json})") }
      dlg.add_action_callback('pick') { |_c, ids| pick(Array(ids).map(&:to_i)) }
      dlg.show
    end

    # chạy không giao diện (thử máy): ghi danh sách tấm ra file JSON
    def self.dump(file)
      File.write(file, collect.to_json)
    end
  end
end
