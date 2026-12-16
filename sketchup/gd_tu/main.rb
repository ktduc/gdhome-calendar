# GD Tủ – lõi chung: bộ loại (loai.json), thẻ GD trên khối, tag chuẩn, menu.
require 'json'

module GDHome
  module Tu
    DIR = File.dirname(__FILE__)
    MM = 25.4
    DICT = 'GD'
    SCHEMA = JSON.parse(File.read(File.join(DIR, 'loai.json'), encoding: 'UTF-8'))
    LOAI = SCHEMA['loai'].map { |o| [o['id'], o] }.to_h
    MO_TEN = { 'trai' => 'trái', 'phai' => 'phải', 'len' => 'lên', 'xuong' => 'xuống' }.freeze

    # bỏ dấu tiếng Việt, chữ thường: "Hồi Trái" -> "hoi trai"
    def self.norm(s)
      s.to_s.unicode_normalize(:nfd).gsub(/\p{Mn}/, '').tr('đĐ', 'dD').downcase.strip
    end

    def self.inst?(e)
      e.is_a?(Sketchup::Group) || e.is_a?(Sketchup::ComponentInstance)
    end

    def self.label(e)
      return e.name unless e.name.empty?
      e.is_a?(Sketchup::ComponentInstance) ? e.definition.name.sub(/#\d+\z/, '') : ''
    end

    def self.loai_of(e)
      e.get_attribute(DICT, 'loai')
    end

    # tag của nhóm: tạo nếu chưa có (màu theo nhóm, ký hiệu nét đứt), gom vào thư mục tag "GD" (SketchUp 2021+)
    def self.tag(nhom)
      model = Sketchup.active_model
      g = SCHEMA['nhom'][nhom]
      t = model.layers[g['tag']]
      return t if t
      t = model.layers.add(g['tag'])
      t.color = Sketchup::Color.new(*g['mau'])
      begin
        t.line_style = model.line_styles['Dash'] if nhom == 'kh'
      rescue StandardError
        nil
      end
      begin
        f = model.layers.folders.find { |x| x.name == 'GD' } || model.layers.add_folder('GD')
        f.add_layer(t)
      rescue StandardError
        nil
      end
      t
    end

    def self.set_loai(e, id, mo = nil)
      o = LOAI[id] or return
      e.set_attribute(DICT, 'loai', id)
      if mo then e.set_attribute(DICT, 'mo', mo) else e.delete_attribute(DICT, 'mo') end
      e.layer = tag(o['nhom'])
    end

    def self.clear_loai(e)
      e.attribute_dictionaries&.delete(DICT)
      e.layer = Sketchup.active_model.layers[0] if e.layer.name.start_with?('GD-')
    end

    def self.op(name)
      model = Sketchup.active_model
      model.start_operation(name, true)
      r = yield
      model.commit_operation
      r
    rescue StandardError => ex
      model.abort_operation
      UI.messagebox("#{name}: lỗi #{ex.message}")
      nil
    end

    def self.sel
      Sketchup.active_model.selection.select { |e| inst?(e) }
    end
  end
end

%w[loai kyhieu soat ghost khoi mau bep tay link gan do].each { |f| require File.join(GDHome::Tu::DIR, f) }

module GDHome
  module Tu
    unless file_loaded?(__FILE__)
      link_start   # cầu nối trực tiếp trang web Bản vẽ tủ -> SketchUp (link.rb)
      # chuột phải: GD Tủ > Gán loại (theo nhóm) / tự phân loại / ký hiệu
      UI.add_context_menu_handler do |menu|
        next if Sketchup.active_model.selection.empty?
        m = menu.add_submenu('GD Tủ')
        m.add_item('Dựng / đổi loại tủ (bảng GD Khối)…') { show_khoi }
        m.add_item('Tủ bếp (như web)…') { show_bep }
        m.add_item('Tủ module (như web)…') { show_bep('mod') }
        if (n = tn_find(sel).size) > 0
          t = m.add_submenu("Đổi tay nắm (#{n})")
          TN_TEN.each { |k, v| t.add_item(v) { tn_swap(k) } }
        end
        next if sel.empty?
        m.add_item('Đo diện tích mặt') { do_show }
        m.add_item('Kéo tủ (bắt mép tủ bên cạnh)') { keo }
        m.add_item("Link #{sel.size} khối đi cùng nhau (tủ trên – dưới)") { lk_link(sel) } if sel.size > 1
        m.add_item('Bỏ link') { lk_unlink(sel) } if sel.any? { |q| q.get_attribute(DICT, 'lk_ids') }
        g = m.add_submenu('Gán loại')
        SCHEMA['nhom'].each do |nk, nv|
          ls = SCHEMA['loai'].select { |o| o['nhom'] == nk }
          next if ls.empty?
          sm = g.add_submenu(nv['ten'])
          ls.each do |o|
            if o['mo']
              o['mo'].each { |mo| sm.add_item("#{o['ten']} #{MO_TEN[mo]}") { op('GD: gán loại') { sel.each { |e| set_loai(e, o['id'], mo) } } } }
            else
              sm.add_item(o['ten']) { op('GD: gán loại') { sel.each { |e| set_loai(e, o['id']) } } }
            end
          end
        end
        m.add_item('Tự phân loại (chỗ chưa gán)') { auto_report(sel) }
        m.add_item('Vẽ ký hiệu cánh + bản lề') { ky_hieu_report(sel) }
        m.add_item('Bỏ phân loại') { op('GD: bỏ phân loại') { sel.each { |e| clear_loai(e) } } }
      end
      mm = UI.menu('Extensions').add_submenu('GD Tủ')
      mm.add_item('Khối tủ (bảng GD Khối)') { show_khoi }
      mm.add_item('Tủ bếp (như web)') { show_bep }
      mm.add_item('Tủ module (như web)') { show_bep('mod') }
      mm.add_item('Kéo tủ (bắt mép tủ bên cạnh)') { keo }
      mm.add_item('Link khối đang chọn đi cùng nhau') { lk_link(sel) }
      mm.add_item('Đo diện tích mặt (khối đang chọn)') { do_show }
      mm.add_item('Soát model') { show }
      mm.add_item('Tự phân loại cả model') { auto_report(Sketchup.active_model.entities.select { |e| inst?(e) }) }
      mm.add_item('Vẽ ký hiệu cánh + bản lề cả model') { ky_hieu_report(Sketchup.active_model.entities.select { |e| inst?(e) }) }
      mm.add_item('Xem màu theo loại (bật / tắt)') { toggle_color }
      tb = UI::Toolbar.new('GD Tủ')
      cmd = UI::Command.new('GD Soát tủ') { show }
      cmd.tooltip = 'Soát tủ theo luật GD HOME'
      cmd.small_icon = cmd.large_icon = File.join(DIR, 'icon.svg')
      tb.add_item(cmd)
      ck = UI::Command.new('GD Khối tủ') { show_khoi }
      ck.tooltip = 'Chọn khối hộp, tick loại tủ, dựng tủ trong khối bao'
      ck.small_icon = ck.large_icon = File.join(DIR, 'icon-khoi.svg')
      tb.add_item(ck)
      cb = UI::Command.new('GD Tủ bếp') { show_bep }
      cb.tooltip = 'Tủ bếp: trình sửa như web, chỉnh là dựng lại ngay trong SketchUp'
      cb.small_icon = cb.large_icon = File.join(DIR, 'icon-khoi.svg')
      tb.add_item(cb)
      cm = UI::Command.new('GD Tủ module') { show_bep('mod') }
      cm.tooltip = 'Tủ module như web: chọn khối hộp (hoặc tủ module đã dựng) rồi bấm – chỉnh là dựng lại ngay, mẫu tủ lấy trên web'
      cm.small_icon = cm.large_icon = File.join(DIR, 'icon-khoi.svg')
      tb.add_item(cm)
      ck2 = UI::Command.new('GD Kéo tủ') { keo }
      ck2.tooltip = 'Kéo tủ dọc tường, mép hít mép tủ bên cạnh, gõ số mm để đi đúng khoảng; khối link đi theo'
      ck2.small_icon = ck2.large_icon = File.join(DIR, 'icon-khoi.svg')
      tb.add_item(ck2)
      tb.restore
      file_loaded(__FILE__)
    end
  end
end
