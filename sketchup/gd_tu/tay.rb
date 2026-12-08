# GD Tủ – tay nắm / núm là component (sửa 1 định nghĩa là đổi mọi chỗ cùng cỡ, thay bằng model thật được), đổi riêng lẻ thanh ↔ sò ↔ núm
# (giữ khi dựng lại bếp: ghi vào nhóm bếp GD.tn theo khoá module#thứ tự); vật liệu theo web; lợi đá ghép vát 45°.
module GDHome
  module Tu
    TN_TEN = { 'bar' => 'Tay nắm thanh', 'cup' => 'Tay nắm sò', 'knob' => 'Núm' }.freeze
    # cỡ chuẩn khi đổi kiểu (mm: rộng, cao, nhô) – như web: sò 96 × 40, núm Ø20, thanh 160 × 16; nhô 25
    TN_CO = { 'bar' => [160, 16, 25], 'cup' => [96, 40, 25], 'knob' => [20, 20, 25] }.freeze

    # định nghĩa component: gốc = tâm mặt sau (áp mặt cánh), nhô về -y, rộng theo x, cao theo z
    def self.tn_def(kind, w, h, t)
      w, h, t = [w, h, t].map { |v| v.to_f.round }
      name = kind == 'knob' ? "GD Núm Ø#{w}" : "GD #{TN_TEN[kind]} #{w}×#{h}"
      defs = Sketchup.active_model.definitions
      d = defs[name]
      return d if d
      d = defs.add(name)
      e = d.entities
      f = if kind == 'knob'
            e.add_face(e.add_circle(ORIGIN, Y_AXIS, w / 2.0 / MM, 24))
          else
            e.add_face([-w / 2.0 / MM, 0, -h / 2.0 / MM], [w / 2.0 / MM, 0, -h / 2.0 / MM], [w / 2.0 / MM, 0, h / 2.0 / MM], [-w / 2.0 / MM, 0, h / 2.0 / MM])
          end
      f.reverse! if f.normal.y > 0
      f.pushpull(t / MM)
      d.set_attribute(DICT, 'hk', kind)
      d
    end

    # cỡ theo kiểu: kiểu gốc của web thì giữ cỡ web, đổi kiểu thì cỡ chuẩn (thanh đứng giữ dáng đứng)
    def self.tn_co(kind, hp)
      w, h, t, k0 = hp
      return [w, h, t] if kind == k0
      c = TN_CO[kind].dup
      c[0], c[1] = c[1], c[0] if kind == 'bar' && h > w   # thanh đứng
      c
    end

    def self.tn_put(ents, p, kind, key)
      x0, y0, z0, x1, y1, z1 = p['p'].map(&:to_f)
      n = p['ra'] || [0, -1]
      ax = n[0].abs > 0.5 ? 0 : 1
      t = ax == 0 ? x1 - x0 : y1 - y0
      w = ax == 0 ? y1 - y0 : x1 - x0
      hp = [w, z1 - z0, t, p['hk']]
      kind = p['hk'] unless TN_TEN[kind]
      c = [(x0 + x1) / 2 - n[0] * t / 2, (y0 + y1) / 2 - n[1] * t / 2, (z0 + z1) / 2]   # tâm mặt sau
      tr = Geom::Transformation.translation(c.map { |v| v / MM }) * Geom::Transformation.rotation(ORIGIN, Z_AXIS, Math.atan2(n[1], n[0]) + Math::PI / 2)
      i = ents.add_instance(tn_def(kind, *tn_co(kind, hp)), tr)
      i.name = TN_TEN[kind]
      set_loai(i, 'tay_nam')
      i.set_attribute(DICT, 'hkey', key) if key
      i.set_attribute(DICT, 'hp', hp)
      i
    end

    # tay nắm trong vùng chọn (chọn thẳng component, hoặc nhóm chứa nó – tới 3 cấp)
    def self.tn_find(list, dep = 0)
      list.flat_map do |e|
        next [] unless inst?(e)
        next [e] if e.get_attribute(DICT, 'hp')
        dep < 3 ? tn_find(e.definition.entities.to_a, dep + 1) : []
      end.uniq
    end

    def self.tn_swap(kind)
      m = Sketchup.active_model
      hs = tn_find(m.selection.to_a)
      return UI.messagebox('Chọn tay nắm / núm (component GD) – hoặc nhóm tủ / bếp chứa chúng – rồi đổi.') if hs.empty?
      top = m.selection.find { |e| inst?(e) && e.get_attribute(DICT, 'bep') } || (m.active_path || []).reverse.find { |e| e.get_attribute(DICT, 'bep') }
      op('GD: đổi tay nắm') do
        over = top ? (JSON.parse(top.get_attribute(DICT, 'tn') || '{}') rescue {}) : {}
        hs.each do |i|
          i.definition = tn_def(kind, *tn_co(kind, i.get_attribute(DICT, 'hp')))
          i.name = TN_TEN[kind]
          k = i.get_attribute(DICT, 'hkey')
          over[k] = kind if k
        end
        top&.set_attribute(DICT, 'tn', over.to_json)   # dựng lại bếp (đồng bộ web) vẫn giữ kiểu đã đổi
      end
      hs.size
    end

    # vật liệu web {n, h}: dùng lại vật liệu cùng tên trong model (anh gán ảnh map 1 lần là giữ), chưa có thì tạo theo màu
    def self.web_mat(v, key)
      ms = Sketchup.active_model.materials
      name = v['n'].to_s.strip.empty? ? "GD #{key}" : v['n'].to_s.strip
      ms[name] || ms.add(name).tap do |x|
        h = v['h'].to_s
        x.color = Sketchup::Color.new(h[1, 2].to_i(16), h[3, 2].to_i(16), h[5, 2].to_i(16)) if h =~ /\A#\h{6}\z/
      end
    end

    # tấm đá: dời cạnh đáy phía ngoài vào trong t (mặt ngoài thành mặt vát 45°, khớp đầu vát của kẹp lợi)
    def self.vat(ents, p)
      z0 = p['p'][2].to_f / MM
      p['vat'].each do |a, sg, t|
        o = (sg > 0 ? p['p'][a + 3] : p['p'][a]).to_f / MM
        es = ents.grep(Sketchup::Edge).select { |e| e.vertices.all? { |v| (v.position.z - z0).abs < 1e-4 && (v.position.to_a[a] - o).abs < 1e-4 } }
        next if es.empty?
        d = [0, 0, 0]
        d[a] = -sg * t.to_f / MM
        ents.transform_entities(Geom::Transformation.translation(d), es)
      end
    end
  end
end
