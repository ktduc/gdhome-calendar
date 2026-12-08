# GD Tủ – nét xanh mờ so sánh trước / sau khi chỉnh: chụp hộp các tấm trước khi dựng lại, dựng xong chỉ giữ hộp tấm đã đổi / mất
# rồi vẽ bằng Overlay (SketchUp 2023+, không tạo hình trong model, không vào Undo). Bấm "Bỏ nét so sánh" hoặc dựng lần kế tiếp thì thay.
module GDHome
  module Tu
    # hộp thế giới (inch) của mọi tấm lá trong các khối – key làm tròn 0.5 mm để so sánh
    def self.ghost_boxes(list)
      out = {}
      walk_box = lambda do |ents, tr|
        ents.each do |e|
          next unless inst?(e) && !e.hidden? && !e.get_attribute(DICT, 'bao') && !e.get_attribute(DICT, 'kh_for')
          t = tr * e.transformation
          kids = e.definition.entities.select { |q| inst?(q) }
          if kids.empty? || e.get_attribute(DICT, 'loai')
            b = Geom::BoundingBox.new
            e.definition.bounds.tap { |db| 8.times { |k| b.add(db.corner(k).transform(t)) } }
            k = (b.min.to_a + b.max.to_a).map { |v| (v * MM * 2).round }.join(',')
            out[k] = b
          else
            walk_box.call(e.definition.entities, t)
          end
        end
      end
      walk_box.call(list.select(&:valid?), Sketchup.active_model.edit_transform)
      out
    end

    if defined?(Sketchup::Overlay)
      class Ghost < Sketchup::Overlay
        attr_accessor :pts

        def initialize
          super('gdhome.ghost', 'GD Tủ – nét so sánh trước khi chỉnh')
          @pts = []
        end

        def draw(view)
          return if @pts.empty?
          view.line_width = 3
          view.line_stipple = ''
          view.drawing_color = Sketchup::Color.new(30, 150, 255, 90)
          view.draw(GL_LINES, @pts)
          view.line_width = 1
          view.drawing_color = Sketchup::Color.new(0, 120, 255, 200)
          view.draw(GL_LINES, @pts)
        end
      end
    end

    E12 = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]].freeze

    # before: hộp trước khi dựng; after: hộp sau – nét xanh = tấm cũ không còn đúng chỗ / cỡ (đã đổi hoặc bỏ)
    def self.ghost_show(before, after)
      return 0 unless defined?(Sketchup::Overlay)
      m = Sketchup.active_model
      @ghost = nil unless @ghost && m.overlays.include?(@ghost)
      unless @ghost
        @ghost = Ghost.new
        m.overlays.add(@ghost)
      end
      @ghost.enabled = true
      gone = before.reject { |k, _| after.key?(k) }.values
      @ghost.pts = gone.flat_map { |b| E12.flat_map { |i, j| [b.corner(i), b.corner(j)] } }
      m.active_view.invalidate
      gone.size
    end

    def self.ghost_clear
      return unless @ghost
      @ghost.pts = []
      Sketchup.active_model.active_view.invalidate
    end

    # dựng lại có so sánh: chụp trước, yield (dựng), chụp sau, hiện nét đã đổi
    def self.with_ghost(list)
      before = ghost_boxes(list)
      r = yield
      ghost_show(before, ghost_boxes(list.select(&:valid?)))
      r
    end
  end
end
