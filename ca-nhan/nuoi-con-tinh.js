// Hành trình nuôi con: nội dung từng giai đoạn + phần tính (tuổi, mốc tiêm khám, dự toán đồ). Không đụng tới trang nên test được bằng Node. Server ghép trước nuoi-con.js, lich.js, trang-chu.js
// Nguồn: lịch tiêm chủng mở rộng theo bài tổng hợp Thông tư 52/2025, 13/2026/TT-BYT (chưa đối chiếu được văn bản gốc); mốc phát triển, giấc ngủ an toàn, vitamin D, thức ăn cần tránh: CDC; thời lượng ngủ, vận động, màn hình dưới 5 tuổi: WHO 2019
(() => {
  const DAY = 864e5;
  const num = day => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const ymd = n => new Date(n * DAY).toISOString().slice(0, 10);
  // cộng tháng, ngày 31 rơi vào tháng ngắn thì lấy ngày cuối tháng
  function addMonths(day, n) {
    const [y, m, d] = day.split('-').map(Number), at = new Date(Date.UTC(y, m - 1 + n, 1)), last = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate();
    return ymd(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), Math.min(d, last)) / DAY);
  }
  function months(birth, today) { let n = 0; const [y, m] = birth.split('-').map(Number), [ty, tm] = today.split('-').map(Number); n = (ty - y) * 12 + tm - m; return addMonths(birth, n) > today ? n - 1 : n; }

  // Đồ: [mã, tên, mức cần (can | nen | tuy), giá thấp, giá cao (nghìn đồng), số tháng nếu mua hằng tháng, ghi chú]. Mã đã dùng thì không đổi (gắn với dữ liệu đã lưu)
  const STAGES = [
    {id: 'thai1', name: '3 tháng đầu', when: 'Tuần 1 đến 13', weeks: [0, 13], sum: 'Giữ thai ổn định, khám đúng mốc',
      care: ['Uống axit folic mỗi ngày theo liều bác sĩ kê', 'Khám lần đầu tuần 6–8; đo độ mờ da gáy, Double test tuần 11–13', 'Ốm nghén: ăn ít mỗi bữa, chia nhiều bữa, uống đủ nước', 'Chọn nơi khám và nơi dự định sinh, hỏi trước chi phí và bảo hiểm'],
      danger: ['Ra máu âm đạo, đau bụng dữ dội', 'Nôn không giữ được nước, lả người'],
      buy: [['folic', 'Axit folic, vitamin bầu', 'can', 150, 500, 3, 'Theo đơn bác sĩ'], ['aobau', 'Áo ngực bầu, đồ rộng', 'nen', 300, 1000], ['giaybet', 'Giày đế bằng chống trượt', 'nen', 200, 700]]},
    {id: 'thai2', name: '3 tháng giữa', when: 'Tuần 14 đến 27', weeks: [14, 27], sum: 'Siêu âm hình thái, thử đường huyết',
      care: ['Siêu âm hình thái tuần 20–22', 'Thử dung nạp đường tuần 24–28', 'Tiêm uốn ván theo hướng dẫn', 'Bắt đầu lập danh sách đồ sơ sinh và quỹ sinh', 'Đăng ký lớp tiền sản cho cả hai vợ chồng'],
      danger: ['Bụng gò cứng đều, ra nước hoặc ra máu', 'Đau đầu nhiều, mờ mắt, phù mặt'],
      buy: [['satcanxi', 'Sắt, canxi', 'can', 200, 600, 6, 'Theo đơn bác sĩ, uống tới khi sinh'], ['goibau', 'Gối bầu', 'nen', 200, 600], ['dambau', 'Đầm, quần bầu', 'nen', 300, 1200], ['kemran', 'Kem dưỡng, chống rạn', 'tuy', 150, 600]]},
    {id: 'thai3', name: '3 tháng cuối', when: 'Tuần 28 đến khi sinh', weeks: [28, 45], sum: 'Chuẩn bị giỏ đồ, phòng cho bé',
      care: ['Đếm cử động thai mỗi ngày', 'Tiêm ho gà tuần 27–36, xét nghiệm liên cầu nhóm B tuần 35–37', 'Xong giỏ đồ đi sinh trước tuần 36', 'Chuẩn bị giấy tờ: căn cước, thẻ bảo hiểm y tế, sổ khám thai', 'Lắp nôi, giặt đồ sơ sinh, chốt người đỡ đần tháng đầu', 'Đi thử đường tới viện, lưu số điện thoại khoa sinh'],
      danger: ['Ra nước âm đạo, ra máu, gò đều 5 phút một cơn', 'Bé máy ít hẳn đi', 'Đau đầu dữ dội, mờ mắt, co giật'],
      buy: [['giodo', 'Giỏ đồ đi sinh cho mẹ: đồ mặc, băng vệ sinh mama, dép, khăn', 'can', 500, 1500], ['quanao0', 'Quần áo sơ sinh 6–8 bộ, mũ, bao tay chân', 'can', 400, 1500], ['khansua', 'Khăn sữa, khăn xô tắm', 'can', 150, 400], ['chanquan', 'Khăn quấn, nhộng ngủ', 'can', 200, 700],
        ['noi', 'Nôi hoặc cũi, đệm phẳng cứng', 'can', 500, 4000, 0, 'Không cần gối, quây, chăn dày'], ['ghexe0', 'Ghế ô tô cho sơ sinh (quay lưng)', 'can', 1000, 8000, 0, 'Bắt buộc nếu chở bé bằng ô tô nhà'], ['thautam', 'Chậu tắm, nhiệt kế nước', 'can', 150, 600], ['nhietke', 'Nhiệt kế điện tử', 'can', 100, 900],
        ['tasosinh', 'Tã sơ sinh, khăn ướt, kem hăm (đợt đầu)', 'can', 400, 900], ['nuocmuoi', 'Nước muối sinh lý, gạc, bấm móng', 'can', 80, 250], ['binhsua', 'Bình sữa nhỏ 2 cái, cọ rửa', 'nen', 300, 1000], ['mayhut', 'Máy hút sữa, túi trữ sữa', 'nen', 300, 8000, 0, 'Chờ sữa về rồi mua cũng kịp'], ['tietrung', 'Nồi tiệt trùng bình sữa', 'nen', 400, 1500], ['xeday', 'Xe đẩy', 'nen', 1000, 6000], ['banthay', 'Bàn hoặc thảm thay tã', 'tuy', 100, 1500], ['maygiat', 'Máy sưởi hoặc máy tạo ẩm', 'tuy', 500, 2000]]},
    {id: 'm0', name: 'Sơ sinh', when: 'Tháng đầu', months: [0, 1], sum: 'Bú mẹ, ngủ an toàn, theo dõi vàng da',
      care: ['Bú mẹ hoàn toàn, theo nhu cầu, 8–12 cữ mỗi ngày; không cho uống nước', 'Vitamin D 400 IU mỗi ngày, hỏi bác sĩ liều', 'Giữ rốn khô, thoáng; tắm nhanh phòng kín gió', 'Đăng ký khai sinh trong 60 ngày, làm thẻ bảo hiểm y tế cho bé', 'Mẹ buồn, khóc nhiều quá 2 tuần: nói với bác sĩ (trầm cảm sau sinh)'],
      sleep: 'Ngủ 14–17 giờ mỗi ngày. Đặt nằm ngửa, mặt phẳng cứng, không gối, chăn, thú bông; ngủ cùng phòng nhưng riêng nôi.',
      danger: ['Sốt từ 38°C trở lên', 'Bú kém, bỏ bú, ngủ li bì khó gọi', 'Thở nhanh, rút lõm ngực, tím', 'Vàng da lan xuống tay chân, rốn đỏ có mủ'],
      buy: [['ta0', 'Tã, khăn ướt', 'can', 500, 1500, 1], ['vitd', 'Vitamin D giọt', 'can', 150, 400], ['massage', 'Dầu massage, sữa tắm dịu nhẹ', 'nen', 150, 500], ['hutmui', 'Dụng cụ hút mũi', 'nen', 50, 400]]},
    {id: 'm1', name: '1 đến 3 tháng', when: '1–3 tháng', months: [1, 3], sum: 'Nhìn mặt, hóng chuyện, tập nằm sấp',
      care: ['Tiếp tục bú mẹ hoàn toàn', 'Cho nằm sấp khi thức, có người trông, mỗi lần vài phút', 'Nói chuyện, hát, nhìn vào mắt bé', 'Không rung lắc bé, kể cả khi bé khóc nhiều', 'Bắt đầu mũi tiêm 2 tháng, theo dõi tại nơi tiêm 30 phút'],
      sleep: 'Ngủ 14–17 giờ mỗi ngày, nằm ngửa.',
      miles: ['2 tháng: nhìn mặt người, nín khi được dỗ', '2 tháng: phát ra tiếng ngoài tiếng khóc', '2 tháng: nằm sấp ngẩng được đầu'],
      danger: ['Sốt từ 38°C trở lên (dưới 3 tháng phải đi khám ngay)', 'Bú kém, nôn vọt, bụng chướng', 'Co giật, thở khó'],
      buy: [['ta1', 'Tã, khăn ướt', 'can', 500, 1500, 2], ['quanao1', 'Quần áo cỡ 3–6 tháng', 'can', 300, 1000], ['thamchoi', 'Thảm nằm chơi', 'nen', 200, 900], ['diu', 'Địu đỡ cổ', 'nen', 400, 2500]]},
    {id: 'm3', name: '3 đến 6 tháng', when: '3–6 tháng', months: [3, 6], sum: 'Lẫy, cười thành tiếng, với đồ',
      care: ['Vẫn bú mẹ hoàn toàn tới 6 tháng', 'Bé biết lẫy: không để một mình trên giường, ghế cao', 'Ngừng quấn chặt khi bé tập lẫy', 'Mẹ đi làm lại: tập trữ sữa trước 2–3 tuần'],
      sleep: 'Ngủ 12–16 giờ mỗi ngày (từ 4 tháng), tính cả giấc ngày.',
      miles: ['4 tháng: chủ động cười, quay đầu theo tiếng nói', '4 tháng: giữ đầu vững, chống được khuỷu tay', '6 tháng: cười thành tiếng, nhận ra người quen', '6 tháng: lẫy từ sấp sang ngửa, với lấy đồ chơi'],
      danger: ['Sốt từ 39°C, hoặc sốt kèm li bì', 'Không theo dõi được bằng mắt, người quá mềm hoặc quá cứng', 'Tiêu chảy, nôn nhiều, tã khô quá 6 giờ'],
      buy: [['ta3', 'Tã, khăn ướt', 'can', 500, 1500, 3], ['gam', 'Đồ gặm nướu, lục lạc', 'nen', 100, 400], ['rao', 'Thanh chắn giường', 'nen', 300, 900], ['trusua', 'Túi giữ lạnh, bình trữ sữa', 'nen', 150, 500]]},
    {id: 'm6', name: '6 đến 9 tháng', when: '6–9 tháng', months: [6, 9], sum: 'Bắt đầu ăn dặm, tập ngồi',
      care: ['Ăn dặm từ tròn 6 tháng, 2–3 bữa mỗi ngày, vẫn bú mẹ', 'Mỗi món mới thử riêng vài ngày; đủ thịt, cá, trứng để có sắt', 'Không mật ong, không sữa bò thay sữa mẹ, không nêm muối đường trước 1 tuổi', 'Bịt ổ điện, cất đồ nhỏ, thuốc, hoá chất lên cao'],
      sleep: 'Ngủ 12–16 giờ mỗi ngày, tính cả giấc ngày.',
      miles: ['9 tháng: ngồi vững không cần đỡ', '9 tháng: quay lại khi gọi tên, bập bẹ "mama", "baba"', '9 tháng: lạ người, thích trò ú oà'],
      danger: ['Hóc, ho sặc, tím tái: gọi 115', 'Nổi mẩn, sưng môi, khó thở sau ăn món mới', 'Ngã đập đầu rồi nôn, li bì'],
      buy: [['ghean', 'Ghế ăn dặm', 'can', 300, 2500], ['batthia', 'Bát, thìa, yếm, cốc tập uống', 'can', 150, 600], ['ta6', 'Tã, khăn ướt', 'can', 500, 1500, 3], ['nauandam', 'Nồi, máy xay, khay trữ đồ ăn dặm', 'nen', 300, 1800], ['chanantoan', 'Bịt ổ điện, chặn cửa, bọc góc bàn', 'can', 100, 500]]},
    {id: 'm9', name: '9 đến 12 tháng', when: '9–12 tháng', months: [9, 12], sum: 'Bò, vịn đứng, chập chững',
      care: ['Ăn 3 bữa và 1–2 bữa phụ, thức ăn thô dần, cho bé tự bốc', 'Chặn cầu thang, cố định tủ kệ vào tường', 'Không để bé một mình cạnh chậu, xô nước', 'Đọc sách tranh, gọi tên đồ vật mỗi ngày', 'Chưa xem màn hình'],
      sleep: 'Ngủ 12–16 giờ mỗi ngày, tính cả giấc ngày.',
      miles: ['1 tuổi: vịn đứng dậy, men theo bàn ghế', '1 tuổi: vẫy tay chào, gọi bố hoặc mẹ', '1 tuổi: bỏ đồ vào hộp, chơi vỗ tay'],
      danger: ['Hóc dị vật, bỏng, ngã cao: gọi 115', 'Sốt cao co giật', 'Mất kỹ năng đã biết làm'],
      buy: [['chancau', 'Thanh chặn cầu thang, chặn cửa', 'can', 400, 1500, 0, 'Nhà có cầu thang'], ['ta9', 'Tã, khăn ướt', 'can', 500, 1500, 3], ['quanao9', 'Quần áo, giày tập đi', 'can', 400, 1500], ['sachvai', 'Sách vải, đồ chơi xếp', 'nen', 150, 600], ['danhrang', 'Bàn chải, kem đánh răng cho bé', 'can', 50, 200]]},
    {id: 'm12', name: '1 đến 2 tuổi', when: '12–24 tháng', months: [12, 24], sum: 'Đi, nói từ đầu tiên, bắt chước',
      care: ['Ăn cùng gia đình, cắt nhỏ; tránh hạt cứng, nho nguyên quả, kẹo', 'Vẫn nên bú mẹ tới 2 tuổi; sữa tươi nguyên kem dùng được từ 1 tuổi', 'Vận động ít nhất 3 giờ rải trong ngày', 'Dưới 2 tuổi không xem màn hình', 'Khám răng lần đầu trước hoặc quanh 1 tuổi', 'Chọn nhà trẻ, tìm hiểu học phí nếu gửi sớm'],
      sleep: 'Ngủ 11–14 giờ mỗi ngày, tính cả giấc trưa.',
      miles: ['18 tháng: tự đi, nói từ 3 từ trở lên ngoài bố mẹ', '18 tháng: chỉ tay cho xem thứ bé thích', '18 tháng: làm theo lời nhờ đơn giản, tập cầm thìa'],
      danger: ['Hóc, uống nhầm thuốc hay hoá chất: gọi 115', '18 tháng chưa đi hoặc chưa chỉ tay: đưa đi khám phát triển', 'Mất kỹ năng đã biết làm'],
      buy: [['ghexe1', 'Ghế ô tô cỡ lớn hơn', 'can', 1500, 8000, 0, 'Nếu ghế sơ sinh đã chật'], ['ta12', 'Tã, khăn ướt', 'can', 500, 1500, 12], ['quanao12', 'Quần áo, giày dép cả năm', 'can', 1500, 5000], ['dochoi12', 'Đồ chơi vận động, xếp khối, sách', 'nen', 500, 2000], ['khoatu', 'Khoá tủ, khoá ngăn kéo', 'can', 100, 300]]},
    {id: 'm24', name: '2 đến 3 tuổi', when: '24–36 tháng', months: [24, 36], sum: 'Bỏ tã, nói câu ngắn, hay ăn vạ',
      care: ['Tập ngồi bô khi bé báo được, không ép', 'Ăn vạ: giữ bình tĩnh, giới hạn ngắn và nhất quán', 'Màn hình tối đa 1 giờ mỗi ngày, xem cùng bé', 'Chải răng ngày 2 lần, người lớn chải lại', 'Dạy tên bố mẹ, số điện thoại, vùng kín không ai được chạm'],
      sleep: 'Ngủ 11–14 giờ mỗi ngày, tính cả giấc trưa.',
      miles: ['2 tuổi: ghép 2 từ, chỉ hình trong sách', '2 tuổi: chạy, đá bóng, tự xúc bằng thìa', '3 tuổi: trò chuyện qua lại, hỏi "ai", "gì", "ở đâu"', '3 tuổi: chơi cùng bạn, vẽ được hình tròn'],
      danger: ['2 tuổi chưa ghép được 2 từ: đưa đi khám ngôn ngữ', 'Mất kỹ năng đã biết làm', 'Đuối nước, bỏng, ngã: luôn có người trông'],
      buy: [['bo', 'Bô, bệ thu bồn cầu, ghế kê chân', 'can', 100, 500], ['ta24', 'Tã đêm', 'can', 300, 800, 6], ['giuong', 'Giường nhỏ hoặc đệm riêng', 'nen', 1500, 6000], ['dimgu', 'Ba lô, đồ đi lớp', 'can', 500, 1500], ['quanao24', 'Quần áo, giày dép cả năm', 'can', 1500, 5000], ['xe3banh', 'Xe chòi chân, xe thăng bằng, mũ bảo hiểm', 'nen', 400, 2000]]},
    {id: 'm36', name: '3 đến 6 tuổi', when: 'Mẫu giáo', months: [36, 72], sum: 'Tự phục vụ, chơi cùng bạn',
      care: ['Tự mặc đồ, ăn, dọn đồ chơi', 'Vận động ít nhất 3 giờ mỗi ngày, 1 giờ vận động mạnh', 'Màn hình tối đa 1 giờ mỗi ngày', 'Khám mắt, răng mỗi 6–12 tháng', 'Dạy bơi, an toàn khi qua đường, đi thang máy', 'Trước 6 tuổi: làm quen giờ giấc, không cần học chữ trước'],
      sleep: 'Ngủ 10–13 giờ mỗi ngày, tính cả giấc trưa.',
      miles: ['4 tuổi: nói câu từ 4 từ, chơi đóng vai, vẽ người có 3 bộ phận', '5 tuổi: đếm tới 10, viết vài chữ trong tên', '5 tuổi: chơi theo luật, nhảy lò cò, cài khuy'],
      danger: ['Nói khó hiểu, không chơi với bạn: đưa đi khám', 'Nheo mắt, ngồi sát tivi: khám mắt', 'Hay đau bụng, sợ đi học: hỏi chuyện, gặp cô giáo'],
      buy: [['ghexe3', 'Ghế nâng ô tô', 'can', 700, 4000, 0, 'Tới khi 10 tuổi hoặc cao 1,35 m'], ['bangve', 'Bàn ghế nhỏ, màu vẽ, sách', 'nen', 500, 2500], ['xedap', 'Xe đạp, mũ bảo hiểm', 'nen', 1000, 3500], ['hocboi', 'Học bơi, đồ bơi', 'nen', 1500, 5000], ['quanao36', 'Quần áo, giày dép mỗi năm', 'can', 1500, 5000, 3, 'Tính 3 năm']]},
    {id: 'm72', name: '6 đến 10 tuổi', when: 'Tiểu học', months: [72, 120], sum: 'Vào lớp 1, nếp tự học',
      care: ['Góc học đủ sáng, ghế vừa tầm, nghỉ mắt sau mỗi 20–30 phút', 'Vận động ít nhất 1 giờ mỗi ngày', 'Thống nhất giờ dùng thiết bị, không để trong phòng ngủ', 'Nghe chuyện ở lớp mỗi ngày, để ý dấu hiệu bị bắt nạt', 'Giao việc nhà nhỏ, tập giữ tiền tiêu vặt'],
      sleep: 'Ngủ 9–12 giờ mỗi ngày.',
      danger: ['Học sa sút đột ngột, thu mình, mất ngủ', 'Nhìn mờ, đau đầu khi học', 'Tăng hoặc sụt cân nhanh'],
      buy: [['banhoc', 'Bàn học, ghế chỉnh cao thấp, đèn', 'can', 1500, 8000, 0, 'Tự đóng được ở xưởng'], ['dolop1', 'Cặp, đồng phục, sách vở đầu năm', 'can', 1500, 4000, 4, 'Tính 4 năm học'], ['kinhmat', 'Khám mắt, kính nếu cần', 'nen', 300, 2000], ['nangkhieu', 'Dụng cụ thể thao, năng khiếu', 'nen', 500, 5000]]},
    {id: 'm120', name: '10 đến 13 tuổi', when: 'Tiền dậy thì', months: [120, 156], sum: 'Dậy thì, bạn bè, mạng xã hội',
      care: ['Nói trước về thay đổi cơ thể, kinh nguyệt, vệ sinh', 'Hỏi bác sĩ về vắc xin HPV', 'Luật chung về điện thoại, mạng, người lạ trên mạng', 'Ăn đủ đạm, canxi; vận động 1 giờ mỗi ngày'],
      sleep: 'Ngủ 9–12 giờ mỗi ngày.',
      danger: ['Dậy thì rất sớm (trước 8 tuổi ở bé gái, 9 tuổi ở bé trai)', 'Nhịn ăn, tự làm đau, nói chuyện muốn chết: gặp bác sĩ ngay'],
      buy: [['dovesinh', 'Đồ vệ sinh, đồ lót tuổi dậy thì', 'can', 300, 1000], ['dienthoai', 'Điện thoại cơ bản, đồng hồ định vị', 'tuy', 700, 4000], ['maytinh', 'Máy tính học tập', 'nen', 7000, 18000]]},
    {id: 'm156', name: '13 đến 18 tuổi', when: 'Vị thành niên', months: [156, 216], sum: 'Tự lập, định hướng nghề',
      care: ['Tôn trọng riêng tư, giữ bữa ăn chung để còn chuyện trò', 'Nói thẳng về tình dục an toàn, rượu bia, thuốc lá điện tử', 'Tập quản lý tiền, thời gian, tự nấu ăn', 'Tìm hiểu nghề, trường; lập quỹ học từ sớm'],
      sleep: 'Ngủ 8–10 giờ mỗi ngày.',
      danger: ['Buồn kéo dài quá 2 tuần, bỏ sở thích, nói tới cái chết', 'Dùng chất kích thích, bỏ học'],
      buy: [['xedien', 'Xe đạp điện, mũ bảo hiểm', 'tuy', 9000, 20000], ['maytinh2', 'Máy tính, thiết bị học nghề', 'nen', 10000, 25000]]},
  ];
  // Mốc tiêm và khám: [mã, tên, bắt đầu (tháng tuổi), kết thúc, loại (tiem | dichvu | kham), ghi chú]
  // Mốc tiêm, khám của mẹ khi mang thai: [mã, tuần từ, tuần đến, tên, loại, ghi chú]; dùng chung cho Sổ nhắc mẹ bầu, Tiêm và khám, Lịch cá nhân
  const MOM = [
    ['mkham1', 6, 8, 'Khám thai lần đầu', 'kham', 'Xác nhận thai trong tử cung, nghe tim thai, tính ngày dự sinh'],
    ['mnt', 11, 13, 'Siêu âm độ mờ da gáy, Double test', 'kham', 'Sàng lọc dị tật sớm; NIPT làm được từ tuần 10'],
    ['mtriple', 15, 20, 'Triple test', 'kham', 'Chỉ làm khi bác sĩ chỉ định'],
    ['mhinhthai', 20, 22, 'Siêu âm hình thái', 'kham', 'Kiểm tra cấu trúc các cơ quan của bé'],
    ['muv1', 20, 24, 'Tiêm uốn ván mũi 1', 'tiem', 'Con so thường tiêm 2 mũi, cách nhau ít nhất 1 tháng'],
    ['mduong', 24, 28, 'Nghiệm pháp dung nạp đường', 'kham', 'Tầm soát tiểu đường thai kỳ, nhịn ăn trước khi làm'],
    ['muv2', 25, 35, 'Tiêm uốn ván mũi 2', 'tiem', 'Cách mũi 1 ít nhất 1 tháng, xong trước sinh 1 tháng; hỏi bác sĩ có cần không'],
    ['mhoga', 27, 36, 'Tiêm phòng ho gà', 'dichvu', 'Bảo vệ bé những tháng đầu sau sinh'],
    ['mdoppler', 30, 32, 'Siêu âm tăng trưởng, Doppler', 'kham', 'Xem cân nặng, nước ối, dây rốn'],
    ['mgbs', 35, 37, 'Xét nghiệm liên cầu khuẩn nhóm B', 'kham', 'Chuẩn bị cho ngày sinh'],
    ['mtuan', 36, 40, 'Khám hằng tuần, đo tim thai', 'kham', 'Theo dõi đến khi sinh'],
  ];
  const SHOTS = [
    ['vgb0', 'Viêm gan B sơ sinh', 0, 0, 'tiem', 'Trong 24 giờ đầu sau sinh'], ['bcg', 'Lao (BCG)', 0, 1, 'tiem', 'Trong 30 ngày đầu, càng sớm càng tốt'],
    ['slss', 'Sàng lọc sơ sinh: máu gót chân, tim, thính lực', 0, 0, 'kham', 'Hỏi viện trước khi về'], ['kham1', 'Khám lại sau sinh', .25, 1, 'kham', 'Cân nặng, vàng da, rốn, việc bú'],
    ['ht1', '5 trong 1 mũi 1, bại liệt uống lần 1', 2, 3, 'tiem', 'Bạch hầu, ho gà, uốn ván, viêm gan B, Hib'], ['rota1', 'Rota lần 1 (tiêu chảy, uống)', 2, 3, 'tiem', 'Uống được từ 6 tuần tuổi'], ['pc1', 'Phế cầu', 2, 4, 'dichvu', 'Tiêm mở rộng đang triển khai dần ở một số tỉnh, nơi khác tiêm dịch vụ'],
    ['ht2', '5 trong 1 mũi 2, bại liệt uống lần 2', 3, 4, 'tiem', 'Cách mũi 1 ít nhất 1 tháng'], ['rota2', 'Rota lần 2', 3, 5, 'tiem', 'Xong trước 6 tháng tuổi'], ['ht3', '5 trong 1 mũi 3, bại liệt uống lần 3', 4, 5, 'tiem', 'Cách mũi 2 ít nhất 1 tháng'],
    ['ipv1', 'Bại liệt tiêm (IPV) mũi 1', 5, 6, 'tiem', ''], ['kham6', 'Khám 6 tháng, tư vấn ăn dặm', 6, 7, 'kham', 'Hỏi thêm vitamin A, sắt'], ['cum', 'Cúm mùa', 6, 12, 'dichvu', '2 mũi năm đầu, sau đó mỗi năm 1 mũi'],
    ['soi1', 'Sởi mũi 1', 9, 10, 'tiem', ''], ['ipv2', 'Bại liệt tiêm (IPV) mũi 2', 9, 10, 'tiem', ''], ['kham9', 'Khám 9 tháng', 9, 10, 'kham', 'Phát triển vận động, thiếu máu'],
    ['jev1', 'Viêm não Nhật Bản mũi 1', 12, 13, 'tiem', ''], ['jev2', 'Viêm não Nhật Bản mũi 2', 12.5, 13, 'tiem', '1–2 tuần sau mũi 1'], ['thuydau', 'Thuỷ đậu, viêm gan A', 12, 18, 'dichvu', ''], ['kham12', 'Khám 1 tuổi, khám răng lần đầu', 12, 13, 'kham', ''],
    ['mr', 'Sởi, rubella', 18, 19, 'tiem', ''], ['dpt4', 'Bạch hầu, ho gà, uốn ván nhắc lại', 18, 19, 'tiem', ''], ['kham18', 'Khám 18 tháng, sàng lọc phát triển', 18, 20, 'kham', 'Hỏi sàng lọc tự kỷ'],
    ['jev3', 'Viêm não Nhật Bản mũi 3', 24, 25, 'tiem', '1 năm sau mũi 1'], ['kham24', 'Khám 2 tuổi', 24, 26, 'kham', 'Ngôn ngữ, chiều cao, răng'], ['kham36', 'Khám 3 tuổi, đo mắt', 36, 39, 'kham', ''], ['kham60', 'Khám 5 tuổi trước khi đi học', 60, 66, 'kham', 'Mắt, tai, răng, tiêm nhắc còn thiếu'],
    ['td7', 'Uốn ván, bạch hầu (Td) nhắc lại', 84, 96, 'tiem', '7 tuổi, thường tiêm ở trường'], ['hpv', 'HPV', 108, 144, 'dichvu', 'Hỏi bác sĩ từ 9 tuổi; tiêm miễn phí đang triển khai dần cho bé gái 11 tuổi'],
  ];
  const NEED = {can: 'Cần', nen: 'Nên có', tuy: 'Tuỳ chọn'}, KIND = {tiem: 'Tiêm chủng mở rộng', dichvu: 'Tiêm dịch vụ', kham: 'Khám'};

  // Bé đang ở đâu: {born, i: vị trí giai đoạn, text: '3 tháng 12 ngày' | 'Tuần 24', next: ngày sang giai đoạn sau}; chưa có ngày nào -> null
  function where(kid, due, today) {
    if (kid.birth && kid.birth <= today) {
      const n = months(kid.birth, today), days = num(today) - num(addMonths(kid.birth, n)), i = STAGES.findLastIndex(s => s.months && s.months[0] <= n), next = STAGES[i + 1];
      return {born: true, i, months: n, text: n < 24 ? (n ? n + ' tháng' : '') + (n && days ? ' ' : '') + (days || !n ? days + ' ngày' : '') : Math.floor(n / 12) + ' tuổi' + (n % 12 ? ' ' + n % 12 + ' tháng' : ''), next: next ? addMonths(kid.birth, next.months[0]) : ''};
    }
    const at = kid.birth || kid.due || due; if (!at) return null;
    const week = Math.max(0, Math.floor((280 - num(at) + num(today)) / 7)), i = week < 14 ? 0 : week < 28 ? 1 : 2;
    return {born: false, i, due: at, week, day: Math.max(0, 280 - num(at) + num(today)) % 7, left: num(at) - num(today), text: 'Tuần ' + week, next: i < 2 ? ymd(num(at) - 280 + STAGES[i + 1].weeks[0] * 7) : at};
  }
  // Mốc tiêm khám của 1 bé theo ngày thật; chưa sinh thì tính tạm theo ngày dự sinh
  function plan(kid, due) {
    const from = kid.birth || kid.due || due; if (!from) return [];
    const at = n => n % 1 ? ymd(num(addMonths(from, Math.floor(n))) + Math.round(n % 1 * 30)) : addMonths(from, n);
    const start = num(from) - 280, dm = d => d.slice(8) + '/' + d.slice(5, 7), mom = kid.birth ? [] : MOM.map(([key, a, b, name, kind, note]) => { const to = ymd(start + b * 7 + 6); return {key, name, kind, week: a, from: ymd(start + a * 7), to, age: 'Mẹ, khi mang thai', note: 'Tuần ' + a + '–' + b + ', làm đến ' + dm(to) + '. ' + note}; });   // sinh rồi thì thôi nhắc
    return [...mom, ...SHOTS.map(([key, name, a, b, kind, note]) => ({key, name, kind, note, month: a, from: at(a), to: at(b), age: a < 1 ? (a ? 'Tuần đầu' : 'Mới sinh') : a < 24 ? Math.floor(a) + ' tháng' : a / 12 + ' tuổi'}))];
  }
  // Dự toán: marks = dấu của bé {mã: {s: 'co' đã có | 'bo' không mua, p: giá thật}}, items = đồ tự thêm, need = các mức tính tiền
  function goods(stage, items = []) {
    return [...stage.buy.map(([key, name, need, lo, hi, n, note]) => ({key, name, need, lo: lo * (n || 1), hi: hi * (n || 1), each: n ? [lo, hi, n] : null, note: note || ''})), ...items.filter(x => x.stage === stage.id).map(x => ({key: x.id, name: x.name, need: x.need, lo: x.price, hi: x.price, each: null, note: x.note, own: true}))];
  }
  function budget(list, marks = {}, need = ['can', 'nen', 'tuy']) {
    const sum = {lo: 0, hi: 0, paid: 0, left: 0, got: 0, all: 0};
    for (const g of list) { const m = marks[g.key] || {}; if (m.s === 'bo') continue; if (m.s === 'co') { sum.paid += m.p || 0; sum.got++; sum.all++; } else if (need.includes(g.need)) { sum.lo += g.lo; sum.hi += g.hi; sum.left++; sum.all++; } }
    return sum;
  }
  const money = k => k >= 1000 ? (k / 1000).toLocaleString('vi-VN', {maximumFractionDigits: 1}) + ' triệu' : k.toLocaleString('vi-VN') + ' nghìn';
  const range = (lo, hi) => lo === hi ? money(lo) : lo >= 1000 === hi >= 1000 ? money(lo).replace(/ .*/, '') + '–' + money(hi) : money(lo) + ' – ' + money(hi);

  // Ruột SVG vòng tiến độ (viewBox 0 0 200 200): cuts = các điểm chia từ 0 tới hết, done = đã tới đâu
  function ring(cuts, done, big, small) {
    const total = cuts.at(-1), arc = (from, to, color) => to > from ? '<circle cx="100" cy="100" r="82" fill="none" stroke="' + color + '" stroke-width="16" pathLength="' + total + '" stroke-dasharray="' + (to - from) + ' ' + total + '" stroke-dashoffset="' + -from + '" transform="rotate(-90 100 100)"/>' : '';
    return cuts.slice(1).map((end, i) => { const a = cuts[i], b = end - total / 140; return arc(a, b, 'var(--soft)') + arc(a, Math.min(b, done), 'var(--accent)'); }).join('') +
      '<text x="100" y="108" text-anchor="middle" font-size="58" font-weight="700" fill="var(--accent)">' + big + '</text><text x="100" y="134" text-anchor="middle" font-size="17" fill="var(--mute)">' + small + '</text>';
  }

  const api = {ring, STAGES, SHOTS, MOM, NEED, KIND, addMonths, months, where, plan, goods, budget, money, range, num, ymd};
  if (typeof module === 'object' && module.exports) module.exports = api; else window.GDHomeNuoiCon = api;
})();
