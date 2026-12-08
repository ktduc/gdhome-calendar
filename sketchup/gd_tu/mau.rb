# GD Tủ – mẫu tủ anh tự vẽ: nhãn co giãn từng tấm (GD.gian = {"x":"g"|"c", ...}), lưu tủ thành mẫu (.skp + .json trong %APPDATA%\GDHome\mau-tu),
# dựng mẫu vào khối đang chọn theo kích thước nhập. Tính co giãn ở mau.js (hộp thoại), Ruby chỉ đặt lại vị trí + tỉ lệ từng tấm theo hộp mới.
require 'fileutils'

module GDHome
  module Tu
    MAU_DIR = File.join((ENV['APPDATA'] || Dir.home).tr('\\', '/'), 'GDHome', 'mau-tu')   # Dir.glob cần dấu /

    def self.gian_of(e)
      JSON.parse(e.get_attribute(DICT, 'gian') || '{}')
    rescue StandardError
      {}
    end

    # tấm / cụm con của tủ (bỏ khối bao, mặt khoang)
    def self.mau_parts(e)
      e.definition.entities.select { |c| inst?(c) && !c.get_attribute(DICT, 'bao') && !c.get_attribute(DICT, 'kh_for') }
    end

    def self.mau_sel
      s = sel
      cab = s.size == 1 && !mau_parts(s[0]).empty? ? s[0] : nil
      { parts: s.first(30).map { |e| { n: label(e), g: gian_of(e) } }, n: s.size,
        cab: cab && { n: label(cab), mau: cab.get_attribute(DICT, 'mau'), size: env_of(cab).each_slice(3).to_a.transpose.map { |a, b| (b - a).round } } }
    end

    # ax 'x' | 'y' | 'z', v 'g' | 'c' | '' (tự động)
    def self.mau_tag(ax, v)
      op('GD: nhãn co giãn') do
        sel.each do |e|
          h = gian_of(e)
          v.to_s.empty? ? h.delete(ax) : h[ax] = v
          h.empty? ? e.delete_attribute(DICT, 'gian') : e.set_attribute(DICT, 'gian', h.to_json)
        end
      end
    end

    def self.mau_list
      Dir.glob(File.join(MAU_DIR, '*.json')).map do |f|
        JSON.parse(File.read(f, encoding: 'UTF-8')).merge('id' => File.basename(f, '.json'))
      rescue StandardError
        nil
      end.compact.sort_by { |m| [m['nhom'].to_s, m['name'].to_s] }
    end

    def self.tbox(b, t)
      Geom::BoundingBox.new.tap { |r| 8.times { |k| r.add(b.corner(k).transform(t)) } }
    end

    # lưu tủ đang chọn: hộp từng tấm (mm, gốc = góc nhỏ nhất) + nhãn; tấm đánh số GD.mi để dựng lại nhận đúng tấm.
    # Cụm nhiều mảnh (cánh huỳnh / shaker): từng mảnh con cũng có hộp + nhãn riêng (p = số của cụm) -> khung giữ bản, pano giãn.
    def self.mau_save(name, nhom)
      e = sel.first
      return 'Chọn 1 tủ (group có các tấm bên trong).' unless sel.size == 1 && !mau_parts(e).empty?
      return 'Nhập tên mẫu.' if name.to_s.strip.empty?
      sim_reset
      ps = mau_parts(e)
      lst = []
      bb = Geom::BoundingBox.new
      ps.each { |c| bb.add(c.bounds) }
      o = bb.min.to_a.map { |v| v * MM }
      size = [bb.width, bb.height, bb.depth].map { |v| (v * MM).round(1) }
      id = nil
      op('GD: lưu mẫu tủ') do
        ps.each do |c|
          pi = lst.size
          lst << [c, nil, c.bounds]
          subs = c.definition.entities.select { |q| inst?(q) && !q.get_attribute(DICT, 'kh_for') }
          next if subs.empty?
          c.make_unique   # mảnh con đánh số riêng cho cụm này
          c.definition.entities.select { |q| inst?(q) && !q.get_attribute(DICT, 'kh_for') }.each { |q| lst << [q, pi, tbox(q.bounds, c.transformation)] }
        end
        lst.each_with_index { |(c, _, _), i| c.set_attribute(DICT, 'mi', i) }
        old = mau_list.find { |m| m['name'] == name.strip }   # cùng tên: ghi đè
        id = old ? old['id'] : Time.now.strftime('%Y%m%d-%H%M%S')
        FileUtils.mkdir_p(MAU_DIR)
        e.definition.save_as(File.join(MAU_DIR, "#{id}.skp"))
      end
      return 'Lỗi lưu file mẫu.' unless id && File.exist?(File.join(MAU_DIR, "#{id}.skp"))
      boxes = lst.map do |c, pi, b|
        { n: label(c), b: (b.min.to_a + b.max.to_a).each_with_index.map { |v, i| (v * MM - o[i % 3]).round(1) }, g: gian_of(c), p: pi }.compact
      end
      File.write(File.join(MAU_DIR, "#{id}.json"), { name: name.strip, nhom: nhom.to_s.strip, size: size, o: o, boxes: boxes }.to_json, encoding: 'UTF-8')
      nil
    end

    def self.mau_del(id)
      %w[skp json].each { |x| f = File.join(MAU_DIR, "#{File.basename(id.to_s)}.#{x}"); File.delete(f) if File.exist?(f) }
    end

    # d = {id, size: [R, S, C], boxes: [[x0..z1] mới theo thứ tự GD.mi]}; khối đang chọn (không chọn = tủ mới cạnh phải model)
    def self.mau_build(d)
      id = File.basename(d['id'].to_s)
      f = File.join(MAU_DIR, "#{id}.skp")
      meta = JSON.parse(File.read(File.join(MAU_DIR, "#{id}.json"), encoding: 'UTF-8'))
      model = Sketchup.active_model
      sim_reset
      n = 0
      op('GD: dựng mẫu tủ') do
        md = model.definitions.load(f)
        list = ksel
        if list.empty?
          g = model.active_entities.add_group
          g.entities.add_cpoint(ORIGIN)
          x = model.active_entities.to_a.reject { |q| q == g }.map(&:bounds).inject(Geom::BoundingBox.new) { |a, b| a.add(b) }
          g.transform!(Geom::Transformation.translation([x.empty? ? 0 : x.max.x + 500 / MM, 0, 0]))
          list = [g]
        end
        list.each do |e|
          base = env_of(e)[0, 3]   # góc nhỏ của khối bao / hộp đang chọn
          e.make_unique
          t = e.transformation
          e.transformation = Geom::Transformation.axes(t.origin, t.xaxis.normalize, t.yaxis.normalize, t.zaxis.normalize) if scale3(t).any? { |v| (v - 1).abs > 1e-6 }
          ents = e.definition.entities
          ents.clear!
          got = ents.add_instance(md, IDENTITY).explode
          o = meta['o']
          got.each do |c|
            next unless c.valid?
            i = inst?(c) ? c.get_attribute(DICT, 'mi') : nil
            if inst?(c) && (c.get_attribute(DICT, 'bao') || c.get_attribute(DICT, 'kh_for') || i.nil? || !d['boxes'][i])
              c.erase!
              next
            end
            next unless i
            # hộp mẫu -> hộp mới (toạ độ trong tủ)
            tf = lambda do |k|
              ob = meta['boxes'][k]['b']
              nb = d['boxes'][k]
              s = [0, 1, 2].map { |a| (l = ob[a + 3] - ob[a]) > 0.01 ? (nb[a + 3] - nb[a]) / l : 1.0 }
              Geom::Transformation.translation([0, 1, 2].map { |a| (base[a] + nb[a]) / MM }) * Geom::Transformation.scaling(*s) *
                Geom::Transformation.translation([0, 1, 2].map { |a| -(o[a] + ob[a]) / MM })
            end
            if meta['boxes'].none? { |q| q['p'] == i }
              c.transform!(tf.(i))
            else   # cụm nhiều mảnh: đặt từng mảnh, cụm giữ nguyên
              c.make_unique
              ct = c.transformation
              c.definition.entities.each do |q|
                k = inst?(q) && q.get_attribute(DICT, 'mi')
                q.transformation = ct.inverse * tf.(k) * ct * q.transformation if k && d['boxes'][k]
              end
            end
          end
          loose = ents.reject { |c| inst?(c) || c.deleted? }
          ents.transform_entities(Geom::Transformation.translation([0, 1, 2].map { |a| (base[a] - o[a]) / MM }), loose) unless loose.empty?
          ents.grep(Sketchup::ConstructionPoint).each(&:erase!)
          env = base + [0, 1, 2].map { |a| base[a] + d['size'][a].to_f }
          bx = ents.add_group
          solid(bx.entities, env)
          bx.name = 'GD Khối bao'
          bx.set_attribute(DICT, 'bao', 1)
          bx.hidden = true
          e.name = meta['name']
          e.set_attribute(DICT, 'env', env)
          e.set_attribute(DICT, 'mau', id)
          %w[khoi khoang].each { |k| e.delete_attribute(DICT, k) }
          n += 1
        end
        model.definitions.remove(md) if md.valid? && md.instances.empty? && model.definitions.respond_to?(:remove)
      end
      n
    end
  end
end
