# Phạm vi dự án — Website kết nối Mentor – Mentee cho sinh viên NEU

| | |
|---|---|
| **Mã đề tài** | 11236222 |
| **Tên đề tài** | Xây dựng Website kết nối Mentor – Mentee dành cho sinh viên Đại học Kinh tế Quốc dân |
| **Người thực hiện** | 01 người (cá nhân) |
| **Thời gian còn lại** | 4 tuần (tính từ 11/08/2026) |
| **Ngày chốt phạm vi** | 11/08/2026 |
| **Trạng thái** | Đã chốt — mọi thay đổi sau ngày này phải ghi vào mục 6 (Nhật ký thay đổi) |

---

## 1. Mục tiêu hệ thống

Xây dựng một nền tảng web cho phép sinh viên (Mentee) tìm kiếm và đặt lịch trao đổi 1-1
với người có kinh nghiệm (Mentor) về học tập, kỹ năng và định hướng nghề nghiệp; đồng thời
cho phép Mentee tự phát triển thành Mentor trong tương lai, tạo thành mô hình hai chiều.

**Điểm khác biệt của đề tài** so với các nền tảng thương mại hiện có (mentori.vn):

1. Mô hình hai chiều: người hôm nay là Mentee có thể trở thành Mentor sau khi được duyệt.
2. Mentor đa dạng, gắn với bối cảnh một trường đại học cụ thể: sinh viên, cựu sinh viên,
   giảng viên, người đi làm, đối tác doanh nghiệp của trường.
3. Mô hình phi lợi nhuận trong trường: không thanh toán, không token, không giới hạn số buổi.
4. Hỗ trợ cả mentoring trực tuyến và gặp trực tiếp trong khuôn viên trường.

---

## 2. Các quyết định thiết kế đã chốt

| # | Vấn đề | Quyết định |
|---|---|---|
| QĐ-01 | Luồng đặt lịch | **Request-with-slot**: Mentee chọn chủ đề + thời lượng + hình thức + giờ cụ thể trong 1 wizard rồi gửi. Mentor xác nhận 1 lần. Bỏ mô hình 2 bước (xin trước – chọn giờ sau) |
| QĐ-02 | Tự động xác nhận | Mentor có công tắc "Tự động xác nhận lịch hẹn". Bật → buổi hẹn vào CONFIRMED ngay. Tắt → chờ mentor duyệt |
| QĐ-03 | Thời lượng buổi | Mentor chọn **một thời lượng cố định** cho mọi buổi của mình: bội số của 15 phút, trong khoảng 30–120 phút (7 mức). Mentee không chọn thời lượng. Bản đầu chỉ cho 30/45/60 — xem nhật ký thay đổi bản 1.13 của tài liệu nghiệp vụ |
| QĐ-04 | Cách lưu lịch rảnh | Lưu **khung giờ lặp theo tuần** + ngoại lệ nghỉ. **Không** sinh sẵn slot trong DB. Khi mentee mở lịch, hệ thống chia mỗi khung giờ thành **các ô bằng nhau, không chồng lấn**, mỗi ô dài đúng bằng thời lượng của mentor, cách nhau đúng bằng khoảng nghỉ mentor chọn (mặc định 0). Không có bước trượt |
| QĐ-05 | Hình thức buổi | ONLINE (mentor dán link Google Meet/Zoom) và OFFLINE (gặp tại trường, mentor khai địa điểm) |
| QĐ-06 | Email đăng ký | Tự do, mọi tên miền. Bắt buộc xác thực email bằng link |
| QĐ-07 | Đối tượng Mentor | 5 nhóm: SINH_VIEN, CUU_SINH_VIEN, GIANG_VIEN, NGUOI_DI_LAM, DOI_TAC_DN. Dùng làm bộ lọc tìm kiếm |
| QĐ-08 | Đối tượng Mentee | Hướng tới sinh viên NEU nhưng **không giới hạn**. Khóa và chuyên ngành là thông tin tự khai, không bắt buộc, **không có cơ chế xác thực mã sinh viên** |
| QĐ-09 | Chặn đặt trùng giờ | Dùng `EXCLUDE` constraint với `tstzrange` của PostgreSQL, áp cho cả mentor và mentee. Không dựa vào kiểm tra ở tầng ứng dụng |
| QĐ-10 | Giữ chỗ khi đặt | **Có giữ chỗ 10 phút.** Khi mentee chọn slot và sang bước mô tả nhu cầu, slot đó được giữ riêng cho mentee trong 10 phút, có đồng hồ đếm ngược trên giao diện. Hết thời gian thì slot tự trả về trạng thái trống. Giữ chỗ là lớp bảo vệ về **trải nghiệm**; lớp bảo vệ về **tính đúng đắn** vẫn là ràng buộc `EXCLUDE` ở QĐ-09 |
| QĐ-11 | Múi giờ | Lưu `timestamptz` (UTC) trong DB, hiển thị theo `Asia/Ho_Chi_Minh` |
| QĐ-15 | Nguyên tắc giữ mã nguồn gọn | **Đúng, đủ, sạch — không thêm gì không cần thiết.** Hình thức bảo vệ là mở mã nguồn ra trình bày, nên mọi file phải giải thích được lý do tồn tại. Cụ thể: không thêm thư viện khi vài dòng code là đủ; không tạo lớp trừu tượng cho trường hợp chưa xảy ra; không viết script tiện ích trừ khi nó sửa một vấn đề thật; ưu tiên ít file và mỗi file làm một việc rõ ràng |
| QĐ-13 | Nhà cung cấp database | **Neon** (PostgreSQL quản lý sẵn, region Singapore). Lý do: chỉ cần Postgres thuần vì hệ thống tự xây Auth trong NestJS; Neon tự thức lại sau thời gian không dùng nên không có rủi ro database bị tạm dừng vào ngày bảo vệ; có tính năng tạo nhánh database để thử migration |
| QĐ-16 | Nơi lưu ảnh đại diện | **Lưu trên đĩa của máy chạy backend**, thư mục `backend/uploads/avatars`, phục vụ qua đường dẫn tĩnh `/uploads`. Database chỉ giữ đường dẫn trong `users.avatar_url`. Lý do đổi khỏi Cloudinary: xem nhật ký thay đổi ngày 16/08 |
| QĐ-14 | Quy ước đặt tên trong database | **Tiếng Anh**, bảng số nhiều dạng `snake_case` (`mentoring_sessions`), cột dạng `snake_case` (`start_at`). Model trong Prisma dùng `PascalCase` số ít, thuộc tính dùng `camelCase`, ánh xạ bằng `@map` / `@@map`. Tài liệu `03-thiet-ke-du-lieu.md` có bảng đối chiếu Anh–Việt đầy đủ để dùng trong báo cáo |
| QĐ-12 | Nguyên tắc quyền của Admin | **Admin có quyền trên *trạng thái*, không có quyền trên *nội dung* do người dùng tạo ra.** Toàn quyền CRUD với danh mục hệ thống; chỉ đổi trạng thái với tài khoản/mentor/đơn/đánh giá; chỉ xem và hủy-khi-vi-phạm với buổi mentoring; không sửa nội dung hồ sơ, không sửa nhận xét, không xem/đổi mật khẩu người dùng |

---

## 3. MUST — Phạm vi bắt buộc hoàn thành

> 16 nhóm chức năng. Đây là tiêu chí "đề tài hoàn thành".

### Nhóm Tài khoản & Hồ sơ

| # | Chức năng | Ghi chú phạm vi |
|---|---|---|
| M-01 | Đăng ký, đăng nhập, xác thực email qua link, quên mật khẩu, đổi mật khẩu, đăng xuất | JWT access + refresh token. Mật khẩu băm bằng Argon2 |
| M-02 | Phân quyền 3 vai trò MENTEE / MENTOR / ADMIN; một người dùng có thể đồng thời là Mentee và Mentor | Bảng `user_roles` nhiều-nhiều, không dùng cột enum đơn |
| M-03 | Hồ sơ Mentee: ảnh đại diện, họ tên, khóa, chuyên ngành, giới thiệu, kỹ năng, lĩnh vực quan tâm, mục tiêu mentoring. Mentor đã có buổi hẹn và Admin xem được hồ sơ này | Khóa và chuyên ngành **không bắt buộc** (QĐ-08). Ảnh cũng không bắt buộc: không tải ảnh thì hệ thống hiện chữ cái đầu của tên. Hồ sơ Mentee **không công khai**, phạm vi người xem theo BR-13b |
| M-04 | Hồ sơ Mentor: loại mentor, tiêu đề nghề nghiệp, giới thiệu, kinh nghiệm học tập/làm việc/thực tập, kỹ năng, lĩnh vực mentoring, danh sách chủ đề có thể hỗ trợ | Kinh nghiệm là danh sách nhiều dòng, có loại và mốc thời gian |
| M-05 | Danh mục Lĩnh vực / Kỹ năng / Chuyên ngành do Admin quản lý (CRUD) | Là bảng dữ liệu, không phải text tự do — điều kiện để lọc hoạt động được |

### Nhóm Tìm kiếm & Khám phá

| # | Chức năng | Ghi chú phạm vi |
|---|---|---|
| M-06 | Tìm kiếm và lọc mentor: từ khóa (tên, công ty, chức danh), lĩnh vực, kỹ năng, chuyên ngành, loại mentor, số năm kinh nghiệm, điểm đánh giá tối thiểu; kèm sắp xếp và phân trang | Chỉ hiện mentor có trạng thái ACTIVE |
| M-07 | Trang chi tiết mentor: tab Hồ sơ và tab Đánh giá, thống kê (số buổi đã hoàn thành, điểm trung bình), nút Đặt lịch | Ẩn thông tin liên hệ cá nhân của mentor |

### Nhóm Lịch & Đặt hẹn (phần trọng tâm của đề tài)

| # | Chức năng | Ghi chú phạm vi |
|---|---|---|
| M-08 | Mentor khai lịch rảnh: khung giờ lặp theo tuần + ngoại lệ nghỉ; chọn **một** thời lượng cố định (bội số của 15 phút, từ 30 đến 120) và **thời gian nghỉ giữa hai buổi** (bội số của 5 phút, 0–30, mặc định 0); bật/tắt tự động xác nhận; khai hình thức nhận (online/offline/cả hai), link họp mặc định, địa điểm mặc định | **Bỏ** ngoại lệ "rảnh thêm ngày lẻ" để tiết kiệm thời gian. Giao diện xem trước ngay khung giờ đang nhập sẽ thành mấy buổi, và hệ quả khi đổi thời lượng hoặc khoảng nghỉ — xem nhật ký thay đổi bản 1.13 và 1.14 |
| M-09 | Wizard đặt lịch **3 bước** cho Mentee: (1) chọn chủ đề, (2) chọn giờ + hình thức, (3) nhập mục tiêu + nội dung cần hỗ trợ + lời nhắn. Kèm **giữ chỗ 10 phút** có đếm ngược, và chặn đặt trùng ở tầng DB | Đặt trước tối thiểu 12 giờ, xem lịch xa tối đa 4 tuần. Không có bước trượt |
| M-10 | Mentor phản hồi yêu cầu: Xác nhận / Từ chối kèm lý do. Tự động hết hạn sau 72 giờ không phản hồi | **Đã cắt "Đề xuất giờ khác"** — xem nhật ký thay đổi ngày 16/08 |
| M-11 | Trang "Lịch hẹn của tôi" cho cả Mentee và Mentor, 4 tab: Chờ xác nhận / Sắp tới / Chờ đánh giá / Đã qua | Cùng một trang, nội dung đổi theo vai trò đang xem |
| M-12 | Hủy lịch (bắt buộc nêu lý do, slot được trả về trống) và đánh dấu buổi đã hoàn thành | Hủy sớm (≥ 24 giờ) cần lý do 10 ký tự; **hủy muộn** (dưới 24 giờ) vẫn được phép nhưng cần 30 ký tự và bị ghi nhận, tính vào cảnh báo BR-51 — xem nhật ký thay đổi bản 1.11 của tài liệu nghiệp vụ. Mentor bấm hoàn thành; nếu sau 48 giờ không ai bấm thì cron tự chuyển |

### Nhóm Đánh giá & Phát triển Mentor

| # | Chức năng | Ghi chú phạm vi |
|---|---|---|
| M-13 | Mentee đánh giá mentor sau buổi hoàn thành: 1–5 sao + nhận xét; mỗi buổi chỉ 1 đánh giá; tự cập nhật điểm trung bình của mentor | Cho sửa trong 24 giờ đầu |
| M-14 | Mentee gửi đơn đăng ký làm Mentor (có kiểm tra hồ sơ đủ điều kiện trước khi cho gửi); Admin duyệt hoặc từ chối kèm lý do; được nộp lại sau 24 giờ | Điều kiện đủ lấy theo **BR-14**: loại mentor, tiêu đề nghề nghiệp, giới thiệu ≥ 100 ký tự, ≥ 1 kinh nghiệm, ≥ 1 lĩnh vực, ≥ 1 kỹ năng, ≥ 1 chủ đề hỗ trợ. **Ảnh không nằm trong điều kiện** (BR-14 bản 1.4) |

### Nhóm Quản trị & Thông báo

| # | Chức năng | Ghi chú phạm vi |
|---|---|---|
| M-15 | Khu vực quản trị gồm 7 màn hình: bảng điều khiển, quản lý người dùng, quản lý mentor, duyệt đơn đăng ký mentor, quản lý đánh giá, theo dõi buổi mentoring, quản lý danh mục | Chi tiết từng màn hình ở **mục 3.6**. Áp dụng QĐ-12. Bảng điều khiển (A-01) ban đầu ở nhóm SHOULD, **đã làm bù** — xem nhật ký thay đổi bản 1.19 của tài liệu nghiệp vụ |
| M-16 | Thông báo in-app (chuông + trang danh sách) cho 6 mốc: có yêu cầu mới, được xác nhận, bị từ chối, buổi bị hủy, buổi đã hoàn thành, đơn mentor được duyệt/từ chối. Email cho 2 việc: xác thực tài khoản, đặt lại mật khẩu | Từ 7 mốc còn 6 do cắt "đề xuất giờ khác" (N-04). Nhắc lịch 24h/1h qua email chuyển sang SHOULD |

### 3.6 Chi tiết khu vực quản trị (M-15)

Nguyên tắc áp dụng: **QĐ-12**.

Bảy màn hình dùng chung một khung: **cột danh mục bên trái** luôn hiện, nhóm theo
chủ đề, nên đổi màn hình chỉ mất một lần bấm và người dùng luôn thấy mình đang ở
đâu. Trên màn hình hẹp cột này thành một dải cuộn ngang đặt phía trên phần nội
dung. Yêu cầu đăng nhập và phép kiểm vai trò Quản trị viên nằm ở khung chung, không
lặp ở từng màn hình — xem nhật ký thay đổi bản 1.20 của tài liệu nghiệp vụ.

| Mã | Màn hình | Admin làm được | Admin KHÔNG làm được |
|---|---|---|---|
| A-01 | Bảng điều khiển | **Việc đang chờ xử lý** — 5 nhóm (đơn chờ xét, buổi chờ Mentor xác nhận, tài khoản bị khóa, Mentor bị tạm ngưng, đánh giá bị ẩn), mỗi nhóm kèm mốc chờ lâu nhất và dẫn tới màn hình đã lọc sẵn; **cảnh báo hủy muộn** theo BR-51; **số liệu tình hình chung** về người dùng, hồ sơ Mentor, buổi mentoring và đánh giá | Mọi hành động — màn hình này **chỉ đọc**, mỗi con số chỉ dẫn sang màn hình chuyên trách |
| A-02 | Quản lý người dùng | Danh sách + tìm theo tên/email + lọc theo vai trò và trạng thái; xem hồ sơ ở chế độ chỉ đọc; **khóa** tài khoản kèm lý do; **mở khóa**; **gửi link đặt lại mật khẩu** | Sửa nội dung hồ sơ; xem hoặc đổi mật khẩu; xóa tài khoản; tự khóa chính mình |
| A-03 | Quản lý Mentor | Danh sách + lọc theo loại mentor / trạng thái / khoảng điểm; sắp xếp theo số buổi hoặc điểm; **tạm ngưng** kèm lý do; **kích hoạt lại**; **thu hồi vai trò Mentor** | Sửa giới thiệu, kinh nghiệm, kỹ năng, lĩnh vực, chủ đề hỗ trợ của mentor; sửa lịch rảnh của mentor |
| A-04 | Duyệt đơn đăng ký Mentor | Danh sách đơn; xem **bản chụp hồ sơ tại thời điểm gửi đơn**; **duyệt**; **từ chối** kèm lý do | Sửa nội dung đơn; tự tạo đơn hộ người dùng |
| A-05 | Quản lý đánh giá | Danh sách + lọc theo số sao và trạng thái; **ẩn** đánh giá kèm lý do; **hiện lại** | Sửa nội dung nhận xét; đổi số sao; xóa cứng đánh giá |
| A-06 | Theo dõi buổi mentoring | Danh sách toàn hệ thống + lọc theo trạng thái / khoảng thời gian / mentor; xem chi tiết một buổi; **hủy buổi khi có vi phạm** kèm lý do | Tạo buổi hẹn; sửa giờ hoặc thời lượng; đánh dấu hoàn thành hộ; đánh giá hộ |
| A-07 | Quản lý danh mục | **Toàn quyền** thêm / sửa / sắp xếp / **ngưng sử dụng** Lĩnh vực, Kỹ năng, Chuyên ngành | Xóa cứng mục đang được sử dụng |

Bốn hành vi liên đới cần lưu ý khi lập trình:

1. **Khóa tài khoản** → thu hồi toàn bộ refresh token, ẩn hồ sơ mentor khỏi tìm kiếm,
   **tự động hủy các buổi PENDING/CONFIRMED trong tương lai** và thông báo cho bên còn lại.
2. **Ẩn đánh giá** → không hiện công khai **và không tính vào điểm trung bình** của mentor;
   phải tính lại `rating_avg` / `rating_count` trong cùng một giao dịch.
3. **Ngưng sử dụng danh mục** → hồ sơ đã chọn vẫn giữ nguyên, nhưng không xuất hiện
   cho lựa chọn mới và không hiện trong bộ lọc tìm kiếm.
4. **Tạm ngưng hoặc thu hồi vai trò Mentor** → lý do phải đến được chính Mentor đó.
   Đây là điều kiện để QĐ-12 đứng vững: nguyên tắc "Admin không sửa nội dung của người
   khác, Admin đổi trạng thái kèm lý do để người ta tự sửa" chỉ đúng khi nửa sau thật sự
   xảy ra. Hồ sơ Mentor của chính chủ trả về `statusReason` ở hai trạng thái SUSPENDED
   và REVOKED, **không kèm tên Quản trị viên** đã thao tác. Tương tự, lý do khóa tài
   khoản được ghép vào thông báo lúc người bị khóa đăng nhập.

---

## 4. SHOULD — Ngoài phạm vi 4 tuần, chỉ làm nếu MUST đã xong hết

Thứ tự ưu tiên từ trên xuống.

| # | Chức năng |
|---|---|
| S-01 | ~~Dashboard cho Admin~~ → **phần việc cần làm và số liệu hiện trạng đã làm** ở A-01 (bản 1.19). Còn lại trong SHOULD là phần **thống kê theo thời gian**: số buổi theo từng tháng, mentor hoạt động nhiều nhất, tỷ lệ hoàn thành, lĩnh vực được quan tâm nhất. Phần còn lại này khác hẳn phần đã làm: nó cần nhóm dữ liệu theo khoảng thời gian và xếp hạng, nên cần cả biểu đồ ở giao diện lẫn truy vấn tổng hợp nặng hơn |
| S-02 | Xuất file `.ics` và email nhắc lịch tự động trước 24 giờ / 1 giờ |
| S-03 | Người dùng báo cáo tài khoản hoặc đánh giá không phù hợp để Admin xử lý |
| S-04 | Nhật ký hoạt động của Admin (audit log) |
| S-05 | Badge "Đối tác doanh nghiệp" / "Giảng viên" do Admin gán thủ công |
| S-06 | Gợi ý mentor liên quan ở trang chi tiết ("Có thể bạn quan tâm") |
| S-07 | Trang hồ sơ công khai của mentee và lịch sử mentoring |

## 5. WON'T — Dứt khoát không làm

Ghi vào mục "Hạn chế và hướng phát triển" của báo cáo.

| # | Chức năng | Lý do |
|---|---|---|
| W-01 | Thanh toán, token, ví điện tử | Mô hình phi lợi nhuận trong trường |
| W-02 | Video call tích hợp trong nền tảng | Dùng link Google Meet/Zoom dán thủ công là đủ |
| W-03 | Gợi ý ghép đôi mentor–mentee bằng AI/ML | Vượt phạm vi, cần dữ liệu lịch sử lớn |
| W-04 | Ứng dụng mobile native | Web responsive đã phủ nhu cầu |
| W-05 | Đồng bộ hai chiều với Google Calendar | Cần OAuth và xử lý webhook, tốn thời gian không tương xứng |
| W-06 | Mentoring nhóm (1 mentor – nhiều mentee), chương trình mentoring dài hạn nhiều buổi | Đề tài giới hạn ở mentoring 1-1 theo từng buổi |
| W-07 | Nhắn tin realtime giữa mentor và mentee | Lời nhắn kèm yêu cầu đã đủ cho luồng nghiệp vụ chính |
| W-08 | Đăng nhập bằng Google / Facebook / Microsoft | Đăng nhập bằng email + mật khẩu là đủ |
| W-09 | Đa ngôn ngữ | Chỉ tiếng Việt |
| W-10 | Xác thực mã sinh viên NEU | Theo QĐ-08, không đặt nặng vấn đề này |
| W-11 | **Triển khai lên môi trường công khai** (Vercel, Render) | Hình thức bảo vệ là mở mã nguồn tại thư mục dự án và demo giao diện chạy trên máy. Không cần địa chỉ web công khai. Database vẫn dùng Neon vì đó là nơi lưu dữ liệu, không phải nơi triển khai |

---

## 6. Nhật ký thay đổi phạm vi

| Ngày | Thay đổi | Lý do |
|---|---|---|
| 16/08/2026 | **Cắt hẳn "Đề xuất giờ khác"** khỏi M-10. Bỏ UC-19, UC-20, BR-46, thông báo N-04, công việc định kỳ J-03; M-16 từ 7 mốc thông báo còn 6; tuần 3 ngày 7 trong kế hoạch để trống làm dự phòng | Đây là mục đã được đánh dấu "cắt được" từ bản chốt đầu. Nó kéo theo một trạng thái riêng `RESCHEDULE_PROPOSED`, một luồng qua lại hai chiều giữa hai bên, một mốc hết hạn 48 giờ riêng và một công việc định kỳ riêng — ước tính 1 ngày làm việc cho một tình huống mà Mentor xử lý được bằng cách từ chối kèm lời nhắn "bạn đặt lại giúp mình giờ khác". Thời gian dồn cho M-15 (6 màn hình quản trị), là khối lớn nhất còn lại. Giá trị `RESCHEDULE_PROPOSED` vẫn giữ trong enum và trong ràng buộc `EXCLUDE` của database: không bản ghi nào dùng tới, nhưng bỏ đi thì phải viết thêm một migration chỉ để xóa một giá trị enum |
| 16/08/2026 | **Nhận lại chức năng tải ảnh đại diện** vào M-03 và M-04, và **đổi nơi lưu từ Cloudinary sang đĩa của máy chạy backend** (QĐ-16 mới, BR-11 sửa theo) | Hai lý do. Thứ nhất, tải ảnh bị hoãn ở bản 1.4 vì sợ hụt thời gian, nhưng tiến độ đang sớm hơn kế hoạch nên làm được, và người dùng có thể tự đổi ảnh bất cứ lúc nào. Ảnh vẫn **không bắt buộc** — không tải thì hiện chữ cái đầu của tên như hiện tại, nên BR-14 giữ nguyên bản 1.4 (ảnh không phải điều kiện gửi đơn làm Mentor). Thứ hai, Cloudinary được chọn khi còn kế hoạch triển khai công khai; kế hoạch đó đã bỏ (W-11), nên tiền đề của lựa chọn không còn. Lưu trên đĩa thì không cần tài khoản dịch vụ ngoài, không cần khóa API, và ảnh vẫn hiện được khi demo mà máy không có mạng — một rủi ro thật của buổi bảo vệ. Việc lưu ảnh gói trong một service riêng nên đổi sang Cloudinary về sau chỉ sửa một file |
| 11/08/2026 | Chốt phạm vi lần đầu | — |
| 11/08/2026 | Thêm QĐ-12 (nguyên tắc quyền Admin); mở rộng M-15 thành mục 3.6 với 7 màn hình A-01…A-07; **bổ sung A-06 Theo dõi buổi mentoring vào MUST** | Tài liệu nghiệp vụ gốc (mục 2.3) có yêu cầu Admin theo dõi hoạt động mentoring nhưng bản chốt đầu đã bỏ sót. Chi phí ~0,5 ngày, xếp vào tuần 3 ngày 5 |
| 11/08/2026 | **Làm nhẹ nghiệp vụ đặt lịch.** Sửa QĐ-03 (một thời lượng cố định thay vì ba), QĐ-04 (chia ô liên tiếp thay vì trượt tìm chỗ), QĐ-10 (bỏ giữ chỗ); M-08 và M-09 sửa theo; wizard từ 4 bước còn 3 bước; bỏ buffer 15 phút, bỏ bước trượt 15 phút, bỏ cơ chế giữ chỗ 10 phút; hạn mức yêu cầu chờ gộp còn 1 quy tắc; xem lịch xa 8 tuần → 4 tuần | Thuật toán tính khung giờ trống trong bản 1.0 quá phức tạp để trình bày trước hội đồng. Bản mới chỉ còn 6 dòng giả mã và vẽ được bằng một hình. Tiết kiệm ước tính **1,5 ngày** lập trình. Các ràng buộc còn giữ đều chỉ 1–2 dòng code và dễ giải thích |
| 11/08/2026 | **Khôi phục cơ chế giữ chỗ 10 phút** (QĐ-10, M-09). Đặc tả kỹ hơn bản 1.0: bổ sung quy tắc mentee chỉ giữ được một slot tại một thời điểm, và quy tắc slot do chính mentee đang giữ vẫn hiện là khả dụng với người đó | Theo yêu cầu người thực hiện. Chi phí ~0,5 ngày. Giữ chỗ là lớp bảo vệ về trải nghiệm, không thay thế ràng buộc `EXCLUDE` |
| 11/08/2026 | **Giữ nguyên QĐ-03** — mentor tự chọn thời lượng, không cố định 60 phút toàn hệ thống | Đã cân nhắc phương án cố định 60 phút. Chi phí để mentor tự chọn chỉ là một cột dữ liệu và một nhóm radio button (~30 phút làm việc), trong khi giữ được tính linh hoạt nghiệp vụ và trả lời được câu hỏi về quyền tự quyết của mentor |
| 11/08/2026 | **Bỏ việc triển khai lên môi trường công khai** (W-11). Tuần 4 ngày 3 chuyển từ "triển khai" sang "chuẩn bị kịch bản demo trên máy". Thêm **QĐ-15 · Nguyên tắc giữ mã nguồn gọn** | Hình thức bảo vệ là mở mã nguồn tại thư mục dự án và demo giao diện chạy trên máy, nên không cần triển khai. Đổi lại có thêm một ngày cho việc chuẩn bị demo và viết báo cáo |

---

## 7. Kế hoạch 4 tuần

Nguyên tắc: làm theo **lát cắt dọc** — mỗi lát xong cả backend + frontend và chạy được thật,
không làm hết backend rồi mới làm frontend.

### Tuần 0 (2–3 ngày đầu) — Thiết kế, không viết code chức năng

| Việc | Kết quả |
|---|---|
| Đặc tả use case + quy tắc nghiệp vụ + sơ đồ trạng thái | `docs/02-dac-ta-nghiep-vu.md` → Chương 2 báo cáo |
| Thiết kế ERD + `schema.prisma` | `docs/03-thiet-ke-du-lieu.md` + file schema |
| Hợp đồng API (danh sách endpoint) | `docs/04-thiet-ke-api.md` |
| Wireframe các trang chính | Ảnh trong `docs/wireframes/` |
| Khởi tạo repo, kết nối Neon, migration đầu, seed, Swagger | Dự án chạy được `hello world` hai đầu |

### Tuần 1 — Nền tảng và khám phá

| Ngày | Lát cắt |
|---|---|
| 1–2 | M-01 Đăng ký / đăng nhập / xác thực email / quên mật khẩu |
| 3 | M-02 Phân quyền + guard + layout theo vai trò |
| 4 | M-05 Danh mục + M-03 Hồ sơ Mentee |
| 5 | M-04 Hồ sơ Mentor |
| 6–7 | M-06 Tìm kiếm + lọc + M-07 Trang chi tiết mentor |

### Tuần 2 — Trọng tâm: lịch và đặt hẹn

| Ngày | Lát cắt |
|---|---|
| 1–2 | M-08 Mentor khai lịch rảnh + cấu hình nhận lịch |
| 3 | Thuật toán chia khung giờ thành slot (backend) + kiểm thử các ca biên |
| 4–5 | M-09 Wizard đặt lịch 3 bước + giữ chỗ 10 phút + ràng buộc EXCLUDE |
| 6 | M-10 Mentor xác nhận / từ chối (chưa làm "đề xuất giờ khác") |
| 7 | M-11 Trang "Lịch hẹn của tôi" 4 tab |

### Tuần 3 — Hoàn thiện nghiệp vụ

| Ngày | Lát cắt |
|---|---|
| 1 | M-12 Hủy lịch + đánh dấu hoàn thành + cron tự động |
| 2 | M-13 Đánh giá mentor |
| 3 | M-14 Đăng ký làm Mentor + Admin duyệt |
| 4 | M-15 phần 1: A-02 người dùng, A-03 mentor, A-07 danh mục |
| 5 | M-15 phần 2: A-04 duyệt đơn, A-05 đánh giá, **A-06 theo dõi buổi mentoring** |
| 6 | M-16 Thông báo in-app + 2 email |
| 7 | ~~M-10 "Đề xuất giờ khác"~~ **đã cắt (16/08)** — ngày này để dự phòng cho phần chậm |

### Tuần 4 — Ổn định và báo cáo

| Ngày | Việc |
|---|---|
| 1 | Seed dữ liệu demo đầy đủ (mentor đủ 5 loại, buổi hẹn đủ mọi trạng thái) |
| 2 | Sửa lỗi, kiểm tra responsive, kiểm tra phân quyền từng endpoint |
| 3 | Chuẩn bị demo trên máy: viết kịch bản demo theo thứ tự nghiệp vụ, tập chạy, dựng phương án dự phòng nếu mạng có vấn đề |
| 4–6 | Viết báo cáo, chụp ảnh giao diện, hoàn thiện phụ lục (OpenAPI, ERD) |
| 7 | Dự phòng + tập demo |

### Cảnh báo tiến độ

- Nếu **hết tuần 2 mà chưa đặt được một lịch hẹn hoàn chỉnh**, phải cắt ngay M-10
  "Đề xuất giờ khác" và làm nhẹ M-15 (chỉ giữ khóa/mở khóa user + duyệt mentor).
- Viết báo cáo **song song từ tuần 0**, không dồn vào tuần 4. Các file trong `docs/`
  chính là bản thảo chương 2 và 3.
