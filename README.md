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

Trên điện thoại và máy tính bảng, game chỉ chơi ở màn hình ngang. Cầm dọc sẽ hiện màn hình nhắc xoay máy, trận chơi đơn tự tạm dừng và xe trong trận 1v1 đứng yên. Trên Android, nút **Go full screen** mở toàn màn hình và tự xoay ngang kể cả khi máy đang khóa xoay. Trên iPhone cần tắt khóa xoay. Ngón trái lái bằng cần điều khiển, ngón phải giữ nút ngắm để bắn và trượt để đổi hướng ngắm.

## Tài khoản và bản lưu

Chọn **Sign in** ở góc trên bên phải rồi chọn **Register**. Tên đăng nhập dài 3–24 ký tự, gồm chữ cái tiếng Anh, số hoặc dấu gạch dưới. Mật khẩu dài 8–128 ký tự. Không cần email. Nếu chọn **Copy guest progress**, game sao chép tiến độ khách của trình duyệt này vào tài khoản mới. Bỏ chọn để bắt đầu từ đầu.

Sau khi đăng nhập, game tự lưu xe, màu sơn, thiết bị, nâng cấp, scrap, số trận thắng chơi đơn, hợp đồng hằng ngày và cài đặt. Chấm xanh cạnh tên người chơi báo đã lưu. Chọn tên để xem trạng thái hoặc đăng xuất. Phiên đăng nhập có thời hạn 30 ngày.

Sau khi vào game, người chơi có thể lưu **Recovery email** để lấy lại tài khoản. Mỗi lần đăng nhập, nếu tài khoản chưa có email thì game hỏi một lần và có thể bỏ qua bằng **Skip for now**. Muốn thêm, đổi hoặc xóa về sau, chọn tên người chơi rồi **Add email** hoặc **Change** và nhập mật khẩu hiện tại. Email chỉ dùng để khôi phục, không dùng để đăng nhập. Một email dùng được cho nhiều tài khoản.

Nếu quên mật khẩu, chọn **Sign in**, **Forgot password?** rồi nhập email khôi phục. Mỗi tài khoản dùng email đó có một liên kết riêng trong thư. Liên kết dùng một lần và hết hạn sau 30 phút. Đặt mật khẩu mới sẽ đăng xuất mọi thiết bị khác. Người chưa lưu email cần nhờ quản trị viên tạo liên kết.

**1v1 record** hiển thị số trận thắng, hòa và thua trực tuyến. Máy chủ tự ghi kết quả cho từng tài khoản đã đăng nhập khi kết nối vào trận, kể cả khi đối thủ là khách. Hai cửa sổ dùng chung một tài khoản đấu với nhau sẽ không làm thay đổi thống kê. Kết quả 1v1 được lưu riêng với tiến độ chơi đơn.

Tiến độ khách vẫn nằm trong trình duyệt. Đăng nhập hoặc đăng xuất sẽ bắt đầu lại lượt chơi hiện tại. Các trận đang diễn ra không được lưu để chơi tiếp. Nếu hai thiết bị cùng sửa một bản lưu, máy chủ từ chối bản cũ. **Reload server save** tải bản mới nhất và bỏ thay đổi chưa đồng bộ trên thiết bị đó.

## Trang quản trị

Mở `/admin` trên cùng địa chỉ với game, ví dụ [trang quản trị của bản trực tuyến](https://steel-raiders-production.up.railway.app/admin). Đăng nhập bằng tài khoản game có tên trong biến môi trường `ADMIN_USERS`.

Để bật lần đầu:

1. Đăng ký tài khoản của bạn trong game trước. Nên dùng mật khẩu dài, không dùng lại ở nơi khác.
2. Trên Railway, đặt `ADMIN_USERS` bằng tên đăng nhập đó. Có thể ghi nhiều tên, cách nhau bằng dấu phẩy.

Tên có trong `ADMIN_USERS` mà chưa đăng ký thì không ai đăng ký được, để người khác không chiếm quyền quản trị. Nếu lỡ đặt biến trước, hãy bỏ tên đó ra, đăng ký rồi thêm lại.

Trang quản trị cho phép:

- Xem số người chơi, người chơi mới, người hoạt động trong 24 giờ, số trận 1v1 đang diễn ra và trạng thái gửi email.
- Tìm theo tên hoặc email, sắp xếp và lọc tài khoản bị khóa.
- Cộng hoặc trừ scrap. Người đang chơi nhận ở lần lưu kế tiếp, không bị xung đột bản lưu.
- Tạo liên kết đặt lại mật khẩu dùng một lần, có hạn 24 giờ, để tự gửi cho người chơi. Cách này không cần dịch vụ email.
- Khóa hoặc mở khóa tài khoản. Khóa sẽ đăng xuất mọi thiết bị và xử thua trận 1v1 đang đấu.
- Xóa vĩnh viễn tài khoản sau khi nhập lại tên. Tài khoản quản trị không thể bị khóa hoặc xóa tại đây.
- Xem nhật ký của mọi thao tác trên.

Phiên quản trị tách riêng với phiên chơi, kéo dài 8 giờ và kết thúc khi máy chủ khởi động lại hoặc mật khẩu thay đổi.

## Chạy dự án

Dùng Node.js 22.13 trở lên hoặc 24 LTS. Trong thư mục chứa package.json, chạy lần lượt `npm ci`, `npm test` và `npm start`. Máy chủ nghe cổng PORT, mặc định 3180. Mở [địa chỉ cục bộ](http://localhost:3180). Khởi động lại tiến trình sau khi sửa tài nguyên vì máy chủ nạp chúng vào bộ nhớ khi khởi động.

## Thành phần

- public/index.html, style.css, online.css, account.css và mobile.css định nghĩa giao diện. mobile.css chứa phần điều khiển cảm ứng, bố cục màn hình ngang và màn hình nhắc xoay máy.
- public/admin/ chứa trang quản trị tiếng Việt.
- public/game/ chứa game 3D, AI, HUD và trình kết nối online.js. public/assets/ chứa Three.js, phông chữ và giấy phép.
- public/game/duel-sim.js chứa quy tắc mô phỏng và dữ liệu đấu trường dùng chung. Máy chủ tính vị trí, va chạm, sát thương, đạn và kết quả theo 60 bước mỗi giây. Máy khách chỉ gửi điều khiển và hiển thị trạng thái.
- server/index.cjs phục vụ tài nguyên, GET /healthz và GET /api/arena. server/arena.cjs xử lý WebSocket /play, ghép trận, mã mời và đồng bộ ở 20 bản tin mỗi giây.
- server/auth.cjs quản lý tài khoản, phiên và bản lưu SQLite. public/game/account.js đồng bộ qua GET /api/session, POST /api/register, POST /api/login, POST /api/logout, PUT /api/progress, POST /api/email, POST /api/forgot và POST /api/reset. Mã trong liên kết đặt lại chỉ được lưu dưới dạng băm.
- server/admin.cjs xử lý các đường dẫn POST /api/admin/ của trang quản trị. server/http.cjs chứa phần dùng chung: đọc JSON, cookie, giới hạn số lần gọi và kiểm tra nguồn gốc yêu cầu.
- server/mail.cjs soạn và gửi email qua API HTTPS của Brevo.
- Mật khẩu được băm bằng scrypt với salt riêng. Cookie phiên là HttpOnly, SameSite=Lax và có cờ Secure trên Railway.
- tests/ chứa các bài kiểm thử chạy bằng node:test. Các bài kiểm thử tài khoản và quản trị dùng thư mục tạm riêng.

## Vận hành

Dịch vụ Railway steel-raiders chạy một bản sao ở Singapore. Lệnh khởi động là `node server/index.cjs`, đường dẫn kiểm tra sức khỏe là `/healthz`. Railway đã kết nối với nhánh `main` của [lucdz/STEEL-RAIDERS](https://github.com/lucdz/STEEL-RAIDERS). Chạy `npm test` trước khi đẩy commit lên nhánh này vì mỗi lần cập nhật nhánh sẽ kích hoạt triển khai tự động.

Khi chạy cục bộ, SQLite lưu vào `.data/players.sqlite`. Trên Railway, gắn ổ lưu trữ bền vững tại `/data` trước khi khởi động. Máy chủ sử dụng `RAILWAY_VOLUME_MOUNT_PATH` và từ chối khởi động trên Railway nếu thiếu ổ lưu trữ. Không đưa cơ sở dữ liệu, bản sao lưu hoặc tệp môi trường vào Git. Khi sao lưu SQLite đang chạy, dùng công cụ sao lưu có hỗ trợ WAL.

Để gửi email đặt lại mật khẩu, đặt các biến môi trường sau trên Railway:

- `BREVO_API_KEY`: khóa API của Brevo.
- `MAIL_FROM`: địa chỉ người gửi đã xác minh trong Brevo. Nên dùng tên miền riêng đã xác thực để thư ít bị vào mục spam.
- `PUBLIC_URL` (tùy chọn): địa chỉ gốc dùng trong liên kết. Mặc định lấy từ `RAILWAY_PUBLIC_DOMAIN`.

Nếu thiếu cấu hình, người chơi vẫn đăng ký, đăng nhập và lưu email khôi phục được. **Forgot password?** sẽ báo nhờ quản trị viên tạo liên kết. Khi chạy cục bộ mà không có khóa, nội dung email được in ra cửa sổ dòng lệnh.

Hàng đợi, phòng và trạng thái trận được lưu trong bộ nhớ của một tiến trình. Khởi động lại hoặc triển khai lại sẽ ngắt các trận đang diễn ra. Muốn chạy nhiều bản sao cần thêm cơ chế định tuyến phòng và hàng đợi dùng chung.

Máy chủ kiểm tra cấu trúc và phiên bản bản lưu chơi đơn. Phần thưởng chơi đơn do trình duyệt tính nên không dùng để xếp hạng thi đấu. Bản HTML ngoại tuyến và bản web không tự chia sẻ tiến độ.
