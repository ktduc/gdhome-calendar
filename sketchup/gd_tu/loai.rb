# GD Tủ – tự phân loại: theo tên (mẫu "doan" trong loai.json), không khớp tên thì theo hình (tấm ngang trên / dưới / giữa thùng, tấm mỏng, tấm đứng sát biên).
module GDHome
  module Tu
    RX = SCHEMA['loai'].map { |o| [o['id'], Regexp.new(o['doan'])] }

    def self.by_name(e)
      n = norm(label(e)).gsub(/[#\d]+\z/, '').strip
      return nil if n.empty?
      RX.find { |_, r| n =~ r }&.first
    end

    def self.wbox(e, tr)
      b = Geom::BoundingBox.new
      d = e.definition.bounds
      (0..7).each { |i| b.add(d.corner(i).transform(tr)) }
      b
    end

    # tấm lá (khối hộp, không con): đoán theo vị trí trong hộp bao của khối cha (pb). Trả nil nếu không chắc.
    def self.by_shape(e, tr, pb)
      d = e.definition
      return nil unless d.entities.count { |x| x.is_a?(Sketchup::Face) } == 6 && pb
      b = wbox(e, tr)
      s = [b.width, b.height, b.depth].map { |v| v * MM }
      t = s.min
      return nil if t < 3 || t > 40
      return 'hau' if t <= 10
      tol = 2.0 / MM
      ax = s.index(t)
      if ax == 2 # tấm ngang
        return 'noc' if (b.max.z - pb.max.z).abs <= tol
        return 'day' if (b.min.z - pb.min.z).abs <= tol
        return 'dot_dd'
      end
      lo = ax.zero? ? [b.min.x, pb.min.x] : [b.min.y, pb.min.y]
      hi = ax.zero? ? [b.max.x, pb.max.x] : [b.max.y, pb.max.y]
      deep = ax.zero? ? [b.height, pb.height] : [b.width, pb.width]
      # tấm đứng sát biên khối cha theo bề dày, sâu gần hết khối cha -> hồi
      return 'hoi' if ((lo[0] - lo[1]).abs <= tol || (hi[0] - hi[1]).abs <= tol) && deep[0] >= 0.8 * deep[1]
      nil
    end

    # duyệt khối (bỏ khối ẩn / tag tắt), gán loại cho chỗ chưa gán; khối có con là "thùng tủ" -> đi vào trong
    def self.auto(list, tr = Geom::Transformation.new, pb = nil, st = { gan: 0, chua: 0 })
      list.each do |e|
        next unless inst?(e) && !e.hidden? && e.layer.visible?
        t = tr * e.transformation
        kids = e.definition.entities.select { |x| inst?(x) }
        if loai_of(e)
          nil
        elsif (id = by_name(e)) # khớp tên: gán cả khối (hồi ghép nhiều mảnh thì các mảnh theo loại của khối)
          if id == 'canh_mo' # luật web: cánh ngang dẹt (rộng / cao > 2) là mặt ngăn kéo
            b = wbox(e, t)
            id = 'mat_nk' if [b.width, b.height].max > 2 * b.depth
          end
          set_loai(e, id)
          st[:gan] += 1
        elsif kids.empty?
          if (id = by_shape(e, t, pb))
            set_loai(e, id)
            st[:gan] += 1
          else
            st[:chua] += 1
          end
        end
        # khung so vị trí = khối cha cao > 100 mm (group dẹt kiểu cụm đợt thì giữ khung của thùng bên ngoài)
        bb = wbox(e, t)
        auto(kids, t, bb.depth * MM > 100 || pb.nil? ? bb : pb, st) unless kids.empty? || loai_of(e)
      end
      st
    end

    def self.auto_report(list)
      st = op('GD: tự phân loại') { auto(list, Sketchup.active_model.edit_transform) }
      return unless st
      UI.messagebox("Đã gán #{st[:gan]} khối.\nCòn #{st[:chua]} khối chưa rõ – chuột phải > GD Tủ > Gán loại.\n" \
                    "Bật Extensions > GD Tủ > Xem màu theo loại để kiểm.\nCánh mở cần chọn chiều mở (trái / phải) trước khi vẽ ký hiệu.")
    end

    def self.toggle_color
      ro = Sketchup.active_model.rendering_options
      ro['DisplayColorByLayer'] = !ro['DisplayColorByLayer']
    end
  end
end
