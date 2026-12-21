# ENGLISH FROM ZERO – 150 DAYS

Phần mềm đào tạo tiếng Anh giao tiếp cho **người Việt trưởng thành**, từ **A0 (mất gốc)** hướng tới **A2** trong 150 ngày, 15–60 phút/ngày.
Nguyên tắc: **HỌC ĐƯỢC – NHỚ ĐƯỢC – NÓI ĐƯỢC – DÙNG ĐƯỢC.**

Web App/PWA chạy trên máy của bạn: React + TypeScript + Tailwind (giao diện), Node.js/Express (máy chủ), SQLite (dữ liệu), Claude API (gia sư AI – tùy chọn), Web Speech API (đọc/nghe giọng nói).

## Có gì trong phần mềm

| Màn hình | Chức năng chính |
|---|---|
| Trang chủ | Bài học hôm nay, tiến độ 150 ngày, nhận xét & kế hoạch tiếp theo |
| Bài học hôm nay / Lộ trình | 150 ngày nội dung thật; buổi học 8 bước (ôn tập → từ vựng → phát âm → ngữ pháp → nghe → nói & phản xạ → hội thoại → kiểm tra), tự rút gọn theo chế độ 15/30/45/60 phút; học tuần tự, phải đạt ≥ 70% mới mở ngày kế tiếp |
| Gia sư AI | Hội thoại song ngữ với Claude theo 8 bước sư phạm (hỏi → để người học tự trả lời → gợi ý → phân tích lỗi → giải thích tiếng Việt → đáp án → yêu cầu nói lại → đưa vào lịch ôn); lưu/xóa lịch sử |
| Luyện phát âm | Bảng 44 âm IPA có hướng dẫn khẩu hình + lỗi người Việt hay mắc; 9 nhóm cặp âm dễ nhầm có bài nghe phân biệt; quy tắc -s/-es, -ed, trọng âm từ/câu, nối âm, ngữ điệu; giọng Mỹ/Anh, chỉnh tốc độ, ghi âm & nghe lại |
| Luyện nghe | 6 cấp độ: nghe-viết từ, nghe câu, hội thoại (ẩn phụ đề trước), đoạn văn điền từ, nghe & phản hồi, tình huống công việc |
| Luyện nói | 7 chế độ: theo mẫu, hỏi đáp có gợi ý, đóng vai (20 tình huống), tự do, phản xạ nhanh, phỏng vấn, công việc; chọn độ khó & tốc độ AI; **hội thoại bằng giọng nói rảnh tay** (gia sư nói xong → tự bật micro → tự gửi câu trả lời) |
| Từ vựng / Ôn tập | **1.598 từ/cụm từ khác nhau** có IPA, nghĩa, ví dụ song ngữ: 913 từ học chủ động (bài học + chuyên ngành) và 685 từ nhận biết mở dần theo giai đoạn; ôn tập ngắt quãng (SM-2); 5 trạng thái: Chưa học / Đang học / Cần ôn / Đã ghi nhớ / Dùng được khi nói; ưu tiên từ hay sai; ôn lỗi thường gặp; đo **vốn từ thực tế** so với mục tiêu 1.500–2.000 |
| Ngữ pháp | 100 điểm ngữ pháp giải thích bằng tiếng Việt kèm mẫu câu và lỗi điển hình |
| Kiểm tra năng lực | Đầu vào (21 câu), cuối bài, cuối tuần (20), cuối tháng (4), đầu ra; điểm theo trọng số Nghe 25% · Nói 30% · Phát âm 15% · Phản xạ 15% · Từ vựng 10% · Ngữ pháp 5%; thiếu dữ liệu → "chưa đánh giá" |
| Báo cáo học tập | Ngày / 7 ngày / 30 ngày / toàn khóa: thời gian theo hoạt động, biểu đồ kỹ năng, kết quả kiểm tra, từ vựng, lỗi thường gặp, đề xuất |
| Tiếng Anh chuyên ngành | 8 module: văn phòng, kỹ thuật, sản xuất, quản lý, bảo trì, QA/QC, kinh doanh, **nhà máy gỗ MDF/HDF (9 tình huống)** |
| Cài đặt | Hồ sơ, thời lượng, giọng, giao diện sáng/tối, quyền micro & bản ghi, cấu hình AI, sao lưu/khôi phục/xóa dữ liệu, bảng "chức năng cần gì" |

## Dùng ngay trên Claude (không cần cài đặt)

Phần mềm có bản chạy trực tiếp trên Claude dưới dạng artifact: mở liên kết là học, không cần Node.js, không cần API key.

| | Bản trên Claude | Bản cài trên máy |
|---|---|---|
| Lưu tiến độ | Riêng cho từng người học trên Claude (mở ở máy khác vẫn học tiếp) | SQLite trên máy |
| Gia sư AI | Dùng tài khoản Claude của người học (lần đầu Claude hỏi cho phép) | Cần `ANTHROPIC_API_KEY` |
| Nói thành chữ | Đọc chính tả của Claude (Chrome/Edge, ứng dụng Claude trên máy tính); bấm 🎤 mỗi lượt | Web Speech API của trình duyệt |
| Ghi âm & nghe lại bản thu | Không có (Claude không cho trang dùng micro trực tiếp) | Có |
| Sao lưu | Tải tệp JSON / sao chép | Tải tệp JSON |

Tệp sao lưu dùng chung định dạng, nên chuyển qua lại giữa hai bản được. Người chưa đăng nhập hoặc chỉ có quyền xem vẫn học được, nhưng tiến độ chỉ lưu trong trình duyệt của họ (trang báo rõ). Build lại bản Claude: `npm run build:claude` (kết quả trong `dist-claude/`). Chi tiết kỹ thuật: [docs/TECHNICAL.md](docs/TECHNICAL.md#8-bản-chạy-trên-claude-artifact).

## Bắt đầu nhanh

Yêu cầu: **Node.js 22.13 trở lên** (dùng SQLite tích hợp sẵn `node:sqlite`, không cần cài thêm cơ sở dữ liệu), trình duyệt Chrome/Edge/Safari mới.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

Mở http://localhost:5173. Bản chạy thật (một cổng duy nhất):

```bash
npm run build && npm start
```

rồi mở http://localhost:8787. Chi tiết: [docs/INSTALL.md](docs/INSTALL.md).

## Gia sư AI (tùy chọn)

Không có API key, phần mềm chạy **chế độ cơ bản**: toàn bộ giáo trình, ôn tập, kiểm tra, báo cáo, phát âm, kịch bản đóng vai và bộ nhận xét câu theo quy tắc ngữ pháp vẫn hoạt động. Để bật gia sư AI, điền `ANTHROPIC_API_KEY` vào `.env` – xem [docs/AI_SETUP.md](docs/AI_SETUP.md). Khóa chỉ nằm ở máy chủ, không bao giờ gửi xuống trình duyệt.

## Chức năng nào cần gì?

| Chức năng | Internet | API key | Micro | Trả phí |
|---|---|---|---|---|
| Bài học, từ vựng, ôn tập, kiểm tra, báo cáo, nhận xét theo quy tắc | Không | Không | Không | Không |
| Đọc phát âm (TTS của trình duyệt) | Tùy giọng | Không | Không | Không |
| Nói thành chữ (STT của trình duyệt) | Có (Chrome/Edge gửi âm thanh tới máy chủ của hãng) | Không | Có | Không |
| Ghi âm & nghe lại | Không | Không | Có | Không |
| Gia sư AI | Có | Có | Không | Có (Claude API) |

## Giới hạn cần biết

- **Không chấm phát âm tự động đến từng âm vị.** Trình duyệt không có công nghệ này; phần mềm không dùng kết quả nói-thành-chữ để giả lập điểm phát âm. Thay vào đó: nghe mẫu, ghi âm, so sánh và tự đánh giá có tiêu chí; kết quả nói-thành-chữ chỉ hiển thị là "mức độ máy hiểu – tham khảo".
- Điểm trong phần mềm là **đánh giá nội bộ**, không tương đương chứng chỉ CEFR.
- Chất lượng giọng đọc phụ thuộc giọng được cài trên thiết bị.
- Vốn từ: chương trình cung cấp 1.598 từ/cụm từ (913 chủ động + 685 nhận biết). Người học đạt mục tiêu 1.500–2.000 chỉ khi thực sự luyện gần hết số từ này; con số hiển thị là vốn từ **đã đo được** qua ôn tập, không phải số từ đã xem.
- Giao diện menu có tiếng Việt/tiếng Anh; phần giải thích bài học được viết bằng tiếng Việt có chủ đích (dành cho người Việt mất gốc), nội dung học luôn song ngữ.

## Tài liệu

- [docs/INSTALL.md](docs/INSTALL.md) – cài đặt, cấu hình, bảo mật, sao lưu
- [docs/AI_SETUP.md](docs/AI_SETUP.md) – cấu hình Claude API, chi phí, giới hạn
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) – hướng dẫn sử dụng cho người học
- [docs/TECHNICAL.md](docs/TECHNICAL.md) – kiến trúc, cơ sở dữ liệu, API, thuật toán
- [docs/CURRICULUM.md](docs/CURRICULUM.md) – toàn văn giáo trình 150 ngày (tạo tự động từ dữ liệu)
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md) – báo cáo kiểm thử
- [PROGRESS.md](PROGRESS.md) – tiến độ, việc còn lại, hướng phát triển

## Lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy máy chủ API (8787) + giao diện Vite (5173) |
| `npm run build` | Kiểm tra kiểu TypeScript + đóng gói giao diện vào `dist/` |
| `npm start` | Chạy bản production (API + giao diện) ở cổng 8787 |
| `npm test` | 68 kiểm thử đơn vị/API (Vitest) |
| `npm run test:e2e` | Kiểm thử đầu-cuối bằng Chromium (cần `npm run build` trước) |
| `npm run build:claude` | Build bản chạy trên Claude vào `dist-claude/` |
| `npm run test:e2e:claude` | Kiểm thử bản Claude với môi trường Claude giả lập (cần `npm run build:claude` trước) |
| `npm run typecheck` | Kiểm tra kiểu |
| `npm run export:curriculum` | Xuất lại `docs/CURRICULUM.md` |

Nội dung giáo trình do dự án tự biên soạn, không sao chép giáo trình độc quyền.
