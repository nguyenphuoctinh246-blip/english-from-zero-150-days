// Tạo bài kiểm tra cuối buổi từ nội dung bài học (xác định – cùng ngày luôn ra cùng đề).
import type { DayPlan, MCQ, VocabItem } from "../types";

export function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}
export function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface QuizItem extends MCQ {
  audio?: string; // câu cần phát âm thanh (câu hỏi nghe)
  skill: "vocabulary" | "listening" | "grammar";
  vocabId?: string;
}

function optionsFrom(correct: string, pool: string[], rnd: () => number, n = 4) {
  const others = shuffle(pool.filter((x) => x !== correct), rnd).slice(0, n - 1);
  const opts = shuffle([correct, ...others], rnd);
  return { options: opts, answer: opts.indexOf(correct) };
}

/** attempt > 0: đề khác cho lần làm lại (không lặp đúng đề người học vừa xem đáp án) */
export function buildLessonQuiz(plan: DayPlan, count = 8, pool: VocabItem[] = plan.vocab, attempt = 0): QuizItem[] {
  const rnd = seeded(plan.day * 7919 + attempt * 104729);
  const vocab = shuffle(plan.vocab, rnd);
  const items: QuizItem[] = [];
  const meanings = [...new Set(pool.map((v) => v.vi))];
  const words = [...new Set(pool.map((v) => v.en))];
  vocab.forEach((v, i) => {
    if (i % 2 === 0) {
      const { options, answer } = optionsFrom(v.vi, meanings, rnd);
      items.push({ q: `“${v.en}” nghĩa là gì?`, options, answer, explainVi: `${v.en} /${v.ipa}/ = ${v.vi}. Ví dụ: ${v.ex}`, skill: "vocabulary", vocabId: v.id });
    } else {
      const { options, answer } = optionsFrom(v.en, words, rnd);
      items.push({ q: "🎧 Nghe và chọn từ/cụm từ bạn nghe được", options, answer, explainVi: `Bạn vừa nghe: “${v.en}” (${v.vi}).`, skill: "listening", audio: v.en, vocabId: v.id });
    }
  });
  const result = items.slice(0, Math.max(1, count - (plan.grammar?.mistake ? 1 : 0)));
  if (plan.grammar?.mistake) {
    const m = plan.grammar.mistake;
    const opts = shuffle([m.right, m.wrong], rnd);
    result.push({ q: "Câu nào đúng?", options: opts, answer: opts.indexOf(m.right), explainVi: m.whyVi, skill: "grammar" });
  }
  return result;
}
