// Lắp ráp toàn bộ giáo trình 150 ngày từ dữ liệu soạn sẵn.
// Cấu trúc mỗi giai đoạn (30 ngày) = 4 tuần × 7 ngày + 2 ngày bổ sung:
//   ngày 1–5 của tuần: bài học mới · ngày 6: thực hành/đóng vai · ngày 7: ôn tập + kiểm tra tuần
//   ngày 29: củng cố giai đoạn · ngày 30: kiểm tra cuối tháng (ngày 150: kiểm tra đầu ra)
import type { DayPlan, MCQ, Phase, ReflexItem, SpeakingPrompt, VocabItem } from "../types";
import {
  parseDialogue,
  parseGrammar,
  parseMCQ,
  parsePron,
  parseReflex,
  parseSpeaking,
  parseVocab,
  type RawLesson,
} from "./format";
import { PHASE1 } from "./phase1";
import { PHASE2 } from "./phase2";
import { PHASE3 } from "./phase3";
import { PHASE4 } from "./phase4";
import { PHASE5 } from "./phase5";
import { ROLEPLAYS } from "./roleplays";

export const TOTAL_DAYS = 150;

export const PHASES: Phase[] = [
  {
    id: 1,
    title: "Building the foundation",
    titleVi: "Xây dựng nền tảng",
    days: [1, 30],
    goalsVi: [
      "Đọc được bảng chữ cái, đánh vần tên, đọc số, ngày tháng, giờ",
      "Nắm các âm cơ bản và âm cuối thường bị bỏ",
      "Dùng động từ to be và động từ thường ở câu khẳng định, phủ định, nghi vấn",
      "Chào hỏi, giới thiệu bản thân, gia đình và nghề nghiệp",
    ],
  },
  {
    id: 2,
    title: "Everyday communication",
    titleVi: "Giao tiếp hằng ngày",
    days: [31, 60],
    goalsVi: [
      "Dùng hiện tại đơn và hiện tại tiếp diễn chính xác",
      "Đặt câu hỏi Wh- và Yes/No tự nhiên",
      "Hỏi đường, mua sắm, hỏi giá, gọi món",
      "Mô tả người, đồ vật, sở thích và thói quen",
    ],
  },
  {
    id: 3,
    title: "Listening & speaking reflexes",
    titleVi: "Phát triển phản xạ nghe – nói",
    days: [61, 90],
    goalsVi: [
      "Kể lại sự việc bằng quá khứ đơn",
      "Nói về kế hoạch với going to / will / hiện tại tiếp diễn",
      "Nghe được nối âm, trọng âm câu, ngữ điệu",
      "Phản xạ hỏi đáp nhanh, giảm dịch từ tiếng Việt",
    ],
  },
  {
    id: 4,
    title: "Life & work communication",
    titleVi: "Giao tiếp trong cuộc sống và công việc",
    days: [91, 120],
    goalsVi: [
      "Giao tiếp tại văn phòng, với đồng nghiệp và khách hàng",
      "Gọi điện thoại, đặt lịch hẹn, tham gia họp",
      "Xử lý tình huống ở sân bay, khách sạn, khi đi lại",
      "Viết tin nhắn và email ngắn",
    ],
  },
  {
    id: 5,
    title: "Active communication",
    titleVi: "Nâng cao khả năng giao tiếp chủ động",
    days: [121, 150],
    goalsVi: [
      "Duy trì hội thoại nhiều lượt, trình bày ý kiến có lý do",
      "Giải thích công việc, mô tả vấn đề, đề xuất giải pháp",
      "Thuyết trình ngắn, phỏng vấn, xử lý khiếu nại, thương lượng đơn giản",
      "Tổng ôn và kiểm tra năng lực giao tiếp đầu ra",
    ],
  },
];

const RAW: Record<number, RawLesson> = { ...PHASE1, ...PHASE2, ...PHASE3, ...PHASE4, ...PHASE5 };

export const phaseOf = (day: number) => Math.min(5, Math.floor((day - 1) / 30) + 1);
/** Vị trí trong giai đoạn: 1..30 */
const posInPhase = (day: number) => ((day - 1) % 30) + 1;
/** Tuần chính 1..20, hoặc null cho ngày 29/30 của giai đoạn */
export function weekOf(day: number): number | null {
  const pos = posInPhase(day);
  if (pos > 28) return null;
  return (phaseOf(day) - 1) * 4 + Math.ceil(pos / 7);
}
/** Các ngày (1..7) của một tuần chính */
export function daysOfWeek(week: number): number[] {
  const phase = Math.ceil(week / 4);
  const w = ((week - 1) % 4) + 1;
  const start = (phase - 1) * 30 + (w - 1) * 7 + 1;
  return Array.from({ length: 7 }, (_, i) => start + i);
}
export const lessonDaysOfWeek = (week: number) => daysOfWeek(week).slice(0, 5);
export function lessonDaysOfPhase(phase: number): number[] {
  return [1, 2, 3, 4].flatMap((w) => lessonDaysOfWeek((phase - 1) * 4 + w));
}
export const LESSON_DAYS: number[] = [1, 2, 3, 4, 5].flatMap(lessonDaysOfPhase);

// ---------- Bài học mới ----------
function buildLesson(day: number): DayPlan {
  const r = RAW[day];
  if (!r) throw new Error(`Thiếu nội dung bài học ngày ${day}`);
  const topic = r.tv;
  // ôn tập kiến thức cũ theo khoảng cách 1–2–4–7–14 ngày (chỉ lấy ngày có bài học mới)
  const reviewDays = [1, 2, 4, 7, 14].map((k) => day - k).filter((d) => d > 0 && RAW[d]);
  return {
    day,
    week: weekOf(day),
    phase: phaseOf(day),
    type: "lesson",
    title: r.t,
    titleVi: r.tv,
    objectives: r.obj,
    vocab: r.v.map((line) => parseVocab(line, day, topic)),
    grammar: parseGrammar(r.g, day),
    pron: parsePron(r.p),
    dialogue: parseDialogue(r.d),
    listening: parseMCQ(r.q),
    speaking: parseSpeaking(r.s),
    reflex: parseReflex(r.r),
    taskVi: r.task,
    reviewDays,
  };
}

const LESSONS: Record<number, DayPlan> = Object.fromEntries(LESSON_DAYS.map((d) => [d, buildLesson(d)]));

const pickEach = <T,>(days: number[], get: (p: DayPlan) => T[], n: number): T[] =>
  days.flatMap((d) => get(LESSONS[d]).slice(0, n));

/** Lấy mẫu đều (xác định, không ngẫu nhiên) để đề kiểm tra ổn định giữa các lần tải */
function spread<T>(arr: T[], n: number, offset = 0): T[] {
  if (arr.length <= n) return arr.slice();
  const step = arr.length / n;
  return Array.from({ length: n }, (_, i) => arr[Math.floor(i * step + offset) % arr.length]);
}

// ---------- Ngày thực hành (đóng vai) ----------
function buildPractice(day: number): DayPlan {
  const week = weekOf(day)!;
  const ld = lessonDaysOfWeek(week);
  const rp = ROLEPLAYS[week];
  return {
    day,
    week,
    phase: phaseOf(day),
    type: "practice",
    title: `Practice day – ${rp.id.replace("rp-w", "Week ")}`,
    titleVi: `Thực hành tuần ${week}: ${rp.titleVi}`,
    objectives: [
      "Vận dụng từ vựng và mẫu câu của cả tuần vào tình huống thực tế",
      ...rp.goalsVi,
      "Nghe lại các hội thoại trong tuần không nhìn phụ đề",
    ],
    vocab: [],
    listening: pickEach(ld, (p) => p.listening, 1),
    speaking: pickEach(ld, (p) => p.speaking, 1),
    reflex: pickEach(ld, (p) => p.reflex, 2),
    taskVi: `Hoàn thành bài đóng vai "${rp.titleVi}" (với gia sư AI hoặc kịch bản mẫu), ghi âm phần nói của bạn và nghe lại.`,
    roleplay: rp,
    reviewDays: ld,
  };
}

// ---------- Ngày ôn tập + kiểm tra tuần ----------
function buildReview(day: number): DayPlan {
  const week = weekOf(day)!;
  const ld = lessonDaysOfWeek(week);
  const titles = ld.map((d) => LESSONS[d].titleVi).join(" · ");
  return {
    day,
    week,
    phase: phaseOf(day),
    type: "review",
    title: `Week ${week} review & test`,
    titleVi: `Ôn tập & kiểm tra tuần ${week}`,
    objectives: [
      `Ôn lại: ${titles}`,
      "Ôn từ vựng bằng thẻ nhớ (gợi nhớ chủ động)",
      "Làm bài kiểm tra tuần: nghe, từ vựng, phản xạ, nói",
      "Xác định phần chưa vững để đưa vào lịch ôn tập",
    ],
    vocab: ld.flatMap((d) => LESSONS[d].vocab),
    listening: pickEach(ld, (p) => p.listening, 2),
    speaking: ld.map((d) => LESSONS[d].speaking[LESSONS[d].speaking.length - 1]),
    reflex: pickEach(ld, (p) => p.reflex, 2),
    taskVi: "Hoàn thành bài kiểm tra tuần. Nếu điểm dưới 70%, hãy học lại các bài được gợi ý trước khi sang tuần mới (học để thành thạo).",
    reviewDays: ld,
  };
}

// ---------- Ngày củng cố ----------
function buildConsolidation(day: number): DayPlan {
  const phase = phaseOf(day);
  const ld = lessonDaysOfPhase(phase);
  const ph = PHASES[phase - 1];
  return {
    day,
    week: null,
    phase,
    type: "consolidation",
    title: `Phase ${phase} consolidation`,
    titleVi: `Củng cố giai đoạn ${phase}: ${ph.titleVi}`,
    objectives: [
      "Tổng hợp kiến thức trọng tâm của cả giai đoạn",
      "Khắc phục các lỗi thường gặp trong lịch sử lỗi của bạn",
      "Luyện phản xạ tổng hợp trước bài kiểm tra cuối tháng",
    ],
    vocab: [],
    listening: spread(pickEach(ld, (p) => p.listening, 3), 12, 1),
    speaking: spread(pickEach(ld, (p) => p.speaking, 3), 6),
    reflex: spread(pickEach(ld, (p) => p.reflex, 4), 20, 1),
    taskVi: "Xem lại danh sách lỗi thường gặp trong Báo cáo học tập, ôn các từ 'Cần ôn tập', và luyện lại 2 bài đóng vai của giai đoạn.",
    reviewDays: ld,
  };
}

// ---------- Kiểm tra cuối tháng / đầu ra ----------
function buildTest(day: number): DayPlan {
  const isFinal = day === TOTAL_DAYS;
  const phase = phaseOf(day);
  const ld = isFinal ? LESSON_DAYS : lessonDaysOfPhase(phase);
  const listening: MCQ[] = spread(pickEach(ld, (p) => p.listening, 3), isFinal ? 25 : 15, 2);
  const reflex: ReflexItem[] = spread(pickEach(ld, (p) => p.reflex, 4), isFinal ? 15 : 10, 3);
  const speaking: SpeakingPrompt[] = isFinal
    ? [
        { promptVi: "Giới thiệu bản thân, gia đình và công việc của bạn (khoảng 1 phút).", sample: "My name is Lan. I'm 32 years old and I live in Binh Duong. I'm married and I have one son. I'm a QC supervisor at a furniture factory. I'm responsible for checking product quality. In my free time, I like cooking and reading." },
        { promptVi: "Kể về một trải nghiệm đáng nhớ trong công việc hoặc cuộc sống (quá khứ đơn).", sample: "Last year, I went to Japan for training. At first, it was difficult because I didn't understand much. Eventually, I learned a lot and made new friends." },
        { promptVi: "Nêu ý kiến của bạn về làm việc tại nhà, có lý do và ví dụ.", sample: "In my opinion, working from home is good for some jobs because we save time. For example, I don't need to drive one hour. But for factory jobs, it's not possible." },
        { promptVi: "Mô tả một vấn đề ở nơi làm việc và đề xuất giải pháp.", sample: "Our printer often stops working. It happens every day. I suggest buying a new one, because repairing it costs too much." },
        { promptVi: "Nói về kế hoạch học tiếng Anh tiếp theo của bạn.", sample: "I'm going to keep practicing 30 minutes every day. My next goal is to have meetings in English." },
      ]
    : spread(pickEach(ld, (p) => p.speaking, 3), 4, 1);
  return {
    day,
    week: null,
    phase,
    type: isFinal ? "final-test" : "monthly-test",
    title: isFinal ? "Final communication assessment" : `Month ${phase} test`,
    titleVi: isFinal ? "Kiểm tra năng lực giao tiếp đầu ra" : `Kiểm tra cuối tháng ${phase}`,
    objectives: isFinal
      ? [
          "Đánh giá tổng hợp: nghe hiểu, phản xạ, từ vựng, ngữ pháp, phát âm, nói & giao tiếp",
          "So sánh với kết quả đầu vào và các bài kiểm tra tháng",
          "Nhận kế hoạch học tiếp theo phù hợp năng lực thực tế",
        ]
      : [
          `Đánh giá kết quả giai đoạn ${phase}: ${PHASES[phase - 1].titleVi}`,
          "Đánh giá nghe hiểu, phản xạ, từ vựng và nói",
          "Xác định nội dung cần học lại trước khi sang giai đoạn mới",
        ],
    vocab: [],
    listening,
    speaking,
    reflex,
    taskVi: isFinal
      ? "Hoàn thành bài kiểm tra đầu ra. Kết quả là điểm đánh giá nội bộ của phần mềm, không phải chứng chỉ CEFR chính thức."
      : "Hoàn thành bài kiểm tra tháng. Hệ thống sẽ đề xuất ôn lại các phần dưới 70% trước khi tiếp tục.",
    reviewDays: ld,
  };
}

function buildDay(day: number): DayPlan {
  const pos = posInPhase(day);
  if (day === TOTAL_DAYS || pos === 30) return buildTest(day);
  if (pos === 29) return buildConsolidation(day);
  const inWeek = ((pos - 1) % 7) + 1;
  if (inWeek <= 5) return LESSONS[day];
  if (inWeek === 6) return buildPractice(day);
  return buildReview(day);
}

export const CURRICULUM: DayPlan[] = Array.from({ length: TOTAL_DAYS }, (_, i) => buildDay(i + 1));

export const getDay = (day: number): DayPlan | undefined => CURRICULUM[day - 1];

/** Kho từ vựng (chỉ từ trong bài học mới – mỗi mục có id duy nhất) */
export const VOCAB_BANK: VocabItem[] = LESSON_DAYS.flatMap((d) => LESSONS[d].vocab);
export const VOCAB_BY_ID: Record<string, VocabItem> = Object.fromEntries(VOCAB_BANK.map((v) => [v.id, v]));

/** Ngân hàng ngữ pháp theo thứ tự học */
export const GRAMMAR_BANK = LESSON_DAYS.map((d) => ({ day: d, ...LESSONS[d].grammar! }));
/** Ngân hàng hội thoại */
export const DIALOGUE_BANK = LESSON_DAYS.map((d) => ({ day: d, ...LESSONS[d].dialogue! }));

/** Kiểm tra tính toàn vẹn dữ liệu giáo trình – trả về danh sách lỗi (rỗng = hợp lệ) */
export function validateCurriculum(): string[] {
  const errors: string[] = [];
  if (CURRICULUM.length !== TOTAL_DAYS) errors.push(`Số ngày = ${CURRICULUM.length}`);
  const ids = new Set<string>();
  CURRICULUM.forEach((p, i) => {
    if (p.day !== i + 1) errors.push(`Ngày ${i + 1} sai số thứ tự`);
    if (!p.title || !p.titleVi) errors.push(`Ngày ${p.day} thiếu tiêu đề`);
    if (!p.objectives.length) errors.push(`Ngày ${p.day} thiếu mục tiêu`);
    if (!p.listening.length) errors.push(`Ngày ${p.day} thiếu bài nghe`);
    if (!p.speaking.length) errors.push(`Ngày ${p.day} thiếu bài nói`);
    if (!p.reflex.length) errors.push(`Ngày ${p.day} thiếu bài phản xạ`);
    p.listening.forEach((q, k) => {
      if (q.answer < 0 || q.answer >= q.options.length) errors.push(`Ngày ${p.day} câu nghe ${k + 1}: đáp án ngoài phạm vi`);
    });
    if (p.type === "lesson") {
      if (p.vocab.length < 6) errors.push(`Ngày ${p.day} có ít hơn 6 từ vựng`);
      if (!p.grammar || !p.pron || !p.dialogue) errors.push(`Ngày ${p.day} thiếu ngữ pháp/phát âm/hội thoại`);
      if (p.dialogue && p.dialogue.lines.some((l) => !l.en || !l.vi)) errors.push(`Ngày ${p.day} hội thoại thiếu bản dịch`);
      for (const v of p.vocab) {
        if (ids.has(v.id)) errors.push(`Trùng id từ vựng: ${v.id}`);
        ids.add(v.id);
      }
    }
    if (p.type === "practice" && !p.roleplay) errors.push(`Ngày ${p.day} thiếu bài đóng vai`);
  });
  return errors;
}

/** Thống kê để hiển thị và ghi vào tài liệu */
export function curriculumStats() {
  const byType: Record<string, number> = {};
  CURRICULUM.forEach((p) => (byType[p.type] = (byType[p.type] ?? 0) + 1));
  const uniqueWords = new Set(VOCAB_BANK.map((v) => v.en.toLowerCase())).size;
  const dialogueLines = DIALOGUE_BANK.reduce((n, d) => n + d.lines.length, 0);
  return {
    days: CURRICULUM.length,
    byType,
    vocabItems: VOCAB_BANK.length,
    uniqueWords,
    grammarPoints: GRAMMAR_BANK.length,
    dialogues: DIALOGUE_BANK.length,
    dialogueLines,
    listeningQuestions: LESSON_DAYS.reduce((n, d) => n + LESSONS[d].listening.length, 0),
    speakingPrompts: LESSON_DAYS.reduce((n, d) => n + LESSONS[d].speaking.length, 0),
    reflexItems: LESSON_DAYS.reduce((n, d) => n + LESSONS[d].reflex.length, 0),
    roleplays: Object.keys(ROLEPLAYS).length,
  };
}
