# Bộ Slide Thuyết Trình Nhóm 10 — Nhập Môn Về Kĩ Thuật

**Đề tài:** Mô hình khung kết cấu chịu lực cho công trình xây dựng dân dụng  
**Giảng viên hướng dẫn:** Bùi Phương Trinh  
**Nhóm thực hiện:** Nhóm 10 — Khoa Kỹ thuật Xây dựng — Trường Đại học Bách Khoa (ĐHQG-HCM)

---

## 1. Cấu trúc thư mục

- `index.html` — Tệp trình chiếu chính (chạy trực tiếp không cần Internet).
- `slide-standalone.html` — Bản gộp 1 tệp duy nhất (nhúng sẵn CSS, JS, font và ảnh) để gửi qua email tiện lợi. *(Lưu ý: nếu bạn thay ảnh mới hoặc sửa placeholder trong `index.html`, hãy dùng `index.html` kèm thư mục `assets/`, hoặc tạo lại bản standalone.)*
- `.nojekyll` — Hỗ trợ triển khai lên GitHub Pages.
- `assets/css/styles.css` — Giao diện chuẩn 16:9 (`1920×1080`), font offline và định dạng in PDF.
- `assets/js/slides.js` — Điều khiển chuyển slide, co giãn khung hình, phím tắt, lưu `#n` trên URL.
- `assets/js/model3d.js` — Mô hình 3D tương tác ở Slide 3 (Three.js r128 UMD).
- `assets/js/column3d.js` — Mô hình 3D mô phỏng cách làm bó cột lõi chính ở Slide 5 (Three.js r128 UMD).
- `assets/libs/three.min.js` — Thư viện Three.js r128 cục bộ.
- `assets/fonts/` — Font **Be Vietnam Pro** (`.woff2`) đầy đủ dấu tiếng Việt.
- `assets/images/` — Ảnh logo và ảnh minh họa của các slide.

---

## 2. Cách mở trình chiếu

1. Mở trực tiếp bằng cách **nhấp đúp (double-click)** vào tệp `index.html` (chạy tốt trên Chrome, Edge, Firefox, Safari qua giao thức `file://`, không cần mạng).
2. Nhấn phím **`F`** để bật/tắt chế độ toàn màn hình (Fullscreen).
3. Vị trí slide hiện tại được tự động lưu trên URL (ví dụ `index.html#4`), nên nếu tải lại trang sẽ giữ nguyên trang đang xem.

---

## 3. Điều khiển khi thuyết trình

| Thao tác | Tác dụng |
|---|---|
| **Chuột phải** | Chuyển sang slide tiếp theo *(đã chặn menu chuột phải mặc định)* |
| **Chuột trái** | Lùi lại 1 slide *(trừ khi click bên trong khung 3D ở Slide 3, Slide 5 hoặc vào liên kết/nút)* |
| **Phím `→` / `Space` / `PageDown`** | Slide tiếp theo |
| **Phím `←` / `PageUp`** | Lùi 1 slide |
| **Phím `Home` / `End`** | Về Slide đầu (`1/12`) / Slide cuối (`12/12`) |
| **Phím `F`** | Bật / tắt toàn màn hình |

### Thao tác riêng với Mô hình 3D khung kết cấu (Slide 3)
- **Tự xoay 360°:** Mô hình tự động xoay chậm khi đang ở Slide 3 và tự dừng render khi rời Slide 3.
- **Click chuột trái trong khung 3D:** Tách rời 4 nhóm bộ phận (*Trụ chính, Trụ phụ, Dầm chính, Thanh chéo*) kèm nhãn chú thích; click chuột trái lần nữa để gộp lại. *(Không làm lùi slide.)*
- **Kéo chuột trong khung 3D:** Xoay góc nhìn bằng tay (đã tách biệt ngưỡng di chuyển nên kéo xoay sẽ không tách/gộp nhầm).

### Thao tác riêng với Mô hình 3D mô phỏng bó cột (Slide 5)
- **Tự xoay 360°:** Mô hình tự động xoay chậm khi đang ở Slide 5 và tự dừng render khi rời Slide 5.
- **Click 1 lần trong khung 3D:** Bung đồng tâm 3 vòng (*Lõi 7 trục, Vòng giữa 12 trục, Vòng ngoài 17 trục*) kèm số đo độ dài từng thanh (`35 cm`, `39 cm`, `45 cm`, `49 cm`); click 1 lần nữa để gom trụ lại.
- **Click liên tiếp 2 lần (double-click) trong khung 3D:** Bung tách 3 vòng rời nhau theo hàng ngang; click liên tiếp 2 lần nữa để gom trụ lại. *(Mọi thao tác click chuột trái trong khung 3D không làm lùi slide.)*
- **Kéo chuột / Cuộn chuột:** Kéo chuột trái để xoay tự do, giữ `Shift + kéo` để dịch chuyển, cuộn chuột để phóng to/thu nhỏ; chuột phải vẫn giữ chức năng chuyển tiếp sang Slide 6.
- **2 nút điều khiển tối giản (góc dưới phải):** **`Mặt cắt`** (nhìn thẳng từ trên xuống kiểm tra 3 vòng đồng tâm) và **`Đặt lại`** (gom trụ và trả về góc nhìn chuẩn).

---

## 4. Danh sách đầy đủ các Placeholder cần điền

Để tìm nhanh tất cả chỗ cần điền trong `index.html`, mở tệp bằng trình soạn thảo (VS Code, Notepad++...) và tìm từ khóa `[CẦN ĐIỀN:` hoặc class `placeholder`:

| Slide | Nội dung placeholder hiện có | Ghi chú cách sửa |
|---|---|---|
| **Slide 2** | `[CẦN ĐIỀN: tổng số thanh tre đã dùng]` | Điền tổng số thanh tre thực tế nhóm đã sử dụng (tối đa 140) |
| **Slide 2** | `[CẦN ĐIỀN: chiều cao thực tế (cm)]` | Điền chiều cao đo được thực tế của mô hình (tối thiểu 80 cm) |
| **Slide 3** | `[CẦN ĐIỀN: số thanh từng nhóm]` | Điền tổng số thanh theo 4 nhóm ở cột chữ bên trái |
| **Slide 3** | `Trụ chính: [CẦN ĐIỀN: số thanh]` *(trong nhãn & bảng 3D)* | Sửa trực tiếp trong `index.html` ở `.model3d-callouts` và `.model3d-legend` |
| **Slide 3** | `Trụ phụ: [CẦN ĐIỀN: số thanh]` *(trong nhãn & bảng 3D)* | Như trên |
| **Slide 3** | `Dầm chính: [CẦN ĐIỀN: số thanh]` *(trong nhãn & bảng 3D)* | Như trên |
| **Slide 3** | `Thanh chéo: [CẦN ĐIỀN: số thanh]` *(trong nhãn & bảng 3D)* | Như trên |
| **Slide 6** | `[CẦN ĐIỀN: assets/images/img_05.jpg]` | Thay khung placeholder bằng thẻ `<img>` trỏ tới ảnh `img_05.jpg` (xem mục 5) |
| **Slide 7** | `[CẦN ĐIỀN: tổng thời gian thi công]` | Điền tổng thời gian nhóm hoàn thành mô hình |
| **Slide 8** | `[CẦN ĐIỀN: cách cân khối lượng thùng gỗ và từng tập sách]` | Mô tả ngắn cách nhóm cân khối lượng tải trọng |
| **Slide 9** | `[CẦN ĐIỀN: mức tải tối đa và vị trí hỏng nếu có]` | Điền kết quả sau khi hoàn tất thử tải |
| **Slide 9** | Bảng kết quả: `[CẦN ĐIỀN: mức 1]`, `[CẦN ĐIỀN: mức 2]`, thời gian giữ và quan sát ở từng mức (kể cả `~35 kg`) | Điền từng dòng tương ứng trong thẻ `<table>` của Slide 9 |
| **Slide 11** | Khối `[ĐỀ XUẤT – chờ xác nhận]` (Ưu điểm / Hạn chế & sai sót / Hướng cải thiện) | Rà soát, chỉnh sửa nội dung cho khớp thực tế và xóa nhãn `[ĐỀ XUẤT – chờ xác nhận]` nếu đã chốt |
| **Slide 11** | `[CẦN ĐIỀN: assets/images/img_10.jpg]` | Thay khung placeholder bằng thẻ `<img>` trỏ tới ảnh `img_10.jpg` (xem mục 5) |

---

## 5. Danh sách tên file ảnh cho từng slide & Cách thay ảnh

| Slide | Tệp ảnh đang dùng / mong muốn | Tình trạng |
|---|---|---|
| **Slide 1** | `assets/images/logo_bk_fce.png`, `assets/images/logo_bk.png` | Đã gắn sẵn (2 logo từ mẫu) |
| **Slide 2** | `assets/images/img_02_mo_hinh.jpg` | Đã gắn sẵn (từ `A6.jpg`) |
| **Slide 3** | Mô hình 3D tương tác (dự phòng/in dùng `img_02_mo_hinh.jpg`) | Đã gắn sẵn |
| **Slide 4** | `assets/images/img_04_mat_ngang.jpg`, `img_04_mat_dung.jpg`, `img_04_cot_loi.jpg` | Đã gắn sẵn (3 bản vẽ) |
| **Slide 5** | Mô hình 3D mô phỏng bó cột (dự phòng/in dùng `img_04_cot_loi.jpg`) | Đã gắn sẵn |
| **Slide 6** | `assets/images/img_05.jpg` *(ảnh vật liệu tre Ø3, dây 2mm/2,5mm & nút buộc)* | **Chờ bổ sung** |
| **Slide 7** | `assets/images/img_06_thi_cong.jpg` | Đã gắn sẵn (từ `A4.jpg`) |
| **Slide 8** | `assets/images/img_07_tai_trong.jpg` | Đã gắn sẵn (từ `A2.jpg`) |
| **Slide 9** | `assets/images/img_08_thu_tai.jpg` | Đã gắn sẵn (từ `A1.jpg`) |
| **Slide 10** | `assets/images/img_09_bien_dang.jpg` | Đã gắn sẵn (từ `A3.jpg`) |
| **Slide 11** | `assets/images/img_10.jpg` *(ảnh tập thể Nhóm 10 cùng mô hình)* | **Chờ bổ sung** |
| **Slide 12** | Không dùng ảnh (Slide Cảm ơn tối giản) | Hoàn tất |

### Cách thay ảnh cho Slide 6 và Slide 11
1. Chép ảnh của bạn vào thư mục `assets/images/` và đặt đúng tên `img_05.jpg` (cho Slide 6) và `img_10.jpg` (cho Slide 11).
2. Mở `index.html`, tìm đến đoạn `.placeholder-img` trong Slide 6 (hoặc Slide 11) và thay toàn bộ `<div class="placeholder-img">...</div>` bằng:
```html
<div class="media-frame">
  <img src="assets/images/img_05.jpg" alt="Mô tả ngắn về ảnh">
</div>
```
*(Làm tương tự với `img_10.jpg` ở Slide 11.)*

---

## 6. Cách xuất ra PDF (phương án dự phòng khi trình chiếu)

1. Mở `index.html` bằng **Google Chrome** hoặc **Microsoft Edge**.
2. Nếu muốn ảnh PDF của Slide 3 hoặc Slide 5 chụp đúng góc xoay hiện tại (hoặc trạng thái đang tách rời), hãy chuyển sang slide tương ứng, điều chỉnh góc 3D ưng ý trước khi in.
3. Nhấn **`Ctrl + P`** (hoặc chọn *In / Print*):
   - **Máy in đích (Destination):** chọn **Lưu dưới dạng PDF (Save as PDF)**.
   - **Bố cục (Layout):** Ngang (Landscape) — file CSS đã thiết lập `@page` tỷ lệ 16:9 chuẩn.
   - **Lề (Margins):** Không có (None) hoặc Mặc định.
   - **Tùy chọn khác:** **Bật** mục **Đồ họa nền (Background graphics)** để giữ nguyên màu nền Trang bìa và khung bảng.
4. Nhấn **Lưu** để xuất đủ **12 trang PDF** đúng thứ tự `1/12` – `12/12`.

---

## 7. Cách đưa lên GitHub Pages

1. Tạo một repository mới trên GitHub và tải **toàn bộ nội dung bên trong thư mục `slide-nhom10/`** lên nhánh `main` (đảm bảo giữ nguyên tệp `.nojekyll`, `index.html` và thư mục `assets/`).
2. Vào **Settings → Pages → Source**, chọn **Deploy from a branch** → nhánh `main`, thư mục `/ (root)` rồi nhấn **Save**.
3. Đợi khoảng 1–2 phút để GitHub Pages cấp đường dẫn dạng `https://<ten-tai-khoan>.github.io/<ten-repo>/`. Nhờ dùng đường dẫn tương đối hoàn toàn, mọi ảnh, font và mô hình 3D sẽ chạy bình thường cả khi đặt trong đường dẫn con của repository.
