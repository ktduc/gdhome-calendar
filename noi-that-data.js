// Nội dung web nội thất (demo /noi-that). Ảnh trong noi-that/<tên>.webp, bản nhỏ <tên>-s.webp; nguồn: các công trình trên gdhome.vn.
// ảnh: [tên, phòng, mô tả, 'd' nếu ảnh đứng]
(function (root, factory) {
  const D = factory();
  if (typeof module === 'object' && module.exports) module.exports = D; else root.NT = D;
})(typeof self !== 'undefined' ? self : this, () => ({
  rooms: {'phong-khach': 'Phòng khách', bep: 'Bếp', 'phong-an': 'Phòng ăn', 'phong-ngu': 'Phòng ngủ', 'phong-tam': 'Phòng tắm'},
  types: {'biet-thu': 'Biệt thự', 'nha-pho': 'Nhà phố', 'can-ho': 'Căn hộ'},
  projects: [
    {id: 'van-yen', name: 'Biệt thự Văn Yên', place: 'Mê Linh, Hà Nội', type: 'biet-thu', real: true,
      tone: 'Trắng ngà', lead: 'Vòm cong, phào chỉ trắng ngà và gỗ nâu trầm.',
      text: 'Tầng một mở thông từ phòng khách sang bàn ăn và bếp. Những ô vòm lặp lại ở cửa sổ, kệ trưng bày và lối đi giữ ba khu cùng một nhịp. Đảo bếp gỗ sẫm là điểm neo giữa nền trắng.',
      imgs: [['van-yen-1', 'phong-khach', 'Phòng khách đối xứng với hai kệ vòm'], ['van-yen-2', 'bep', 'Đảo bếp gỗ sẫm trước cửa sổ vòm'], ['van-yen-3', 'phong-khach', 'Sofa khung gỗ cạnh kệ trưng bày'], ['van-yen-4', 'phong-khach', 'Nhìn suốt từ phòng khách vào bếp'], ['van-yen-5', 'bep', 'Đảo bếp và hoa tươi', 'd'], ['van-yen-6', 'phong-an', 'Bàn ăn dài dưới đèn thả', 'd'], ['van-yen-7', 'phong-khach', 'Kệ vòm có đèn hắt', 'd'], ['van-yen-8', '', 'Bàn console cạnh rèm', 'd']]},
    {id: 'vu-yen', name: 'Biệt thự Vũ Yên', place: 'Hải Phòng', type: 'biet-thu',
      tone: 'Gỗ đen', lead: 'Gỗ đen, tường hồng phấn và đồng thau.',
      text: 'Khung cửa và tủ sơn đen bo góc viền quanh từng phòng, đặt trên sàn gỗ xương cá. Tường ấm và rèm hai lớp giữ cho gam tối không bị nặng.',
      imgs: [['vu-yen-1', 'phong-khach', 'Phòng khách nhìn ra cửa rèm hai lớp'], ['vu-yen-3', 'phong-an', 'Bàn ăn trong khung vòm đen'], ['vu-yen-2', 'phong-khach', 'Phòng khách với bể cá và đèn chùm'], ['vu-yen-4', 'bep', 'Bếp đen có đảo và hai ghế cao'], ['vu-yen-5', 'phong-ngu', 'Giường đầu nệm chần nút'], ['vu-yen-6', 'phong-khach', 'Góc sofa và rèm nâu', 'd'], ['vu-yen-7', 'phong-tam', 'Hai chậu rửa dưới gương vòm', 'd'], ['vu-yen-8', 'phong-khach', 'Hoa lan trên bàn trà', 'd']]},
    {id: 'ocean-park', name: 'Căn hộ Ocean Park 1', place: 'Hưng Yên', type: 'can-ho',
      tone: 'Gỗ hồ đào', lead: 'Bàn tròn, giấy dán tường hoa và gạch bông.',
      text: 'Bếp ngăn với phòng ăn bằng quầy gỗ thấp có vòm cong, nên người nấu vẫn thấy cả nhà. Gạch bông đen trắng đánh dấu khu bếp, sàn gỗ sẫm nối các phòng còn lại.',
      imgs: [['ocean-park-1', 'bep', 'Quầy bếp gỗ dưới vòm cong'], ['ocean-park-2', 'phong-an', 'Bàn ăn tròn cạnh lò sưởi'], ['ocean-park-4', 'phong-ngu', 'Phòng ngủ với giấy dán tường hoa'], ['ocean-park-5', 'phong-khach', 'Lò sưởi trong hốc vòm'], ['ocean-park-3', 'bep', 'Tủ bếp gỗ trên nền gạch bông'], ['ocean-park-6', 'phong-ngu', 'Phòng ngủ nhỏ có bàn trang điểm']]},
    {id: 'emerald', name: 'Căn hộ The Emerald', place: 'Mỹ Đình, Hà Nội', type: 'can-ho',
      tone: 'Nhung nâu', lead: 'Nhung nâu, đèn đồng và bếp kem.',
      text: 'Sofa khung gỗ cong đặt giữa phòng, quay lưng về bếp để chia khu mà không cần vách. Tủ kem chạy suốt, điểm bằng hai kệ gỗ óc chó có đèn.',
      imgs: [['emerald-1', 'phong-khach', 'Sofa khung gỗ cong và đèn chùm đồng'], ['emerald-3', 'phong-khach', 'Mảng tường treo tranh giữa hai kệ gỗ'], ['emerald-2', 'phong-an', 'Bàn ăn đá với ghế băng', 'd'], ['emerald-4', 'phong-khach', 'Cành mộc lan trên bàn trà', 'd'], ['emerald-6', 'bep', 'Quầy bếp kem bo góc', 'd'], ['emerald-5', 'phong-khach', 'Kệ óc chó cạnh rèm', 'd']]},
    {id: 'vic', name: 'Căn hộ Vic Grand Square', place: 'Việt Trì', type: 'can-ho',
      tone: 'Xanh rêu', lead: 'Sofa xanh rêu trên nền gỗ sồi.',
      text: 'Căn hộ nhỏ gom khách, ăn và góc làm việc vào một dải sáng cạnh cửa sổ. Sofa xanh rêu là mảng màu đậm duy nhất, phần còn lại để gỗ sồi và tường kem.',
      imgs: [['vic-1', 'phong-khach', 'Sofa xanh rêu cạnh cửa sổ'], ['vic-2', 'phong-khach', 'Nhìn từ phòng khách ra bàn ăn'], ['vic-3', 'bep', 'Bếp chữ L gỗ sồi'], ['vic-4', 'phong-ngu', 'Phòng ngủ kem có tranh hoa'], ['vic-5', 'phong-tam', 'Gạch xương cá và gương vòm'], ['vic-6', '', 'Ghế mây ngoài ban công', 'd']]},
    {id: 'quoc-oai', name: 'Nhà phố Quốc Oai', place: 'Hà Nội', type: 'nha-pho',
      tone: 'Sồi mật', lead: 'Kem, sồi và một chút vàng nắng.',
      text: 'Bếp hai màu: tủ dưới gỗ sồi, tủ trên kem cánh kính. Hai tủ vòm ôm lấy bàn ăn. Phòng ngủ dùng giấy dán tường hoa cùng tông với rèm.',
      imgs: [['quoc-oai-2', 'bep', 'Bếp hai màu với mặt đá sáng'], ['quoc-oai-1', 'phong-an', 'Bàn ăn giữa hai tủ vòm'], ['quoc-oai-3', 'phong-ngu', 'Giường nệm trước giấy dán tường hoa'], ['quoc-oai-4', '', 'Tủ áo khoác và giày ở lối vào'], ['quoc-oai-5', 'phong-ngu', 'Tủ âm tường cạnh bàn viết', 'd']]},
    {id: 'chelsea', name: 'Căn hộ Chelsea Residences', place: 'Hà Nội', type: 'can-ho',
      tone: 'Hồng đất', lead: 'Tường hồng đất, đá bóng và đường cong mềm.',
      text: 'Không phào chỉ. Các khối được bo tròn, tường sơn một màu đất ấm và gỗ óc chó gom hết đồ lặt vặt vào sau cánh tủ.',
      imgs: [['chelsea-1', 'phong-khach', 'Phòng khách với sofa bo tròn'], ['chelsea-2', 'phong-khach', 'Sofa cong dưới tranh trừu tượng'], ['chelsea-3', 'phong-an', 'Tủ trưng bày gỗ có đèn'], ['chelsea-4', 'bep', 'Bếp óc chó và tủ kính'], ['chelsea-5', 'phong-ngu', 'Giường thấp trên nền tường hồng đất'], ['chelsea-6', 'phong-ngu', 'Khu thay đồ mở', 'd']]},
  ],
  // Đồ rời: tên mẫu theo gdhome.vn
  goods: [
    {id: 'linen-sofa', name: 'Sofa Linen', kind: 'Sofa', img: 'do-1', text: 'Vỏ linen phủ tới sàn, đệm dày, dáng thả lỏng.'},
    {id: 'sage-armchair', name: 'Ghế bành Sage', kind: 'Ghế', img: 'do-2', text: 'Bọc vải xanh rêu, tay cuộn, chân tiện có bánh xe đồng.'},
    {id: 'heritage-oak', name: 'Bàn tròn Heritage Oak', kind: 'Bàn', img: 'do-3', text: 'Mặt sồi tròn trên trụ tiện, chân xoè bốn hướng.'},
    {id: 'palais-table', name: 'Bàn trà Palais', kind: 'Bàn', img: 'do-4', text: 'Mặt đá lượn tự do trên hai trụ tròn.'},
  ],
  posts: [
    {id: 'vom-cong', title: 'Khi nào nên dùng vòm cong', topic: 'Kiến trúc trong nhà', img: 'van-yen-2', project: 'van-yen',
      lead: 'Một ô vòm đẹp khi nó có lý do để ở đó.',
      body: ['Vòm cong dễ gây cảm tình, nên cũng dễ bị dùng quá tay. Cách chắc chắn nhất là chọn một chỗ có sẵn: cửa sổ bếp, hốc kệ, hoặc lối đi giữa hai phòng.', 'Ở biệt thự Văn Yên, cửa sổ bếp là ô vòm lớn nhất. Hai kệ trong phòng khách và lối sang bàn ăn lặp lại đúng đường cong đó. Mắt nhận ra sự lặp lại trước khi kịp đếm có mấy ô vòm.', 'Nếu trần thấp, hãy để đỉnh vòm cách trần một khoảng đủ thở và giữ phần chân thẳng. Vòm chạm trần trông như bị cắt cụt.']},
    {id: 'gam-toi', title: 'Gam tối mà không nặng nề', topic: 'Màu sắc', img: 'vu-yen-3', project: 'vu-yen',
      lead: 'Bí quyết nằm ở phần sáng, không nằm ở màu đen.',
      body: ['Căn nhà dùng nhiều gỗ đen cần những mảng sáng đủ lớn để cân lại. Biệt thự Vũ Yên để tường hồng phấn và rèm voan chiếm phần nhiều, màu đen chỉ viền khung cửa, tủ và chân bàn.', 'Đèn cũng quan trọng không kém. Nên có đèn ở ba độ cao: trên trần, ngang tầm mắt và trên mặt bàn. Chỉ dùng đèn trần thì các góc tối sẽ chìm hẳn.', 'Cuối cùng là chất liệu. Sơn đen mờ hút ánh sáng, vân gỗ thì vẫn bắt sáng theo thớ, nên dịu mắt hơn.']},
    {id: 'mot-mau-dam', title: 'Một món đồ đậm màu cho căn hộ nhỏ', topic: 'Đồ rời', img: 'vic-1', project: 'vic',
      lead: 'Chọn một món để nhớ, còn lại lùi về sau.',
      body: ['Căn hộ nhỏ không nhất thiết phải trắng hết. Một mảng màu đậm giúp phòng có điểm dừng mắt, và làm phần còn lại trông gọn hơn.', 'Ở Vic Grand Square, vai đó thuộc về chiếc sofa xanh rêu. Tường, tủ và sàn đều ở gam kem và sồi nên màu xanh không phải tranh với ai.', 'Hãy chọn món đồ lớn nhất phòng để mang màu. Rải cùng màu đó ra nhiều món nhỏ sẽ thành lấm tấm.']},
  ],
  steps: [['Tiếp cận', 'Anh chị kể về ngôi nhà, thói quen sinh hoạt và ngày muốn dọn vào.'], ['Tư vấn', 'Cùng xem mặt bằng, thống nhất phương án sơ bộ rồi ký hợp đồng thiết kế.'], ['Thiết kế', 'Duyệt phối cảnh 3D, hồ sơ kỹ thuật và báo giá chi tiết trước khi thi công.'], ['Thi công', 'Chốt vật liệu, cải tạo phần thô, sản xuất và lắp đặt nội thất.'], ['Bàn giao', 'Vệ sinh, kiểm tra cùng gia chủ, quyết toán và bảo hành.']],
}));
