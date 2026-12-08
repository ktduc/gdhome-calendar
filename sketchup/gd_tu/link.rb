# GD Tủ – cầu nối trực tiếp trang web (Bản vẽ tủ) <-> SketchUp đang mở: cổng 127.0.0.1:47824 (chỉ máy này).
# Trình duyệt gọi thẳng vào: chỉ nhận trang web GD HOME (Origin) để trang lạ không điều khiển được SketchUp.
#   GET  /gd/ping  -> có SketchUp + nhóm đang gắn
#   POST /gd/pick  -> gắn nhóm bếp / tủ module (hoặc khối hộp) đang chọn, trả mã để web mở
#   POST /gd/sync  -> dựng lại nhóm đang gắn từ tấm web đã tính (GDKhoi.bep / mod) – như hộp thoại "Tủ (như web)"
require 'socket'

module GDHome
  module Tu
    LINK_PORT = 47824
    LINK_ORIGIN = %r{\A(https://gdhome-calendar\.onrender\.com|http://(localhost|127\.0\.0\.1)(:\d+)?)\z}

    def self.link_start
      return if @lsrv
      begin
        @lsrv = TCPServer.new('127.0.0.1', LINK_PORT)
      rescue StandardError => e
        puts "[GD Tủ] không mở được cổng #{LINK_PORT} (SketchUp khác đang giữ?): #{e.message}"
        return
      end
      UI.start_timer(0.1, true) { link_poll }
    end

    def self.link_poll
      return if @lbusy
      loop do
        c = begin
          @lsrv.accept_nonblock
        rescue IO::WaitReadable, Errno::EINTR
          return
        end
        @lbusy = true
        begin
          link_handle(c)
        ensure
          @lbusy = false
        end
      end
    end

    def self.link_read(c)
      return nil unless IO.select([c], nil, nil, 3)
      line = c.gets.to_s
      meth, path = line.split(' ')
      h = {}
      while (l = c.gets) && l != "\r\n" && l != "\n"
        k, v = l.split(':', 2)
        h[k.to_s.strip.downcase] = v.to_s.strip
      end
      n = h['content-length'].to_i
      body = n.positive? && n < 20_000_000 ? c.read(n).to_s : ''
      [meth, path, h, body.force_encoding('UTF-8')]
    end

    def self.link_handle(c)
      meth, path, h, body = link_read(c)
      return unless meth
      org = h['origin'].to_s
      ok_org = LINK_ORIGIN.match?(org)
      cors = ok_org ? "Access-Control-Allow-Origin: #{org}\r\nVary: Origin\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nAccess-Control-Allow-Private-Network: true\r\n" : ''
      st, res = if !ok_org then [403, { err: 'Chỉ trang web GD HOME được gọi.' }]
                elsif meth == 'OPTIONS' then [204, nil]
                else link_route(meth, path.to_s, body)
                end
      txt = res ? res.to_json : ''
      c.write("HTTP/1.1 #{st} OK\r\n#{cors}Content-Type: application/json; charset=utf-8\r\nContent-Length: #{txt.bytesize}\r\nConnection: close\r\n\r\n#{txt}")
    rescue StandardError => e
      begin
        t = { err: e.message }.to_json
        c.write("HTTP/1.1 500 ERR\r\nContent-Type: application/json\r\nContent-Length: #{t.bytesize}\r\nConnection: close\r\n\r\n#{t}")
      rescue StandardError
        nil
      end
    ensure
      begin
        c.close
      rescue StandardError
        nil
      end
    end

    def self.link_route(meth, path, body)
      case [meth, path]
      when ['GET', '/gd/ping'] then [200, { ok: 1, ver: EXT.version, model: Sketchup.active_model.title }]
      when ['POST', '/gd/pick']
        t = bep_sel || box_sel
        return [200, { err: 'Chọn trong SketchUp 1 nhóm bếp / tủ module (dựng bằng plugin) hoặc 1 khối hộp group rồi bấm lại.' }] unless t
        @link_pick = t   # bản vẽ web gửi tới lần đầu sẽ gắn vào nhóm này
        keep = @bep_top
        @bep_top = t
        r = JSON.parse(bep_init_js).merge('kind' => kind_of(t) || 'mod')
        @bep_top = keep
        [200, r]
      when ['POST', '/gd/sync']
        d = JSON.parse(body)
        return [400, { err: 'Thiếu dữ liệu tấm.' }] unless d.is_a?(Hash) && d['mods'].is_a?(Array)
        # nhóm đích: nhóm đã gắn mã bản vẽ web này > nhóm vừa "Lấy nhóm đang chọn" > dựng nhóm mới (không ghi đè nhóm khác đang mở)
        id = d['web'].to_s
        es = Sketchup.active_model.active_entities.to_a | Sketchup.active_model.entities.to_a
        t = (es.find { |e| inst?(e) && !id.empty? && e.get_attribute(DICT, 'web') == id }) ||
            (@link_pick if @link_pick&.valid? && @link_pick.get_attribute(DICT, 'web').to_s.then { |w| w.empty? || w == id })
        keep = @bep_top   # nhóm hộp thoại "Tủ (như web)" đang sửa: web dựng xong trả lại, không cướp
        @bep_top = t
        styles_off
        n = bep_sync(d)
        @link_pick = nil
        @bep_top.set_attribute(DICT, 'web', id) if @bep_top&.valid? && !id.empty?
        @bep_top = keep
        @bdlg.execute_script("GDBepUI.say('Web vừa dựng lại #{n.to_i} module.')") if @bdlg&.visible?
        [200, { n: n }]
      else [404, { err: 'Không có lệnh này.' }]
      end
    end
  end
end
