---
name: gdhome-tao-khoi-tu
description: Tạo / nâng cấp công cụ "công năng tủ" của GD HOME (tủ bếp tu-bep.js, tủ quần áo tu-ao.js, sau này tủ giày, tủ tivi, tủ sách…) – bộ module kéo thả, mặt bằng + mặt đứng + mặt cắt cùng tỉ lệ, dim thật, link gửi khách, copy AutoCAD. Dùng khi anh Đức muốn thêm loại tủ, thêm module, sửa quy chuẩn kích thước, sửa cách xếp góc / fit, hoặc làm danh mục chốt tủ mới trong Tool nhỏ.
---

# Tạo khối tủ – quy chuẩn GD HOME

Trả lời anh Đức bằng tiếng Việt, ngắn gọn. Mỗi lần sửa phải chạy đủ quy trình trong CLAUDE.md:
`node --test`, Playwright `node docs/gd8-playwright.cjs tu-bep` (hoặc ca của tủ mới) + `tool-nho`, rồi commit, `git pull --rebase`, push.
**Cấu kiện + luật sản xuất (bắt buộc đọc khi thêm loại tủ):** `../.claude/skills/gdhome-web-ho-so/cau-kien.md` (thư mục WEB - TIEN DO) – 3 lớp cấu kiện / phương pháp sản xuất / mẫu tủ, tủ mới dùng lại cấu kiện và luật, `audit(st)` phải trả [].


## 1. Kiến trúc chung (mẫu là `tu-bep.js`)
- **Lõi dùng chung `tu-core.js` (`GDCabinet`)**, nạp trước mọi file tủ (thêm vào `STATIC_FILES` + thẻ script trang). Gồm: hàm vẽ `n / clamp / esc / dim / chainH / chainV / uniq`, `cadScript` (Copy AutoCAD), `zoomPan`, `evenW` (chia đều), `toggle` (Ctrl chọn), và `ui(rootEl, o)` dựng khung + thao tác chung: thanh công cụ phải (Mẫu gợi ý / In / Copy AutoCAD / link khách), gợi ý chung, ô sửa, hình + cảnh báo + FIT, bảng công năng, menu chuột phải (`openMenu(html, x, y)`), Esc / Delete, lưu nháp + link (`initial / save`), `show({warn, info, svg, fit})`, `multi(...)` ô sửa khi chọn nhiều.
  - **Tủ chia khoang** (khoang đứng cạnh nhau, công năng xếp chồng, phần trên tự chia đợt): bộ dựng `GDWardrobe.make(cfg)` trong `tu-ao.js`. Tủ áo = cấu hình `AO`, tủ giày = `tu-giay.js` (`GIAY`, trang khách `/tu-giay`, `#sh-root`). cfg: `key, path, name, short, lua (có cánh lùa), low (cho tủ thấp), H, DEP, rest {step, s}, WS, ITEMS (open: ô hở chừa cánh, f: hang/drawer/shelf/shoes/bench/open…, min + why), PRESETS (it: 'mã', 'mã:cao', 'mã*số'), sample, need, warn(st), hint`. Tủ tivi / tủ sách nhiều khả năng chỉ cần thêm cấu hình.
  - Tủ áo: công năng treo trên cùng khoang tự kéo sát nóc (thanh treo cách nóc 60, đủ cao thành treo dài, không chừa hộc trống); tuỳ chọn khoang "lộ 1 / 2 ngăn kéo" (`c.lo`, mã link `w~lo:`) – mặt ngăn kéo dưới cùng không cánh che.
  - Tủ giày: sâu 350, đợt tự chia 180, cánh ≤ 450, ô hở (hộc dép, kệ hở, ghế ngồi) – mặt ngồi 420–480, tủ thấp mặt 900–1100.
  - File tủ chỉ khai báo model + vẽ + phần riêng của thanh công cụ (`bar`, `hint`) rồi gọi `C.ui`. Sửa thao tác chung thì sửa ở lõi để mọi loại tủ giống nhau.
- **1 file JS thuần**, IIFE, xuất `window.GDxxx` và `module.exports` để test bằng Node. CSS riêng `tu-xxx.css`, tiền tố class riêng (`kb-` tủ bếp, `wd-` tủ áo).
- **Trạng thái nằm gọn trong link** `#p=` (base64url của JSON rút gọn). Không lưu server. localStorage chỉ là nháp.
  - Mọi dữ liệu từ link/bộ nhớ đi qua `normalize()`: chỉ nhận loại đã biết, kẹp số đo trong khoảng hợp lý (`clamp`). Link ai cũng sửa được, nên coi là dữ liệu không tin cậy.
  - Kiểm tra key bằng `Object.hasOwn`, không dùng `obj[x]` trần với chuỗi lạ.
- **Danh mục module `TYPES`**: `{g: nhóm, name, s: chữ ngắn trên hình, w: rộng chuẩn, ws: các rộng hay dùng, f: kiểu mặt cánh, …cờ}`.
  - Thêm module mới chỉ cần thêm 1 dòng TYPES, vẽ mặt cánh trong `front()` nếu là kiểu mới.
- **Chuỗi tự dọn `tidy()`**: chạy sau mỗi thao tác. Phải idempotent: dọn lần 2 không đổi gì; test ngẫu nhiên kiểm tra điều này.
- **Vẽ**: 1 SVG đơn vị mm, cùng tỉ lệ.
  - Mặt bằng ở dưới, mặt đứng gióng thẳng phía trên (đường gióng nét đứt).
  - Ngang hàng mặt bằng chính: trái là mặt bằng cắt tủ dưới (cắt +500), phải là mặt bằng cắt tủ trên — cắt ngang, KHÔNG phải mặt cắt đứng (hồi 18, hậu 8, cánh 18, cung mở cánh, hộc ngăn kéo nét đứt).
  - Mặt đứng các tường gặp nhau ở góc trải ra 1 dải nhưng kẹp sát tường cắt dày 140 (mọi tường dày 140, hằng TW); mặt cắt tủ tường bên ở góc vẽ rỗng (tủ thông với tủ góc), không tô đặc (khỏi hiểu nhầm 1 hệ tủ liền). Cuối dải là MẶT CẮT 1-1 kiểu HSKT: tủ dưới + đá + ốp + tủ trên suốt sàn – trần, dim chi tiết ván 18 bên trái, cao độ bên phải.
  - Nháy đúp hình: phóng to x3 quanh điểm bấm, nháy đúp lần nữa về toàn bộ.
  - Mỗi lớp là `<g data-layer=plan|elev data-wall=i>`. Module là `<g class="kb-m" data-m data-wall data-row data-i>`, có `<title>` để chọn, kéo và test.
- **Dim thật**: hàm `dim(x1,y1,x2,y2,'h'|'v',at)` vẽ `<g class="kb-dg" data-d="…">`. Nút **Copy AutoCAD** (`cadScript(svg)`, dùng chung được) đọc toạ độ thật qua `getScreenCTM` và sinh AutoLISP:
  - entmake LINE / LWPOLYLINE / CIRCLE / TEXT, font Arial, chữ Việt mã `\U+XXXX`;
  - `DIMLINEAR` thật với DIMSCALE 25, tick;
  - lớp theo bộ layer GD HOME: `-GD-DO NOI THAT` (đồ), `-GD-MANH` (nét mảnh), `-GD-KHUAT` (kí hiệu cánh / nét đứt), `-GD-TEXT`, `-GD-CAT DNT` (nét cắt), `-GD-DIM` (dim style `GD-20` nếu bản vẽ có), `-GD-TUONG`, `-GD-THIET BI`; layer đã có thì giữ màu / nét của bản vẽ;
  - gói `UNDO BE/E`, đặt bên phải bản vẽ đang có;
  - mỗi dòng 1 biểu thức, dòng dài phải ngắt (< 600 ký tự).
  - Người dùng bấm vào ô Command rồi Ctrl+V. Phần tử nào không muốn sang CAD thì thêm class vào danh sách bỏ qua trong `cadScript`.
- **Giao diện**:
  - 3 cột: danh sách module (kéo thả, tô màu theo nhóm) | hình | bảng công năng.
  - Vừa 1 màn hình từ 1100 px (`fitScreen`, các cột tự cuộn).
  - Cảnh báo là hộp nổi `<details>` thu gọn ở góc hình.
  - Nút **FIT** hiện khi hàng dài quá.
- **Thao tác anh Đức cần có**:
  - kéo thả từ danh sách vào hình và kéo đổi chỗ trên hình; tủ trên / dưới gắn nhau đi cùng;
  - chuột phải: đổi loại, rồi chọn rộng;
  - Ctrl + bấm chọn nhiều khối, rồi Gộp hoặc Xoá;
  - phím Delete;
  - FIT co các ngăn chèn giữa (≥ 200, làm tròn 5) và giữ khối chính (`MAIN`);
  - nút Chi tiết bật/tắt; In/PDF; copy link gửi khách. Khách bấm "Chốt & gửi lại" là copy bảng công năng + link.
- **Nhúng vào Tool nhỏ**:
  - thêm nút `data-cat` trong `tool-nho.html`;
  - thêm `<section id="tn-xxx">`, nạp css/js;
  - nhánh hiển thị trong `tool-nho-app.js`;
  - trang khách `/tu-xxx` (html riêng, route trong `server.js`) và tên file trong `STATIC_FILES`.

## 2. Quy chuẩn kích thước tủ bếp (mm)
- **Cao độ**:
  - chân 100, đá 40, mặt bếp 850; có máy rửa bát âm thì 860 (tháo nắp) hoặc 890 (giữ nắp);
  - hở giữa bếp dưới và tủ trên luôn 600;
  - trương 40 từ đỉnh tủ trên / tủ cao lên trần; trần mặc định 2700.
- **Sâu**: tủ dưới 600 (thùng 564 + cánh 18 + đá đua 18), tủ trên 350 (thùng 332 + cánh 18).
- **Cấu tạo**:
  - ván MDF chống ẩm 18; hậu 8 lùi 12 để đi ống;
  - đố trên 18×100 trước và sau; chân nhựa tăng chỉnh 100, len chân lùi 50;
  - tủ trên có thanh treo + ke treo chỉnh, đèn LED hắt dưới tủ.
- **Tủ trên 2 hàng cánh**: hàng dưới ≥ 650 (vừa giá bát), hàng kho trên 400–600, giữa là đợt cố định.
- **Cánh**:
  - ≤ 450 thì 1 cánh; rộng hơn chia đều, mỗi cánh ≤ 500, không cánh nào < 200;
  - cánh mở dùng núm; ngăn kéo dùng tay nắm ngang;
  - tuỳ chọn khe móc (rãnh 20 ở mép, bỏ núm / tay nắm), phủ hồi (sát, không khe) / lọt hồi (lùi 18), phẳng / huỳnh pano;
  - khe móc: tủ trên KHÔNG co cánh (mép dưới vát làm tay nắm, vẽ nét vát); giá bát nâng 2 tầng có khe 20 giữa 2 tầng; kí hiệu nâng 2 tầng = Λ tầng dưới + Λ lớn từ đáy tầng dưới lên giữa mép trên tầng trên.
  - 1 cặp cánh không có hồi giữa;
  - khe móc + lọt hồi thì cảnh báo.
- **Ngăn kéo ≤ 300**: cảnh báo (nên ≥ 400 hoặc đổi giá kéo).
- **Tủ lạnh**: 2 hồi 18 + khe 45 mỗi bên; hộc cao hơn tủ lạnh 60, đợt 18, tủ kho trên 2 cánh. Dán được kích thước kiểu "912 x 654 x 1780 mm" / "Cao … cm".
- **Thiết bị**: giá bát 800 cố định, cùng trục tủ chậu; hút mùi 700/900 (800 ít mã), cùng trục bếp. Lò âm chỉ 600: thùng rộng hơn thì nẹp bù 2 bên.
- **Góc**:
  - tủ góc liên hoàn ≥ 1050: 600 khuất + nẹp 20 (khe móc) / 40 (núm, tay nắm);
  - tủ trên góc ≥ 700: 350 khuất + nẹp 20 / 40 + cánh;
  - dãy có đầu bị che trừ 600 (dưới) / 350 (trên);
  - 1 cánh sát góc: bản lề phía góc;
  - đồ cao, MRB, lò sát góc thì cảnh báo;
  - tủ góc luôn bắt vào góc (`placeCorner`): thả / đổi loại sang tủ góc ở tường chưa giữ góc thì chuyển quyền giữ góc sang tường đó; tủ góc nằm chỗ khác (giữa dãy, chữ I, song song, đảo) tự đổi về tủ thường;
  - mặt bằng cắt: thùng tủ góc băng hết vào góc (trên + dưới), phần khuất che bằng ván mặt 18 thẳng hàng cánh + nẹp, không tô khối;
  - chọn tường giữ góc `st.own = {a: 0|1, b: 0|2}` (góc trái T1/T2, góc phải U T1/T3; mã link `g`). Tường giữ góc có tủ góc (`cs` đầu / `cE` cuối dãy); tường kia bị che (`vS` đầu = ô trống khoá `p:1` rộng D[r] ở index 0, `ce` cuối = trừ limit). Tường không giữ góc tự đổi tủ góc về loại thường.
- **Dạng bếp**: I, L (tường 2 bên trái), U (tường 3 bên phải), song song (dãy đối diện), + bàn đảo (đá đua 300 phía ghế). Lối đi mặc định 1200; dưới 900 thì cảnh báo.
- **Quan hệ công năng (cảnh báo)**:
  - chậu – bếp ≥ 600 mặt sơ chế;
  - MRB sát chậu;
  - bếp không sát tủ cao;
  - hút mùi thẳng bếp.

## 3. Cách anh Đức làm việc
- Màn 21:9 (2502×901) và 16:9. Trang dạng tool **không muốn cuộn**; phải ổn ở 1280 / 1440 / 1920 / 2560.
- Khối chính anh tự chọn kích thước; ngăn chèn giữa tự fit. Hạn chế bắt chỉnh tay.
- Hình phải "đúng bản vẽ":
  - nét chia khoang trên mặt bằng là nét mờ (mặt bằng nhìn mặt đá);
  - kí hiệu cánh nét đứt mảnh, bắt đúng góc mặt cánh; núm / tay nắm đặt giữa khung pano (đố đứng × đố ngang); bản lề nét mảnh;
  - hình người mờ để thấy tỉ lệ.
- Tự review mọi trường hợp: viết test thao tác ngẫu nhiên (300 lượt × 12 thao tác, nhiều seed), kiểm tra bất biến:
  - rộng hữu hạn > 0;
  - góc luôn đúng;
  - tidy idempotent;
  - link giải ra đúng;
  - số đo làm tròn mm (link chỉ giữ số nguyên).

## 4. Quy trình làm khối tủ mới
1. Đọc `tu-core.js` + `tu-ao.js` (mẫu gọn nhất) để nắm mẫu, giữ cùng cấu trúc: TYPES → normalize / encode / decode → tidy → warnings / summary → vẽ → mount.
2. Ghi quy chuẩn kích thước thành hằng số có chú thích nguồn (lời anh Đức).
3. Viết test Node (`tests/tu-xxx.test.js`): link, lọc dữ liệu lạ, cảnh báo, fit, thao tác ngẫu nhiên.
4. Thêm ca Playwright `cases['tu-xxx']` trong `docs/gd8-playwright.cjs`: mở trong Tool nhỏ, kéo thả, chuột phải, link khách, không tràn ngang ở 5 bề rộng.
5. Render ảnh SVG độ phân giải cao (Playwright + Edge) để tự xem bản vẽ trước khi báo anh.
- **Thao tác chung tủ bếp + tủ áo** (luôn giữ giống nhau): Ctrl + bấm chọn nhiều → Chia đều / Xoá (bếp thêm Gộp); bấm đúp phóng to, giữ chuột giữa pan (tất cả nằm ở `tu-core.js`); chuột phải đổi nhanh; kéo đổi chỗ; Delete.
- **3D kiểu SketchUp** (07/12/2026, lõi `tu-3d.js`): chuột trái / giữa xoay, Shift + giữa hoặc chuột phải kéo, lăn phóng to vào con trỏ; Space chọn · M di chuyển · P đẩy / kéo · T thước (hít góc / giữa cạnh) · Shift+Z xem hết; bấm – rê – bấm hoặc kéo thả, gõ số mm + Enter là đúng số, Esc huỷ. Đẩy / kéo: bấm gần mép trái / phải mặt trước (1/5 rộng) = rộng, mép dưới / trên (1/6 cao) = cao, giữa mặt = sâu; bỏ qua núm / tay nắm, trúng cạnh cánh trong khe vẫn tính mặt trước. Loại tủ mới chỉ cần khai 3 hàm cho `C.ui`: `axis3(m)` → `{h: frame.a, v: dời đứng được}` | null (đứng yên), `move3(m, 'h'|'v', mm)`, `size3(m, ai, sg, mm)` (ai trục thế giới 0 x · 1 cao · 2 z, sg chiều); trả chuỗi = lời nhắn khi không làm được (vd tủ bếp: cao / sâu theo quy chuẩn chung). Tủ bếp: di chuyển = đổi chỗ như kéo 2D (`relocate`), rộng qua `setW`; **cao / sâu riêng từng tủ trên / tủ cao** (anh Đức chốt 07/12/2026): item `h` (tủ trên: cao thùng tính từ đỉnh, đáy nâng / hạ; tủ cao: cao từ chân, trương hạ theo) và `d` (sâu tới mặt cánh), 0 = quy chuẩn, mọi chỗ lấy qua `ySpan(V, s, r)` / `fvOf(st, s)`; tủ dưới theo mặt đá chung, tủ góc / bo góc / tủ lạnh giữ chuẩn (`OWN`). Ô Cao / Sâu + ↺ Chuẩn ở bảng sửa. Tủ module: rộng / cao / sâu / cao treo `e`.
- **Đảo**: `st.ix` lối đi đầu trái (null = giữa, mã link `x`), dim lối đi trước + 2 đầu đảo trên mặt bằng; mặt cắt 1-1 đặt sau mặt đứng đảo.
