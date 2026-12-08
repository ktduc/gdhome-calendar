require 'sketchup.rb'
require 'extensions.rb'

module GDHome
  module Tu
    EXT = SketchupExtension.new('GD Tủ', File.join(File.dirname(__FILE__), 'gd_tu', 'main'))
    EXT.creator = 'GD HOME'
    EXT.version = '0.11.0'
    EXT.description = 'Phân loại cấu kiện tủ + tag chuẩn GD HOME, ký hiệu cánh + bản lề, soát theo luật tủ. Chép thư mục plugin sang máy khác là dùng được.'
    Sketchup.register_extension(EXT, true)
  end
end
