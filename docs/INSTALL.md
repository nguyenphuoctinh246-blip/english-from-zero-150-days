# Hướng dẫn cài đặt và cấu hình

## 1. Yêu cầu

| Thành phần | Yêu cầu |
|---|---|
| Node.js | 22.13 trở lên (có sẵn SQLite `node:sqlite`). Kiểm tra: `node -v` |
| Trình duyệt | Chrome, Edge (khuyến nghị – hỗ trợ đầy đủ đọc & nhận dạng giọng nói), Safari 17+, Firefox (không có nhận dạng giọng nói – gõ thay) |
| Hệ điều hành | Windows, macOS, Linux |
| Dung lượng | ~300 MB cho thư viện; dữ liệu học tập vài MB |

## 2. Cài đặt

Tải mã nguồn về một thư mục, mở terminal tại thư mục đó:

```bash
npm install
```

Tạo tệp cấu hình từ mẫu (Windows PowerShell: `Copy-Item .env.example .env`):

```bash
cp .env.example .env
```

## 3. Chạy phần mềm

**Chế độ dùng hằng ngày (khuyến nghị):**

```bash
npm run build
```

```bash
npm start
```

Mở http://localhost:8787. Giữ cửa sổ terminal mở trong khi học.

**Chế độ phát triển (tự tải lại khi sửa mã):**

```bash
npm run dev
```

Mở http://localhost:5173 (giao diện) – API chạy ở cổng 8787.

### Cài như ứng dụng (PWA)

Khi mở bằng Chrome/Edge ở bản `npm start`, bấm biểu tượng "Cài đặt ứng dụng" trên thanh địa chỉ để có biểu tượng trên màn hình như một ứng dụng riêng.

### Học trên điện thoại/máy tính bảng trong cùng mạng Wi-Fi

Mặc định máy chủ chỉ nhận kết nối từ chính máy tính (`HOST=127.0.0.1`) để bảo vệ dữ liệu. Muốn dùng điện thoại trong mạng nội bộ, đặt trong `.env`:

```
HOST=0.0.0.0
```

rồi mở `http://<địa-chỉ-IP-máy-tính>:8787` trên điện thoại. Lưu ý: trình duyệt chỉ cho phép micro trên `https` hoặc `localhost`; truy cập qua địa chỉ IP thường sẽ không dùng được micro (vẫn học, nghe, gõ câu bình thường). Không mở cổng này ra Internet – phần mềm được thiết kế cho một người dùng, không có đăng nhập.

## 4. Các biến cấu hình (`.env`)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | 8787 | Cổng máy chủ |
| `HOST` | 127.0.0.1 | Địa chỉ lắng nghe |
| `ANTHROPIC_API_KEY` | (trống) | Khóa Claude API. Trống = chế độ cơ bản không AI |
| `AI_MODEL` | claude-opus-5-5 | Model Claude dùng cho gia sư |
| `AI_DAILY_REQUEST_LIMIT` | 200 | Số lượt gọi AI tối đa/ngày – kiểm soát chi phí |
| `AI_MAX_OUTPUT_TOKENS` | 2000 | Token đầu ra tối đa mỗi phản hồi (gồm cả phần suy nghĩ của model) |
| `DB_PATH` | ./data/efz.sqlite | Vị trí tệp cơ sở dữ liệu |

## 5. Bảo mật & quyền riêng tư

- **API key chỉ đặt trong `.env` ở máy chủ.** Mã giao diện không chứa và không bao giờ nhận khóa. `.env` đã có trong `.gitignore` – không đưa lên Git/chia sẻ.
- **Micro:** phần mềm chỉ bật micro khi bạn bấm nút 🎤 hoặc "Ghi âm". Lần đầu, phần mềm hỏi đồng ý và giải thích dữ liệu đi đâu; trình duyệt cũng hỏi quyền riêng.
- **Nhận dạng giọng nói** dùng dịch vụ của trình duyệt (Chrome/Edge gửi âm thanh lên máy chủ của Google/Microsoft). Có thể thu hồi đồng ý trong Cài đặt.
- **Bản ghi âm** mặc định chỉ tồn tại trong phiên luyện tập. Chỉ khi bạn chọn "Đồng ý và lưu bản ghi" (hoặc bật trong Cài đặt) bản ghi mới được lưu – và chỉ trong trình duyệt của bạn (IndexedDB), không gửi lên máy chủ hay AI. Xóa từng bản hoặc tất cả trong Cài đặt.
- **Gia sư AI** chỉ nhận nội dung hội thoại, chủ đề, trình độ và các nhóm lỗi thường gặp. Không gửi tên, email hay dữ liệu cá nhân khác.
- **Lịch sử hội thoại** lưu trong SQLite trên máy; xóa từng cuộc hoặc toàn bộ ở màn hình Gia sư AI hoặc Cài đặt.
- **Kiểm soát chi phí:** giới hạn lượt/ngày (`AI_DAILY_REQUEST_LIMIT`), giới hạn độ dài phản hồi, chỉ gửi 20 tin nhắn gần nhất. Khi hết lượt/lỗi kết nối, phần mềm tự chuyển về nhận xét theo quy tắc.

## 6. Sao lưu, khôi phục, chuyển máy

- **Cài đặt → Sao lưu & dữ liệu → Xuất dữ liệu (JSON)**: tải tệp chứa hồ sơ, tiến độ, thẻ từ vựng, lỗi, phiên học, kết quả kiểm tra, hội thoại.
- **Khôi phục từ tệp**: thay thế dữ liệu hiện tại bằng tệp sao lưu (dùng khi chuyển sang máy mới).
- Hoặc sao chép trực tiếp tệp `data/efz.sqlite` khi máy chủ đang tắt.
- Nếu máy chủ tạm ngừng, giao diện vẫn mở được từ bản lưu tạm và xếp hàng các thay đổi; chúng được gửi lại khi máy chủ chạy lại.

## 7. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| `ERR_UNKNOWN_BUILTIN_MODULE: node:sqlite` | Cập nhật Node.js lên 22.13+ |
| Cổng 8787 đã bị dùng | Đặt `PORT=8788` trong `.env` |
| Không nghe thấy giọng đọc | Kiểm tra âm lượng; thử Chrome/Edge; cài thêm giọng tiếng Anh trong cài đặt ngôn ngữ hệ điều hành |
| Nút 🎤 hiện "🎙️✕" | Trình duyệt không hỗ trợ nhận dạng giọng nói (Firefox) – gõ câu trả lời thay thế |
| Banner "mất kết nối máy chủ" | Máy chủ chưa chạy – mở lại `npm start` |
| Gia sư AI báo chưa cấu hình | Xem [AI_SETUP.md](AI_SETUP.md) |
