# GD Tủ – Tủ bếp / Tủ module trong SketchUp: hộp thoại chạy đúng trình sửa của web (tu-bep.js / tu-mod.js mount),
# mỗi lần chỉnh (hoặc bấm Dựng) -> dựng lại nhóm đang gắn tại chỗ + nét xanh so sánh tấm đã đổi. Nhóm lưu mã (GD.bep / GD.mod) -> chọn lại là sửa tiếp.
# Tủ module: chọn 1 khối hộp (group) vẽ tay rồi mở = dựng tủ đúng cỡ khối đó. Mẫu tủ của tôi lấy trên web (mã kết nối lưu trong SketchUp).
module GDHome
  module Tu
    # nhóm bếp đang chọn (hoặc nhóm cha của module / tấm đang chọn khi đang mở vào trong)
    WEB = 'https://gdhome-calendar.onrender.com'
    KIND = %w[bep mod].freeze
    def self.kind_of(e)
      KIND.find { |k| e.get_attribute(DICT, k) }
    end

    def self.bep_sel
      m = Sketchup.active_model
      e = m.selection.find { |q| inst?(q) && kind_of(q) }
      e || (m.active_path || []).reverse.find { |q| kind_of(q) }
    end

    # khối hộp vẽ tay (group chưa phải tủ plugin) đang chọn -> dựng tủ module vào đó
    def self.box_sel
      Sketchup.active_model.selection.find { |q| q.is_a?(Sketchup::Group) && !kind_of(q) && %w[loai kh_for bao].none? { |k| q.get_attribute(DICT, k) } }
    end

    # lần dựng đầu vào khối hộp: gốc nhóm về góc trái – sau – sàn (mặt trước -Y như bếp), bỏ tỉ lệ kéo giãn (cỡ đã nằm trong mã)
    def self.box_align(top)
      b = top.definition.bounds
      t = top.transformation
      o = Geom::Point3d.new(b.min.x, b.max.y, b.min.z).transform(t)
      top.transformation = Geom::Transformation.axes(o, t.xaxis.normalize, t.yaxis.normalize, t.zaxis.normalize)
    end

    def self.bep_sync(d)
      m = Sketchup.active_model
      top = @bep_top if @bep_top&.valid?
      top = nil if top && kind_of(top) && kind_of(top) != (d['kind'] == 'mod' ? 'mod' : 'bep')   # loại khác: dựng nhóm mới, không ghi đè
      return build_bep(d) unless top
      sim_reset
      with_ghost([top]) do
        op('GD: cập nhật tủ') do
          top.make_unique
          box_align(top) unless kind_of(top)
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

    def self.web_token
      Sketchup.read_default('GDHome', 'web_token', '').to_s
    end

    def self.bep_init_js
      top = @bep_top if @bep_top&.valid?
      k = top ? (kind_of(top) || 'mod') : @bkind
      box = top && !kind_of(top) ? env_of(top).each_slice(3).to_a.transpose.map { |a, b| (b - a).round } + [zw_of(top).round] : nil
      { kind: k, code: top&.get_attribute(DICT, k), box: box, cfg: top && cfg_of(top), name: top&.name, loai: SCHEMA, web: !web_token.empty? }.to_json
    end

    # gọi API web thay trình duyệt (hộp thoại là file trên máy, không có phiên đăng nhập): chỉ thư viện mẫu tủ
    def self.web_api(id, url, meth, body)
      done = ->(st, txt) { @bdlg&.execute_script("GDBepUI.apiDone(#{id.to_i}, #{st.to_i}, #{txt.to_s.dup.force_encoding('UTF-8').to_json})") }
      return done.call(403, '{"message":"Chỉ đọc / ghi được thư viện mẫu tủ."}') unless url == '/api/cabinet-plans/_mau-tu'
      return done.call(401, '{"message":"Chưa kết nối web: bấm 🔑 Kết nối web."}') if web_token.empty?
      rq = Sketchup::Http::Request.new(WEB + url, meth == 'POST' ? Sketchup::Http::POST : Sketchup::Http::GET)
      rq.headers = { 'Content-Type' => 'application/json', 'Authorization' => "Bearer #{web_token}" }
      rq.body = body if meth == 'POST'
      (@reqs ||= []) << rq   # giữ tham chiếu tới khi xong (Ruby dọn rác giữa chừng là mất callback)
      rq.start do |_r, res|
        @reqs.delete(rq)
        done.call(res.status_code, res.body)
      end
    end

    # đánh thức web (Render ngủ sau ~15 phút không dùng) ngay khi mở hộp thoại, để mẫu tủ về nhanh
    def self.web_wake
      return if web_token.empty? || (@woke && Time.now - @woke < 600)
      @woke = Time.now
      rq = Sketchup::Http::Request.new(WEB + '/api/health', Sketchup::Http::GET)
      (@reqs ||= []) << rq
      rq.start { |_r, _res| @reqs.delete(rq) }
    end

    def self.show_bep(kind = 'bep')
      web_wake
      styles_off
      t = bep_sel || (kind == 'mod' ? box_sel : nil)
      @bkind = kind
      @bep_top = t if t
      @bep_top = nil if @bep_top && (!@bep_top.valid? || (kind_of(@bep_top) || 'mod') != kind)   # mở loại khác: không sửa nhầm nhóm cũ
      if @bdlg&.visible?
        @bdlg.set_file(File.join(DIR, 'bep.html'))   # nạp lại với nhóm đang chọn
        return @bdlg.bring_to_front
      end
      @bdlg = UI::HtmlDialog.new(dialog_title: 'GD Tủ (như web)', preferences_key: 'GDHome.Bep', width: 1500, height: 860,
                                 style: UI::HtmlDialog::STYLE_DIALOG)
      @bdlg.set_file(File.join(DIR, 'bep.html'))
      @bdlg.add_action_callback('ready') { |_c| @bdlg.execute_script("GDBepUI.init(#{bep_init_js})") }
      @bdlg.add_action_callback('sync') do |_c, s|
        n = bep_sync(JSON.parse(s))
        @bdlg.execute_script("GDBepUI.done(#{n.to_i}, #{(@bep_top&.valid? ? @bep_top.name : '').to_json})")
      end
      @bdlg.add_action_callback('pick') do |_c|
        t = bep_sel || (@bkind == 'mod' ? box_sel : nil)
        if t
          @bep_top = t
          @bkind = kind_of(t) || 'mod'
          @bdlg.set_file(File.join(DIR, 'bep.html'))
        else
          @bdlg.execute_script("GDBepUI.say('Chọn nhóm bếp / tủ dựng bằng plugin (tủ module: hoặc 1 khối hộp group) rồi bấm lại.')")
        end
      end
      @bdlg.add_action_callback('fresh') { |_c| @bep_top = nil; @bdlg.set_file(File.join(DIR, 'bep.html')) }
      @bdlg.add_action_callback('ghost_clear') { |_c| ghost_clear }
      @bdlg.add_action_callback('hskt') { |_c| @bdlg.execute_script("GDBepUI.hskt(#{hskt_data(@bep_top&.valid? ? [@bep_top] : nil).to_json})") }
      @bdlg.add_action_callback('clip') { |_c, s| clip_u(s) }
      @bdlg.add_action_callback('api') { |_c, id, url, meth, body| web_api(id, url, meth, body) }
      @bdlg.add_action_callback('token') do |_c, tok|
        Sketchup.write_default('GDHome', 'web_token', tok.to_s.strip)
        @woke = nil
        web_wake
        @bdlg.set_file(File.join(DIR, 'bep.html'))
      end
      @bdlg.add_action_callback('hinge') do |_c, on|
        top = @bep_top if @bep_top&.valid?
        op('GD: bản lề') { bep_hinge(top, on) } if top
      end
      @bdlg.show
    end
  end
end
