# 🏥 Hệ Thống Điều Phối Khám Chữa Bệnh Ngoại Trú – MediCare (Hospital Flow)

Hệ thống thông tin bệnh viện thu nhỏ (**Mini HIS / EMR / Queue Management**) hỗ trợ toàn trình nghiệp vụ khám chữa bệnh ngoại trú: từ **Đặt lịch khám có mã QR & Thanh toán động VietQR NAPAS 247**, **Tiếp nhận – Phân loại sinh hiệu lâm sàng (Triage)**, **Điều phối hàng đợi ưu tiên đa trọng số**, **Khám bệnh & Cảnh báo tương tác thuốc / dị ứng**, **Trả kết quả xét nghiệm kèm phim chụp (Mini RIS/PACS)**, đến **Tự động quyết toán viện phí BHYT** và **Cấp phát thuốc kho Dược theo chuẩn FEFO**.

---

## 1. Kiến Trúc & Công Nghệ Sử Dụng

| Tầng hệ thống | Công nghệ & Thư viện chính |
| :--- | :--- |
| **Backend API** | Java 17, Spring Boot 3.2.5, Spring Security 6 (JWT + RBAC), Spring Data JPA / Hibernate, Spring WebSocket, Springdoc OpenAPI (Swagger UI) |
| **AI Microservice** | Python 3.12, FastAPI, Uvicorn, scikit-learn (RandomForest & MultinomialNB), Pandas, Joblib (huấn luyện trực tiếp từ Kaggle Datasets) |
| **Cơ sở dữ liệu** | Microsoft SQL Server (quản trị qua SSMS / Azure Data Studio; hỗ trợ H2 In-Memory cho Unit Test độc lập) |
| **Frontend Web** | React 18, Vite 5 (Code-splitting & `React.lazy`), Zustand, Axios, Tailwind CSS, Recharts, Lucide Icons, `qrcode.react` |
| **Mobile App (Bệnh nhân)** | Flutter 3.44, Dart 3.12, Provider, Material 3, `qr_flutter`, `shared_preferences`, `intl`, `http` |
| **Kiểm thử tự động** | JUnit 5, Mockito, AssertJ (`18` kịch bản kiểm thử đơn vị cho các Service trọng yếu & bảo mật) |

---

## 2. Các Phân Hệ & Tính Năng Nổi Bật

1. **Cổng Bệnh nhân (`PATIENT`)**:
   - Đặt lịch khám theo Chuyên khoa – Bác sĩ – Khung giờ, sinh **Vé Khám Điện Tử QR** và thanh toán chuyển khoản nhanh qua **VietQR NAPAS 247**.
   - Tra cứu trực tiếp vị trí hàng đợi chờ khám, xem Hồ sơ lịch sử khám bệnh, Đơn thuốc điện tử, Biên lai viện phí và Lịch hẹn tái khám.
2. **Tiếp nhận, Điều dưỡng, Thu ngân & Nhà thuốc (`STAFF`)**:
   - Tiếp nhận bệnh nhân đặt lịch trước hoặc khách vãng lai (Walk-in), cấp phiếu STT tự động cân bằng tải phòng khám.
   - **Phân loại sinh hiệu (Nurse Triage)**: Đo Huyết áp, Mạch, Nhiệt độ, Cân nặng, Chiều cao, SpO₂ và gắn mức ưu tiên Đỏ / Vàng / Xanh (tự động điền sẵn sang màn hình Bác sĩ).
   - **Viện phí BHYT tự động**: Tổng hợp phí khám + cận lâm sàng + đơn thuốc, khấu trừ tự động theo mức hưởng BHYT (`0%`, `80%`, `95%`, `100%`) và in biên lai chuẩn.
   - **Cấp phát thuốc chuẩn FEFO**: Tự động trừ tồn kho từ lô có hạn sử dụng gần nhất (*First-Expired, First-Out*) và khóa chống xuất trùng đơn.
3. **Bàn Khám Bác sĩ (`DOCTOR`)**:
   - Gọi số thông minh lên Bảng điện tử TV ngoài hành lang (`/queue-display`), khám lâm sàng ICD-10, chỉ định cận lâm sàng và hẹn tái khám.
   - **Hệ thống Cảnh báo An toàn Dược lâm sàng**: Tự động phát hiện **Dị ứng chéo thuốc** từ tiền sử bệnh nhân, **Tương tác thuốc nghiêm trọng** (`CRITICAL`/`WARNING`) và **Trùng lặp hoạt chất** ngay khi kê đơn, in Đơn thuốc chuẩn Bộ Y tế.
4. **Phòng Xét nghiệm & Chẩn đoán hình ảnh (`LAB_TECHNICIAN`)**:
   - Tiếp nhận mẫu, nhập chỉ số xét nghiệm, cảnh báo kết quả bất thường, tải lên ảnh phim chụp X-quang / Siêu âm / PDF kết quả và tự động đẩy bệnh nhân quay lại hàng đợi ưu tiên (`-R`) gặp Bác sĩ.
5. **Quản trị Hệ thống (`ADMIN`)**:
   - Bảng điều khiển thống kê thời gian thực (doanh thu, lượt khám, thời gian chờ trung bình), quản lý Người dùng & Phân quyền, Chuyên khoa, Danh mục Thuốc, Danh mục Xét nghiệm, Kho dược và Cấu hình thuật toán hàng đợi (`PRIORITY` / `FIFO`).
6. **Phân hệ Trí tuệ Nhân tạo Kaggle (`AI/`)**:
   - **Dự báo bệnh nhân bỏ lịch hẹn (`RandomForest`, ROC-AUC `0.7352`, Recall `74.61%`)**: Huấn luyện trên `110,521` bản ghi Kaggle (`joniarroba/noshowappointments`), cảnh báo trực tiếp tại màn hình Tiếp nhận lịch hẹn và mô phỏng trên trang Phân tích Quản trị.
   - **Định hướng chuyên khoa theo triệu chứng (`MultinomialNB`, Accuracy `100%`)**: Huấn luyện trên `4,920` bản ghi (`41` bệnh lý, `132` triệu chứng từ `itachi9604/disease-symptom-description-dataset`), nhận mô tả tiếng Việt tại Trang chủ và gợi ý chuyên khoa kèm khuyến nghị.

---

## 3. Hướng Dẫn Cài Đặt & Khởi Chạy (Dễ Hiểu Nhất)

### Cần cài sẵn trên máy trước khi chạy
- **Java JDK 17+** (Backend đã kèm sẵn `mvnw.cmd`, không cần cài thêm Maven rời)
- **Python 3.10+** (cho dịch vụ `AI/`)
- **Node.js 18+** và `npm` (cho Web `frontend/`)
- **Microsoft SQL Server** + **SSMS** (SQL Server Management Studio)
- **Flutter SDK** (chỉ cần nếu muốn chạy hoặc build lại App Mobile trong `mobile/`)

> **Lưu ý quan trọng:** Hệ thống gồm 3 phần chạy song song (**AI**, **Backend**, **Frontend**). Khi chạy thủ công, hãy mở **3 cửa sổ PowerShell/Terminal riêng biệt** và **giữ nguyên cả 3 cửa sổ đang chạy** trong suốt quá trình sử dụng.

---

### Cách 1: Bấm 1 lần để chạy tất cả + lấy link mở trên điện thoại (Nhanh nhất)
Dành cho máy đã cài sẵn thư viện Python và Node.js (`frontend/dist` đã build):
1. Đảm bảo dịch vụ **SQL Server** đang bật và đã có database `benhvien`.
2. Nhấp đúp chuột vào file **`Mo_Web_Cloudflare.bat`** ngay tại thư mục gốc `D:\DATN\`.
3. Hệ thống sẽ tự mở 3 cửa sổ chạy `AI`, `Backend`, `Frontend` và trả về một đường link `https://....trycloudflare.com` miễn phí để mở trực tiếp trên máy tính hoặc điện thoại.

---

### Cách 2: Chạy thủ công từng bước (Khuyên dùng khi kiểm tra lỗi hoặc quay video demo)

#### Bước 1: Chuẩn bị Database trên SQL Server
1. Mở **SSMS**, đăng nhập vào SQL Server (`127.0.0.1,14333` hoặc instance `SQLEXPRESS` đang chạy).
2. Chọn **1 trong 2 cách**:
   - **Cách A (Có sẵn dữ liệu mẫu chuẩn — khuyên dùng):** Restore file `database/benhvien_SQLServer.bak` (hoặc mở và Execute file `database/benhvien_SQLServer.sql`) để tạo database tên `benhvien`.
   - **Cách B (Tạo trắng):** Tạo một database trống tên `benhvien`. Khi Backend khởi động lần đầu, hệ thống sẽ tự tạo bảng và nạp sẵn toàn bộ chuyên khoa, phòng khám, bác sĩ, thuốc, kho dược và tài khoản demo.
3. Cấu hình kết nối mặc định nằm trong `backend/src/main/resources/application.yml` (`databaseName=benhvien`, user `hospital_user`, mật khẩu `Hospital@123`).

#### Bước 2: Mở cửa sổ Terminal 1 — Chạy dịch vụ AI (Cổng `8000`)
- **Lần đầu tiên** (cài thư viện rồi chạy):
```powershell
cd D:\DATN\AI
py -m pip install -r requirements.txt
py app.py
```
- **Từ lần thứ 2 trở đi** (chỉ cần chạy):
```powershell
cd D:\DATN\AI
py app.py
```
- Thấy báo đang chạy ở `http://127.0.0.1:8000` là xong. **Không tắt cửa sổ này.**

*(Chỉ dùng khi muốn tải lại dữ liệu Kaggle để huấn luyện lại mô hình AI:)*
```powershell
cd D:\DATN\AI
py download_kaggle_data.py
py train_noshow_model.py
py train_symptom_model.py
```

#### Bước 3: Mở cửa sổ Terminal 2 — Chạy Backend Spring Boot (Cổng `8080`)
```powershell
cd D:\DATN\backend
.\mvnw.cmd spring-boot:run
```
- Chờ khoảng 15–30 giây tới khi thấy dòng `Started HospitalApplication` là thành công. **Không tắt cửa sổ này.**
- Có thể xem tài liệu API (Swagger UI) tại: `http://localhost:8080/swagger-ui.html`

#### Bước 4: Mở cửa sổ Terminal 3 — Chạy Web Frontend (Cổng `5173`)
- **Lần đầu tiên** (cài gói thư viện rồi chạy):
```powershell
cd D:\DATN\frontend
npm install
npm run dev
```
- **Từ lần thứ 2 trở đi** (chỉ cần chạy):
```powershell
cd D:\DATN\frontend
npm run dev
```
- Mở trình duyệt truy cập:
  - **Trang Web chính:** `http://localhost:5173`
  - **Bảng TV gọi số ngoài hành lang:** `http://localhost:5173/queue-display`

#### Bước 5 (Tùy chọn): Chạy App Mobile Bệnh nhân (Flutter)
Mở **cửa sổ Terminal 4** (nhớ mở sẵn máy ảo Android hoặc cắm điện thoại Android trước):
```powershell
cd D:\DATN\mobile
C:\flutter\bin\flutter.bat pub get
C:\flutter\bin\flutter.bat run
```
- **Cách App kết nối tới Backend:**
  - **Máy ảo Android Emulator:** Tự động kết nối `http://10.0.2.2:8080/api` (không cần sửa gì).
  - **Điện thoại thật (cùng mạng Wi-Fi):** Vào tab **Hồ sơ** -> bấm biểu tượng bánh răng **Cài đặt** -> nhập IP LAN của máy tính, ví dụ `http://192.168.1.50:8080/api`.
  - **Trình duyệt Chrome (`flutter run -d chrome`):** Tự động kết nối `http://localhost:8080/api`.

---

## 4. Chạy Kiểm Thử Tự Động (Unit Tests & Production Build)

```powershell
# 1. Kiểm thử Backend (18 kịch bản JUnit 5 + Mockito)
cd D:\DATN\backend
.\mvnw.cmd test

# 2. Kiểm tra build Frontend Web
cd D:\DATN\frontend
npm run build

# 3. Kiểm tra tĩnh & Unit Test cho Mobile Flutter
cd D:\DATN\mobile
C:\flutter\bin\flutter.bat analyze
C:\flutter\bin\flutter.bat test
```

---

## 5. Danh Sách Tài Khoản Demo (Mật khẩu chung: `123456`)

| Vai trò | Tên đăng nhập | Họ tên hiển thị | Phân hệ chính |
| :--- | :--- | :--- | :--- |
| **Quản trị viên** | `admin` | Admin User | `/admin` – Thống kê, Người dùng, Danh mục, Kho dược, Cài đặt |
| **Bác sĩ Nội khoa** | `doctor1` | BS. Nguyễn Văn An | `/doctor` – Gọi khám, Bệnh án EMR, Cảnh báo thuốc, In đơn |
| **Bác sĩ Nhãn khoa** | `doctor5` | BS. Võ Minh Khôi | `/doctor` – Khám chuyên khoa Mắt |
| **Bác sĩ Da liễu** | `doctor6` | BS. Đặng Thu Thảo | `/doctor` – Khám chuyên khoa Da liễu |
| **Nhân viên Y tế** | `staff1` | Ngô Thị Hà | `/staff` – Check-in, Triage, Thu ngân BHYT, Cấp phát thuốc |
| **KTV Xét nghiệm** | `lab1` | Vũ Thị Lan | `/lab` – Xử lý mẫu, Trả kết quả & Đính kèm ảnh phim chụp |
| **Bệnh nhân** | `patient1` | Lê Thị Mai | `/` – Đặt lịch QR, Tra cứu STT, Hồ sơ khám *(Có tiền sử dị ứng Penicillin)* |

---

## 6. Kịch Bản Demo Bảo Vệ Đồ Án (8 Bước Khép Kín)

1. **Đặt lịch (`patient1`)**: Chọn chuyên khoa & bác sĩ → Nhận **Vé khám QR** & xem mã thanh toán động **VietQR**.
2. **Tiếp nhận (`staff1` → `/staff/check-in`)**: Xác nhận tiếp nhận lịch hẹn hoặc tạo ca vãng lai → In phiếu STT.
3. **Đo sinh hiệu (`staff1` → `/staff/triage`)**: Nhập Huyết áp, Nhịp tim, Nhiệt độ, SpO₂ và phân loại mức độ ưu tiên.
4. **Gọi số & Bảng TV (`doctor1` → `/doctor` + `/queue-display`)**: Bấm gọi bệnh nhân kế tiếp → Bảng TV phát âm báo và hiển thị số.
5. **Khám bệnh & Cảnh báo Dược (`doctor1` → `/doctor/examination`)**: Sinh hiệu tự động điền sẵn; thử kê **Amoxicillin** (dị ứng chéo Penicillin của `patient1`) hoặc **Ibuprofen + Dexamethasone** để trình diễn **Banner cảnh báo đỏ an toàn dược lâm sàng**; chỉ định xét nghiệm X-quang / Công thức máu.
6. **Xét nghiệm (`lab1` → `/lab/orders`)**: Nhập kết quả, tải ảnh phim chụp lên và hoàn tất → Bệnh nhân tự động được xếp lại vào hàng đợi ưu tiên (`Có KQ CLS`).
7. **Hoàn tất khám & Thu ngân BHYT (`doctor1` → `staff1` → `/staff/billing`)**: Bác sĩ hoàn tất ca khám → Hệ thống tự động gom phí khám + xét nghiệm + thuốc sang Quầy thu ngân → Áp mức BHYT `80%`, thanh toán VietQR/Tiền mặt và **In biên lai thu tiền**.
8. **Xuất thuốc FEFO (`staff1` → `/staff/pharmacy`)**: Kiểm tra tồn kho khả dụng, bấm **Xác nhận cấp phát thuốc** → Hệ thống tự động trừ lô cận hạn trước theo chuẩn FEFO.
