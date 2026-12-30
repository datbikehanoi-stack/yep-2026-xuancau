# XUÂN CẦU | YEAR END PARTY 2026 — Landing Page

Mã nguồn HTML, CSS, JavaScript của trang chào mừng YEP 2026, giữ nguyên giao diện và chức năng của bản đang triển khai.

## Mở bằng Visual Studio Code

1. Giải nén ZIP.
2. Mở VS Code, chọn File → Open Folder, chọn thư mục Xuan-Cau-YEP-2026-Landing.
3. Mở index.html. Có thể xem trực tiếp bằng trình duyệt hoặc dùng extension Live Server (khuyến nghị).
4. Nếu dùng Live Server, nhấp chuột phải index.html → Open with Live Server.

Không cần npm install hay bước build. Nếu đã có Python 3, có thể chạy `python -m http.server 5500` tại thư mục dự án, rồi mở http://localhost:5500.

## Cấu trúc

- index.html: nội dung landing, logo chữ XC, chương trình, hai lối vào và popup check-in.
- style.css: toàn bộ giao diện, màu sắc, bố cục responsive, hiệu ứng ánh sáng và nền.
- app.js: check-in, kiểm tra trùng, lưu localStorage, danh sách, xuất CSV, toàn màn hình, hiệu ứng hạt sáng.
- assets/gala.png: ảnh nền gala ngoài trời với ly rượu vang.
- README.md: hướng dẫn sử dụng.

## Chỉnh sửa nhanh

- Đổi tiêu đề, slogan, giờ tổ chức: sửa index.html.
- Đổi logo: thay nội dung của phần tử .brand hoặc .mark trong index.html bằng ảnh logo chính thức và điều chỉnh style.css.
- Đổi ảnh nền: thay assets/gala.png, hoặc sửa đường dẫn ảnh trong style.css (lớp .backdrop).
- Đổi màu sắc, kích thước chữ, bố cục và hiệu ứng: sửa style.css.
- Đổi đường dẫn Lucky Draw: sửa thuộc tính href của thẻ a có id="lucky" trong index.html. Hiện đang trỏ tới trang Lucky Draw Xuân Cầu đã tạo riêng.
- Chỉnh xử lý dữ liệu check-in: sửa app.js.

## Dữ liệu và vận hành

Landing là trang tĩnh; check-in lưu vào localStorage theo từng trình duyệt, thiết bị và địa chỉ web. Không tự đồng bộ danh sách giữa nhiều thiết bị hoặc sang Lucky Draw. Có nút xem danh sách, tải CSV và xóa dữ liệu demo. Khuyến nghị dùng một máy lễ tân nếu chạy thử quy trình này. Muốn triển khai nhiều máy cần thêm cơ sở dữ liệu/API, quyền truy cập phù hợp và tích hợp Lucky Draw.

Giao diện và check-in không cần internet khi chạy từ máy nội bộ qua localhost. Nút Lucky Draw sử dụng URL bên ngoài nên cần mạng và quyền truy cập trang đó. Bộ ZIP này chỉ gồm mã nguồn landing, không gồm mã nguồn Lucky Draw riêng. Không có thông tin đăng nhập hoặc token trong gói.

Ảnh vang là ảnh nền tĩnh kết hợp chuyển động CSS và các hạt ánh sáng; không phải video.
