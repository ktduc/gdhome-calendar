# GD Soát – đọc model, gửi danh sách tấm cho hộp thoại (su-soat.js + tu-core.js soát), bấm cảnh báo thì chọn + zoom tấm lỗi.
# Bản đầu chỉ đọc: không sửa model.
require 'json'

module GDHome
  module Soat
    MM = 25.4
    DIR = File.dirname(__FILE__)
    @paths = []

    def self.vis?(e)
      !e.hidden? && e.layer.visible?
    end

    def self.aligned?(t)
      [t.xaxis, t.yaxis, t.zaxis].all? { |v| v.to_a.map(&:abs).max > 0.999 * v.length }
    end

    def self.scl(t)
      a = t.to_a
      [0, 4, 8].map { |i| Math.sqrt(a[i]**2 + a[i + 1]**2 + a[i + 2]**2) }
    end

    # tên tấm: tên instance; group không tên thì bỏ (tên định nghĩa "Group#5" vô nghĩa), component thì lấy tên định nghĩa
    def self.label(e)
      return e.name unless e.name.empty?
      e.is_a?(Sketchup::ComponentInstance) ? e.definition.name.sub(/#\d+\z/, '') : ''
    end

    def self.walk(ents, tr, path, cab, mat, out, depth)
      ents.each do |e|
        next unless (e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)) && vis?(e)
        d = e.definition
        t = tr * e.transformation
        m = e.material || mat
        p = path + [e]
        c = cab || out[:cabs].push(label(e)).size - 1
        kids = d.entities.count { |x| (x.is_a?(Sketchup::Group) || x.is_a?(Sketchup::ComponentInstance)) && vis?(x) }
        faces = d.entities.count { |x| x.is_a?(Sketchup::Face) }
        if faces > 0
          b = Geom::BoundingBox.new
          d.entities.each { |x| b.add(x.bounds) if x.is_a?(Sketchup::Face) }
          wb = Geom::BoundingBox.new
          (0..7).each { |i| wb.add(b.corner(i).transform(t)) }
          s = scl(t)
          sz = [b.width * s[0], b.height * s[1], b.depth * s[2]].map { |v| (v * MM).round(1) }
          @paths << p
          out[:panels] << { i: @paths.size - 1, n: label(e), cab: c, t: sz.min, sz: sz,
                            w: { min: wb.min.to_a.map { |v| (v * MM).round(1) }, max: wb.max.to_a.map { |v| (v * MM).round(1) } },
                            f: faces, ax: aligned?(t), mat: m && m.display_name }
        end
        walk(d.entities, t, p, c, m, out, depth + 1) if kids > 0 && depth < 20
      end
    end

    def self.collect(model = Sketchup.active_model)
      @paths = []
      out = { cabs: [], panels: [] }
      walk(model.entities, Geom::Transformation.new, [], nil, nil, out, 0)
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

    unless file_loaded?(__FILE__)
      UI.menu('Extensions').add_item('GD Soát tủ') { show }
      tb = UI::Toolbar.new('GD Soát')
      cmd = UI::Command.new('GD Soát tủ') { show }
      cmd.tooltip = 'Soát tủ theo luật GD HOME'
      cmd.small_icon = cmd.large_icon = File.join(DIR, 'icon.svg')
      tb.add_item(cmd)
      tb.restore
      file_loaded(__FILE__)
    end
  end
end
