# Lucky Draw – Xuân Cầu YEP 2026

Mã nguồn phiên bản 3, xuất từ website đang hoạt động ngày 30/12/2026.
Ứng dụng thuần HTML, CSS và JavaScript, không cần npm hoặc backend.

## Chạy trong VS Code

1. Giải nén ZIP và mở thư mục Lucky-Draw-Xuan-Cau-2026 bằng File > Open Folder.
2. Cách thuận tiện: dùng extension Live Server, bấm chuột phải index.html > Open with Live Server.
3. Hoặc mở Terminal tại thư mục dự án và chạy:

```powershell
python -m http.server 8000
```

Sau đó mở http://localhost:8000 trên Chrome hoặc Edge. Nếu Windows dùng Python Launcher, chạy `py -m http.server 8000`.

## Cấu trúc

- index.html: bố cục, các nút, bảng giải thưởng, danh sách, popup.
- style.css: giao diện, màu sắc, responsive, avatar cards, hiệu ứng nhấp nháy, pháo giấy.
- app.js: logic chọn ngẫu nhiên, danh sách CBNV, vẽ avatar chibi bằng Canvas, đếm giờ, kết quả, lưu cục bộ, xuất CSV.

## Chỉnh sửa

- Thời gian bốc thăm: hằng DRAW_DURATION_MS trong app.js (hiện 60000 ms).
- Tốc độ giảm dần: hàm drawInterval(elapsed).
- Thời gian nhấp nháy người trúng: setTimeout trong hàm finish của draw (hiện 3000 ms). Nếu đổi thời lượng, đồng thời chỉnh animation winnerPulse trong style.css cho tương ứng.
- Giải thưởng: mảng tiers ở đầu app.js. Hiện 3 giải Ba x 500.000đ, 2 giải Nhì x 1.000.000đ, 1 giải Nhất x 2.000.000đ. Nếu thay tổng số giải, cập nhật các nhãn /6 và 6/6 trong render.
- Danh sách: nút Danh sách, mỗi dòng Họ tên | Bộ phận. Mẫu 60 người do hàm demo tạo.
- Phối màu: biến CSS trong :root.

## Vận hành

Mỗi lượt chạy 60 giây rồi nhấp nháy riêng thẻ người trúng trong 3 giây trước khi popup chúc mừng xuất hiện. Người đã trúng không được chọn lại. Phím Space có thể kích hoạt bốc thăm khi không mở hộp thoại hoặc đang tập trung vào nút nhập liệu.

Danh sách và lịch sử lưu trong localStorage của riêng trình duyệt và địa chỉ web. Bản chạy tại localhost không tự đồng bộ dữ liệu từ website đang hoạt động. Nên nhập danh sách khách thực tế, kiểm tra cơ cấu giải thưởng và xuất CSV sau khi bốc thăm hoàn tất.

Mã nguồn độc lập này không chứa thông tin tài khoản, thông tin xác thực hay cấu hình hosting riêng.
