# Báo cáo kiểm thử

Ngày chạy: 2026-12-21 · Môi trường: Linux, Node.js 22.23, Chromium (Playwright) · Kết quả: **68/68 kiểm thử tự động đạt, 26/26 bước kiểm thử đầu-cuối (bản cài trên máy) và 15/15 bước (bản chạy trên Claude) đạt, kiểm tra kiểu TypeScript và build production không lỗi.**

## 1. Cách chạy lại

```bash
npm test
```

```bash
npm run build && npm run test:e2e
```

Kiểm thử đầu-cuối tự khởi động máy chủ production với cơ sở dữ liệu tạm và không có API key (chế độ cơ bản), rồi xóa dữ liệu tạm khi xong. Cần thư viện `playwright` và trình duyệt Chromium (môi trường phát triển đã có sẵn; nếu chưa: `npm i -D playwright` và `npx playwright install chromium`).

## 2. Kiểm thử đơn vị & API (Vitest) – 68 ca

| Tệp | Số ca | Nội dung |
|---|---|---|
| `tests/unit/curriculum.test.ts` | 8 | Không có lỗi cấu trúc; đủ 150 ngày đúng cơ cấu (100 bài học, 20 thực hành, 20 ôn tập & kiểm tra tuần, 5 củng cố, 4 kiểm tra tháng, 1 đầu ra); vị trí ngày củng cố/kiểm tra; **mỗi bài học có nội dung thật** (≥ 5 từ có IPA, nghĩa, ví dụ; ngữ pháp; hội thoại ≥ 4 lượt; ≥ 3 câu hỏi nghe có đáp án hợp lệ; ≥ 2 đề nói; ≥ 3 câu phản xạ); id từ vựng duy nhất; 20 kịch bản đóng vai; 8 module chuyên ngành (MDF/HDF 9 tình huống); 44 âm IPA, cặp âm tối thiểu, quy tắc phát âm |
| `tests/unit/logic.test.ts` | 23 | SRS (khoảng cách 1 → 3 → ≥ 7, sai ôn lại ngày mai, phân loại 5 trạng thái, ưu tiên thẻ hay sai, tỉ lệ nhớ chỉ tính khi đủ dữ liệu); chấm điểm (không tính tổng khi thiếu dữ liệu, trọng số đúng = 70 với bộ điểm mẫu, nhãn "ước lượng nội bộ", so khớp câu); kế hoạch buổi học 60/45/30/15 phút; đề kiểm tra cuối buổi hợp lệ và ổn định; đầu vào (0 điểm → ngày 1, 100 điểm → ngày 61); mở khóa tuần tự; **không tự tăng cấp khi chưa có bài kiểm tra**; giảm số từ mới khi tỉ lệ nhớ thấp |
| `tests/unit/receptive.test.ts` | 7 | Ngân hàng từ nhận biết: đủ IPA/nghĩa/ví dụ song ngữ, id duy nhất, không trùng từ chủ động; **tổng vốn từ chương trình nằm trong 1.500–2.000**; mở dần theo giai đoạn; nhận biết sau 2 lần đúng, mất khi sai; công thức vốn từ đo được; thẻ từ nhận biết không làm tăng "thẻ cần ôn" |
| `tests/unit/artifact-backend.test.ts` | 6 | Bản trên Claude: chỉ ghi vào vùng riêng `data/users/<id>/`; ~1.600 thẻ gói trong ≤ 8 tài liệu, mỗi tài liệu < 256 KiB; nhật ký được gộp/cắt; lời gọi gia sư có quy tắc sư phạm và kết thúc bằng lượt người học; chuẩn hóa nhận xét AI; sao lưu tương thích, xóa toàn bộ, khôi phục |
| `tests/unit/checker.test.ts` | 13 | 8 câu sai điển hình của người Việt được sửa đúng (I am go → I go; she go → she goes; he don't → he doesn't; I am agree; I think she happy; have 30 years old; did you went…), có giải thích tiếng Việt; 4 câu đúng **không bị báo lỗi nhầm**; có lời khen và yêu cầu nói lại |
| `tests/unit/server.test.ts` | 11 | API với SQLite trong bộ nhớ: health, thống kê; AI chưa cấu hình → thông báo rõ và **503 (không giả lập)**; nhận xét theo quy tắc; lưu & đọc lại hồ sơ, tiến độ, thẻ, lỗi, phiên học, kết quả; sao lưu → xóa → khôi phục; từ chối tệp sai định dạng; lưu/liệt kê/xóa hội thoại; với gia sư giả lập (fake provider): chat qua backend, đếm lượt, **giới hạn/ngày trả 429**, nhận xét tự chuyển về quy tắc khi hết lượt |

## 3. Kiểm thử đầu-cuối (Playwright, `tests/e2e/smoke.mjs`) – 26 bước

1. Onboarding: chào mừng → thông tin → thời gian → bắt đầu A0
2. Hồ sơ được lưu vào SQLite (đọc lại qua API)
3. Bài học ngày 1 hiển thị mục tiêu, mở bước từ vựng có IPA
4. Ngày 3 bị khóa khi chưa hoàn thành ngày 2 (học để thành thạo)
5. **Học trọn ngày 1 qua giao diện** (chế độ 30 phút): ôn tập → từ vựng → phát âm → ngữ pháp → nghe → nói & phản xạ → kiểm tra cuối buổi đạt 100% → tiến độ, thẻ từ vựng, kết quả cuối bài được lưu → **ngày 2 được mở khóa**
6. Luyện từ nhận biết: trả lời câu hỏi → thẻ được lưu vào lịch ôn
7. Trang Từ vựng hiển thị vốn từ đo được và ngân hàng từ nhận biết
8–19. 12 màn hình mở được: Lộ trình, Gia sư AI, Phát âm, Nghe, Nói, Từ vựng, Ngữ pháp, Ôn tập, Kiểm tra năng lực, Báo cáo, Chuyên ngành, Cài đặt
20. Gia sư AI thông báo rõ chế độ cơ bản khi chưa có API key
21. Luyện nói: nhập "I am go to work every day." → nhận câu sửa "I go to work every day."
22. Phát âm: trò chơi nghe phân biệt cặp âm khởi động được
23. **Hội thoại bằng giọng nói rảnh tay** (micro/loa được giả lập): gia sư nói → tự nghe → tự gửi hai lượt liên tiếp; im lặng → dừng và chờ
24. Đổi giao diện tối được áp dụng và lưu
25. Giao diện điện thoại (390×844) có thanh điều hướng dưới
26. Không có lỗi JavaScript trong suốt phiên kiểm thử

## 3b. Bản chạy trên Claude (`tests/e2e/claude-smoke.mjs`) – 15 bước

Chạy bản `dist-claude` trong Chromium với môi trường Claude giả lập (db lưu qua các lần tải lại, user, sample, dictation, tts, downloads): chào mừng → hồ sơ lưu đúng vùng riêng → tải lại vẫn còn tiến độ → gia sư AI qua `sample` có quy tắc sư phạm, hội thoại được lưu → nhận xét câu bằng `sample.json` → nói thành chữ bằng `dictation` → đọc mẫu bằng `tts` khi thiết bị không có giọng tiếng Anh → học trọn ngày 1 trên "Bài học hôm nay", tiến độ và thẻ lưu lên kho (< 30 tài liệu) → xuất sao lưu qua `downloads` → xóa toàn bộ qua hộp xác nhận trong trang → không lỗi JavaScript → khi không có db: báo rõ và vẫn giữ tiến độ trong trình duyệt → quyền đọc chính tả đến chậm 3 giây trong khi người học đã mở bài: nút 🎤 tự bật và nói được → không có đọc chính tả: hiện lý do và cách khắc phục. Các khả năng được giả lập trả về sau khi trang đã vẽ xong (như Claude thật). Chạy nhiều lần liên tiếp đều đạt. Môi trường thật của Claude (quyền, khung bảo mật, giọng đọc, micro) chưa được kiểm thử tự động.

## 4. Lỗi phát hiện và đã sửa trong quá trình kiểm thử

| Lỗi | Nguyên nhân | Cách sửa |
|---|---|---|
| Màn hình Gia sư AI, Luyện nói trắng trang; lỗi "destroy is not a function" khi rời bài học | `useEffect` viết dạng biểu thức trả về giá trị của `scrollIntoView`, mà Chromium mới trả về Promise | Viết lại mọi `useEffect` dạng khối, không trả giá trị |
| Bộ IPA chỉ có 43 âm | Thiếu /ɒ/ (giọng Anh – Anh) | Bổ sung kèm hướng dẫn khẩu hình và ghi chú khác biệt Mỹ/Anh |
| Trang chủ khen "học rất đều đặn" khi chưa học ngày nào | Lời khuyên mặc định không xét dữ liệu rỗng | Thông báo "chưa có dữ liệu học tập" khi chưa có phiên học |
| Kiểm thử đầu-cuối để sót tiến trình máy chủ | Dừng `npx` không dừng tiến trình con | Khởi chạy máy chủ trực tiếp bằng `node --import tsx` |
| `npm start` không chạy trên Windows | Cú pháp `NODE_ENV=production cmd` | Dùng cờ `--prod` |
| Bản Claude: nút 🎤 kẹt ở "🎙✕" khi Claude cấp quyền đọc chính tả sau khi trang đã vẽ (người dùng báo) | Nút chỉ kiểm tra một lần lúc vẽ | Nút tự vẽ lại khi Claude cấp quyền; khi không có thì giải thích lý do. Nút chờ/giải thích đặt `type="button"` để Enter vẫn gửi câu trả lời |
| Ở "Bài học hôm nay", vừa đạt bài kiểm tra cuối buổi thì trang nhảy sang ngày kế tiếp, người học không thấy kết quả và phần tổng kết | Ngày hiển thị tính lại theo tiến độ mới | Giữ nguyên ngày đang học cho tới khi mở lại màn hình |
| Từ chuyên ngành đã "thêm vào lịch ôn tập" không bao giờ xuất hiện ở màn hình Ôn tập | Hàng đợi ôn chỉ nhận từ trong bài học | Hàng đợi dùng toàn bộ từ học chủ động (bài học + chuyên ngành) |
| Làm lại bài kiểm tra cuối buổi ra đúng đề cũ (người học vừa thấy đáp án) | Đề tất định theo ngày | Mỗi lần làm lại tạo đề khác; có kiểm thử |
| Vốn từ đã ghi nhớ bị tụt khi thẻ đến hạn ôn | Đếm theo trạng thái hôm nay | Chỉ giảm khi người học trả lời sai |
| Nhận xét cuối buổi khi không có AI chỉ là câu chung chung | — | Nhận xét theo kỹ năng yếu và lỗi thật của buổi học |
| Sửa lỗi nhầm "make it work" → "make it works" (đã sửa trước đó) | Quy tắc thiếu -s áp dụng giữa câu | Chỉ áp dụng ở đầu mệnh đề; có ca kiểm thử chống tái phát |

## 5. Chưa kiểm thử tự động / cần kiểm thử thủ công

- **Gọi Claude API thật**: kiểm thử dùng nhà cung cấp giả lập; cần chạy thủ công với API key thật (xem AI_SETUP.md). Xử lý lỗi xác thực/giới hạn tốc độ/từ chối được viết theo SDK nhưng chưa được kích hoạt với dịch vụ thật trong môi trường này.
- **Micro, nhận dạng giọng nói, ghi âm và chất lượng giọng đọc**: phụ thuộc thiết bị và quyền của trình duyệt; trình duyệt tự động trong kiểm thử không có micro/loa thật. Đã kiểm tra mã xử lý trường hợp không hỗ trợ (hiển thị 🎙️✕, cho phép gõ).
- **Bài kiểm tra tuần/tháng/đầu ra qua giao diện**: chấm điểm và lưu kết quả được kiểm thử ở mức đơn vị/API; luồng giao diện 5 phần nên được kiểm tra thủ công. (Luồng trọn một ngày học đã có kiểm thử đầu-cuối.)
- **Hội thoại giọng nói với micro thật**: kiểm thử dùng micro/loa giả lập; độ chính xác nhận dạng phụ thuộc trình duyệt và giọng người nói.
- **Safari/iOS, Firefox**: chưa chạy kiểm thử tự động.
- Hiệu năng: gói giao diện chính ~943 KB (320 KB gzip) do chứa toàn bộ giáo trình và ngân hàng từ; màn hình Báo cáo tải riêng thư viện biểu đồ (~490 KB).
