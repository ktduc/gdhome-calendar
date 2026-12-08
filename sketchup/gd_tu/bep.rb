# GD Tủ – Tủ bếp trong SketchUp: hộp thoại chạy đúng trình sửa tủ bếp của web (tu-bep.js mount: mọi thông số, module, góc, đảo, đá, ốp…),
# mỗi lần chỉnh (hoặc bấm Dựng) -> dựng lại nhóm bếp đang gắn tại chỗ + nét xanh so sánh tấm đã đổi. Nhóm bếp lưu mã (GD.bep) -> chọn lại là sửa tiếp.
module GDHome
  module Tu
    # nhóm bếp đang chọn (hoặc nhóm cha của module / tấm đang chọn khi đang mở vào trong)
    def self.bep_sel
      m = Sketchup.active_model
      e = m.selection.find { |q| inst?(q) && q.get_attribute(DICT, 'bep') }
      e || (m.active_path || []).reverse.find { |q| q.get_attribute(DICT, 'bep') }
    end

    def self.bep_sync(d)
      m = Sketchup.active_model
      top = @bep_top if @bep_top&.valid?
      return build_bep(d) unless top
      sim_reset
      with_ghost([top]) do
        op('GD: cập nhật tủ bếp') do
          top.make_unique
          top.entities.clear!
          bep_fill(top, d)
          ky_hieu(top.entities.grep(Sketchup::Group), top.entities, m.edit_transform * top.transformation, nil, { canh: 0, bl: 0, mo: 0 })
          bep_hinge(top, d['bl'] != false)
        end
      end
      d['mods'].size
    end

    # nút "Bản lề" của hộp thoại: ẩn / hiện các nhóm bản lề (cùng tag phụ kiện với tay nắm nên không tắt cả tag)
    def self.bep_hinge(top, on)
      top.set_attribute(DICT, 'bl_an', on ? nil : 1)
      walk = lambda do |ents|
        ents.each do |e|
          next unless e.is_a?(Sketchup::Group)
          if e.get_attribute(DICT, 'loai') == 'ban_le' then e.hidden = !on else walk.call(e.entities) end
        end
      end
      walk.call(top.entities)
    end

    # bộ nhớ tạm Unicode (chữ Việt của Copy Excel): clip.exe tự nhận UTF-16LE (không BOM – BOM sẽ thành ký tự thừa)
    def self.clip_u(s)
      IO.popen('clip', 'wb') { |f| f.write(s.encode('UTF-16LE')) }
    end

    def self.bep_init_js
      top = @bep_top if @bep_top&.valid?
      { code: top&.get_attribute(DICT, 'bep'), name: top&.name, loai: SCHEMA }.to_json
    end

    def self.show_bep
      t = bep_sel
      @bep_top = t if t
      @bep_top = nil if @bep_top && !@bep_top.valid?
      if @bdlg&.visible?
        @bdlg.set_file(File.join(DIR, 'bep.html'))   # nạp lại với bếp đang chọn
        return @bdlg.bring_to_front
      end
      @bdlg = UI::HtmlDialog.new(dialog_title: 'GD Tủ bếp (như web)', preferences_key: 'GDHome.Bep', width: 1500, height: 860,
                                 style: UI::HtmlDialog::STYLE_DIALOG)
      @bdlg.set_file(File.join(DIR, 'bep.html'))
      @bdlg.add_action_callback('ready') { |_c| @bdlg.execute_script("GDBepUI.init(#{bep_init_js})") }
      @bdlg.add_action_callback('sync') do |_c, s|
        n = bep_sync(JSON.parse(s))
        @bdlg.execute_script("GDBepUI.done(#{n.to_i}, #{(@bep_top&.valid? ? @bep_top.name : '').to_json})")
      end
      @bdlg.add_action_callback('pick') do |_c|
        t = bep_sel
        if t
          @bep_top = t
          @bdlg.set_file(File.join(DIR, 'bep.html'))
        else
          @bdlg.execute_script("GDBepUI.say('Chọn nhóm bếp trong SketchUp (nhóm dựng bằng plugin) rồi bấm lại.')")
        end
      end
      @bdlg.add_action_callback('fresh') { |_c| @bep_top = nil; @bdlg.set_file(File.join(DIR, 'bep.html')) }
      @bdlg.add_action_callback('ghost_clear') { |_c| ghost_clear }
      @bdlg.add_action_callback('clip') { |_c, s| clip_u(s) }
      @bdlg.add_action_callback('hinge') do |_c, on|
        top = @bep_top if @bep_top&.valid?
        op('GD: bản lề') { bep_hinge(top, on) } if top
      end
      @bdlg.show
    end
  end
end
