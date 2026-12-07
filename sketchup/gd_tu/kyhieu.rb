# GD Tủ – ký hiệu cánh + bản lề từ thẻ GD (quy ước web tu-mod / tu-core doorKit):
# - cánh mở: 2 nét từ 2 góc phía tay nắm, nhọn về giữa cạnh bản lề (như web tu-mod elev); cánh lật lên: 2 góc dưới -> giữa cạnh trên (lật xuống ngược lại); mặt ngăn kéo: chéo X.
# - bản lề: số cái theo cao cánh (≤ 900: 2, ≤ 1600: 3, ≤ 2100: 4, hơn: 5; cánh lật theo rộng), cách mép 100 rồi chia đều; chén Ø35 sâu 12, tâm cách mép bản lề 22,5.
# Nét + bản lề nằm trong group "GD Ký hiệu" (tag GD-Ky hieu), vẽ lại thì xoá group cũ. Group cánh: vẽ bên trong (đi theo cánh); component: vẽ cạnh bên.
module GDHome
  module Tu
    DOOR = %w[canh_mo canh_lat mat_nk].freeze

    def self.hinge_n(h)
      h <= 900 ? 2 : h <= 1600 ? 3 : h <= 2100 ? 4 : 5
    end

    def self.axes(t)
      [t.xaxis, t.yaxis, t.zaxis]
    end

    def self.scale3(t)
      a = t.to_a
      [0, 4, 8].map { |i| Math.sqrt(a[i]**2 + a[i + 1]**2 + a[i + 2]**2) }
    end

    # vẽ ký hiệu cho 1 cánh; t = biến đổi thế giới của cánh, c = tâm thùng tủ (thế giới), host = entities nơi đặt group ký hiệu
    def self.draw_door(e, t, c, host, local)
      id = loai_of(e)
      mo = e.get_attribute(DICT, 'mo')
      return :mo if %w[canh_mo canh_lat].include?(id) && !mo
      b = e.definition.bounds
      sc = scale3(t)
      sz = [b.width, b.height, b.depth].each_with_index.map { |v, i| v * sc[i] }
      ti = sz.index(sz.min)
      ax = axes(t)
      vi = ([0, 1, 2] - [ti]).max_by { |i| ax[i].z.abs }
      hi = ([0, 1, 2] - [ti, vi]).first
      lo = b.min.to_a
      up = b.max.to_a
      p = b.center.transform(t)
      s = (p - c).dot(ax[ti])
      s = -ax[ti].y if s.abs < 1e-6 # cánh rời: mặt trước quay về -Y (hướng nhìn Front của SketchUp)
      s = ra_dot(e, t, ax[ti]) || s   # hướng mặt lưu lúc dựng (tủ góc: tay bên quay mặt trục x)
      out = s >= 0 ? 1 : -1
      mm = ->(v, i) { v / MM / sc[i] } # mm -> đơn vị nội bộ theo trục i của cánh
      f = (out > 0 ? up[ti] : lo[ti]) + out * mm.call(0.5, ti)
      bk = out > 0 ? lo[ti] : up[ti]
      n = ax[ti].clone
      n.reverse! if out < 0
      right = n.reverse * Z_AXIS
      hr = ax[hi].dot(right) > 0 # tăng theo trục hi = sang phải (người nhìn mặt cánh)
      vu = ax[vi].z > 0
      left_h = hr ? lo[hi] : up[hi]
      right_h = hr ? up[hi] : lo[hi]
      bot = vu ? lo[vi] : up[vi]
      top = vu ? up[vi] : lo[vi]
      pt = lambda { |h, v, w = f|
        q = [0, 0, 0]
        q[ti] = w
        q[hi] = h
        q[vi] = v
        Geom::Point3d.new(q)
      }
      g = host.add_group
      g.name = 'GD Ký hiệu'
      g.set_attribute(DICT, 'kh', 1)
      g.set_attribute(DICT, 'kh_for', e.persistent_id) unless local
      g.layer = tag('kh')
      g.transformation = e.transformation unless local
      ents = g.entities
      midv = (bot + top) / 2.0
      midh = (left_h + right_h) / 2.0
      hinges = []
      case id
      when 'canh_mo'
        h0 = mo == 'trai' ? left_h : right_h
        g0 = mo == 'trai' ? right_h : left_h
        ents.add_edges(pt.call(g0, bot), pt.call(h0, midv), pt.call(g0, top))
        hh = sz[vi] * MM
        k = hinge_n(hh)
        inward = h0 == lo[hi] ? 1 : -1
        k.times do |i|
          v = bot + (vu ? 1 : -1) * mm.call(100 + (hh - 200) * i / (k - 1), vi)
          hinges << pt.call(h0 + inward * mm.call(22.5, hi), v, bk)
        end
      when 'canh_lat'
        e0 = mo == 'len' ? bot : top
        e1 = mo == 'len' ? top : bot
        ents.add_edges(pt.call(left_h, e0), pt.call(midh, e1), pt.call(right_h, e0))
        ww = sz[hi] * MM
        k = hinge_n(ww)
        inward = e1 == lo[vi] ? 1 : -1
        k.times do |i|
          h = left_h + (hr ? 1 : -1) * mm.call(100 + (ww - 200) * i / (k - 1), hi)
          hinges << pt.call(h, e1 + inward * mm.call(22.5, vi), bk)
        end
      when 'mat_nk'
        ents.add_edges(pt.call(left_h, bot), pt.call(right_h, top))
        ents.add_edges(pt.call(left_h, top), pt.call(right_h, bot))
      end
      into = Geom::Vector3d.new([0, 0, 0].tap { |q| q[ti] = (out > 0 ? 1 : -1) })
      hinges.each do |hp|
        hg = ents.add_group
        hg.name = 'Bản lề'
        set_loai(hg, 'ban_le')
        cir = hg.entities.add_circle(hp, into, mm.call(17.5, hi), 24)
        face = hg.entities.add_face(cir)
        face.reverse! if face.normal.dot(into) < 0
        face.pushpull(mm.call(12, ti))
      end
      hinges.size
    end

    def self.clear_kh(ents, e)
      ents.select { |x| x.is_a?(Sketchup::Group) && x.get_attribute(DICT, 'kh') && (x.get_attribute(DICT, 'kh_for').nil? || x.get_attribute(DICT, 'kh_for') == e.persistent_id) }
          .each { |x| x.erase! if x.valid? }
    end

    # pháp tuyến mặt cánh (thế giới, quay ra ngoài thùng)
    # GD.ra [x, y]: hướng mặt cánh ra ngoài trong toạ độ khối cha (plugin GD Khối ghi lúc dựng) -> tích vô hướng với v (thế giới)
    def self.ra_dot(e, t, v)
      ra = e.get_attribute(DICT, 'ra')
      return nil unless ra.is_a?(Array) && ra.size >= 2
      w = Geom::Vector3d.new(ra[0].to_f, ra[1].to_f, 0).transform(t)
      d = w.dot(v)
      d.abs < 1e-6 ? nil : d
    end

    def self.front_n(e, t, c)
      b = e.definition.bounds
      sc = scale3(t)
      sz = [b.width, b.height, b.depth].each_with_index.map { |v, i| v * sc[i] }
      n = axes(t)[sz.index(sz.min)]
      s = (b.center.transform(t) - c).dot(n)
      s = -n.y if s.abs < 1e-6
      s = ra_dot(e, t, n) || s
      s >= 0 ? n : n.reverse
    end

    # cặp cánh mở chưa có chiều mở: 2 cánh cùng mặt phẳng, cùng cao, sát nhau (khe ≤ 5) -> cánh trái bản lề trái, cánh phải bản lề phải
    def self.pair_mo(list, tr, c)
      tol = 5.0 / MM
      ds = list.select { |e| inst?(e) && loai_of(e) == 'canh_mo' && !e.get_attribute(DICT, 'mo') }.map do |e|
        t = tr * e.transformation
        r = front_n(e, t, c || wbox(e, t).center).reverse * Z_AXIS
        bb = wbox(e, t)
        xs = [bb.min, bb.max].map { |p| Geom::Vector3d.new(p.to_a).dot(r) }.minmax
        { e: e, r: r, a: xs[0], b: xs[1], z: [bb.min.z, bb.max.z], f: Geom::Vector3d.new(bb.center.to_a).dot(front_n(e, t, c || bb.center)) }
      end
      n = 0
      ds.each do |p|
        ds.each do |q|
          next if p.equal?(q) || p[:done] || q[:done] || !p[:r].samedirection?(q[:r]) || (p[:f] - q[:f]).abs > tol
          next unless (p[:z][0] - q[:z][0]).abs <= tol && (p[:z][1] - q[:z][1]).abs <= tol && (q[:a] - p[:b]).abs <= tol
          p[:e].set_attribute(DICT, 'mo', 'trai')
          q[:e].set_attribute(DICT, 'mo', 'phai')
          p[:done] = q[:done] = true
          n += 1
        end
      end
      n
    end

    # cánh mở đơn: chiều mở + kiểu bản lề theo tấm tiếp giáp (cùng khối cha). Ưu tiên tay nắm (bản lề phía đối diện),
    # rồi hồi: chỉ 1 mép có hồi -> bản lề mép đó; 2 mép đều có -> theo web (1 cánh: tay nắm phải, bản lề trái).
    # Kiểu bản lề GD.bl: 'lot' cánh lọt giữa 2 hồi, 'phu' trùm hết hồi, 'nua' hồi chung với cánh kề (trùm nửa).
    def self.side_mo(list, tr, c)
      tol = 3.0 / MM
      box = lambda do |e, n, r|
        bb = wbox(e, tr * e.transformation)
        ps = (0..7).map { |i| Geom::Vector3d.new(bb.corner(i).to_a) }
        { e: e, a: ps.map { |v| v.dot(r) }.min, b: ps.map { |v| v.dot(r) }.max, f0: ps.map { |v| v.dot(n) }.min, f1: ps.map { |v| v.dot(n) }.max, z: [bb.min.z, bb.max.z] }
      end
      doors = list.select { |e| inst?(e) && loai_of(e) == 'canh_mo' }
      n = 0
      doors.each do |e|
        t = tr * e.transformation
        nf = front_n(e, t, c || wbox(e, t).center)
        r = nf.reverse * Z_AXIS
        d = box.call(e, nf, r)
        vz = ->(q) { [d[:z][1], q[:z][1]].min - [d[:z][0], q[:z][0]].max > 50 / MM }
        others = (list - [e]).select { |x| inst?(x) && !x.get_attribute(DICT, 'kh') }.map { |x| box.call(x, nf, r) }.select(&vz)
        mo = e.get_attribute(DICT, 'mo')
        unless mo
          h = others.find { |q| loai_of(q[:e]) == 'tay_nam' && q[:a] >= d[:a] - tol && q[:b] <= d[:b] + tol && q[:f0] >= d[:f1] - tol }
          if h
            mo = (h[:a] + h[:b]) / 2 > (d[:a] + d[:b]) / 2 ? 'trai' : 'phai'
          end
        end
        # hồi tiếp giáp từng mép: phủ (hồi nằm sau mép cánh) / lọt (hồi sát mép, cùng chiều sâu với cánh)
        hoi = others.select { |q| (q[:b] - q[:a]) <= 40 / MM && (loai_of(q[:e]) == 'hoi' || LOAI.dig(loai_of(q[:e]).to_s, "k") == "body") }
        side = lambda do |x, s|
          p = hoi.find { |q| q[:f1] <= d[:f0] + tol && q[:a] < x + tol && q[:b] > x - tol && (s < 0 ? q[:a] >= x - 40 / MM : q[:b] <= x + 40 / MM) }
          next [:phu, p] if p
          l = hoi.find { |q| q[:f1] >= d[:f1] - 40 / MM && q[:f0] <= d[:f0] && (s < 0 ? (q[:b] - x).abs <= tol : (q[:a] - x).abs <= tol) }
          l ? [:lot, l] : nil
        end
        sl = side.call(d[:a], -1)
        sr = side.call(d[:b], 1)
        mo ||= sl && !sr ? 'trai' : sr && !sl ? 'phai' : sl && sr ? 'trai' : nil
        next unless mo
        n += 1 unless e.get_attribute(DICT, 'mo')
        e.set_attribute(DICT, 'mo', mo)
        hs = mo == 'trai' ? sl : sr
        next e.delete_attribute(DICT, 'bl') unless hs
        if hs[0] == :lot
          bl = 'lot'
        else
          q = hs[1]
          nb = others.any? { |o| o[:e] != e && DOOR.include?(loai_of(o[:e])) && (o[:f0] - d[:f0]).abs <= tol && (mo == 'trai' ? (o[:b] - d[:a]).abs <= 10 / MM : (o[:a] - d[:b]).abs <= 10 / MM) && o[:a] < q[:b] && o[:b] > q[:a] }
          bl = nb ? 'nua' : 'phu'
        end
        e.set_attribute(DICT, 'bl', bl)
      end
      n
    end

    def self.ky_hieu(list, ents, tr, c, st)
      st[:cap] = (st[:cap] || 0) + pair_mo(list, tr, c)
      st[:don] = (st[:don] || 0) + side_mo(list, tr, c)
      list.each do |e|
        next unless inst?(e) && !e.hidden? && e.layer.visible?
        t = tr * e.transformation
        cc = c || wbox(e, t).center
        if DOOR.include?(loai_of(e))
          if e.is_a?(Sketchup::Group)
            e.make_unique
            clear_kh(e.definition.entities, e)
            r = draw_door(e, t, cc, e.definition.entities, true)
          else
            clear_kh(ents, e)
            r = draw_door(e, t, cc, ents, false)
          end
          if r == :mo then st[:mo] += 1 else st[:canh] += 1; st[:bl] += r end
        else
          ky_hieu(e.definition.entities.select { |x| inst?(x) && !x.get_attribute(DICT, 'kh') }, e.definition.entities, t, cc, st)
        end
      end
      st
    end

    def self.ky_hieu_report(list)
      ents = list.first&.parent&.entities || Sketchup.active_model.active_entities
      st = op('GD: ký hiệu cánh') { ky_hieu(list, ents, Sketchup.active_model.edit_transform, nil, { canh: 0, bl: 0, mo: 0 }) }
      return unless st
      UI.messagebox("Đã vẽ #{st[:canh]} cánh, #{st[:bl]} bản lề (tự đoán chiều mở #{st[:cap].to_i} cặp cánh, #{st[:don].to_i} cánh đơn)." + (st[:mo] > 0 ? "\n#{st[:mo]} cánh chưa chọn chiều mở (chuột phải > GD Tủ > Gán loại > Cánh)." : ''))
    end
  end
end
