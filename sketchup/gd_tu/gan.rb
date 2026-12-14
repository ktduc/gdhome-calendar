# GD Tủ – link khối (tủ trên – dưới đi cùng nhau) + công cụ kéo tủ có bắt điểm mép tủ bên cạnh.
# Link: mỗi khối giữ GD.lk_ids (persistent id cả bộ) + GD.lk_rel (vị trí so với khung chung). Một khối đổi vị trí -> các khối kia
# đặt lại theo vị trí tương đối (không cộng dồn, nên Undo / Redo không lệch). Bản sao Ctrl+Move không nằm trong lk_ids -> tự tách.
module GDHome
  module Tu
    @lk_busy = false

    class LkObs < Sketchup::EntityObserver
      def onChangeEntity(e)
        Tu.lk_follow(e)
      end
    end
    LK_OBS = LkObs.new

    class LkApp < Sketchup::AppObserver
      def onNewModel(m)
        Tu.lk_attach(m)
      end

      def onOpenModel(m)
        Tu.lk_attach(m)
      end
    end

    def self.lk_ids(e)
      Array(e.get_attribute(DICT, 'lk_ids'))
    end

    # các khối cùng bộ link (gồm e); bản sao không có pid trong bộ -> []
    def self.lk_members(e)
      ids = lk_ids(e)
      return [] unless ids.include?(e.persistent_id)
      Sketchup.active_model.find_entity_by_persistent_id(ids).compact.select { |q| q.valid? && inst?(q) && q.parent == e.parent }
    end

    def self.lk_attach(model = Sketchup.active_model)
      model.definitions.each { |d| d.instances.each { |q| q.add_observer(LK_OBS) if q.get_attribute(DICT, 'lk_ids') } }
    end

    def self.lk_rel(e)
      Geom::Transformation.new(e.get_attribute(DICT, 'lk_rel'))
    end

    # đặt các khối cùng bộ theo vị trí tương đối của e; trả số khối đã dời
    def self.lk_place(e)
      ms = lk_members(e)
      return 0 if ms.size < 2
      base = e.transformation * lk_rel(e).inverse
      todo = (ms - [e]).map { |q| [q, base * lk_rel(q)] }.reject { |q, t| (0..15).all? { |i| (q.transformation.to_a[i] - t.to_a[i]).abs < 1e-6 } }
      quiet_lk { todo.each { |q, t| q.transformation = t } }
      todo.size
    end

    def self.quiet_lk
      was = @lk_busy
      @lk_busy = true
      yield
    ensure
      @lk_busy = was
    end

    # thay đổi do công cụ khác (Move, Rotate, Undo): đi theo, gộp vào thao tác đang mở
    def self.lk_follow(e)
      lk_place(e) unless @lk_busy || !e.valid?
    end

    def self.lk_drop(e)
      rest = lk_members(e) - [e]
      %w[lk_ids lk_rel].each { |k| e.delete_attribute(DICT, k) }
      e.remove_observer(LK_OBS)
      if rest.size < 2 then rest.each { |q| lk_drop(q) }
      else rest.each { |q| q.set_attribute(DICT, 'lk_ids', rest.map(&:persistent_id)) } end
    end

    def self.lk_link(list)
      list = list.select { |q| q.parent == list.first.parent }
      return UI.messagebox('Chọn ít nhất 2 khối cùng cấp (vd 1 tủ dưới + 1 tủ trên) để link.') if list.size < 2
      op('GD: link khối') do
        list.each { |q| lk_drop(q) if q.get_attribute(DICT, 'lk_ids') }
        t0 = list.first.transformation.inverse
        ids = list.map(&:persistent_id)
        list.each do |q|
          q.set_attribute(DICT, 'lk_ids', ids)
          q.set_attribute(DICT, 'lk_rel', (t0 * q.transformation).to_a)
          q.add_observer(LK_OBS)
        end
      end
      Sketchup.status_text = "Đã link #{list.size} khối: kéo 1 khối, các khối kia đi theo."
    end

    def self.lk_unlink(list)
      op('GD: bỏ link') { list.each { |q| lk_drop(q) if q.valid? && q.get_attribute(DICT, 'lk_ids') } }
    end

    # ---------- Công cụ kéo tủ: bấm khối – di chuột – bấm thả. Chạy theo 1 trục ngang (trục lệch nhiều hơn), mép khối hít mép tủ
    # bên cạnh trong 12 px (đường đỏ), gõ số mm + Enter để đi đúng khoảng. Khối link đi theo. Esc huỷ.
    class KeoTool
      SNAP_PX = 12

      def activate
        @ip = Sketchup::InputPoint.new
        reset
      end

      def deactivate(view)
        cancel(view)
      end

      def resume(view)
        status
        view.invalidate
      end

      def reset
        @e = nil
        @snap = nil
        @d = nil
        status
      end

      def status
        Sketchup.status_text = @e ? 'Di chuột theo dọc tường, bấm để thả · gõ số mm + Enter · Esc huỷ' : 'GD Kéo tủ: bấm vào khối tủ cần kéo'
        Sketchup.vcb_label = 'Khoảng (mm)'
      end

      def enableVCB?
        !@e.nil?
      end

      def wpt(view, x, y)
        @ip.pick(view, x, y)
        @ip.position.transform(view.model.edit_transform.inverse)
      end

      def onLButtonDown(_f, x, y, view)
        return drop(view) if @e
        ph = view.pick_helper
        ph.do_pick(x, y)
        e = ph.best_picked
        return unless e && Tu.inst?(e)
        @e = e
        @t0 = e.transformation
        @p0 = wpt(view, x, y)
        @b0 = e.bounds
        skip = [e] + Tu.lk_members(e)
        @others = e.parent.entities.select { |q| Tu.inst?(q) && !skip.include?(q) && !q.hidden? && q.layer.visible? }.map(&:bounds)
        view.model.start_operation('GD: kéo tủ', true)
        status
      end

      def onMouseMove(_f, x, y, view)
        if @e
          d = wpt(view, x, y) - @p0
          @ax = d.x.abs >= d.y.abs ? 0 : 1
          move(view, @ax.zero? ? d.x : d.y, true)
        else
          @ip.pick(view, x, y)
        end
        view.invalidate
      end

      # dời khối v (inch) theo trục @ax; hít mép gần nhất của khối cùng hàng (chồng nhau theo trục kia)
      def move(view, v, snap)
        a = @ax
        o = 1 - a
        lo = @b0.min.to_a[a] + v
        hi = @b0.max.to_a[a] + v
        @snap = nil
        if snap
          tol = view.pixels_to_model(SNAP_PX, @b0.center)
          best = nil
          @others.each do |b|
            next if b.max.to_a[o] < @b0.min.to_a[o] || b.min.to_a[o] > @b0.max.to_a[o]
            [b.min.to_a[a], b.max.to_a[a]].each do |c|
              [lo, hi].each { |m| best = [c - m, c] if (c - m).abs < tol && (!best || (c - m).abs < best[0].abs) }
            end
          end
          if best
            v += best[0]
            @snap = best[1]
          end
        end
        @d = v
        t = Geom::Vector3d.new(a.zero? ? v : 0, a.zero? ? 0 : v, 0)
        Tu.quiet_lk { @e.transformation = Geom::Transformation.translation(t) * @t0 }
        Tu.lk_place(@e)
      end

      def onUserText(text, view)
        return unless @e && @ax
        v = text.to_s.tr(',', '.').to_f / Tu::MM
        return UI.beep if v.zero?
        move(view, @d.to_f.negative? ? -v : v, false)   # số âm = đổi chiều
        drop(view)
      end

      def drop(view)
        view.model.commit_operation
        reset
        view.invalidate
      end

      def cancel(view)
        return unless @e
        view.model.abort_operation
        reset
        view.invalidate
      end

      def onCancel(_r, view)
        cancel(view)
      end

      def draw(view)
        @ip.draw(view) if @ip.display? && !@e
        return unless @e && @d
        tr = view.model.edit_transform
        c = @b0.center
        if @snap
          a = @ax
          z0 = @b0.min.z
          z1 = @b0.max.z
          p = ->(z) { q = c.to_a; q[a] = @snap; q[2] = z; Geom::Point3d.new(q).transform(tr) }
          view.drawing_color = 'red'
          view.line_width = 3
          view.draw(GL_LINES, p.call(z0 - 50.mm), p.call(z1 + 50.mm))
        end
        view.draw_text(view.screen_coords(c.transform(tr)), "#{(@d * Tu::MM).round} mm#{@snap ? ' · bắt mép' : ''}", size: 14, bold: true, color: 'red')
      end
    end

    def self.keo
      Sketchup.active_model.select_tool(KeoTool.new)
    end

    unless file_loaded?(__FILE__)
      Sketchup.add_observer(LkApp.new)
      lk_attach
      file_loaded(__FILE__)
    end
  end
end
