// Phân tích dữ liệu học tập để cá nhân hóa lộ trình.
// Nguyên tắc: KHÔNG tự tăng cấp độ chỉ vì hoàn thành đủ số ngày – chỉ dựa trên kết quả đánh giá.
import type { AssessmentResult, DayProgress, ErrorRecord, Profile, ReviewCard, SessionLog, Skill } from "../types";
import { SKILL_VI } from "../types";
import { composite, latestSkills } from "./scoring";
import { addDays, cardStatus, diffDays, prioritizeDue, retention, todayISO } from "./srs";
import { MASTERY_THRESHOLD } from "./session";

export const ERROR_CATEGORY_VI: Record<string, string> = {
  "be+verb": "Dùng am/is/are với động từ thường (I am go)",
  "missing-s": "Thiếu -s/-es ở ngôi thứ ba số ít (He go)",
  "missing-be": "Thiếu động từ to be (I happy)",
  article: "Thiếu mạo từ a/an/the",
  "did+past": "Dùng quá khứ sau did/didn't",
  "does+verb-s": "Thêm -s sau does",
  "past-tense": "Không chia quá khứ khi có mốc thời gian quá khứ",
  age: "Nói tuổi bằng have",
  "word-order": "Sai trật tự từ",
  "word-choice": "Dùng từ theo kiểu dịch từng từ",
  "because-so": "Dùng cả because và so",
  redundancy: "Lặp ý (In my opinion, I think)",
  "verb-pattern": "Sai cấu trúc động từ",
  preposition: "Sai giới từ",
  comparative: "Sai so sánh hơn",
  conditional: "Dùng will trong mệnh đề if",
  pronunciation: "Phát âm (âm cuối, trọng âm)",
  tense: "Sai thì",
  vocabulary: "Dùng từ chưa chính xác",
  grammar: "Lỗi ngữ pháp khác",
};
export const errorLabel = (c: string) => ERROR_CATEGORY_VI[c] ?? c;

export interface LearningData {
  profile: Profile;
  progress: DayProgress[];
  cards: ReviewCard[];
  errors: ErrorRecord[];
  sessions: SessionLog[];
  assessments: AssessmentResult[];
}

/** Ngày học tiếp theo: ngày nhỏ nhất chưa hoàn thành (học tuần tự, theo nguyên tắc thành thạo) */
export function nextDay(progress: DayProgress[], startDay = 1, total = 150): number {
  const done = new Set(progress.filter((p) => p.status === "completed").map((p) => p.day));
  for (let d = Math.max(1, startDay); d <= total; d++) if (!done.has(d)) return d;
  return total;
}

/** Một ngày được mở khi: trước điểm bắt đầu (được học lại tự do), hoặc ngày liền trước đã hoàn thành (học để thành thạo) */
export function isUnlocked(day: number, progress: DayProgress[], startDay = 1): boolean {
  if (day <= startDay) return true;
  const done = new Set(progress.filter((p) => p.status === "completed").map((p) => p.day));
  return done.has(day) || done.has(day - 1);
}

export interface Insights {
  daysStudied: number;
  streak: number;
  totalMinutes: number;
  minutesBySkill: Partial<Record<string, number>>;
  completedDays: number;
  avgQuiz: number | null;
  retention: number | null;
  vocabCounts: Record<string, number>;
  dueCount: number;
  skills: Partial<Record<Skill, number>>;
  total: number | null;
  strengths: string[];
  weaknesses: string[];
  topErrors: { category: string; label: string; count: number; example?: { wrong: string; right: string } }[];
  repeatDays: number[];
  newVocabPerDay: number;
  reviewMinutes: number;
  levelSuggestionVi: string;
  adviceVi: string[];
  nextDay: number;
  goalCompletion: number; // % hoàn thành chương trình (theo bài đạt thành thạo)
}

export function analyze(data: LearningData, vocabIds: string[], today = todayISO()): Insights {
  const { profile, progress, cards, errors, sessions, assessments } = data;
  const dates = [...new Set(sessions.map((s) => s.date))].sort();
  const totalMinutes = Math.round(sessions.reduce((n, s) => n + s.minutes, 0));
  const minutesBySkill: Record<string, number> = {};
  for (const s of sessions) minutesBySkill[s.activity] = (minutesBySkill[s.activity] ?? 0) + s.minutes;

  // chuỗi ngày học liên tục
  // (hôm nay chưa học vẫn giữ chuỗi tính đến hôm qua)
  const dateSet = new Set(dates);
  let streak = 0;
  for (let i = dateSet.has(today) ? 0 : 1; dateSet.has(addDays(today, -i)); i++) streak++;

  const completed = progress.filter((p) => p.status === "completed");
  const quizScores = progress.map((p) => p.score).filter((x): x is number => typeof x === "number");
  const avgQuiz = quizScores.length ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length) : null;

  const cardMap = new Map(cards.map((c) => [c.itemId, c]));
  const vocabCounts: Record<string, number> = { new: 0, learning: 0, due: 0, memorized: 0, used: 0 };
  for (const id of vocabIds) vocabCounts[cardStatus(cardMap.get(id), today)]++;
  // thẻ cần ôn ở màn hình Ôn tập (từ nhận biết có lượt luyện riêng, đếm riêng)
  const dueCount = prioritizeDue(cards.filter((c) => !c.itemId.startsWith("rc-")), today).length;
  const ret = retention(cards);

  const skills = latestSkills(assessments);
  const { total } = composite(skills);
  const strengths = (Object.entries(skills) as [Skill, number][]).filter(([, v]) => v >= 75).map(([k]) => SKILL_VI[k]);
  const weaknesses = (Object.entries(skills) as [Skill, number][]).filter(([, v]) => v < 60).map(([k]) => SKILL_VI[k]);

  const counts = new Map<string, { n: number; ex?: ErrorRecord }>();
  for (const e of errors) {
    const c = counts.get(e.category) ?? { n: 0 };
    c.n++;
    c.ex = e;
    counts.set(e.category, c);
  }
  const topErrors = [...counts.entries()]
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 6)
    .map(([category, v]) => ({ category, label: errorLabel(category), count: v.n, example: v.ex ? { wrong: v.ex.wrong, right: v.ex.right } : undefined }));

  const repeatDays = progress.filter((p) => typeof p.score === "number" && p.score < MASTERY_THRESHOLD).map((p) => p.day);

  // điều chỉnh số từ mới / thời gian ôn tập theo khả năng ghi nhớ và lượng thẻ tồn đọng
  const base = profile.minutesPerDay >= 60 ? 12 : profile.minutesPerDay >= 45 ? 10 : profile.minutesPerDay >= 30 ? 8 : 5;
  let newVocabPerDay = base;
  if (ret !== null && ret < 0.7) newVocabPerDay = Math.max(4, base - 3);
  if (dueCount > 40) newVocabPerDay = Math.max(4, newVocabPerDay - 2);
  if (ret !== null && ret > 0.9 && dueCount < 15) newVocabPerDay = base + 2;
  const reviewMinutes = Math.min(15, Math.max(3, Math.ceil(dueCount / 6)));

  // gợi ý cấp độ chỉ dựa trên bài đánh giá
  const monthly = assessments.filter((a) => a.kind === "monthly" || a.kind === "final").sort((a, b) => a.at.localeCompare(b.at));
  const lastTest = monthly[monthly.length - 1];
  let levelSuggestionVi = "Chưa có bài kiểm tra tháng – cấp độ được giữ nguyên. Cấp độ chỉ thay đổi dựa trên kết quả đánh giá, không dựa vào số ngày đã học.";
  if (lastTest?.total != null) {
    if (lastTest.total >= 75) levelSuggestionVi = `Kết quả kiểm tra gần nhất ${lastTest.total}/100: bạn sẵn sàng cho nội dung khó hơn.`;
    else if (lastTest.total >= 60) levelSuggestionVi = `Kết quả kiểm tra gần nhất ${lastTest.total}/100: tiếp tục lộ trình, chú ý ôn các phần yếu.`;
    else levelSuggestionVi = `Kết quả kiểm tra gần nhất ${lastTest.total}/100: nên dành thêm 3–5 ngày củng cố trước khi học tiếp.`;
  }

  const adviceVi: string[] = [];
  const elapsed = Math.max(1, diffDays(today, profile.startDate) + 1);
  if (dueCount > 0) adviceVi.push(`Bạn có ${dueCount} thẻ từ vựng cần ôn hôm nay – hãy ôn trước khi học bài mới (khoảng ${reviewMinutes} phút).`);
  if (repeatDays.length) adviceVi.push(`Nên học lại ngày ${repeatDays.slice(0, 5).join(", ")} (điểm kiểm tra dưới ${MASTERY_THRESHOLD}%).`);
  if (topErrors[0]) adviceVi.push(`Lỗi gặp nhiều nhất: "${topErrors[0].label}". Hãy luyện lại mẫu câu liên quan với Gia sư AI.`);
  if (ret !== null && ret < 0.7) adviceVi.push(`Tỉ lệ nhớ từ ${Math.round(ret * 100)}% – hệ thống giảm số từ mới còn ${newVocabPerDay}/ngày để bạn nhớ chắc hơn.`);
  if (weaknesses.length) adviceVi.push(`Kỹ năng cần cải thiện: ${weaknesses.join(", ")}.`);
  if ((minutesBySkill.speaking ?? 0) + (minutesBySkill.tutor ?? 0) < totalMinutes * 0.15 && totalMinutes > 60)
    adviceVi.push("Thời gian luyện nói còn ít. Mục tiêu là NÓI ĐƯỢC – hãy dành ít nhất 10 phút mỗi ngày để nói to.");
  if (dates.length / elapsed < 0.5 && elapsed > 7) adviceVi.push("Bạn đang học chưa đều. Học 15 phút mỗi ngày hiệu quả hơn học 2 giờ mỗi tuần một lần.");
  if (!adviceVi.length)
    adviceVi.push(
      dates.length === 0
        ? "Chưa có dữ liệu học tập. Hãy bắt đầu bài học đầu tiên – nhận xét sẽ dựa trên kết quả thực tế của bạn."
        : "Bạn đang học rất đều đặn. Hãy tiếp tục và thử dùng câu mới học trong công việc thật!",
    );

  const lessonsMastered = completed.length;
  return {
    daysStudied: dates.length,
    streak,
    totalMinutes,
    minutesBySkill,
    completedDays: lessonsMastered,
    avgQuiz,
    retention: ret,
    vocabCounts,
    dueCount,
    skills,
    total,
    strengths,
    weaknesses,
    topErrors,
    repeatDays,
    newVocabPerDay,
    reviewMinutes,
    levelSuggestionVi,
    adviceVi,
    nextDay: nextDay(progress, profile.startDay ?? 1),
    goalCompletion: Math.round((lessonsMastered / 150) * 100),
  };
}

/** Nhận xét cuối buổi học dựa trên dữ liệu thật của buổi (không cần AI) */
export function lessonFeedbackVi(score: number | null, skills: Partial<Record<string, number>>, lessonErrors: Pick<ErrorRecord, "category" | "wrong" | "right">[]): { good: string[]; improve: string[] } {
  const good: string[] = [];
  const improve: string[] = [];
  const name: Record<string, string> = { vocabulary: "từ vựng", listening: "nghe", grammar: "ngữ pháp", reflex: "phản xạ" };
  for (const [k, v] of Object.entries(skills)) {
    if (v == null || !name[k]) continue;
    if (v >= 85) good.push(`Phần ${name[k]} rất tốt (${v}%).`);
    else if (v < 60) {
      const tip: Record<string, string> = {
        vocabulary: "ôn thẻ từ của bài này vào ngày mai và tự đặt 3 câu với từ mới",
        listening: "nghe lại hội thoại 2 lần không phụ đề, sau đó nói nhại theo (shadowing)",
        grammar: "đọc lại phần mẫu câu và lỗi điển hình, rồi tự đặt 3 câu theo mẫu",
        reflex: "làm lại phần phản xạ nhanh cho đến khi trả lời mỗi câu dưới 5 giây",
      };
      improve.push(`Phần ${name[k]} còn yếu (${v}%): ${tip[k]}.`);
    }
  }
  const counts = new Map<string, { n: number; ex: Pick<ErrorRecord, "wrong" | "right"> }>();
  for (const e of lessonErrors) counts.set(e.category, { n: (counts.get(e.category)?.n ?? 0) + 1, ex: e });
  const top = [...counts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 2);
  for (const [cat, { n, ex }] of top) improve.push(`Lỗi "${errorLabel(cat)}" (${n} lần), ví dụ: “${ex.wrong}” → “${ex.right}”. Hãy nói to câu đúng 3 lần.`);
  if (!lessonErrors.length) good.push("Không có lỗi ngữ pháp quen thuộc nào trong các câu bạn tự nói/viết hôm nay.");
  if (score != null && score >= 90) good.push("Kết quả kiểm tra cuối buổi xuất sắc – hãy thử dùng 2–3 câu hôm nay trong công việc thật.");
  if (!improve.length) improve.push("Nói to lại hội thoại mẫu thêm 2 lần trước khi ngủ để chuyển kiến thức vào trí nhớ dài hạn.");
  return { good, improve };
}
