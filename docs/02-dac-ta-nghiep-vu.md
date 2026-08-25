# Đặc tả nghiệp vụ — Website kết nối Mentor – Mentee cho sinh viên NEU

> Tài liệu này là bản đặc tả để lập trình, đồng thời là bản thảo **Chương 2 — Phân tích
> nghiệp vụ** của khóa luận. Mọi con số và điều kiện trong hệ thống đều phải xuất hiện
> ở mục 4 (Quy tắc nghiệp vụ) — khi lập trình, không được tự đặt ra con số mới.

**Phiên bản:** 1.4 · **Ngày:** 12/08/2026 · **Phạm vi tham chiếu:** `01-pham-vi-du-an.md`

---

## Mục lục

1. [Tác nhân](#1-tác-nhân)
2. [Danh sách use case](#2-danh-sách-use-case)
3. [Đặc tả use case chính](#3-đặc-tả-use-case-chính)
4. [Quy tắc nghiệp vụ](#4-quy-tắc-nghiệp-vụ)
5. [Sơ đồ máy trạng thái](#5-sơ-đồ-máy-trạng-thái)
6. [Thuật toán chia khung giờ thành slot](#6-thuật-toán-chia-khung-giờ-thành-slot)
7. [Ma trận phân quyền](#7-ma-trận-phân-quyền)
8. [Ma trận thông báo](#8-ma-trận-thông-báo)
9. [Công việc tự động theo giờ](#9-công-việc-tự-động-theo-giờ)

---

## 1. Tác nhân

| Tác nhân | Mô tả | Cách trở thành |
|---|---|---|
| **Khách** | Người chưa đăng nhập | Mặc định |
| **Mentee** | Người dùng đã đăng ký, có nhu cầu được hỗ trợ | Mọi tài khoản mới đều là Mentee |
| **Mentor** | Người có kinh nghiệm, nhận mentoring. Gồm 5 nhóm: sinh viên, cựu sinh viên, giảng viên, người đi làm, đối tác doanh nghiệp | Mentee gửi đơn → Admin duyệt |
| **Admin** | Quản trị viên | Tạo bằng seed script, không có giao diện đăng ký |
| **Hệ thống** | Tác nhân phi con người: các công việc tự động theo giờ (xem mục 9) | — |

Một người dùng có thể **đồng thời** là Mentee và Mentor. Khi đó giao diện có bộ chuyển
ngữ cảnh "Tôi là Mentee / Tôi là Mentor", và các trang lịch hẹn đổi nội dung theo ngữ cảnh
đang chọn.

---

## 2. Danh sách use case

### Nhóm Tài khoản (M-01, M-02)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-01 | Đăng ký tài khoản | Khách | MUST |
| UC-02 | Xác thực email | Khách | MUST |
| UC-03 | Đăng nhập / Đăng xuất | Khách, Người dùng | MUST |
| UC-04 | Quên mật khẩu và đặt lại | Khách | MUST |
| UC-05 | Đổi mật khẩu | Người dùng | MUST |

### Nhóm Hồ sơ và Danh mục (M-03, M-04, M-05)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-06 | Cập nhật hồ sơ Mentee | Mentee | MUST |
| UC-07 | Cập nhật hồ sơ Mentor | Mentor | MUST |
| UC-08 | Quản lý kinh nghiệm của Mentor | Mentor | MUST |
| UC-09 | Quản lý chủ đề có thể hỗ trợ | Mentor | MUST |
| UC-10 | Quản lý danh mục hệ thống | Admin | MUST |

### Nhóm Tìm kiếm (M-06, M-07)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-11 | Tìm kiếm và lọc Mentor | Khách, Mentee | MUST |
| UC-12 | Xem chi tiết Mentor | Khách, Mentee | MUST |
| UC-13 | Xem danh sách đánh giá của Mentor | Khách, Mentee | MUST |

### Nhóm Lịch và Đặt hẹn (M-08 … M-12)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-14 | Thiết lập lịch rảnh và cấu hình nhận lịch | Mentor | MUST |
| UC-15 | Khai báo ngoại lệ nghỉ | Mentor | MUST |
| UC-16 | **Đặt lịch mentoring** | Mentee | MUST |
| UC-17 | Mentor xác nhận yêu cầu | Mentor | MUST |
| UC-18 | Mentor từ chối yêu cầu | Mentor | MUST |
| ~~UC-19~~ | ~~Mentor đề xuất giờ khác~~ | Mentor | **ĐÃ CẮT (16/08)** |
| ~~UC-20~~ | ~~Mentee phản hồi đề xuất giờ khác~~ | Mentee | **ĐÃ CẮT (16/08)** |
| UC-21 | Xem lịch hẹn của tôi | Mentee, Mentor | MUST |
| UC-22 | Hủy buổi hẹn | Mentee, Mentor | MUST |
| UC-23 | Đánh dấu buổi hoàn thành / vắng mặt | Mentor | MUST |

### Nhóm Đánh giá và Phát triển Mentor (M-13, M-14)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-24 | Đánh giá Mentor sau buổi hẹn | Mentee | MUST |
| UC-25 | Mentor ghi chú riêng sau buổi | Mentor | MUST |
| UC-26 | Gửi đơn đăng ký làm Mentor | Mentee | MUST |
| UC-27 | Admin duyệt / từ chối đơn | Admin | MUST |

### Nhóm Quản trị và Thông báo (M-15, M-16)

| Mã | Use case | Tác nhân | Ưu tiên |
|---|---|---|---|
| UC-28 | Quản lý người dùng, khóa / mở khóa | Admin | MUST |
| UC-29 | Quản lý trạng thái Mentor | Admin | MUST |
| UC-30 | Quản lý đánh giá, ẩn / hiện | Admin | MUST |
| UC-31 | Theo dõi buổi mentoring, hủy khi vi phạm | Admin | MUST |
| UC-32 | Xem và đọc thông báo | Người dùng | MUST |

**Tổng: 32 use case**, phủ trọn 16 nhóm chức năng MUST.

Tám use case được đặc tả chi tiết ở mục 3 là những use case có luồng phức tạp
hoặc nhiều ngoại lệ: **UC-01, UC-11, UC-14, UC-16, UC-17, UC-22, UC-24, UC-26+27**.

---

## 3. Đặc tả use case chính

### UC-01 · Đăng ký tài khoản

| | |
|---|---|
| **Tác nhân** | Khách |
| **Mục tiêu** | Tạo tài khoản để sử dụng hệ thống |
| **Tiền điều kiện** | Chưa đăng nhập; email chưa tồn tại trong hệ thống |
| **Hậu điều kiện** | Tài khoản được tạo ở trạng thái ACTIVE nhưng **chưa xác thực email**, có vai trò MENTEE |
| **Quy tắc liên quan** | BR-01, BR-02, BR-03, BR-06 |

**Luồng chính**

1. Khách mở trang Đăng ký.
2. Nhập họ tên, email, mật khẩu, nhập lại mật khẩu; tích đồng ý điều khoản.
3. Hệ thống kiểm tra định dạng email, độ mạnh mật khẩu (BR-02), hai mật khẩu khớp nhau.
4. Hệ thống kiểm tra email chưa tồn tại (BR-01).
5. Hệ thống băm mật khẩu bằng Argon2id, tạo bản ghi người dùng, gán vai trò MENTEE.
6. Hệ thống sinh token xác thực (hiệu lực 24 giờ) và gửi email chứa liên kết xác thực.
7. Hệ thống hiển thị trang "Kiểm tra hộp thư của bạn", có nút gửi lại email.

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Email đã tồn tại | Báo lỗi chung "Email hoặc mật khẩu không hợp lệ" tại form. **Không** tiết lộ email đã tồn tại để tránh dò tài khoản |
| E2 | Mật khẩu yếu | Báo lỗi ngay tại ô nhập, nêu rõ yêu cầu |
| E3 | Gửi email thất bại | Vẫn tạo tài khoản, hiện nút "Gửi lại email xác thực"; ghi log lỗi |
| E4 | Bấm gửi lại quá 3 lần trong 15 phút | Chặn tạm, hiện thông báo chờ |
| E5 | Token xác thực hết hạn (UC-02) | Hiện trang lỗi kèm nút xin liên kết mới |

---

### UC-11 · Tìm kiếm và lọc Mentor

| | |
|---|---|
| **Tác nhân** | Khách, Mentee |
| **Mục tiêu** | Tìm được mentor phù hợp với nhu cầu |
| **Tiền điều kiện** | Không cần đăng nhập |
| **Hậu điều kiện** | Danh sách mentor phù hợp, có phân trang |
| **Quy tắc liên quan** | BR-19, BR-20, BR-21, BR-22, BR-23, BR-80 |

**Luồng chính**

1. Người dùng mở trang Tìm kiếm Mentor.
2. Hệ thống hiển thị danh sách mentor đủ điều kiện xuất hiện (BR-20), sắp xếp mặc định
   theo BR-21, mỗi trang 20 người (BR-22).
3. Người dùng nhập từ khóa (khớp với họ tên, tiêu đề nghề nghiệp, tên công ty) và/hoặc
   chọn các bộ lọc:
   - Lĩnh vực mentoring (nhiều lựa chọn)
   - Kỹ năng (nhiều lựa chọn)
   - Chuyên ngành
   - Loại mentor: sinh viên / cựu sinh viên / giảng viên / người đi làm / đối tác doanh nghiệp
   - Số năm kinh nghiệm tối thiểu
   - Điểm đánh giá tối thiểu
   - Hình thức nhận: online / offline
4. Người dùng bấm Áp dụng. Hệ thống trả kết quả kèm tổng số mentor tìm thấy.
5. Mỗi thẻ mentor hiển thị: ảnh, họ tên, tiêu đề nghề nghiệp, loại mentor,
   tối đa 3 lĩnh vực, điểm trung bình và số đánh giá, số buổi đã hoàn thành.
6. Người dùng có thể đổi cách sắp xếp: điểm cao nhất / nhiều buổi nhất / mới tham gia.
7. Bộ lọc được đồng bộ vào URL để chia sẻ và tải lại được.

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Không có kết quả | Hiện trạng thái rỗng, gợi ý bỏ bớt bộ lọc, kèm danh sách 4 mentor có điểm cao nhất |
| E2 | Mentor có dưới 3 đánh giá | Hiện "Chưa đủ đánh giá" thay cho số điểm (BR-23) |
| E3 | Bộ lọc chứa danh mục đã bị ngưng sử dụng | Bỏ qua giá trị đó, hiện chú thích "Một số bộ lọc không còn khả dụng" (BR-19) |
| E4 | Khách bấm Đặt lịch | Chuyển tới trang đăng nhập, sau khi đăng nhập quay lại đúng trang mentor đang xem |

---

### UC-14 · Thiết lập lịch rảnh và cấu hình nhận lịch

| | |
|---|---|
| **Tác nhân** | Mentor |
| **Mục tiêu** | Khai báo thời gian và điều kiện nhận mentoring |
| **Tiền điều kiện** | Đã đăng nhập, có vai trò MENTOR, hồ sơ mentor ở trạng thái ACTIVE |
| **Hậu điều kiện** | Cấu hình được lưu; khung giờ trống của mentor hiển thị được cho mentee |
| **Quy tắc liên quan** | BR-24 … BR-32 |

**Luồng chính**

1. Mentor mở trang Lịch rảnh của tôi.
2. **Khai khung giờ lặp theo tuần**: với mỗi ngày trong tuần, thêm một hoặc nhiều
   khung giờ (giờ bắt đầu – giờ kết thúc). Ví dụ: Thứ 3 và Thứ 5, 19:00–21:30.
3. Hệ thống kiểm tra: mỗi khung giờ phải dài **ít nhất bằng thời lượng buổi** đã chọn;
   các khung trong cùng một ngày không chồng lấn nhau (BR-24).
   *Gợi ý hiển thị cho mentor:* muốn có thời gian nghỉ giữa hai buổi thì khai hai khung
   rời nhau, ví dụ 19:00–19:45 và 20:00–20:45, thay vì một khung dài liên tục.
4. **Cấu hình nhận lịch**:
   - Thời lượng buổi: chọn **đúng một** mức trong 30 / 45 / 60 phút, áp dụng cho mọi buổi (BR-25)
   - Hình thức nhận: Online / Offline tại trường / Cả hai
   - Nếu nhận Online: nhập link họp mặc định (Google Meet, Zoom…) — bắt buộc (BR-32)
   - Nếu nhận Offline: nhập địa điểm mặc định, ví dụ "Sảnh nhà A2, NEU" — bắt buộc (BR-32)
   - Công tắc **Tự động xác nhận lịch hẹn**
5. Mentor bấm Lưu. Hệ thống hiển thị bản xem trước lịch trống 2 tuần tới để mentor
   kiểm tra kết quả khai báo có đúng như mong đợi.

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Hai khung giờ trong cùng ngày chồng nhau | Chặn lưu, tô đỏ khung bị chồng |
| E2 | Khung giờ ngắn hơn thời lượng buổi đã chọn | Chặn lưu, nêu rõ khung phải dài tối thiểu bao nhiêu phút (BR-24) |
| E3 | Chưa chọn thời lượng buổi | Chặn lưu, yêu cầu chọn một trong ba mức |
| E3b | Đổi thời lượng khi đã có buổi hẹn | Cho phép. Các buổi đã tạo **giữ nguyên** thời lượng cũ vì buổi hẹn lưu giờ bắt đầu và giờ kết thúc riêng. Thời lượng mới chỉ áp cho buổi đặt sau đó (BR-25) |
| E3c | Đổi thời lượng khiến một khung giờ trở nên ngắn hơn thời lượng mới | Cho lưu, nhưng cảnh báo: "N khung giờ hiện không đủ dài cho buổi *X* phút và sẽ không sinh ra slot nào" |
| E4 | Chọn nhận Online nhưng chưa có link họp | Chặn lưu |
| E5 | **Thu hẹp khung giờ mà trong đó đã có buổi hẹn PENDING/CONFIRMED** | Vẫn cho lưu. Các buổi đã có **không bị ảnh hưởng** (BR-31). Hiện cảnh báo: "Bạn còn N buổi đã đặt nằm ngoài khung giờ mới. Các buổi này vẫn giữ nguyên." |
| E6 | Xóa toàn bộ khung giờ | Cho phép. Mentor không còn lịch trống, không nhận yêu cầu mới, nhưng vẫn hiện trong tìm kiếm với chú thích "Hiện chưa mở lịch" |

---

### UC-16 · Đặt lịch mentoring ★ use case trọng tâm

| | |
|---|---|
| **Tác nhân** | Mentee |
| **Mục tiêu** | Đặt được một buổi mentoring 1-1 với mentor đã chọn |
| **Tiền điều kiện** | Đã đăng nhập, đã xác thực email, tài khoản không bị khóa, mentor đang ACTIVE và có khung giờ trống, mentee không phải chính mentor đó |
| **Hậu điều kiện** | Một buổi hẹn được tạo ở trạng thái **PENDING** (hoặc **CONFIRMED** nếu mentor bật tự động xác nhận); khung giờ đó không còn ai đặt được |
| **Quy tắc liên quan** | BR-28, BR-29, BR-33 … BR-42 |

**Luồng chính** — wizard 3 bước

**Bước 1 — Chọn chủ đề**
1. Mentee bấm "Đặt lịch" tại trang chi tiết mentor.
2. Hệ thống hiện danh sách chủ đề mentor đã khai (mỗi chủ đề có tên lĩnh vực + tiêu đề),
   kèm lựa chọn cuối cùng là **"Chủ đề khác"**.
3. Mentee chọn một chủ đề. Nếu chọn "Chủ đề khác" thì nhập tên chủ đề, tối đa 200 ký tự (BR-38).

**Bước 2 — Chọn giờ và hình thức**
4. Hệ thống gọi hàm chia khung giờ thành slot (mục 6), trả về các slot trong 4 tuần tới
   (BR-29). Mọi slot đều có độ dài bằng nhau, đúng bằng thời lượng cố định của mentor,
   nên mentee **không phải chọn thời lượng** — chỉ cần xem và chọn giờ.
5. Giao diện: chọn ngày trước, sau đó hiện các slot của ngày đó dạng danh sách dọc.
   Ghi rõ "Giờ Việt Nam (GMT+7)" và ghi rõ thời lượng buổi, ví dụ "45 phút".
   Slot đã có người đặt hoặc cách hiện tại dưới 12 giờ (BR-28) vẫn hiện nhưng bị gạch mờ.
6. Mentee chọn một slot khả dụng.
7. Mentee chọn hình thức trong các hình thức mentor nhận (BR-41). Nếu chọn Offline,
   hệ thống hiện địa điểm mặc định của mentor để mentee biết trước.
8. Mentee bấm Tiếp tục. Hệ thống **giữ chỗ slot đó 10 phút** cho mentee (BR-36).
   Nếu mentee đang giữ một slot khác thì lượt giữ chỗ cũ được nhả ra (BR-36b).

**Bước 3 — Mô tả nhu cầu**

> Đồng hồ đếm ngược hiện ở đầu bước này: *"Giờ hẹn được giữ cho bạn trong 09:47"*.
> Còn dưới 2 phút thì chuyển màu cảnh báo.

9. Mentee nhập:
   - Mục tiêu mong muốn đạt được — bắt buộc, ít nhất 20 ký tự (BR-39)
   - Nội dung cần hỗ trợ — bắt buộc, ít nhất 20 ký tự
   - Lời nhắn cho mentor — không bắt buộc
10. Thẻ tóm tắt luôn hiện bên cạnh: mentor, chủ đề, ngày giờ, thời lượng, hình thức.
11. Mentee bấm Gửi yêu cầu.

**Xử lý phía hệ thống**
12. Kiểm tra hạn mức: mentee đang có tối đa 3 yêu cầu ở trạng thái chờ (BR-35).
13. Mở giao dịch:
    - Xóa các lượt giữ chỗ đã hết hạn của mentor này
    - Kiểm tra lượt giữ chỗ của mentee cho slot này còn hiệu lực (BR-36)
    - Ghi bản ghi buổi hẹn. **Ràng buộc `EXCLUDE` của PostgreSQL** đảm bảo không có buổi
      nào của cùng mentor — hoặc cùng mentee — bị chồng lấn thời gian (BR-37)
    - Xóa lượt giữ chỗ vừa dùng
14. Nếu mentor bật tự động xác nhận → trạng thái **CONFIRMED**, gán link họp / địa điểm
    mặc định của mentor. Nếu không → trạng thái **PENDING** (BR-40).
15. Sinh thông báo cho mentor; sinh thông báo xác nhận cho mentee.
16. Hiện trang kết quả kèm nút "Xem lịch hẹn của tôi".

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Chưa đăng nhập | Chuyển sang đăng nhập, giữ lại ngữ cảnh mentor đang xem, quay lại đúng chỗ sau khi đăng nhập |
| E2 | Chưa xác thực email | Chặn ở bước 1, hiện nhắc xác thực kèm nút gửi lại email |
| E3 | Mentee đặt lịch với chính mình | Không hiện nút Đặt lịch; nếu gọi API trực tiếp thì trả lỗi 403 (BR-34) |
| E4 | Slot mentee vừa chọn đã bị người khác giữ chỗ trước | Chặn ngay ở bước 8, không cho sang bước 3. Hiện thông báo "Giờ này vừa có người chọn, bạn chọn giúp giờ khác nhé" và làm mới lịch |
| E5 | **Hết 10 phút giữ chỗ** trong lúc mentee đang điền bước 3 | Nhả slot. Hiện hộp thoại "Đã hết thời gian giữ chỗ", đưa mentee về bước 2 với lịch đã làm mới, **giữ nguyên toàn bộ dữ liệu đã nhập** ở bước 1 và bước 3. Nếu slot cũ vẫn còn trống, hệ thống chọn sẵn lại slot đó để mentee chỉ cần bấm tiếp tục |
| E6 | Slot bị người khác đặt xong trước, dù mentee đang giữ chỗ (trường hợp biên khi lượt giữ chỗ vừa hết hạn đúng lúc gửi) | Ràng buộc DB từ chối (mã lỗi `23P01`). Xử lý giống E5 |
| E7 | Vượt hạn mức 3 yêu cầu đang chờ | Chặn ở bước 11, nêu rõ số hiện tại và mức tối đa, kèm liên kết tới trang lịch hẹn để mentee tự hủy bớt |
| E8 | Mentor bị Admin tạm ngưng giữa lúc đang đặt | Chặn, hiện thông báo mentor tạm không nhận lịch, nhả lượt giữ chỗ |
| E9 | Mentor không có slot khả dụng nào trong 4 tuần | Bước 2 hiện trạng thái rỗng: "Mentor chưa mở lịch trong 4 tuần tới", kèm gợi ý mentor tương tự |
| E10 | Mentee đã có buổi hẹn khác trùng giờ với mentor khác | Ràng buộc DB từ chối; thông báo "Bạn đã có lịch hẹn khác vào giờ này" |
| E11 | Mentee bỏ ngang, đóng tab ở bước 3 | Lượt giữ chỗ tự hết hiệu lực sau 10 phút; công việc tự động J-01 dọn bản ghi |

> **Ghi chú thiết kế — hai lớp bảo vệ khác nhau.** Cơ chế giữ chỗ và ràng buộc `EXCLUDE`
> giải quyết hai vấn đề khác nhau, không thay thế nhau:
>
> - **Giữ chỗ** bảo vệ *trải nghiệm*: mentee dành 2 phút viết mục tiêu mà mất chỗ thì rất
>   khó chịu. Nó giảm khả năng xảy ra tranh chấp, nhưng bản thân nó **không** bảo đảm được
>   tính đúng đắn vì vẫn có khe hở ở thời điểm lượt giữ chỗ hết hạn.
> - **Ràng buộc `EXCLUDE`** bảo đảm *tính đúng đắn*: kể cả khi mọi cơ chế phía trên thất
>   bại, database vẫn từ chối bản ghi thứ hai. Đây là lớp cuối, không thể bỏ.
>
> Đây là một ví dụ tốt để trình bày trong báo cáo: phân biệt giữa biện pháp cải thiện trải
> nghiệm và biện pháp bảo đảm tính toàn vẹn dữ liệu.

---

### UC-17 · Mentor xác nhận yêu cầu

| | |
|---|---|
| **Tác nhân** | Mentor |
| **Mục tiêu** | Chốt buổi hẹn với mentee |
| **Tiền điều kiện** | Buổi hẹn đang ở trạng thái PENDING và thuộc về mentor đang đăng nhập |
| **Hậu điều kiện** | Buổi hẹn chuyển sang CONFIRMED, có link họp hoặc địa điểm cụ thể |
| **Quy tắc liên quan** | BR-43, BR-47 |

**Luồng chính**

1. Mentor mở trang Lịch hẹn của tôi, tab **Chờ xác nhận**.
2. Mỗi thẻ yêu cầu hiển thị: ảnh và họ tên mentee, khóa/chuyên ngành, chủ đề,
   mục tiêu, nội dung cần hỗ trợ, lời nhắn, ngày giờ, thời lượng, hình thức,
   thời điểm gửi, và **thời gian còn lại trước khi yêu cầu tự hết hạn**.
3. Mentor có thể bấm vào tên mentee để xem hồ sơ đầy đủ.
4. Mentor bấm **Xác nhận**.
5. Hệ thống hiện hộp thoại:
   - Nếu hình thức là Online: ô link họp, điền sẵn link mặc định, cho sửa — bắt buộc có (BR-47)
   - Nếu hình thức là Offline: ô địa điểm, điền sẵn địa điểm mặc định, cho sửa — bắt buộc có
   - Ô ghi chú gửi kèm cho mentee, không bắt buộc
6. Mentor xác nhận. Buổi hẹn chuyển **CONFIRMED**, ghi `confirmed_at`.
7. Sinh thông báo cho mentee. Buổi hẹn chuyển sang tab **Sắp tới** của cả hai bên.

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Yêu cầu đã hết hạn trước khi mentor bấm | Trả lỗi "Yêu cầu đã hết hạn", làm mới danh sách |
| E2 | Mentee đã tự hủy trước đó | Trả lỗi "Mentee đã hủy yêu cầu này", làm mới danh sách |
| E3 | Giờ hẹn đã trôi qua | Không cho xác nhận; hệ thống đã tự chuyển sang EXPIRED (BR-45) |
| E4 | Mentor để trống link họp với buổi Online | Chặn, yêu cầu nhập |
| E5 | Mentor bị Admin tạm ngưng | Chặn mọi hành động xác nhận; các yêu cầu PENDING vẫn nằm đó đến khi hết hạn |

---

### UC-22 · Hủy buổi hẹn

| | |
|---|---|
| **Tác nhân** | Mentee hoặc Mentor (bên nào cũng được) |
| **Mục tiêu** | Hủy buổi hẹn không thể tham gia |
| **Tiền điều kiện** | Buổi hẹn ở trạng thái PENDING, CONFIRMED hoặc RESCHEDULE_PROPOSED; **còn ít nhất 24 giờ** trước giờ bắt đầu |
| **Hậu điều kiện** | Buổi hẹn chuyển CANCELLED; khung giờ được trả về trống; bên còn lại được thông báo |
| **Quy tắc liên quan** | BR-48, BR-49, BR-50, BR-51 |

**Luồng chính**

1. Người dùng mở buổi hẹn ở tab Chờ xác nhận hoặc Sắp tới, bấm **Hủy buổi hẹn**.
2. Hệ thống hiện hộp thoại kèm cảnh báo: "Bên còn lại sẽ được thông báo. Bạn không thể
   hoàn tác thao tác này." Yêu cầu nhập lý do, ít nhất 10 ký tự (BR-49).
3. Người dùng nhập lý do, xác nhận.
4. Hệ thống chuyển trạng thái CANCELLED, ghi `cancelled_by`, `cancel_reason`,
   `cancelled_at`; **trả khung giờ về trạng thái trống ngay** (BR-50).
5. Sinh thông báo cho bên còn lại, nêu rõ ai hủy và lý do.
6. Buổi hẹn chuyển sang tab **Đã qua** với nhãn "Đã hủy".
7. Hệ thống tăng bộ đếm số lần hủy 30 ngày gần nhất của người hủy. Nếu đạt 3 lần,
   sinh cảnh báo trong khu vực quản trị (BR-51).

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Còn dưới 24 giờ trước giờ hẹn | Vô hiệu hóa nút Hủy, hiện chú thích "Chỉ hủy được khi còn ít nhất 24 giờ. Vui lòng liên hệ trực tiếp với bên còn lại." |
| E2 | Buổi đã COMPLETED / CANCELLED / EXPIRED | Không hiện nút Hủy |
| E3 | Hai bên cùng bấm hủy gần như đồng thời | Người bấm sau nhận thông báo "Buổi hẹn đã được hủy", làm mới màn hình |
| E4 | Người dùng muốn **đổi giờ** | Hệ thống **không hỗ trợ đổi giờ trực tiếp** (BR-56). Hộp thoại hủy gợi ý: "Muốn đổi giờ? Hãy hủy buổi này rồi đặt lại giờ mới." |
| E5 | Admin hủy do vi phạm | Đi qua UC-31, không áp điều kiện 24 giờ, ghi rõ người hủy là Admin |

---

### UC-24 · Đánh giá Mentor sau buổi hẹn

| | |
|---|---|
| **Tác nhân** | Mentee |
| **Mục tiêu** | Ghi nhận chất lượng buổi mentoring |
| **Tiền điều kiện** | Buổi hẹn ở trạng thái COMPLETED; mentee là người tham gia buổi đó; buổi chưa có đánh giá |
| **Hậu điều kiện** | Đánh giá được lưu; điểm trung bình và số đánh giá của mentor được cập nhật |
| **Quy tắc liên quan** | BR-57 … BR-62 |

**Luồng chính**

1. Mentee mở tab **Chờ đánh giá** ở trang Lịch hẹn của tôi (hoặc bấm từ thông báo).
2. Hệ thống hiện thông tin buổi hẹn và form đánh giá.
3. Mentee chọn số sao từ 1 đến 5 — bắt buộc, số nguyên (BR-59).
4. Mentee nhập nhận xét, tối đa 1000 ký tự — không bắt buộc.
5. Mentee bấm Gửi.
6. Trong một giao dịch, hệ thống ghi đánh giá và **tính lại** `rating_avg`, `rating_count`
   của mentor, chỉ tính các đánh giá không bị ẩn (BR-61, BR-62).
7. Buổi hẹn rời khỏi tab Chờ đánh giá. **Không sinh thông báo riêng cho mentor** —
   xem ghi chú cuối mục 8 và nhật ký thay đổi bản 1.8.
8. Trong 24 giờ đầu, mentee thấy nút **Sửa đánh giá**; sau đó đánh giá bị khóa (BR-60).

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Buổi hẹn ở trạng thái NO_SHOW | Không cho đánh giá (BR-54) |
| E2 | Buổi hẹn đã có đánh giá | Chuyển sang chế độ xem/sửa nếu còn trong 24 giờ, ngược lại chỉ xem (BR-58) |
| E3 | Quá 24 giờ mà mentee muốn sửa | Chặn, nêu rõ đã hết thời gian sửa |
| E4 | Mentee không đánh giá | Không có ràng buộc bắt buộc. Buổi hẹn tự rời khỏi tab Chờ đánh giá sau 14 ngày |
| E5 | Đánh giá bị Admin ẩn | Mentee vẫn thấy đánh giá của mình kèm nhãn "Đã bị ẩn bởi quản trị viên"; không hiện công khai; không tính vào điểm |

---

### UC-26 + UC-27 · Đăng ký làm Mentor và Admin duyệt

| | |
|---|---|
| **Tác nhân** | Mentee (UC-26), Admin (UC-27) |
| **Mục tiêu** | Chuyển một Mentee thành Mentor — nghiệp vụ đặc trưng của đề tài |
| **Tiền điều kiện** | Người dùng đã xác thực email, chưa có vai trò MENTOR, không có đơn nào đang chờ |
| **Hậu điều kiện** | Nếu được duyệt: người dùng có thêm vai trò MENTOR và hồ sơ mentor ở trạng thái ACTIVE |
| **Quy tắc liên quan** | BR-14, BR-64 … BR-69 |

**Luồng chính — UC-26 (Mentee gửi đơn)**

1. Mentee bấm "Đăng ký trở thành Mentor".
2. Hệ thống hiện **danh sách điều kiện dạng checklist**, tự kiểm tra và tick từng dòng (BR-14):
   - [ ] Chọn loại mentor
   - [ ] Có tiêu đề nghề nghiệp
   - [ ] Giới thiệu bản thân từ 100 ký tự trở lên
   - [ ] Có ít nhất 1 kinh nghiệm (học tập / làm việc / thực tập)
   - [ ] Chọn ít nhất 1 lĩnh vực mentoring
   - [ ] Chọn ít nhất 1 kỹ năng
   - [ ] Khai ít nhất 1 chủ đề có thể hỗ trợ
3. Dòng nào chưa đạt thì hiện nút "Bổ sung ngay" dẫn thẳng tới đúng phần cần sửa
   trong trang hồ sơ.
4. Khi đủ toàn bộ điều kiện, nút Gửi đơn được mở. Mentee nhập thêm phần
   "Lý do muốn trở thành Mentor" và gửi.
5. Hệ thống tạo đơn ở trạng thái PENDING, **lưu bản chụp hồ sơ dạng JSON** tại thời
   điểm gửi (BR-66). ~~Sinh thông báo cho Admin.~~ — **ĐÃ CẮT**, xem nhật ký 1.9.
6. Mentee thấy trạng thái "Đơn đang được xem xét" trên trang hồ sơ.

**Luồng chính — UC-27 (Admin duyệt)**

7. Admin mở màn hình A-04 Duyệt đơn đăng ký Mentor.
8. Admin mở một đơn, xem bản chụp hồ sơ, lý do đăng ký, và thông tin tài khoản
   (ngày tham gia, số buổi đã tham gia với vai trò mentee).
9. Admin chọn một trong hai:
   - **Duyệt** → cấp vai trò MENTOR, tạo hồ sơ mentor ở trạng thái ACTIVE,
     ghi `approved_at` và `reviewed_by` (BR-68). Thông báo cho người dùng kèm hướng dẫn
     bước tiếp theo là thiết lập lịch rảnh.
   - **Từ chối** → nhập lý do bắt buộc, đơn chuyển REJECTED (BR-67). Thông báo cho
     người dùng kèm lý do và mốc thời gian được nộp lại.

**Luồng ngoại lệ**

| Mã | Tình huống | Xử lý |
|---|---|---|
| E1 | Hồ sơ chưa đủ điều kiện | Nút Gửi đơn bị vô hiệu hóa; checklist chỉ rõ thiếu gì |
| E2 | Đã có đơn PENDING | Không cho gửi đơn mới (BR-64) |
| E3 | Đã là Mentor | Ẩn hoàn toàn chức năng đăng ký (BR-69) |
| E4 | Bị từ chối và muốn nộp lại ngay | Chặn, nêu rõ ngày được nộp lại — sau 7 ngày kể từ khi bị từ chối (BR-67) |
| E5 | Người dùng sửa hồ sơ sau khi gửi đơn | Admin vẫn xem bản chụp lúc gửi; giao diện hiện chú thích "Hồ sơ đã được cập nhật sau khi gửi đơn" kèm liên kết xem hồ sơ hiện tại |
| E6 | Tài khoản bị khóa khi đơn đang chờ | Đơn tự chuyển sang REJECTED với lý do hệ thống |

---

## 4. Quy tắc nghiệp vụ

> Đây là **nguồn chân lý duy nhất** cho mọi con số trong hệ thống. Khi lập trình,
> mỗi lần cần một ngưỡng hoặc điều kiện, phải tra ở đây; nếu chưa có thì bổ sung
> vào tài liệu này trước, rồi mới viết code.

### 4.1 Tài khoản và bảo mật

| Mã | Quy tắc |
|---|---|
| BR-01 | Email là duy nhất toàn hệ thống, so sánh không phân biệt chữ hoa/thường |
| BR-02 | Mật khẩu tối thiểu 8 ký tự, có cả chữ và số; băm bằng Argon2id; không bao giờ ghi log |
| BR-03 | Phải xác thực email trước khi được đặt lịch hoặc gửi đơn làm mentor. Liên kết xác thực hiệu lực 24 giờ, dùng một lần |
| BR-04 | Liên kết đặt lại mật khẩu hiệu lực 1 giờ, dùng một lần; dùng rồi thì thu hồi toàn bộ refresh token |
| BR-05 | Sai mật khẩu 5 lần trong 15 phút → tạm chặn đăng nhập 15 phút cho email đó |
| BR-06 | Tài khoản mới mặc định có đúng một vai trò: MENTEE |
| BR-07 | Tài khoản LOCKED không đăng nhập được và không xuất hiện ở bất kỳ danh sách công khai nào |
| BR-08 | Access token hiệu lực 15 phút; refresh token 7 ngày, quay vòng mỗi lần dùng, thu hồi khi đăng xuất hoặc khi tài khoản bị khóa |
| BR-09 | Không có giao diện tạo tài khoản Admin. Admin chỉ được tạo bằng seed script |
| BR-10 | Admin không thể tự khóa hoặc tự hạ quyền chính mình |
| BR-79 | Trong phạm vi đề tài **không có chức năng xóa tài khoản**. Trường hợp cần dừng hoạt động thì dùng khóa tài khoản |

### 4.2 Hồ sơ

| Mã | Quy tắc |
|---|---|
| BR-11 | Ảnh đại diện **không bắt buộc** — không có ảnh thì hệ thống hiện chữ cái đầu của tên. Nếu tải lên: tối đa **2 MB**, định dạng **jpg / png / webp**, kiểm định dạng bằng chữ ký nhị phân của tệp chứ không tin phần mở rộng hay `Content-Type` do client khai. Lưu trên đĩa của máy chạy backend (QĐ-16), DB chỉ giữ đường dẫn. Người dùng đổi hoặc xóa ảnh được bất cứ lúc nào; đổi ảnh thì tệp cũ bị xóa để không tích rác |
| BR-12 | Giới thiệu bản thân: Mentee tối đa 1000 ký tự, Mentor tối đa 2000 ký tự |
| BR-13 | Khóa và chuyên ngành của Mentee **không bắt buộc** và **không được xác thực** (theo QĐ-08) |
| BR-14 | Hồ sơ đủ điều kiện gửi đơn làm Mentor phải có đồng thời: **loại mentor**, **tiêu đề nghề nghiệp**, **giới thiệu ≥ 100 ký tự**, **≥ 1 kinh nghiệm**, **≥ 1 lĩnh vực mentoring**, **≥ 1 kỹ năng**, **≥ 1 chủ đề có thể hỗ trợ**. *Ảnh đại diện đã được bỏ khỏi danh sách này — xem nhật ký thay đổi bản 1.4.* |
| BR-15 | Mỗi kinh nghiệm phải có ngày bắt đầu ≤ ngày kết thúc; để trống ngày kết thúc nghĩa là "đang làm/đang học" |
| BR-16 | Mỗi mentor khai tối đa 10 chủ đề có thể hỗ trợ |

### 4.3 Danh mục hệ thống

| Mã | Quy tắc |
|---|---|
| BR-17 | Tên danh mục là duy nhất trong cùng loại, so sánh không phân biệt hoa/thường |
| BR-18 | Không xóa cứng danh mục đang được sử dụng. Chỉ chuyển sang trạng thái "ngưng sử dụng" |
| BR-19 | Danh mục đã ngưng sử dụng: vẫn hiện ở các hồ sơ đã chọn trước đó, nhưng không xuất hiện cho lựa chọn mới và không xuất hiện trong bộ lọc tìm kiếm |

### 4.4 Tìm kiếm mentor

| Mã | Quy tắc |
|---|---|
| BR-20 | Chỉ hiện mentor thỏa đồng thời: hồ sơ mentor ACTIVE, tài khoản ACTIVE, email đã xác thực |
| BR-21 | Sắp xếp mặc định: điểm trung bình giảm dần, sau đó số buổi đã hoàn thành giảm dần, sau đó ngày tham gia mới nhất |
| BR-22 | 20 mentor mỗi trang |
| BR-23 | Điểm trung bình chỉ tính từ đánh giá **không bị ẩn**. Mentor có dưới 3 đánh giá thì hiển thị "Chưa đủ đánh giá" thay cho số điểm, và bị xếp sau khi sắp xếp theo điểm |
| BR-80 | Mọi danh sách trong hệ thống mặc định phân trang 20 bản ghi mỗi trang |

### 4.5 Lịch rảnh của Mentor

| Mã | Quy tắc |
|---|---|
| BR-24 | Mỗi khung giờ rảnh phải dài **tối thiểu bằng thời lượng buổi** mà mentor đã chọn. Các khung trong cùng một ngày trong tuần không được chồng lấn |
| BR-25 | Mentor chọn **đúng một** thời lượng cố định trong 30 / 45 / 60 phút, áp dụng cho mọi buổi của mình. Mentee không chọn thời lượng. Khi mentor đổi thời lượng, các buổi hẹn đã tạo giữ nguyên giờ bắt đầu và giờ kết thúc cũ; thời lượng mới chỉ áp cho buổi đặt sau đó |
| BR-26 | **Không có thời gian nghỉ tự động giữa hai buổi.** Mentor muốn nghỉ thì tự khai các khung giờ rời nhau |
| BR-27 | Một khung giờ được chia thành **các ô liên tiếp, không chồng lấn**, mỗi ô dài đúng bằng thời lượng buổi. Phần dư cuối khung không đủ một ô thì bỏ. Không có bước trượt |
| BR-28 | Chỉ được đặt buổi cách thời điểm hiện tại tối thiểu **12 giờ** |
| BR-29 | Chỉ hiện lịch trống trong **4 tuần (28 ngày)** kể từ hôm nay |
| BR-30 | Ngoại lệ nghỉ khai theo một ngày hoặc một khoảng ngày; toàn bộ khung giờ trong phạm vi đó bị vô hiệu |
| BR-31 | Sửa hoặc xóa khung giờ rảnh **không ảnh hưởng** tới buổi hẹn đã ở trạng thái PENDING hoặc CONFIRMED |
| BR-32 | Mentor nhận hình thức Online thì bắt buộc có link họp mặc định; nhận Offline thì bắt buộc có địa điểm mặc định |
| BR-32b | Buổi hẹn lưu **giờ bắt đầu và giờ kết thúc riêng của nó**, không tham chiếu tới cấu hình thời lượng hiện tại của mentor. Nhờ vậy mentor đổi cấu hình không làm sai lệch dữ liệu lịch sử |

### 4.6 Đặt lịch

| Mã | Quy tắc |
|---|---|
| BR-33 | Chỉ người dùng đã xác thực email và tài khoản ACTIVE được đặt lịch |
| BR-34 | Không được đặt lịch với chính mình |
| BR-35 | Mỗi mentee có tối đa **3** buổi ở trạng thái PENDING trên toàn hệ thống |
| BR-36 | Khi mentee chuyển từ bước chọn giờ sang bước mô tả nhu cầu, slot được **giữ chỗ 10 phút** riêng cho mentee đó, có đồng hồ đếm ngược trên giao diện. Hết thời gian thì lượt giữ chỗ mất hiệu lực và slot trở lại trống |
| BR-36b | Mỗi mentee chỉ giữ được **một** slot tại một thời điểm. Chọn slot mới thì lượt giữ chỗ cũ tự được nhả |
| BR-36c | Khi tính danh sách slot khả dụng, lượt giữ chỗ **của chính mentee đang xem** không làm slot đó thành không khả dụng — nếu không, mentee quay lại bước chọn giờ sẽ thấy chính slot mình đang giữ bị gạch mờ |
| BR-36d | Giữ chỗ là biện pháp **cải thiện trải nghiệm**, không phải biện pháp bảo đảm tính đúng đắn. Tính đúng đắn do BR-37 bảo đảm. Không được bỏ BR-37 vì đã có BR-36 |
| BR-37 | Chống trùng giờ thực thi ở **tầng database** bằng ràng buộc `EXCLUDE` trên `tstzrange`, áp riêng cho mentor và cho mentee. Không dựa vào kiểm tra ở tầng ứng dụng |
| BR-38 | Chủ đề buổi hẹn: chọn từ danh sách chủ đề của mentor, hoặc chọn "Chủ đề khác" rồi tự nhập tối đa 200 ký tự |
| BR-39 | Mục tiêu và Nội dung cần hỗ trợ đều bắt buộc, mỗi phần tối thiểu 20 và tối đa 1000 ký tự. Lời nhắn không bắt buộc, tối đa 1000 ký tự |
| BR-40 | Mentor bật tự động xác nhận → buổi hẹn được tạo ở trạng thái CONFIRMED. Ngược lại → PENDING |
| BR-41 | Hình thức mentee chọn phải nằm trong các hình thức mentor nhận |
| BR-42 | Thời lượng buổi do cấu hình của mentor quyết định, mentee không chọn. Backend luôn tính giờ kết thúc từ giờ bắt đầu cộng thời lượng của mentor, **không** nhận giờ kết thúc từ phía client |

### 4.7 Mentor phản hồi

| Mã | Quy tắc |
|---|---|
| BR-43 | Chỉ mentor của buổi hẹn đó được phản hồi, và chỉ khi buổi ở trạng thái PENDING |
| BR-44 | Từ chối bắt buộc nêu lý do, tối thiểu 10 ký tự |
| BR-45 | Yêu cầu tự hết hạn (EXPIRED) khi xảy ra điều nào đến trước: đủ **72 giờ** kể từ lúc gửi, hoặc còn **2 giờ** trước giờ bắt đầu buổi hẹn |
| ~~BR-46~~ | ~~Đề xuất giờ khác: mentor chọn một khung giờ trống khác của mình…~~ **ĐÃ CẮT (16/08)** — Mentor muốn đổi giờ thì từ chối kèm lời nhắn để Mentee đặt lại, giống cách xử lý của BR-56 với buổi đã xác nhận |
| BR-47 | Khi xác nhận: buổi Online bắt buộc có link họp, buổi Offline bắt buộc có địa điểm |

### 4.8 Vòng đời buổi hẹn

| Mã | Quy tắc |
|---|---|
| BR-48 | Chỉ hủy được khi buổi ở PENDING, CONFIRMED hoặc RESCHEDULE_PROPOSED **và** còn tối thiểu 24 giờ trước giờ bắt đầu |
| BR-49 | Hủy bắt buộc nêu lý do tối thiểu 10 ký tự; lưu lại người hủy và thời điểm hủy |
| BR-50 | Hủy làm khung giờ được trả về trạng thái trống ngay lập tức |
| BR-51 | Hệ thống đếm số lần hủy trong 30 ngày gần nhất của mỗi người. Đạt 3 lần thì sinh cảnh báo trong khu vực quản trị (không tự động xử phạt) |
| BR-52 | Chỉ mentor được đánh dấu buổi hoàn thành, và chỉ sau giờ kết thúc |
| BR-53 | Sau **48 giờ** kể từ giờ kết thúc mà buổi vẫn ở CONFIRMED thì hệ thống tự chuyển sang COMPLETED |
| BR-54 | Trong 48 giờ đó, mentor có thể đánh dấu NO_SHOW kèm lý do. Buổi NO_SHOW **không được đánh giá** và **không tính** vào số buổi hoàn thành |
| BR-55 | Buổi chuyển COMPLETED thì tăng 1 vào số buổi hoàn thành của cả mentor và mentee |
| BR-56 | **Không hỗ trợ đổi giờ trực tiếp** cho buổi đã CONFIRMED. Muốn đổi thì hủy và đặt lại |

### 4.9 Đánh giá

| Mã | Quy tắc |
|---|---|
| BR-57 | Chỉ mentee của buổi COMPLETED được đánh giá mentor của buổi đó |
| BR-58 | Mỗi buổi hẹn có tối đa một đánh giá |
| BR-59 | Số sao là số nguyên từ 1 đến 5, bắt buộc. Nhận xét tối đa 1000 ký tự, không bắt buộc |
| BR-60 | Được sửa đánh giá trong 24 giờ kể từ khi gửi; sau đó bị khóa |
| BR-61 | Đánh giá bị ẩn không hiện công khai và không tính vào điểm trung bình. Chủ đánh giá vẫn thấy đánh giá của mình kèm nhãn đã bị ẩn |
| BR-62 | Mỗi lần thêm / sửa / ẩn / hiện lại đánh giá đều phải tính lại `rating_avg` và `rating_count` **trong cùng một giao dịch** |
| BR-63 | Mentor **không** đánh giá mentee. Mentor chỉ ghi được ghi chú riêng sau buổi, tối đa 1000 ký tự, chỉ mentor đó và Admin xem được |

### 4.10 Đơn đăng ký làm Mentor

| Mã | Quy tắc |
|---|---|
| BR-64 | Mỗi người dùng chỉ có tối đa một đơn ở trạng thái PENDING tại một thời điểm |
| BR-65 | Chỉ gửi được đơn khi hồ sơ thỏa toàn bộ BR-14 |
| BR-66 | Đơn lưu bản chụp hồ sơ dạng JSON tại thời điểm gửi. Admin xét dựa trên bản chụp này |
| BR-67 | Từ chối bắt buộc nêu lý do. Người bị từ chối được nộp lại sau **7 ngày** |
| BR-68 | Duyệt đơn → cấp vai trò MENTOR, tạo hồ sơ mentor ở trạng thái ACTIVE, ghi người duyệt và thời điểm duyệt |
| BR-69 | Người đã có vai trò MENTOR không gửi đơn nữa; chức năng bị ẩn hoàn toàn |

### 4.11 Quản trị

| Mã | Quy tắc |
|---|---|
| BR-70 | Khóa tài khoản: bắt buộc nêu lý do; thu hồi toàn bộ refresh token; ẩn hồ sơ mentor khỏi tìm kiếm; **tự động hủy** mọi buổi PENDING/CONFIRMED trong tương lai và thông báo cho bên còn lại |
| BR-71 | Tạm ngưng mentor: biến mất khỏi tìm kiếm, không nhận yêu cầu mới, nhưng các buổi đã CONFIRMED **vẫn giữ nguyên** |
| BR-72 | Admin hủy buổi hẹn: bắt buộc nêu lý do, không áp điều kiện 24 giờ, thông báo cho cả hai bên |
| BR-73 | Admin **không** sửa nội dung hồ sơ người dùng, **không** sửa nội dung nhận xét, **không** xem hoặc đổi mật khẩu người dùng (theo QĐ-12) |
| BR-74 | Mọi hành động đổi trạng thái của Admin đều lưu: người thực hiện, thời điểm, lý do |

### 4.12 Thông báo và quy ước chung

| Mã | Quy tắc |
|---|---|
| BR-75 | Thông báo in-app cho 7 mốc, xem chi tiết ở mục 8 |
| BR-76 | Email chỉ dùng cho 2 việc: xác thực tài khoản và đặt lại mật khẩu |
| BR-77 | Biểu tượng chuông hiện số thông báo chưa đọc; mở thông báo thì đánh dấu đã đọc; có nút đánh dấu tất cả đã đọc |
| BR-78 | Mọi mốc thời gian lưu dạng `timestamptz` theo UTC; hiển thị theo `Asia/Ho_Chi_Minh` và luôn ghi rõ "Giờ Việt Nam (GMT+7)" ở các màn hình chọn giờ |

---

## 5. Sơ đồ máy trạng thái

### 5.1 Buổi mentoring (`mentoring_sessions`)

Đây là máy trạng thái quan trọng nhất của hệ thống. Nó **thay thế** hai bộ trạng thái
rời rạc trong bản thảo nghiệp vụ ban đầu (trạng thái yêu cầu và trạng thái lịch hẹn),
gộp thành một vòng đời duy nhất.

```
                    ┌──────────────────────────────────────────────┐
                    │  Mentee hoàn tất wizard đặt lịch (UC-16)     │
                    └───────────────────┬──────────────────────────┘
                                        │
                     mentor bật tự động │ mentor tắt tự động
                          xác nhận      │     xác nhận
                    ┌───────────────────┴──────────────┐
                    ▼                                  ▼
              ╔═══════════╗                      ╔═══════════╗
              ║ CONFIRMED ║◄────────────────┐    ║  PENDING  ║
              ║ Đã xác nhận║                │    ║Chờ xác nhận║
              ╚═════╤═════╝                 │    ╚══╤═══╤═══╤═╝
                    │                       │       │   │   │
                    │              mentor xác nhận  │   │   │
                    │              (UC-17) ─────────┘   │   │
                    │                                   │   │
                    │        mentor từ chối (UC-18) ────┘   │
                    │                  │                    │
                    │                  ▼                    │
                    │           ╔════════════╗              │
                    │           ║  REJECTED  ║              │
                    │           ║  Đã từ chối ║             │
                    │           ╚════════════╝              │
                    │                                       │
                    │   quá 72h hoặc còn 2h trước giờ hẹn   │
                    │   mà mentor không phản hồi (BR-45)    │
                    │                  ┌────────────────────┘
                    │                  ▼
                    │           ╔════════════╗
                    │           ║  EXPIRED   ║
                    │           ║  Đã hết hạn ║
                    │           ╚════════════╝
                    │
                    │   ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
                    │     RESCHEDULE_PROPOSED · ĐÃ CẮT 16/08
                    │   │ Không còn đường chuyển nào tới đây. │
                    │     Giá trị vẫn nằm trong enum của
                    │   │ database, nhưng không bản ghi nào   │
                    │     dùng tới. Xem nhật ký thay đổi 1.6.
                    │   └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
                    │
                    │                    ╔═══════════╗
                    ├───────────────────►║ CANCELLED ║
                    │  một bên hủy       ║  Đã hủy   ║
                    │  (UC-22, còn ≥24h) ╚═══════════╝
                    │  hoặc Admin hủy (UC-31)
                    │  hoặc tài khoản bị khóa (BR-70)
                    │
                    │  sau giờ kết thúc
          ┌─────────┴─────────┐
          ▼                   ▼
   ╔═════════════╗     ╔═════════════╗
   ║  COMPLETED  ║     ║   NO_SHOW   ║
   ║ Đã hoàn thành║    ║  Vắng mặt   ║
   ╚══════╤══════╝     ╚═════════════╝
          │             mentor đánh dấu trong 48h (BR-54)
          │             → không được đánh giá
          │
          │  mentor bấm hoàn thành (BR-52)
          │  hoặc hệ thống tự chuyển sau 48h (BR-53)
          ▼
   ┌────────────────────────────────┐
   │  Mở khóa đánh giá cho Mentee   │
   │  (UC-24) — trong 14 ngày       │
   └────────────────────────────────┘
```

**Bảng chuyển trạng thái**

| Từ | Sang | Ai kích hoạt | Điều kiện |
|---|---|---|---|
| — | PENDING | Mentee | Mentor tắt tự động xác nhận |
| — | CONFIRMED | Mentee | Mentor bật tự động xác nhận (BR-40) |
| PENDING | CONFIRMED | Mentor | Có link họp hoặc địa điểm (BR-47) |
| PENDING | REJECTED | Mentor | Có lý do ≥ 10 ký tự (BR-44) |
| PENDING | EXPIRED | Hệ thống | Quá 72h, hoặc còn 2h trước giờ hẹn (BR-45) |
| ~~PENDING~~ | ~~RESCHEDULE_PROPOSED~~ | — | **ĐÃ CẮT (16/08)** — không còn đường chuyển nào tới trạng thái này |
| PENDING | CANCELLED | Mentee | Còn ≥ 24h (BR-48) |
| ~~RESCHEDULE_PROPOSED~~ | ~~CONFIRMED~~ | — | **ĐÃ CẮT (16/08)** |
| ~~RESCHEDULE_PROPOSED~~ | ~~CANCELLED~~ | — | **ĐÃ CẮT (16/08)** |
| CONFIRMED | CANCELLED | Mentee / Mentor / Admin | Còn ≥ 24h; Admin không bị điều kiện này (BR-48, BR-72) |
| CONFIRMED | COMPLETED | Mentor / Hệ thống | Sau giờ kết thúc; hoặc tự động sau 48h (BR-52, BR-53) |
| CONFIRMED | NO_SHOW | Mentor | Trong 48h sau giờ kết thúc, có lý do (BR-54) |

**Trạng thái cuối (không chuyển tiếp được nữa):** REJECTED, EXPIRED, CANCELLED,
COMPLETED, NO_SHOW.

**Ánh xạ sang 4 tab của trang "Lịch hẹn của tôi"**

Tab thứ ba có **ý nghĩa khác nhau theo vai**, vì việc cần làm của hai bên với một
buổi đã diễn ra là khác nhau: Mentee cần viết đánh giá, còn Mentor cần chốt kết
quả. Tên tab hiển thị cũng đổi theo vai.

| Tab | Mentee thấy | Mentor thấy |
|---|---|---|
| Chờ xác nhận / Cần phản hồi | PENDING | PENDING |
| Sắp tới | CONFIRMED, giờ kết thúc còn ở tương lai | CONFIRMED, giờ kết thúc còn ở tương lai |
| Chờ đánh giá / Chờ chốt kết quả | COMPLETED, chưa có đánh giá, trong **14 ngày** kể từ lúc hoàn thành | CONFIRMED và **đã qua giờ kết thúc** — chờ Mentor bấm hoàn thành hoặc vắng mặt (BR-52, BR-54) |
| Đã qua | COMPLETED (đã đánh giá hoặc quá 14 ngày), CANCELLED, REJECTED, EXPIRED, NO_SHOW, và CONFIRMED đã trôi qua giờ | COMPLETED, CANCELLED, REJECTED, EXPIRED, NO_SHOW |

Cách chia này bảo đảm **mỗi buổi hẹn luôn nằm ở đúng một tab** với mỗi vai, không
buổi nào biến mất khỏi cả bốn tab. Với Mentee, buổi CONFIRMED đã qua giờ xếp vào
"Đã qua" vì Mentee không có việc gì phải làm với nó — chờ Mentor chốt là việc của
Mentor.

### 5.2 Đơn đăng ký làm Mentor (`mentor_applications`)

```
   Mentee đủ điều kiện BR-14
            │
            ▼
      ╔═══════════╗
      ║  PENDING  ║  Chờ Admin xét
      ╚══╤═════╤══╝
         │     │
 Admin duyệt   │ Admin từ chối (bắt buộc có lý do)
         │     │
         ▼     ▼
 ╔══════════╗ ╔══════════╗
 ║ APPROVED ║ ║ REJECTED ║
 ╚═════╤════╝ ╚═════╤════╝
       │            │
       │            └─► sau 7 ngày được gửi đơn mới (BR-67)
       ▼
 cấp vai trò MENTOR
 + tạo mentor_profile ở trạng thái ACTIVE
```

### 5.3 Hồ sơ Mentor (`mentor_profiles.status`)

BR-14 buộc người dùng khai xong hồ sơ mentor **trước** khi gửi đơn, nên hồ sơ mentor đã
tồn tại từ trước khi Admin duyệt. Vì vậy máy trạng thái có 5 trạng thái, trong đó 2 trạng
thái đầu nằm hoàn toàn trước thời điểm được duyệt.

```
   Mentee bắt đầu khai hồ sơ mentor
            │
            ▼
      ╔══════════╗
      ║  DRAFT   ║  Đang khai hồ sơ, chưa gửi đơn
      ╚════╤═════╝  → KHÔNG hiện trong tìm kiếm
           │  ▲
   gửi đơn │  │ Admin từ chối đơn
   (UC-26) │  │ (hồ sơ quay về DRAFT, trạng thái
           ▼  │  REJECTED được ghi ở mentor_applications)
      ╔══════════╗
      ║ PENDING  ║  Đã gửi đơn, chờ Admin xét
      ╚════╤═════╝  → KHÔNG hiện trong tìm kiếm
           │
   Admin duyệt (UC-27, BR-68)
           │
           ▼
      ╔══════════╗   Admin tạm ngưng (BR-71)   ╔═══════════╗
      ║  ACTIVE  ║ ──────────────────────────► ║ SUSPENDED ║
      ║ Hoạt động ║ ◄────────────────────────── ║ Tạm ngưng ║
      ╚══════════╝   Admin kích hoạt lại       ╚═══════════╝
            │                                        │
            │  Admin thu hồi vai trò Mentor          │
            └────────────────┬───────────────────────┘
                             ▼
                       ╔══════════╗
                       ║ REVOKED  ║  Người dùng quay về chỉ còn vai trò MENTEE
                       ╚══════════╝
```

| Trạng thái | Hiện trong tìm kiếm | Nhận yêu cầu mới | Buổi đã CONFIRMED |
|---|---|---|---|
| DRAFT | Không | Không | — |
| PENDING | Không | Không | — |
| ACTIVE | Có | Có | Giữ nguyên |
| SUSPENDED | Không | Không | **Giữ nguyên** (BR-71) |
| REVOKED | Không | Không | Bị hủy tự động |

Chú ý: khi Admin từ chối đơn, hồ sơ quay về `DRAFT` chứ không có trạng thái `REJECTED`.
Kết quả xét đơn được ghi ở `mentor_applications`, tách khỏi trạng thái hồ sơ. Nhờ vậy người
dùng bổ sung hồ sơ và nộp lại sau 7 ngày mà không cần thao tác đặc biệt nào (BR-67).

### 5.4 Tài khoản người dùng (`users.status`)

```
      ╔══════════╗   Admin khóa (BR-70)   ╔══════════╗
      ║  ACTIVE  ║ ─────────────────────► ║  LOCKED  ║
      ╚══════════╝ ◄───────────────────── ╚══════════╝
                      Admin mở khóa
```

Khi chuyển sang LOCKED, hệ thống thực hiện đồng thời trong một giao dịch: thu hồi
refresh token, ẩn hồ sơ mentor, hủy mọi buổi PENDING/CONFIRMED trong tương lai và
sinh thông báo cho bên còn lại của từng buổi.

---

## 6. Thuật toán chia khung giờ thành slot

Đây là phần lõi kỹ thuật của đề tài. Ý tưởng gọn trong một câu:

> **Mỗi khung giờ rảnh của mentor được chia thành các ô liên tiếp bằng nhau, mỗi ô là
> một buổi mentoring. Ô nào đã có người đặt thì không cho đặt nữa.**

Hệ thống **không sinh sẵn** ô trong database (theo QĐ-04) mà tính mỗi lần mentee mở lịch.
Lý do: không cần bảng slot riêng, không cần công việc định kỳ sinh slot cho tương lai,
và mentor sửa lịch rảnh thì kết quả cập nhật ngay mà không phải đồng bộ lại gì cả.

**Đầu vào:** `mentorId`, `tuNgay`, `denNgay`, `menteeId` *(người đang xem, có thể rỗng)*
**Đầu ra:** danh sách slot, mỗi slot gồm giờ bắt đầu, giờ kết thúc và cờ khả dụng

```
HÀM chiaSlot(mentorId, tuNgay, denNgay, menteeId):

  # 1. Nạp dữ liệu — 4 truy vấn
  thoiLuong  ← thời lượng cố định của mentor            # 30 / 45 / 60  (BR-25)
  khungGio   ← các khung giờ rảnh lặp theo tuần của mentor
  ngayNghi   ← các ngày nghỉ của mentor trong phạm vi              # BR-30
  daDat      ← các buổi PENDING / CONFIRMED / RESCHEDULE_PROPOSED
               của mentor trong phạm vi
  dangGiu    ← các lượt giữ chỗ của mentor CÓ expires_at > hiện_tại
               VÀ mentee_id ≠ menteeId                             # BR-36, BR-36c

  daDat ← daDat + dangGiu        # gộp thành một danh sách "khoảng đã bận"

  # 2. Giới hạn phạm vi
  denNgay ← min(denNgay, hôm_nay + 28 ngày)                        # BR-29

  ketQua ← []

  # 3. Duyệt từng ngày
  CHO MỖI ngay TỪ tuNgay ĐẾN denNgay:

      NẾU ngay thuộc ngayNghi:  BỎ QUA ngày này                    # BR-30

      CHO MỖI khung TRONG khungGio CÓ khung.thuTrongTuan = thứ(ngay):

          batDau  ← ghép(ngay, khung.gioBatDau)    # giờ Việt Nam → đổi sang UTC
          ketThuc ← ghép(ngay, khung.gioKetThuc)

          # 4. Chia khung thành các ô liên tiếp                     # BR-27
          t ← batDau
          TRONG KHI t + thoiLuong ≤ ketThuc:

              slot ← { batDau: t, ketThuc: t + thoiLuong }

              slot.khaDung ←  (t ≥ hiện_tại + 12 giờ)               # BR-28
                          VÀ  (KHÔNG có khoảng nào trong daDat trùng giờ với slot)

              ketQua.thêm(slot)
              t ← t + thoiLuong          # ô kế tiếp, không chồng lấn

  TRẢ VỀ ketQua gom nhóm theo ngày
```

Toàn bộ thuật toán là **hai vòng lặp lồng nhau và một phép so sánh**. Không có bước trượt,
không có nới rộng khoảng bận, không có phép trừ khoảng thời gian.

Chú ý điều kiện `mentee_id ≠ menteeId` khi nạp `dangGiu`: nếu thiếu, mentee quay lại bước
chọn giờ sẽ thấy **chính slot mình đang giữ** bị gạch mờ (BR-36c). Đây là lỗi rất dễ mắc.

**Ví dụ minh họa**

Mentor khai khung **Thứ 3, 19:00 – 21:30**, thời lượng cố định **45 phút**.
Đã có một mentee khác đặt buổi 19:45 – 20:30.

```
  19:00        19:45        20:30        21:15   21:30
    ├────45'────┼────45'────┼────45'────┤~~15'~~┤
        slot 1      slot 2      slot 3    phần dư
       khả dụng   ĐÃ CÓ NGƯỜI  khả dụng   → bỏ
                   → gạch mờ
```

Kết quả trả về 3 slot: **19:00 khả dụng · 19:45 không khả dụng · 20:30 khả dụng**.
Phần dư 21:15–21:30 chỉ còn 15 phút, không đủ một ô 45 phút nên bị bỏ.

Nếu mentor muốn nghỉ 15 phút giữa các buổi, mentor tự khai hai khung rời nhau:
`19:00–19:45` và `20:00–20:45` (BR-26). Hệ thống không tự chèn thời gian nghỉ.

**Về hiệu năng:** tối đa 28 ngày × số khung mỗi ngày × số ô mỗi khung — với dữ liệu
thực tế của một mentor là vài trăm phép so sánh trong bộ nhớ, chạy dưới 20 ms.
Không cần cache, không cần tối ưu thêm ở quy mô của đề tài.

**Chống đặt trùng ở tầng database** — hàm trên chỉ dùng để *hiển thị*, không đủ để
*đảm bảo*. Bảo đảm thật nằm ở ràng buộc của PostgreSQL:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Một mentor không thể có hai buổi chồng giờ
ALTER TABLE mentoring_sessions
  ADD CONSTRAINT no_overlap_mentor
  EXCLUDE USING gist (
    mentor_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  ) WHERE (status IN ('PENDING','CONFIRMED','RESCHEDULE_PROPOSED'));

-- Một mentee cũng không thể có hai buổi chồng giờ
ALTER TABLE mentoring_sessions
  ADD CONSTRAINT no_overlap_mentee
  EXCLUDE USING gist (
    mentee_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  ) WHERE (status IN ('PENDING','CONFIRMED','RESCHEDULE_PROPOSED'));
```

Khi ràng buộc này bị vi phạm, PostgreSQL trả về mã lỗi `23P01` (exclusion violation).
Backend bắt mã lỗi đó và trả về thông báo thân thiện cho người dùng (ngoại lệ E6 và E10
của UC-16), thay vì để lỗi 500 lọt ra ngoài.

**Bảng giữ chỗ.** Cơ chế giữ chỗ ở BR-36 cần một bảng riêng, cũng dùng ràng buộc `EXCLUDE`
để hai mentee không giữ cùng một slot:

```sql
CREATE TABLE slot_holds (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mentor_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mentee_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_at    timestamptz NOT NULL,
  end_at      timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),

  -- BR-36b: mỗi mentee chỉ giữ được một slot tại một thời điểm
  CONSTRAINT one_hold_per_mentee UNIQUE (mentee_id),

  -- hai mentee không giữ cùng một khoảng giờ của cùng một mentor
  CONSTRAINT no_overlap_hold EXCLUDE USING gist (
    mentor_id WITH =,
    tstzrange(start_at, end_at) WITH &&
  )
);

CREATE INDEX idx_slot_holds_expires ON slot_holds (expires_at);
```

Ràng buộc `no_overlap_hold` **không có** điều kiện `WHERE expires_at > now()`, vì
PostgreSQL không cho dùng hàm không bất biến như `now()` trong biểu thức ràng buộc.
Cách xử lý: trước khi ghi một lượt giữ chỗ mới, **xóa các lượt đã hết hạn của mentor đó
trong cùng một giao dịch**, rồi mới ghi. Trình tự này vừa đúng vừa đơn giản:

```sql
BEGIN;
  DELETE FROM slot_holds WHERE mentor_id = $1 AND expires_at <= now();
  DELETE FROM slot_holds WHERE mentee_id = $2;                    -- BR-36b
  INSERT INTO slot_holds (mentor_id, mentee_id, start_at, end_at, expires_at)
  VALUES ($1, $2, $3, $4, now() + interval '10 minutes');
COMMIT;
```

Nếu lệnh `INSERT` báo lỗi `23P01` thì slot đó đang có người khác giữ — đúng ngoại lệ E4
của UC-16.

---

## 7. Ma trận phân quyền

Ký hiệu: **X** = được phép · **X\*** = chỉ với dữ liệu của chính mình · **–** = không được phép

| Hành động | Khách | Mentee | Mentor | Admin |
|---|:---:|:---:|:---:|:---:|
| Xem danh sách và chi tiết mentor | X | X | X | X |
| Xem đánh giá công khai của mentor | X | X | X | X |
| Sửa hồ sơ của mình | – | X\* | X\* | X\* |
| Xem hồ sơ mentee | – | X\* | X\* (chỉ mentee đã đặt lịch với mình) | X (chỉ đọc) |
| Thiết lập lịch rảnh | – | – | X\* | – |
| Đặt lịch mentoring | – | X | X (với mentor khác) | – |
| Xác nhận / từ chối yêu cầu | – | – | X\* | – |
| Hủy buổi hẹn | – | X\* | X\* | X (mọi buổi, BR-72) |
| Đánh dấu hoàn thành / vắng mặt | – | – | X\* | – |
| Đánh giá mentor | – | X\* | X\* | – |
| Ghi chú riêng sau buổi | – | – | X\* | – |
| Gửi đơn làm mentor | – | X | – | – |
| Duyệt / từ chối đơn | – | – | – | X |
| Khóa / mở khóa tài khoản | – | – | – | X |
| Tạm ngưng / thu hồi vai trò mentor | – | – | – | X |
| Ẩn / hiện đánh giá | – | – | – | X |
| Xem mọi buổi mentoring của hệ thống | – | – | – | X |
| Quản lý danh mục | – | – | – | X |
| Sửa nội dung hồ sơ người khác | – | – | – | **–** (QĐ-12) |
| Sửa nội dung nhận xét đánh giá | – | – | – | **–** (QĐ-12) |
| Xem hoặc đổi mật khẩu người khác | – | – | – | **–** (QĐ-12) |
| Tạo hoặc sửa giờ buổi hẹn hộ người dùng | – | – | – | **–** (QĐ-12) |

Ba dòng cuối là **quyết định thiết kế có chủ đích**, không phải thiếu sót. Cần nêu
rõ trong báo cáo: Admin giữ vai trò kiểm duyệt và giám sát, không phải người nhập
liệu hộ người dùng; nhờ vậy dữ liệu do người dùng tạo luôn giữ được tính xác thực
và tính quy trách nhiệm.

---

## 8. Ma trận thông báo

Bảy mốc thông báo in-app theo BR-75. Cột Email chỉ có dấu ở hai việc theo BR-76.

| # | Sự kiện | Người nhận | In-app | Email | Dẫn tới |
|---|---|---|:---:|:---:|---|
| N-01 | Có yêu cầu mentoring mới | Mentor | X | – | Chi tiết buổi hẹn |
| N-02 | Yêu cầu được xác nhận | Mentee | X | – | Chi tiết buổi hẹn |
| N-03 | Yêu cầu bị từ chối (kèm lý do) | Mentee | X | – | Trang tìm kiếm mentor |
| ~~N-04~~ | ~~Mentor đề xuất giờ khác~~ | – | – | – | **ĐÃ CẮT (16/08)** |
| N-05 | Buổi hẹn bị hủy (nêu ai hủy, lý do) | Bên còn lại | X | – | Chi tiết buổi hẹn |
| N-06 | Buổi hẹn đã hoàn thành | Mentee (kèm nhắc đánh giá) và Mentor | X | – | Form đánh giá |
| N-07 | Đơn làm mentor được duyệt / bị từ chối | Người gửi đơn | X | – | Trang lịch rảnh hoặc trang hồ sơ |
| — | Xác thực tài khoản | Người mới đăng ký | – | X | Trang xác thực |
| — | Đặt lại mật khẩu | Người yêu cầu | – | X | Trang đặt lại mật khẩu |

Hai mốc **không** sinh thông báo, có chủ đích: yêu cầu tự hết hạn (EXPIRED) chỉ hiện
trong danh sách chứ không gửi thông báo để tránh làm mentor cảm thấy bị nhắc nhở;
và việc mentee gửi đánh giá không thông báo cho mentor ngay mà gộp vào N-06.

---

## 9. Công việc tự động theo giờ

| Mã | Công việc | Tần suất | Nội dung |
|---|---|---|---|
| J-01 | Dọn lượt giữ chỗ hết hạn | 1 phút | Xóa các lượt giữ chỗ đã quá 10 phút (BR-36) |
| J-02 | Cho yêu cầu hết hạn | 15 phút | Buổi PENDING quá 72 giờ, hoặc còn dưới 2 giờ trước giờ bắt đầu → EXPIRED (BR-45) |
| ~~J-03~~ | ~~Hết hạn đề xuất giờ khác~~ | – | **ĐÃ CẮT (16/08)** cùng BR-46 |
| J-04 | Tự động hoàn thành buổi | 1 giờ | Buổi CONFIRMED đã quá 48 giờ kể từ giờ kết thúc → COMPLETED (BR-53) |
| J-05 | Dọn token hết hạn | 1 ngày | Xóa token xác thực email, token đặt lại mật khẩu, refresh token đã quá hạn |

**Lưu ý về J-01.** Công việc này chỉ để **dọn dẹp bản ghi**, không phải cơ chế bảo đảm
tính đúng đắn. Mọi phép kiểm tra lượt giữ chỗ đều so sánh với thời điểm hiện tại
(`expires_at > now()`), nên một lượt giữ chỗ đã quá hạn nhưng chưa bị J-01 xóa vẫn được
coi là không còn hiệu lực. Nhờ vậy hệ thống hoạt động đúng cả khi J-01 tạm ngừng chạy.

Các công việc này dùng `@nestjs/schedule`. Mọi công việc phải **an toàn khi chạy lại**
(chạy hai lần không gây hậu quả khác nhau) vì môi trường triển khai có thể khởi động lại
tiến trình bất kỳ lúc nào.

---

## Nhật ký thay đổi

| Ngày | Phiên bản | Thay đổi |
|---|---|---|
| 25/08/2026 | 1.10 | **N-01 và N-05 dẫn tới chi tiết buổi hẹn thay vì dẫn tới một tab.** Bản 1.0 ghi N-01 dẫn tới "Tab Chờ xác nhận" và N-05 dẫn tới "Tab Đã qua". Khi lập trình M-16 mới thấy điều đó bắt người dùng tự đi tìm lại đúng buổi hẹn trong một danh sách, trong khi thông báo đã biết chính xác buổi nào. Nay cả hai lưu `link_url = /me/sessions/<id>`. Các mốc khác giữ nguyên; riêng N-03 vẫn dẫn về `/mentors` vì buổi hẹn bị từ chối thì việc cần làm tiếp là tìm Mentor khác, không phải xem lại yêu cầu đã trượt |
| 20/08/2026 | 1.9 | **UC-26 bước 5 bỏ việc sinh thông báo cho Admin khi có đơn mới.** Cùng lý do như thay đổi 1.8: mục 8 là chỗ đặc tả thông báo, mà ma trận ở mục 8 không có mốc nào cho việc này, và `NotificationType` cũng không có giá trị tương ứng — thêm thì phải viết một migration chỉ để đổi enum. Admin biết có đơn mới qua số đơn chờ hiện ngay trên tab "Chờ xét" của màn hình A-04, cập nhật mỗi lần mở màn hình. Đây là kênh đáng tin hơn thông báo: đơn chờ vẫn đếm đúng dù Admin đã đọc thông báo rồi bỏ qua |
| 18/08/2026 | 1.8 | **UC-24 bước 7 bỏ việc sinh thông báo cho Mentor khi Mentee gửi đánh giá.** Bước 7 của UC-24 ghi "Sinh thông báo cho mentor", nhưng ghi chú ở cuối mục 8 lại nói rõ điều ngược lại: "việc mentee gửi đánh giá không thông báo cho mentor ngay mà gộp vào N-06". Hai chỗ tự mâu thuẫn. Chọn theo mục 8 vì đó là chỗ đặc tả thông báo, và vì `NotificationType` không có giá trị nào cho việc này — thêm thì phải viết một migration chỉ để đổi enum. Mentor vẫn biết buổi đã xong qua N-06, còn nội dung đánh giá thì đọc ở trang chi tiết buổi hẹn |
| 16/08/2026 | 1.7 | **Mục 5.2 làm rõ ánh xạ 4 tab theo từng vai.** Bản 1.0 chỉ ghi tab "Chờ đánh giá" là "chỉ hiện với Mentee", nên khi lập trình M-11 thì tab đó rỗng vô nghĩa với Mentor. Nay tab thứ ba đổi ý nghĩa theo vai: Mentee thấy buổi chờ đánh giá, Mentor thấy buổi đã qua giờ mà chưa chốt kết quả — đúng là việc Mentor phải làm theo BR-52 và BR-54. Bảng viết lại thành hai cột để thấy rõ mỗi buổi hẹn luôn nằm ở đúng một tab với mỗi vai |
| 16/08/2026 | 1.6 | **Cắt hẳn "Đề xuất giờ khác":** UC-19, UC-20, BR-46, thông báo N-04, công việc định kỳ J-03 đều đánh dấu ĐÃ CẮT; sơ đồ trạng thái ở mục 5.1 bỏ nhánh `RESCHEDULE_PROPOSED`; bảng chuyển trạng thái bỏ 3 dòng liên quan; mục 5.2 tab "Chờ xác nhận" chỉ còn PENDING; ma trận phân quyền sửa theo. **BR-11 viết lại:** nói rõ ảnh không bắt buộc, kiểm định dạng bằng chữ ký nhị phân của tệp thay vì tin `Content-Type`, và đổi nơi lưu từ Cloudinary sang đĩa của máy chạy backend. Lý do của cả hai thay đổi ghi ở mục 6 của `01-pham-vi-du-an.md` |
| 16/08/2026 | 1.5 | **BR-39 bổ sung giới hạn trên 1000 ký tự** cho Mục tiêu và Nội dung cần hỗ trợ. Bản 1.0 chỉ nêu mức tối thiểu 20 ký tự mà không nêu mức tối đa, nên khi lập trình UC-16 không có con số để tra. Lấy đúng mức 1000 đã dùng cho Lời nhắn trong cùng quy tắc, không đặt ra con số mới |
| 11/08/2026 | 1.0 | Bản đầu: 32 use case, 8 use case đặc tả chi tiết, 80 quy tắc nghiệp vụ, 4 máy trạng thái, thuật toán tính khung giờ trống, ma trận phân quyền, ma trận thông báo, 5 công việc tự động |
| 12/08/2026 | 1.4 | **BR-14 bỏ điều kiện "có ảnh đại diện"**, thay bằng "có tiêu đề nghề nghiệp". Lý do: chức năng tải ảnh đã được hoãn (dùng chữ cái đầu tên thay thế), nếu giữ điều kiện này thì không người dùng nào đủ điều kiện gửi đơn làm Mentor. Tiêu đề nghề nghiệp là thông tin Mentee thấy đầu tiên ở kết quả tìm kiếm nên xứng đáng là điều kiện bắt buộc. Checklist ở UC-26 sửa theo |
| 11/08/2026 | 1.3 | Mục 5.3 viết lại: máy trạng thái hồ sơ Mentor từ 3 lên **5 trạng thái**, thêm `DRAFT` và `PENDING`. Phát hiện khi thiết kế dữ liệu ở bước 3: BR-14 buộc người dùng khai xong hồ sơ mentor trước khi gửi đơn, nên bản ghi hồ sơ phải tồn tại từ trước lúc Admin duyệt. Đồng thời làm rõ việc Admin từ chối đơn thì hồ sơ quay về `DRAFT`, kết quả xét đơn ghi riêng ở `mentor_applications` |
| 11/08/2026 | 1.2 | **Khôi phục cơ chế giữ chỗ 10 phút** theo quyết định của người thực hiện. BR-36 viết lại, thêm BR-36b (mỗi mentee giữ một slot), BR-36c (không tự gạch mờ slot của chính mình), BR-36d (giữ chỗ không thay thế BR-37). UC-16 thêm bước giữ chỗ và đồng hồ đếm ngược; số ngoại lệ từ 8 lên 11. Mục 6 bổ sung tham số `menteeId`, nạp thêm danh sách lượt giữ chỗ, và thêm phần thiết kế bảng `slot_holds` kèm câu lệnh SQL xử lý hết hạn. Mục 9 khôi phục J-01. Giữ nguyên BR-25 (mentor tự chọn thời lượng), không cố định 60 phút toàn hệ thống |
| 11/08/2026 | 1.1 | **Làm nhẹ nghiệp vụ đặt lịch để dễ trình bày.** Mentor chọn một thời lượng cố định thay vì ba (BR-25); bỏ thời gian nghỉ tự động (BR-26); thay bước trượt 15 phút bằng chia ô liên tiếp (BR-27); xem lịch xa 4 tuần thay vì 8 (BR-29); gộp hạn mức yêu cầu chờ còn một quy tắc (BR-35); bỏ cơ chế giữ chỗ (BR-36); thêm BR-32b về việc buổi hẹn lưu giờ riêng. UC-14 sửa điều kiện độ dài khung giờ và thêm 2 ngoại lệ khi mentor đổi thời lượng. UC-16 rút từ 4 bước còn 3 bước, số ngoại lệ từ 9 còn 8. Mục 6 viết lại hoàn toàn: từ 30 dòng giả mã còn 20 dòng, hai vòng lặp lồng nhau, kèm hình minh họa. Mục 9 còn 4 công việc tự động |
