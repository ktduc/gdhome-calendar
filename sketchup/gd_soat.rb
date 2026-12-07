require 'sketchup.rb'
require 'extensions.rb'

module GDHome
  module Soat
    EXT = SketchupExtension.new('GD Soát tủ', File.join(File.dirname(__FILE__), 'gd_soat', 'main'))
    EXT.creator = 'GD HOME'
    EXT.version = '0.1.0'
    EXT.description = 'Nhận diện tấm ván trong model và soát theo luật tủ GD HOME (bản đầu: chỉ đọc).'
    Sketchup.register_extension(EXT, true)
  end
end
