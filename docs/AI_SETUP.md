# Cấu hình gia sư AI (Claude API)

Gia sư AI là chức năng **tùy chọn, có trả phí theo lượng dùng**. Không cấu hình, phần mềm vẫn chạy đầy đủ ở chế độ cơ bản.

## 1. Lấy API key

1. Đăng ký tài khoản tại Claude Console: https://console.anthropic.com (tài khoản này tách biệt với tài khoản claude.ai).
2. Nạp tín dụng / thiết lập thanh toán (Billing).
3. Vào **API Keys → Create Key**, sao chép khóa (bắt đầu bằng `sk-ant-`).

## 2. Khai báo cho máy chủ

Mở tệp `.env` ở thư mục dự án (tạo từ `.env.example` nếu chưa có) và điền:

```
ANTHROPIC_API_KEY=sk-ant-...
AI_MODEL=claude-opus-5-5
AI_DAILY_REQUEST_LIMIT=200
AI_MAX_OUTPUT_TOKENS=2000
```

Khởi động lại máy chủ (`npm start` hoặc `npm run dev`). Terminal sẽ in `Gia sư AI: BẬT (claude-opus-5-5)`. Trong phần mềm, **Cài đặt → Gia sư AI → Kiểm tra lại trạng thái** sẽ hiện "Đang hoạt động".

> Khóa **chỉ** được đọc ở máy chủ (Node.js). Giao diện gọi `/api/ai/*` trên máy chủ của bạn; khóa không xuất hiện trong mã giao diện, trình duyệt hay tệp sao lưu.

## 3. Gia sư AI làm gì

| Chức năng | Endpoint | Ghi chú |
|---|---|---|
| Hội thoại (tự do, hỏi đáp có gợi ý, đóng vai, phỏng vấn, công việc, hội thoại cuối bài, hỏi kiến thức) | `POST /api/ai/chat` | Prompt sư phạm tiếng Việt: 8 bước sửa lỗi tích cực, điều chỉnh độ dài câu theo trình độ A0/A1/A2, độ khó, tốc độ |
| Nhận xét câu (bài nói, phản xạ, đề nói, kiểm tra) | `POST /api/ai/correct` | Trả về JSON có cấu trúc (structured output): câu đúng, giải thích tiếng Việt, cách nói tự nhiên hơn, danh sách lỗi theo nhóm, câu hỏi tiếp theo |
| Trạng thái & số lượt đã dùng | `GET /api/ai/status` | |

Lỗi người học mắc được lưu vào lịch sử lỗi (`error_history`) và đưa vào ôn tập; các nhóm lỗi thường gặp được gửi kèm prompt để gia sư nhắc lại đúng điểm yếu.

## 4. Chi phí và kiểm soát

- Mặc định dùng **Claude Opus 5.5** (giá niêm yết tham khảo tại thời điểm viết: 4 USD / 1 triệu token đầu vào, 20 USD / 1 triệu token đầu ra – xem bảng giá hiện hành trên trang Anthropic). Một lượt hội thoại thường vài nghìn token đầu vào và vài trăm đến ~2.000 token đầu ra.
- `AI_DAILY_REQUEST_LIMIT`: số lượt gọi AI tối đa mỗi ngày (cả máy chủ). Hết lượt → phần mềm báo rõ và tự dùng bộ nhận xét theo quy tắc.
- `AI_MAX_OUTPUT_TOKENS`: giới hạn độ dài mỗi phản hồi. Model có suy nghĩ nội bộ và phần này tính vào giới hạn; đặt quá thấp (< 1.000) có thể làm phản hồi bị cắt.
- Chỉ 20 tin nhắn gần nhất được gửi lên trong mỗi lượt để giữ chi phí ổn định.
- Mức suy nghĩ (`effort`) đặt ở `low` cho hội thoại ngắn để nhanh và tiết kiệm.
- Số token đã dùng mỗi ngày được ghi trong bảng `ai_usage` của cơ sở dữ liệu.
- Muốn tiết kiệm hơn, có thể đổi `AI_MODEL` sang model rẻ hơn (ví dụ `claude-sonnet-5-5` hoặc `claude-haiku-5-5`); chất lượng sư phạm có thể khác.

## 5. Dự phòng khi model từ chối (server-side fallback)

Yêu cầu gửi kèm tham số dự phòng phía máy chủ của Anthropic (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). Nếu model chính từ chối một yêu cầu vì bộ lọc an toàn, máy chủ Anthropic tự chuyển sang model dự phòng phù hợp. Nếu vẫn bị từ chối, phần mềm hiển thị thông báo lịch sự và đề nghị quay lại chủ đề luyện tập. Có thể bỏ tính năng này bằng cách xóa `betas`/`fallbacks` trong `server/ai.ts`.

## 6. Xử lý lỗi

| Tình huống | Phần mềm xử lý |
|---|---|
| Chưa có khóa | `/api/ai/chat` trả 503 kèm hướng dẫn; nhận xét câu dùng bộ quy tắc |
| Khóa sai / hết hạn | Báo "API key không hợp lệ" – kiểm tra lại `.env` |
| Vượt giới hạn tốc độ (429 từ Anthropic) hoặc hết lượt/ngày | Báo rõ, đề nghị thử lại sau; nhận xét câu tự chuyển về quy tắc |
| Mất mạng | Báo lỗi kết nối, các phần không cần AI vẫn hoạt động |

## 7. Thay nhà cung cấp AI

Máy chủ dùng giao diện `TutorProvider` (`server/ai.ts`) với hai phương thức `chat()` và `correct()`. Viết một lớp mới cài đặt giao diện này (ví dụ nhà cung cấp khác hoặc model chạy cục bộ) và trả về từ `createTutor()` – giao diện người dùng không cần thay đổi.
