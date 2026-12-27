# STEEL RAIDERS

[Chơi trực tuyến](https://steel-raiders-production.up.railway.app)

Dự án này tách giao diện WebGL, tài nguyên, mã mô phỏng và máy chủ WebSocket. Trình duyệt tải các tệp riêng từ cùng một tên miền. Phiên bản HTML ngoại tuyến cũ vẫn độc lập.

## Bộ skin xe tăng

![Sáu mẫu skin trên xe Iron Fang](docs/tank-skins.png)

Mở tệp `public/skins.html` bằng trình duyệt hỗ trợ WebGL để xem mẫu 3D trực tiếp. Dùng hai mũi tên ở tên xe để đổi giữa năm dòng xe. Kéo để xoay, bấm vào xe để phóng to, nhấn **Esc** để đóng. Trang xem mẫu dùng chính mô hình trong game và có thể mở ngoại tuyến.

Trong game, nhấn **G**, chọn một ô ở hàng **Skins** rồi chọn **Deploy with loadout** để trang bị. **View all** mở bảng so sánh trong thẻ mới. Sáu màu sơn cũ vẫn ở hàng **Paint**. Skin chỉ thay đổi ngoại hình, không ảnh hưởng đến va chạm, giáp hay sát thương.

## Chơi

Game mở ở Free For All. Dùng **G** để vào gara, **M** để chọn chế độ đơn và **P** hoặc **Online** để đấu 1v1.

- **Find opponent** ghép hai người đang chờ. Hàng đợi hết hạn sau 3 phút. Không có bot trong hàng đợi.
- **Create room** tạo mã 6 ký tự. Gửi mã hoặc chọn **Copy invite link**. Mở liên kết sẽ điền sẵn mã, người nhận chọn **Join room**. Phòng chờ tối đa 10 phút và mã chỉ dùng một lần.
- Hai người dùng Iron Fang tiêu chuẩn, có pháo chính và turbo. Màu sơn lấy từ gara. Nâng cấp, thiết bị và vũ khí đặc biệt chỉ dùng trong phần chơi đơn.
- Mỗi trận kéo dài tối đa 3 phút. Phá hủy đối thủ để thắng hoặc giữ nhiều giáp hơn khi hết giờ. Bằng giáp thì hòa. Menu trong trận trực tuyến không dừng thời gian. Thoát hoặc mất kết nối đồng nghĩa với bỏ trận.

## Tài khoản và bản lưu

Chọn **Sign in** ở góc trên bên phải rồi chọn **Register**. Tên đăng nhập dài 3–24 ký tự, gồm chữ cái tiếng Anh, số hoặc dấu gạch dưới. Mật khẩu dài 8–128 ký tự. Nếu chọn **Copy guest progress**, game sao chép tiến độ khách của trình duyệt này vào tài khoản mới. Bỏ chọn để bắt đầu từ đầu.

Sau khi đăng nhập, game tự lưu xe, màu sơn, thiết bị, nâng cấp, scrap, số trận thắng chơi đơn, hợp đồng hằng ngày và cài đặt. Chấm xanh cạnh tên người chơi báo đã lưu. Chọn tên để xem trạng thái hoặc đăng xuất. Phiên đăng nhập có thời hạn 30 ngày. Hiện chưa có khôi phục mật khẩu bằng email.

**1v1 record** hiển thị số trận thắng, hòa và thua trực tuyến. Máy chủ tự ghi kết quả cho từng tài khoản đã đăng nhập khi kết nối vào trận, kể cả khi đối thủ là khách. Hai cửa sổ dùng chung một tài khoản đấu với nhau sẽ không làm thay đổi thống kê. Kết quả 1v1 được lưu riêng với tiến độ chơi đơn.

Tiến độ khách vẫn nằm trong trình duyệt. Đăng nhập hoặc đăng xuất sẽ bắt đầu lại lượt chơi hiện tại. Các trận đang diễn ra không được lưu để chơi tiếp. Nếu hai thiết bị cùng sửa một bản lưu, máy chủ từ chối bản cũ. **Reload server save** tải bản mới nhất và bỏ thay đổi chưa đồng bộ trên thiết bị đó.

## Chạy dự án

Dùng Node.js 22.13 trở lên hoặc 24 LTS. Trong thư mục chứa package.json, chạy lần lượt `npm ci`, `npm test` và `npm start`. Máy chủ nghe cổng PORT, mặc định 3180. Mở [địa chỉ cục bộ](http://localhost:3180). Khởi động lại tiến trình sau khi sửa tài nguyên vì máy chủ nạp chúng vào bộ nhớ khi khởi động.

## Thành phần

- public/index.html, style.css, online.css và account.css định nghĩa giao diện.
- public/game/ chứa game 3D, AI, HUD và trình kết nối online.js. public/assets/ chứa Three.js, phông chữ và giấy phép.
- public/game/duel-sim.js chứa quy tắc mô phỏng và dữ liệu đấu trường dùng chung. Máy chủ tính vị trí, va chạm, sát thương, đạn và kết quả theo 60 bước mỗi giây. Máy khách chỉ gửi điều khiển và hiển thị trạng thái.
- server/index.cjs phục vụ tài nguyên, GET /healthz và GET /api/arena. server/arena.cjs xử lý WebSocket /play, ghép trận, mã mời và đồng bộ ở 20 bản tin mỗi giây.
- server/auth.cjs quản lý tài khoản, phiên và bản lưu SQLite. public/game/account.js đồng bộ qua GET /api/session, POST /api/register, POST /api/login, POST /api/logout và PUT /api/progress. Mật khẩu được băm bằng scrypt với salt riêng. Cookie phiên là HttpOnly, SameSite=Lax và có cờ Secure trên Railway.
- tests/ chứa các bài kiểm thử chạy bằng node:test. Các bài kiểm thử tài khoản dùng thư mục tạm riêng.

## Vận hành

Dịch vụ Railway steel-raiders chạy một bản sao ở Singapore. Lệnh khởi động là `node server/index.cjs`, đường dẫn kiểm tra sức khỏe là `/healthz`. Railway đã kết nối với nhánh `main` của [lucdz/STEEL-RAIDERS](https://github.com/lucdz/STEEL-RAIDERS). Chạy `npm test` trước khi đẩy commit lên nhánh này vì mỗi lần cập nhật nhánh sẽ kích hoạt triển khai tự động.

Khi chạy cục bộ, SQLite lưu vào `.data/players.sqlite`. Trên Railway, gắn ổ lưu trữ bền vững tại `/data` trước khi khởi động. Máy chủ sử dụng `RAILWAY_VOLUME_MOUNT_PATH` và từ chối khởi động trên Railway nếu thiếu ổ lưu trữ. Không đưa cơ sở dữ liệu, bản sao lưu hoặc tệp môi trường vào Git. Khi sao lưu SQLite đang chạy, dùng công cụ sao lưu có hỗ trợ WAL.

Hàng đợi, phòng và trạng thái trận được lưu trong bộ nhớ của một tiến trình. Khởi động lại hoặc triển khai lại sẽ ngắt các trận đang diễn ra. Muốn chạy nhiều bản sao cần thêm cơ chế định tuyến phòng và hàng đợi dùng chung.

Máy chủ kiểm tra cấu trúc và phiên bản bản lưu chơi đơn. Phần thưởng chơi đơn do trình duyệt tính nên không dùng để xếp hạng thi đấu. Bản HTML ngoại tuyến và bản web không tự chia sẻ tiến độ.
