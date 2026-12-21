// Chuỗi giao diện song ngữ. Nội dung bài học luôn hiển thị cả tiếng Anh và tiếng Việt.
import { useStore } from "./store";

const DICT = {
  home: ["Trang chủ", "Home"],
  roadmap: ["Lộ trình 150 ngày", "150-day roadmap"],
  today: ["Bài học hôm nay", "Today's lesson"],
  tutor: ["Gia sư AI", "AI tutor"],
  pronunciation: ["Luyện phát âm", "Pronunciation"],
  listening: ["Luyện nghe", "Listening"],
  speaking: ["Luyện nói", "Speaking"],
  vocabulary: ["Từ vựng", "Vocabulary"],
  grammar: ["Ngữ pháp", "Grammar"],
  review: ["Ôn tập", "Review"],
  assessment: ["Kiểm tra năng lực", "Assessment"],
  reports: ["Báo cáo học tập", "Reports"],
  occupational: ["Tiếng Anh chuyên ngành", "English for work"],
  settings: ["Cài đặt cá nhân", "Settings"],
  learn: ["Học", "Learn"],
  practice: ["Luyện tập", "Practice"],
  track: ["Theo dõi", "Track"],
  start: ["Bắt đầu học", "Start"],
  continue: ["Tiếp tục", "Continue"],
  day: ["Ngày", "Day"],
  week: ["Tuần", "Week"],
  phase: ["Giai đoạn", "Phase"],
  minutes: ["phút", "min"],
  offline: ["Đang ngoại tuyến – dữ liệu sẽ được đồng bộ khi có kết nối", "Offline – changes will sync when the server is back"],
  basicMode: ["Chế độ cơ bản (chưa có AI)", "Basic mode (no AI)"],
  aiOn: ["Gia sư AI đang bật", "AI tutor on"],
} as const;

export type Key = keyof typeof DICT;

export function useT() {
  const { profile } = useStore();
  const i = profile.uiLang === "en" ? 1 : 0;
  return (k: Key) => DICT[k][i];
}
