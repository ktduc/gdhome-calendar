# Bật bot Telegram nhắn việc mỗi sáng

1. Trong Telegram, tìm **@BotFather** (có dấu tick xanh), gửi `/newbot`, đặt tên hiển thị, rồi đặt tên bot kết thúc bằng `bot`. BotFather trả về một **token**.
2. Trên Render, service `gdhome-calendar` → **Environment** → thêm `TELEGRAM_BOT_TOKEN` = token đó → **Save**. Không gửi token cho ai, không đưa vào code.
3. Mở Lịch cá nhân, cột phải, mục **Nhắn Telegram mỗi sáng → Liên kết Telegram → Mở Telegram**, bấm **Start**. Bot nhắn ngay danh sách hôm nay.

- Giờ nhắn mặc định 07:00, đổi ở cùng chỗ. Máy chủ bận hoặc ngủ đúng giờ đó thì gửi bù trong 3 tiếng.
- Nội dung: việc riêng, giỗ, sinh nhật, lịch khám, việc công ty chưa xong có trong ngày, Việc cần làm; kèm ghi chú.
- Nhắn bất kỳ chữ gì cho bot để xem việc hôm nay; có chữ "mai" thì xem ngày mai. Người khác nhắn cho bot thì không nhận được gì.
