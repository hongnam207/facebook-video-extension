# Lưu video Facebook và Messenger

Tiện ích Chrome giúp tìm và lưu video từ Facebook và Messenger bằng phiên đăng nhập hiện tại. Hỗ trợ Reel, Page, trang cá nhân, nhóm công khai, nhóm riêng tư và video trong cuộc trò chuyện, tùy nguồn phát mà trang cung cấp.

## Cài đặt trên Chrome

1. Trên GitHub, chọn **Code → Download ZIP**, rồi giải nén.
2. Mở `chrome://extensions` và bật **Chế độ dành cho nhà phát triển**.
3. Chọn **Tải tiện ích đã giải nén** và chọn thư mục chứa `manifest.json`.
4. Tải lại các tab Facebook hoặc Messenger đang mở. Dùng menu **Tiện ích** trên thanh công cụ để ghim biểu tượng nếu muốn mở nhanh.

## Cách tải video

1. Mở video trong Facebook hoặc Messenger. Với nhóm riêng tư, dùng tài khoản đã có quyền xem bài đăng.
2. Mở popup của tiện ích và bấm một nút **Tải video** trong danh sách. Với Reel có nguồn MP4, tiện ích ưu tiên HD rồi thử SD nếu dữ liệu trang chỉ cung cấp nguồn SD hợp lệ.
3. Nếu danh sách trống, bấm phát và đợi trang nạp video. Bạn cũng có thể chọn **Lưu video đang mở** để thử lưu từ trình phát.
4. Để tự động lưu khi video phát, bật **Tự động lưu khi video phát**. Tuỳ chọn mặc định tắt và có thể lưu cả video tự phát trong tab đang hiển thị.

Tiện ích tìm link tệp từ trình phát và các phản hồi video mà Chrome nhận trong tab Facebook hoặc Messenger. Khi tìm được link, biểu tượng hiển thị số lượng và popup có nút tải cho từng tệp. Nguồn có thể xuất hiện khi video được nạp trước, kể cả trước lúc bấm phát. Tải lại tab sau khi cập nhật tiện ích để bắt các yêu cầu mới.

Tiện ích áp dụng cùng một quy trình cho nhóm công khai, nhóm riêng tư, Page, trang cá nhân và cuộc trò chuyện mà tài khoản hiện tại có quyền xem. Danh sách link xử lý trên máy, giữ trong phiên Chrome và tự hết hạn sau 15 phút. Nếu nền tảng chỉ cung cấp các phân đoạn hoặc tách hình và tiếng, link bắt được có thể thiếu âm thanh hoặc tiện ích có thể phải dùng chế độ ghi WebM.

- Với URL tệp video trực tiếp, Chrome lưu tệp trong thư mục con `Video-FB-Messenger` của thư mục tải xuống. Xem tiến độ tại `chrome://downloads`.
- Nếu trình phát cung cấp luồng mà Chrome cho phép ghi, tiện ích lưu WebM từ thời điểm bắt đầu ghi. Giữ tab mở và phát từ đầu để lấy toàn bộ video. Khi tạm dừng, tua, hết video hoặc đạt khoảng 256 MiB, tiện ích lưu phần đã ghi. Bạn cũng có thể chọn **Dừng và lưu bản ghi**.
- Video được bảo vệ, luồng phát trực tiếp và trình phát chặn việc ghi có thể không lưu được. Bản WebM có âm thanh khi trình phát cung cấp track âm thanh ghi được. Chrome có thể yêu cầu xác nhận nếu một trang tạo nhiều lượt tải xuống.

## Khi chưa thấy link hoặc tải lỗi

- **Sau khi cập nhật** — Chép đè các tệp trong thư mục tiện ích bằng bản mới, chọn **Tải lại** tại `chrome://extensions`, rồi tải lại tab video.
- **Tab đã mở lâu** — Tải lại trang để Facebook hoặc Messenger cấp URL mới. URL video có thể hết hạn.
- **Không thấy nút tải hoặc tệp thiếu tiếng** — Một số trình phát chia video thành nhiều đoạn hoặc tách hình và tiếng. Thử **Lưu video đang mở** để ghi WebM nếu trình phát cho phép.
- **Chrome báo lỗi tải** — Mở `chrome://downloads` để xem trạng thái và lý do.

## Quyền Chrome

Tiện ích dùng quyền tải xuống để lưu tệp, quyền lưu trữ để giữ cài đặt và danh sách nguồn trong phiên trình duyệt, cùng quyền quan sát điều hướng và phản hồi mạng để tìm nguồn theo từng tab. Quyền truy cập mạng giới hạn ở Facebook, Messenger và các miền CDN của Meta được khai báo trong `manifest.json`. Tiện ích dùng nguồn mà phiên đăng nhập hiện tại đã nhận được và xử lý trên máy.
