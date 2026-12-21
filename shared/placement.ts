// Bài kiểm tra đầu vào (khoảng 10 phút). Kết quả chỉ để GỢI Ý điểm bắt đầu –
// người học luôn có thể chọn bắt đầu từ ngày 1 (A0).
import type { Skill } from "./types";

export type PlacementItem =
  | { kind: "mcq"; skill: Skill; level: 0 | 1 | 2 | 3; q: string; qVi?: string; options: string[]; answer: number }
  | { kind: "listen"; skill: "listening"; level: 0 | 1 | 2 | 3; audio: string; q: string; options: string[]; answer: number }
  | { kind: "translate"; skill: "reflex"; level: 0 | 1 | 2 | 3; vi: string; answers: string[] };

export const PLACEMENT: PlacementItem[] = [
  // Từ vựng
  { kind: "mcq", skill: "vocabulary", level: 0, q: "“Thank you” nghĩa là gì?", options: ["Xin chào", "Cảm ơn", "Xin lỗi", "Tạm biệt"], answer: 1 },
  { kind: "mcq", skill: "vocabulary", level: 0, q: "Chọn từ chỉ nghề nghiệp:", options: ["kitchen", "teacher", "yellow", "Monday"], answer: 1 },
  { kind: "mcq", skill: "vocabulary", level: 1, q: "“I usually ___ breakfast at 7 a.m.”", options: ["have", "make up", "do", "take off"], answer: 0 },
  { kind: "mcq", skill: "vocabulary", level: 2, q: "“The meeting was ___ until next week.” (bị hoãn)", options: ["turned on", "put off", "looked for", "given up"], answer: 1 },
  { kind: "mcq", skill: "vocabulary", level: 3, q: "“We need a long-term ___ for this problem.”", options: ["solution", "solve", "solving", "solved"], answer: 0 },
  // Ngữ pháp
  { kind: "mcq", skill: "grammar", level: 0, q: "She ___ a doctor.", options: ["am", "is", "are", "be"], answer: 1 },
  { kind: "mcq", skill: "grammar", level: 1, q: "He ___ to work by bus every day.", options: ["go", "goes", "is go", "going"], answer: 1 },
  { kind: "mcq", skill: "grammar", level: 1, q: "Look! The children ___ in the garden.", options: ["play", "plays", "are playing", "played"], answer: 2 },
  { kind: "mcq", skill: "grammar", level: 2, q: "I ___ my grandparents last weekend.", options: ["visit", "visited", "have visited", "am visiting"], answer: 1 },
  { kind: "mcq", skill: "grammar", level: 2, q: "Did you ___ the email?", options: ["sent", "sending", "send", "sends"], answer: 2 },
  { kind: "mcq", skill: "grammar", level: 3, q: "Have you ever ___ to Japan?", options: ["go", "went", "been", "being"], answer: 2 },
  { kind: "mcq", skill: "grammar", level: 3, q: "If it ___ tomorrow, we will stay at home.", options: ["will rain", "rains", "rained", "raining"], answer: 1 },
  // Nghe (phát bằng giọng đọc của trình duyệt)
  { kind: "listen", skill: "listening", level: 0, audio: "My name is Anna. I'm from Canada.", q: "Anna đến từ đâu?", options: ["Canada", "America", "England", "Australia"], answer: 0 },
  { kind: "listen", skill: "listening", level: 1, audio: "The meeting starts at a quarter past nine.", q: "Cuộc họp bắt đầu lúc mấy giờ?", options: ["9:00", "9:15", "9:45", "8:45"], answer: 1 },
  { kind: "listen", skill: "listening", level: 1, audio: "It's fifteen dollars for the shirt and thirty for the shoes.", q: "Đôi giày giá bao nhiêu?", options: ["$13", "$15", "$30", "$50"], answer: 2 },
  { kind: "listen", skill: "listening", level: 2, audio: "Sorry I'm late. My car broke down, so I took a taxi.", q: "Vì sao người nói đến muộn?", options: ["Dậy muộn", "Xe bị hỏng", "Tắc đường", "Quên giờ"], answer: 1 },
  { kind: "listen", skill: "listening", level: 3, audio: "We're two days behind schedule, but if the parts arrive tomorrow, we'll still deliver on Friday.", q: "Điều gì giúp họ vẫn giao hàng thứ Sáu?", options: ["Làm thêm giờ", "Linh kiện đến ngày mai", "Thuê thêm người", "Giảm số lượng"], answer: 1 },
  // Phản xạ dịch câu
  { kind: "translate", skill: "reflex", level: 0, vi: "Tôi là kỹ sư.", answers: ["I am an engineer.", "I'm an engineer."] },
  { kind: "translate", skill: "reflex", level: 1, vi: "Bạn sống ở đâu?", answers: ["Where do you live?"] },
  { kind: "translate", skill: "reflex", level: 2, vi: "Hôm qua tôi đi làm bằng xe buýt.", answers: ["I went to work by bus yesterday.", "Yesterday I went to work by bus.", "Yesterday, I went to work by bus."] },
  { kind: "translate", skill: "reflex", level: 3, vi: "Tôi sẽ gửi báo cáo cho bạn trước thứ Sáu.", answers: ["I will send you the report by Friday.", "I'll send you the report by Friday.", "I'll send the report to you by Friday."] },
];

export interface PlacementOutcome {
  score: number; // 0..100
  skills: Partial<Record<Skill, number>>;
  level: "A0" | "A1" | "A2";
  suggestedStartDay: number;
  explanationVi: string;
}

/** results[i] = điểm 0..1 cho câu i */
export function scorePlacement(results: number[]): PlacementOutcome {
  const bySkill: Record<string, { got: number; max: number }> = {};
  let got = 0;
  let max = 0;
  PLACEMENT.forEach((item, i) => {
    const w = item.level + 1; // câu khó có trọng số cao hơn
    const r = Math.max(0, Math.min(1, results[i] ?? 0));
    got += r * w;
    max += w;
    const b = (bySkill[item.skill] ??= { got: 0, max: 0 });
    b.got += r * w;
    b.max += w;
  });
  const score = Math.round((got / max) * 100);
  const skills: Partial<Record<Skill, number>> = {};
  for (const [k, v] of Object.entries(bySkill)) skills[k as Skill] = Math.round((v.got / v.max) * 100);

  let level: PlacementOutcome["level"] = "A0";
  let suggestedStartDay = 1;
  let explanationVi = "Bạn nên bắt đầu từ Ngày 1 để xây nền tảng vững chắc: phát âm, từ vựng cơ bản và cấu trúc câu.";
  if (score >= 75) {
    level = "A2";
    suggestedStartDay = 61;
    explanationVi = "Bạn đã nắm khá tốt nền tảng và giao tiếp hằng ngày. Có thể bắt đầu từ Giai đoạn 3 (Ngày 61). Bạn vẫn có thể học lại giai đoạn trước bất cứ lúc nào.";
  } else if (score >= 50) {
    level = "A1";
    suggestedStartDay = 31;
    explanationVi = "Bạn đã có nền tảng cơ bản. Có thể bắt đầu từ Giai đoạn 2 (Ngày 31), nhưng nên xem nhanh phần phát âm của Giai đoạn 1.";
  } else if (score >= 30) {
    level = "A0";
    explanationVi = "Bạn đã biết một số kiến thức. Hãy bắt đầu từ Ngày 1 – các bài đầu sẽ giúp bạn sửa phát âm và hệ thống lại kiến thức.";
  }
  return { score, skills, level, suggestedStartDay, explanationVi };
}
