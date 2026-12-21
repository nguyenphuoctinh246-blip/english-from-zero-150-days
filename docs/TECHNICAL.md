# Tài liệu kỹ thuật

## 1. Kiến trúc

```
Trình duyệt (React 19 + TypeScript + Tailwind, PWA)
  ├─ src/pages/*          14 màn hình (lazy-load)
  ├─ src/components/*     UI chung, bài tập, giọng nói, ChatPanel, PlacementTest
  ├─ src/lib/store.tsx    trạng thái toàn cục, đồng bộ với máy chủ, hàng đợi khi mất kết nối
  ├─ src/lib/speech.ts    Web Speech (TTS/STT), MediaRecorder, IndexedDB bản ghi
  └─ shared/ (dùng chung với máy chủ)
       ├─ curriculum/     giáo trình 150 ngày (dữ liệu + bộ dựng ngày ôn tập/kiểm tra)
       ├─ logic/          SRS, chấm điểm, kế hoạch buổi học, bộ nhận xét quy tắc, thích ứng, đề kiểm tra
       ├─ pronunciation.ts, placement.ts, occupational.ts, types.ts
        │  HTTP JSON (/api/*)
Máy chủ Node.js (Express 5)
  ├─ server/app.ts        định tuyến API, giới hạn AI theo ngày, xử lý lỗi
  ├─ server/db.ts         SQLite (node:sqlite), migrate, nạp nội dung, sao lưu/khôi phục
  └─ server/ai.ts         TutorProvider (Claude) + prompt sư phạm; dự phòng quy tắc
```

Nguyên tắc: **module độc lập, thay được nhà cung cấp**

- AI: giao diện `TutorProvider` (`chat`, `correct`). Không có khóa → `createTutor()` trả `null`, máy chủ dùng `basicCorrect` (bộ quy tắc trong `shared/logic/checker.ts`).
- TTS/STT/ghi âm: gói trong `src/lib/speech.ts`; thay bằng dịch vụ đám mây chỉ cần sửa tệp này.
- Giáo trình là dữ liệu TypeScript thuần, kiểm tra tự động bằng `validateCurriculum()`, có thể xuất ra Markdown.

## 2. Giáo trình

- `shared/curriculum/phase1..5.ts`: 100 ngày bài học viết theo DSL gọn (`format.ts`): từ vựng `en|ipa|pos|vi|ví dụ|dịch ví dụ|collocations`, ngữ pháp, phát âm, hội thoại `Người|EN|VI`, câu hỏi nghe, đề nói, câu phản xạ `vi|en|đáp án khác`.
- `index.ts` dựng 150 ngày: trong mỗi giai đoạn 30 ngày, 4 tuần × 7 ngày (ngày 1–5 bài học, ngày 6 thực hành đóng vai, ngày 7 ôn tập + kiểm tra tuần), ngày 29 củng cố, ngày 30 kiểm tra tháng; ngày 150 kiểm tra đầu ra. Nội dung ngày ôn tập/kiểm tra được chọn tất định (`spread`) từ các bài của tuần/giai đoạn.
- Mỗi bài học có `reviewDays` = các bài học trước đó 1, 2, 4, 7, 14 bài (lặp lại ngắt quãng ở cấp bài học).
- `roleplays.ts`: 20 tình huống đóng vai (một/tuần) có kịch bản 5 lượt cho chế độ không AI.

## 3. Thuật toán

| Thành phần | Tệp | Mô tả |
|---|---|---|
| Ôn tập ngắt quãng | `shared/logic/srs.ts` | Biến thể SM-2: điểm 0–5; sai → ôn ngày mai, tăng `lapses`; đúng → 1, 3, rồi × ease (giảm 20% nếu "khó"); tối đa 180 ngày. Trạng thái: new / learning / due / memorized (reps ≥ 3 và interval ≥ 7) / used (đã dùng trong câu tự đặt). `prioritizeDue` ưu tiên thẻ có tỉ lệ sai cao, nhiều lần quên, quá hạn lâu |
| Chấm điểm | `shared/logic/scoring.ts` | Trọng số Nghe .25, Nói .30, Phát âm .15, Phản xạ .15, Từ vựng .10, Ngữ pháp .05. Điểm tổng hợp chỉ tính khi có Nghe + Nói và độ phủ trọng số ≥ 70%, chuẩn hóa theo phần có dữ liệu. `internalBand` ghi rõ "ước lượng nội bộ" |
| Kế hoạch buổi học | `shared/logic/session.ts` | 60 phút: 8 bước 5/10/5/5/10/10/10/5; 45 phút rút gọn; 30 phút bỏ hội thoại; 15 phút chia bài làm 2 buổi. Ngưỡng thành thạo 70% |
| Nhận xét quy tắc | `shared/logic/checker.ts` | ~20 quy tắc lỗi phổ biến của người Việt (be + động từ, thiếu -s, thiếu be, did + quá khứ, I am agree, have N years old, very like, open the light, because…so, if…will, …), chỉ áp dụng ở đầu mệnh đề để tránh báo nhầm; trả về cùng định dạng `TutorFeedback` như AI |
| Thích ứng | `shared/logic/adaptive.ts` | Ngày tiếp theo = ngày nhỏ nhất chưa đạt; mở khóa tuần tự; số từ mới/ngày điều chỉnh theo tỉ lệ nhớ và số thẻ tồn; số phút ôn; đề xuất học lại ngày < 70%; lời khuyên theo lỗi thường gặp, thời gian nói, độ đều đặn; gợi ý cấp độ **chỉ** từ bài kiểm tra tháng/đầu ra |
| Đề kiểm tra | `shared/logic/quiz.ts`, `src/pages/Assessment.tsx` | Đề cuối buổi tất định theo ngày, **đổi đề ở mỗi lần làm lại**; kiểm tra tuần/tháng/đầu ra 5 phần, câu hỏi nghe gắn với đúng hội thoại nguồn |
| Vốn từ | `shared/receptive/` | Ngân hàng 693 mục từ nhận biết (5 giai đoạn, 27 chủ đề; loại trùng với từ chủ động). `vocabularySize()`: chủ động = thẻ reps ≥ 3 & interval ≥ 7 (không phụ thuộc hạn ôn, chỉ mất khi trả lời sai); nhận biết = reps ≥ 2. Thẻ từ nhận biết (`rc-…`) có lượt luyện riêng, không tính vào "thẻ cần ôn" |
| Nhận xét cuối buổi | `lessonFeedbackVi()` trong `adaptive.ts` | Không cần AI: điểm mạnh/yếu theo kỹ năng của bài kiểm tra cuối buổi + nhóm lỗi thật mắc trong buổi, kèm hành động cụ thể |
| Hội thoại giọng nói | `src/components/ChatPanel.tsx` | Chế độ rảnh tay: TTS `onEnd` → `listen()` → kết quả cuối → gửi tự động; im lặng/không nhận dạng được thì dừng và chờ người học (không lặp vô hạn); hỏi đồng ý trước khi dùng nhận dạng giọng nói |
| Đầu vào | `shared/placement.ts` | 21 câu, trọng số theo độ khó, gợi ý ngày bắt đầu 1/31/61 |

## 4. Cơ sở dữ liệu (SQLite)

| Bảng | Nội dung |
|---|---|
| `meta` | phiên bản nội dung đã nạp |
| `users` | người dùng (bản cá nhân: 1 người) |
| `learning_profiles` | trình độ, mục tiêu, nghề, thời lượng, ngày bắt đầu, điểm đầu vào, chuyên ngành |
| `user_settings` | giọng, tốc độ đọc, giao diện, ngôn ngữ, đồng ý lưu bản ghi |
| `courses`, `weeks`, `daily_lessons` | khóa học, 20 tuần, 150 ngày (JSON nội dung) |
| `vocabulary`, `grammar`, `pronunciation`, `listening_exercises`, `speaking_exercises`, `assessments` | ngân hàng nội dung (nạp từ `shared/` khi phiên bản nội dung thay đổi) |
| `learning_progress` | trạng thái, điểm, bước, số lần làm mỗi ngày |
| `review_schedules` | thẻ SRS của từng từ |
| `error_history` | lỗi (nhóm, câu sai, câu đúng, giải thích, nguồn) |
| `learning_sessions` | phiên học (ngày, hoạt động, kỹ năng, số phút) |
| `assessment_results` | kết quả kiểm tra theo kỹ năng + điểm tổng hợp (có thể null) |
| `conversations` | lịch sử hội thoại gia sư |
| `ai_usage` | số lượt và token AI theo ngày |

Dữ liệu người học xóa theo `users` (ON DELETE CASCADE). Bản ghi âm **không** nằm trong SQLite mà trong IndexedDB của trình duyệt.

## 5. API

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/api/health` | kiểm tra máy chủ |
| GET | `/api/curriculum/stats` | thống kê + lỗi cấu trúc giáo trình |
| GET | `/api/state` | toàn bộ dữ liệu người học |
| PUT | `/api/profile` | cập nhật hồ sơ/cài đặt (có kiểm tra giá trị) |
| PUT | `/api/progress/:day` | lưu tiến độ một ngày |
| PUT | `/api/cards` | lưu thẻ SRS |
| POST / DELETE | `/api/errors` | thêm / xóa lịch sử lỗi |
| POST | `/api/sessions` | ghi phiên học |
| POST | `/api/assessments` | ghi kết quả kiểm tra |
| GET / POST / DELETE | `/api/conversations`, `/api/conversations/:id` | lịch sử hội thoại |
| GET / POST | `/api/export`, `/api/import` | sao lưu / khôi phục JSON |
| DELETE | `/api/data` | xóa toàn bộ dữ liệu người học |
| GET | `/api/ai/status` | trạng thái AI, lượt đã dùng |
| POST | `/api/ai/chat` | hội thoại (503 nếu chưa cấu hình, 429 nếu hết lượt) |
| POST | `/api/ai/correct` | nhận xét câu (AI; tự chuyển về quy tắc khi không có/lỗi AI) |

## 6. Giao diện

- 14 màn hình, điều hướng: thanh bên (máy tính), thanh dưới + ngăn kéo (điện thoại). Chế độ sáng/tối (`class` trên `<html>`), menu tiếng Việt/tiếng Anh.
- `useStudyTimer` đo thời gian học thực (chỉ khi trang hiển thị, bỏ qua khoảng treo > 1 phút) và ghi vào `learning_sessions`.
- Ghi dữ liệu qua `persist()`: nếu máy chủ không phản hồi, thay đổi được xếp hàng trong `localStorage` và gửi lại khi kết nối lại; trạng thái được lưu đệm để mở app khi máy chủ tắt.
- Service worker (`public/sw.js`) lưu đệm giao diện để mở nhanh/ngoại tuyến.

## 7. Thêm nội dung

1. Thêm/sửa bài trong `shared/curriculum/phaseN.ts` theo định dạng sẵn có.
2. Tăng `CONTENT_VERSION` trong `server/db.ts` để nạp lại bảng nội dung.
3. Chạy `npm test` (kiểm tra cấu trúc giáo trình) và `npm run export:curriculum`.

## 8. Bản chạy trên Claude (artifact)

Cùng mã giao diện, build bằng `vite build --mode artifact` (`IS_ARTIFACT` trong `src/lib/platform.ts`). Không có máy chủ: `src/lib/api.ts` chuyển mọi lời gọi `/api/...` sang `src/lib/artifact/backend.ts`, một "máy chủ trong trình duyệt" có cùng các đường dẫn.

| Phần | Bản cài trên máy | Bản trên Claude |
|---|---|---|
| Lưu trữ | SQLite | Khả năng `db` + `user` của Claude, vùng riêng `data/users/<id>/` (người khác, kể cả chủ trang, không đọc được). Không có db → `localStorage`, có thông báo |
| Gia sư AI | Claude API qua máy chủ | Khả năng `sample` (tài khoản Claude của người học). Dùng chung `shared/tutor.ts` (quy tắc sư phạm, định dạng nhận xét) |
| Nói thành chữ | Web Speech API | Khả năng `dictation` (gọi trong cú bấm; tự dừng sau ~2 giây im lặng) |
| Đọc mẫu | speechSynthesis | speechSynthesis; nếu thiết bị không có giọng tiếng Anh thì dùng khả năng `tts` |
| Xuất tệp | `<a download>` | Khả năng `downloads` (`src/lib/saveFile.ts`) |
| Điều hướng | BrowserRouter | MemoryRouter (trang không đổi được đường dẫn) |
| Hộp xác nhận | Hộp xác nhận trong trang (`ConfirmHost`) cho cả hai bản (Claude chặn `window.confirm`) |

**Bố trí dữ liệu** (giới hạn của Claude: 25.000 tài liệu cho cả artifact, 256 KiB mỗi tài liệu): mỗi người học khoảng 15–50 tài liệu — `profile`, `progress`, `cards-0`…`cards-7` (thẻ chia 8 phần theo băm id; ~1.600 thẻ < 256 KiB mỗi phần), `errors` (300 lỗi gần nhất), `sessions` (gộp theo ngày + hoạt động), `assessments`, `usage`, và `conv-<id>` cho tối đa 30 hội thoại gần nhất (40 tin nhắn mỗi hội thoại). Ghi được gom lại (0,7 giây), mỗi tài liệu một lần ghi tại một thời điểm; khi tải mà chưa xác nhận được dữ liệu từ Claude (bộ nhớ đệm/hết 10 giây) thì không ghi đè lên kho, chỉ lưu tạm trong trình duyệt và báo cho người học.
