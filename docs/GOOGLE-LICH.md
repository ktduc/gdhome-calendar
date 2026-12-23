# Bật đồng bộ Google Lịch cho Lịch cá nhân

Làm một lần, bằng tài khoản Google đã tạo phần đăng nhập Gmail của web.

## 1. Trên Google Cloud (https://console.cloud.google.com)
1. Chọn đúng dự án đang dùng cho đăng nhập web (dự án có OAuth client trùng `GOOGLE_CLIENT_ID` trên Render).
2. **APIs & Services → Library**, tìm **Google Calendar API**, bấm **Enable**.
3. **APIs & Services → Credentials**, mở OAuth client đang dùng:
   - **Authorized redirect URIs → Add URI**: `https://gdhome-calendar.onrender.com/api/google-calendar/callback`
   - **Client secrets**: chép secret. Google không hiện lại secret cũ, nên nếu chưa lưu thì bấm **Add secret** để tạo cái mới.
   - Bấm **Save**.
4. **OAuth consent screen → Audience**: trạng thái cần là **In production**. Để ở **Testing** thì cứ 7 ngày phải liên kết lại.

## 2. Trên Render
Service `gdhome-calendar` → **Environment** → thêm `GOOGLE_CLIENT_SECRET` = secret vừa chép → **Save**. Render tự khởi động lại.
Địa chỉ quay về lấy theo `RENDER_EXTERNAL_URL` Render đặt sẵn; dùng tên miền riêng thì đặt thêm `GOOGLE_CALENDAR_REDIRECT_URI`.

## 3. Trên web
Mở Lịch cá nhân, cột phải, mục **Google Lịch → Liên kết Google Lịch**. Chọn đúng Gmail đang đăng nhập web và **tick ô quyền lịch**. Google có thể báo ứng dụng chưa xác minh: bấm **Advanced → Go to…** để tiếp tục.

## Cách đồng bộ
- Chỉ lịch chính của Gmail đó và chỉ việc riêng. Lịch công việc, ngày giỗ, sinh nhật, lịch khám không gửi sang Google.
- Lấy việc từ 30 ngày trước trở đi. Sửa trên web thì khoảng 3 giây sau gửi sang; sửa bên Google thì web lấy về khi mở trang, khi quay lại trang và mỗi 5 phút.
- Hai bên cùng sửa một chỗ của một việc: lấy bản trên web. Xoá ở một bên thì bên kia xoá theo.
- Việc lặp theo năm âm được ghi sẵn ngày dương 10 năm. Lịch lặp kiểu web không có (ví dụ thứ 2 và thứ 4) thành từng việc lẻ trong 180 ngày tới.
- Màu không đồng bộ.
