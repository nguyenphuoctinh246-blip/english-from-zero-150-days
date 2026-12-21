# PROGRESS – ENGLISH FROM ZERO – 150 DAYS

Cập nhật: 2026-12-21

## Tình trạng tổng quát

Phần mềm **khởi động và sử dụng được** (`npm run build && npm start`). Toàn bộ 9 giai đoạn dự án đã được thực hiện ở mức bản phát hành đầu tiên (v1.0). Các giới hạn còn lại được liệt kê trung thực bên dưới.

## Đã hoàn thành

### Giai đoạn 1–2: Phân tích, kiến trúc, UI/UX, cơ sở dữ liệu
- Kiến trúc Web App/PWA: React 19 + TypeScript + Tailwind; Node.js/Express 5; SQLite (`node:sqlite`); Claude API qua backend; Web Speech API; Recharts.
- Module độc lập: `TutorProvider` (thay được nhà cung cấp AI), `speech.ts` (thay được TTS/STT), giáo trình là dữ liệu thuần.
- Cơ sở dữ liệu 20 bảng, gồm đủ 18 bảng theo yêu cầu (Users, LearningProfiles, Courses, Weeks, DailyLessons, Vocabulary, Grammar, Pronunciation, ListeningExercises, SpeakingExercises, Conversations, Assessments, AssessmentResults, LearningProgress, ReviewSchedules, ErrorHistory, LearningSessions, UserSettings) + meta, ai_usage.
- 14 màn hình, responsive (máy tính/máy tính bảng/điện thoại), sáng/tối, menu Việt/Anh, PWA.

### Giai đoạn 3: Giáo trình 150 ngày (nội dung nguyên bản)
- 5 giai đoạn × 30 ngày: 100 ngày bài học, 20 ngày thực hành đóng vai, 20 ngày ôn tập + kiểm tra tuần, 5 ngày củng cố, 4 kiểm tra tháng, 1 kiểm tra đầu ra.
- **Vốn từ chương trình: 1.598 từ/cụm từ khác nhau** = 913 từ học chủ động (853 trong 100 bài học + 60 chuyên ngành) + 685 từ nhận biết (693 mục, 27 chủ đề, mở dần theo 5 giai đoạn). Từ trong bài: 879 mục có IPA, từ loại, nghĩa, ví dụ song ngữ, cụm đi kèm; 100 điểm ngữ pháp có giải thích tiếng Việt + lỗi điển hình; 100 hội thoại (575 lượt lời, có bản dịch); 300 câu hỏi nghe có giải thích; 300 đề nói có câu mẫu; 400 câu phản xạ; 20 kịch bản đóng vai.
- Phát âm: 44 âm IPA (khẩu hình + lỗi người Việt), 9 nhóm cặp âm tối thiểu, 6 bài quy tắc (-s/-es, -ed, trọng âm từ, trọng âm câu, nối âm, ngữ điệu).
- 8 module chuyên ngành: 72 từ, 30 tình huống (nhà máy MDF/HDF: 9 tình huống đúng danh sách yêu cầu).
- Toàn văn: `docs/CURRICULUM.md` (tạo tự động từ dữ liệu).

### Giai đoạn 4: Chức năng học tập cốt lõi
- Buổi học 8 bước theo cấu trúc 60 phút, tự rút gọn 45/30/15 phút (15 phút: chia bài thành 2 buổi).
- Học để thành thạo: đạt ≥ 70% mới mở ngày tiếp theo; ngày trước điểm bắt đầu (theo bài đầu vào) được mở tự do.
- Ôn tập ngắt quãng SM-2, 5 trạng thái từ vựng, ưu tiên từ hay sai; nghe-chép; dùng từ trong câu (→ "dùng được khi nói"); ôn lỗi sai.
- Luyện nghe 6 cấp độ; ẩn phụ đề trước, bản dịch, tốc độ, shadowing.
- Luyện nói 7 chế độ, chọn độ khó và tốc độ AI; hội thoại bằng giọng nói rảnh tay (nói ↔ nghe tự động luân phiên).
- Đo vốn từ thực tế (chủ động đã ghi nhớ + nhận biết) so với mục tiêu 1.500–2.000 trên Trang chủ, Từ vựng, Báo cáo.
- Nhận xét cuối buổi theo dữ liệu thật (không cần AI); làm lại bài kiểm tra cuối buổi luôn ra đề mới.

### Giai đoạn 5: Gia sư AI & giọng nói
- Gia sư Claude song ngữ theo 8 bước sư phạm, mức ngôn ngữ theo A0/A1/A2, chế độ: tự do, hỏi đáp có gợi ý, hỏi kiến thức, đóng vai, phản xạ, phỏng vấn, công việc, hội thoại cuối bài.
- Nhận xét câu bằng structured output; lỗi được lưu và đưa vào ôn tập; lỗi thường gặp được nhắc lại trong prompt.
- Dự phòng phía máy chủ khi model từ chối (`fallbacks: "default"`); xử lý lỗi xác thực/giới hạn/kết nối; giới hạn lượt/ngày; ghi token đã dùng.
- Chế độ cơ bản không AI: bộ nhận xét ~20 quy tắc lỗi phổ biến của người Việt; kịch bản đóng vai; thông báo rõ chức năng nào cần AI.
- TTS giọng Mỹ/Anh, tốc độ; STT có hỏi đồng ý; ghi âm & nghe lại, chỉ lưu khi đồng ý (IndexedDB trên máy).

### Giai đoạn 6: Kiểm tra & cá nhân hóa
- Onboarding: trình độ, mục tiêu, nghề, thời lượng, giọng, kiểm tra đầu vào hoặc bắt đầu A0.
- Kiểm tra cuối bài, tuần, tháng, đầu ra (5 phần); trọng số 25/30/15/15/10/5; "chưa đánh giá" khi thiếu dữ liệu; điểm mạnh, cần cải thiện, bài nên học lại; trình độ chỉ đổi khi người học đồng ý sau bài kiểm tra tháng/đầu ra.
- Thích ứng: số từ mới/ngày theo tỉ lệ nhớ & số thẻ tồn; thời gian ôn; đề xuất học lại; lời khuyên theo lỗi, thời gian nói, độ đều đặn.

### Giai đoạn 7: Dashboard
- Trang chủ (bài hôm nay, tiến độ, từ đã nhớ, thời gian, điểm năng lực, nhận xét, kế hoạch ngày mai).
- Báo cáo theo hôm nay / 7 ngày / 30 ngày / toàn khóa: thời gian theo hoạt động, thời gian nghe/nói, biểu đồ kỹ năng, kết quả kiểm tra theo thời gian, từ vựng theo trạng thái, lỗi thường gặp, đề xuất; xuất CSV.

### Giai đoạn 8–9: Kiểm thử & tài liệu
- 53 kiểm thử đơn vị/API + 22 bước kiểm thử đầu-cuối – tất cả đạt (`docs/TEST_REPORT.md`).
- README, INSTALL, AI_SETUP, USER_GUIDE, TECHNICAL, CURRICULUM, TEST_REPORT, `.env.example`.
- Sao lưu/khôi phục JSON, xóa dữ liệu, xóa hội thoại & bản ghi.

### Bản chạy trên Claude (artifact)
- Cùng 14 màn hình, chạy trực tiếp trên Claude: lưu tiến độ riêng cho từng người học (db), gia sư AI bằng tài khoản Claude của người học (sample, không cần API key), nói thành chữ (dictation), giọng đọc dự phòng (tts), sao lưu (downloads). Không có db thì lưu trong trình duyệt và báo rõ.
- Giới hạn: không ghi âm/nghe lại bản thu; nói thành chữ chỉ có trên Chrome/Edge và ứng dụng Claude cho máy tính, phải bấm 🎤 mỗi lượt; người chỉ có quyền xem không lưu được lên Claude.

## Đang thực hiện
- Không có hạng mục dở dang trong bản v1.0.

## Giới hạn đã biết (ghi rõ, không che giấu)
1. **Không có chấm phát âm tự động đến từng âm vị.** Trình duyệt không cung cấp công nghệ này; phần mềm dùng quy trình nghe mẫu → ghi âm → so sánh → tự đánh giá có tiêu chí, và chỉ hiển thị kết quả nói-thành-chữ như "mức độ máy hiểu – tham khảo".
2. **Vốn từ:** chương trình có 1.598 từ/cụm từ – vừa đủ khoảng mục tiêu 1.500–2.000; người học chỉ đạt mục tiêu khi luyện gần hết số từ này. Từ nhận biết được luyện bằng nhận diện nghĩa (nhìn/nghe → chọn nghĩa), không có bài nói riêng.
3. **Điểm "Nói" trong bài kiểm tra** dựa trên độ đúng ngữ pháp/từ vựng của câu trả lời (AI hoặc quy tắc), chưa đánh giá độ lưu loát/ngữ điệu.
4. Bộ nhận xét theo quy tắc chỉ bắt các lỗi phổ biến; câu phức tạp cần gia sư AI.
5. Gia sư AI chưa được chạy với khóa API thật trong môi trường phát triển (đã kiểm thử bằng nhà cung cấp giả lập).
6. Bản cá nhân 1 người dùng, không có đăng nhập – không mở máy chủ ra Internet.
7. Chất lượng TTS/STT phụ thuộc trình duyệt và giọng đã cài; Firefox không có STT.
8. Giao diện: menu chuyển được Việt/Anh, phần giải thích bài học viết bằng tiếng Việt có chủ đích (người học là người Việt mất gốc).
9. Gói giao diện chính ~943 KB (chứa toàn bộ giáo trình và ngân hàng từ) – chấp nhận được cho ứng dụng cài trên máy, có thể tách nhỏ sau.

## Lỗi cần xử lý
- Chưa phát hiện lỗi mở. Các lỗi tìm thấy khi kiểm thử đã được sửa (xem `docs/TEST_REPORT.md` mục 4).

## Kết quả kiểm thử
- `npm run typecheck`: đạt · `npm run build`: đạt · `npm test`: 62/62 · `npm run test:e2e`: 26/26 (gồm học trọn một ngày và hội thoại giọng nói).

## Hướng phát triển tiếp theo
1. Tích hợp dịch vụ đánh giá phát âm chuyên dụng (chấm âm vị, trọng âm, lưu loát) qua một `PronunciationProvider` tương tự `TutorProvider`.
2. Mở rộng từ nhận biết lên ~1.000 từ và thêm bài đọc ngắn theo cấp độ có dùng các từ này.
3. TTS chất lượng cao (dịch vụ đám mây) làm tùy chọn, có lưu đệm âm thanh.
4. Chuyển đổi toàn bộ giao diện sang tiếng Anh (hiện chỉ menu).
5. Kiểm thử đầu-cuối bài kiểm tra tuần/tháng; kiểm thử Safari/iOS; chạy thử với khóa Claude API thật.
6. Bản nhiều người dùng (đăng nhập, PostgreSQL) cho doanh nghiệp/nhà máy; báo cáo cho quản lý đào tạo.
7. Mở rộng nội dung chuyên ngành (thêm tình huống, bài nghe chuyên ngành) và luyện viết email/tin nhắn có chấm AI.
