# GD Tủ – đo diện tích mặt của group / component đang chọn (cả khối lồng nhau, đã nhân tỉ lệ kéo giãn).
# Chọn là thanh trạng thái hiện tổng m²; chuột phải > GD Tủ > Đo diện tích mặt: bảng theo vật liệu + mặt đứng / ngang, copy được.
module GDHome
  module Tu
    DO_MAX = 50_000   # quá số mặt này thì dừng đếm (model lớn chọn nhầm cả nhà không bị treo)

    # {tong, dung, ngang, n, mat: {tên => m²}, het} – m², chỉ mặt đang hiện
    def self.do_area(list)
      r = { tong: 0.0, dung: 0.0, ngang: 0.0, n: 0, mat: Hash.new(0.0), het: false }
      walk = lambda do |ents, tr, mat|
        ents.each do |e|
          break if r[:het]
          if e.is_a?(Sketchup::Face)
            next if e.hidden? || !e.layer.visible?
            a = e.area(tr) * 0.00064516   # inch² -> m²
            z = e.normal.transform(tr).normalize.z.abs
            r[:tong] += a
            r[z > 0.7 ? :ngang : :dung] += a if z > 0.7 || z < 0.3
            m = e.material || e.back_material || mat
            r[:mat][m ? m.display_name : '(chưa gán)'] += a
            r[:het] = true if (r[:n] += 1) >= DO_MAX
          elsif inst?(e) && !e.hidden? && e.layer.visible? && !e.get_attribute(DICT, 'kh')
            walk.call(e.definition.entities, tr * e.transformation, e.material || mat)
          end
        end
      end
      tr = Sketchup.active_model.edit_transform
      list.each { |e| inst?(e) ? walk.call(e.definition.entities, tr * e.transformation, e.material) : walk.call([e], tr, nil) }
      r
    end

    def self.m2(v)
      format('%.2f', v).tr('.', ',') + ' m²'
    end

    def self.do_list
      Sketchup.active_model.selection.select { |e| inst?(e) || e.is_a?(Sketchup::Face) }
    end

    def self.do_text(r)
      s = ["Tổng diện tích mặt: #{m2(r[:tong])} (#{r[:n]} mặt#{r[:het] ? ', dừng đếm – chọn ít khối hơn' : ''})",
           "Mặt đứng: #{m2(r[:dung])} · Mặt ngang: #{m2(r[:ngang])}", '', 'Theo vật liệu:']
      s + r[:mat].sort_by { |_, v| -v }.map { |k, v| "  #{k}: #{m2(v)}" }
    end

    def self.do_show
      list = do_list
      return UI.messagebox('Chọn group / component (hoặc mặt) cần đo.') if list.empty?
      t = do_text(do_area(list)).join("\n")
      clip_u(t) if UI.messagebox(t + "\n\nBấm Yes để copy bảng này.", MB_YESNO) == IDYES
    end

    # chọn xong (chờ 0,3 s cho thao tác chọn liên tục) -> thanh trạng thái hiện tổng m²
    class DoSel < Sketchup::SelectionObserver
      def onSelectionBulkChange(_s)
        Tu.do_later
      end

      def onSelectionCleared(_s)
        Tu.do_later
      end
    end

    def self.do_later
      UI.stop_timer(@do_t) if @do_t
      @do_t = UI.start_timer(0.3, false) do
        @do_t = nil
        list = do_list
        next if list.none? { |e| inst?(e) }
        r = do_area(list)
        Sketchup.status_text = "GD đo: #{m2(r[:tong])} mặt · đứng #{m2(r[:dung])} · ngang #{m2(r[:ngang])} (chuột phải > GD Tủ > Đo diện tích mặt: theo vật liệu)"
      end
    end

    def self.do_attach(m = Sketchup.active_model)
      m.selection.add_observer(DO_SEL)
    end
    DO_SEL = DoSel.new

    class DoApp < Sketchup::AppObserver
      def onNewModel(m)
        Tu.do_attach(m)
      end

      def onOpenModel(m)
        Tu.do_attach(m)
      end
    end

    unless file_loaded?(__FILE__)
      Sketchup.add_observer(DoApp.new)
      do_attach
      file_loaded(__FILE__)
    end
  end
end
