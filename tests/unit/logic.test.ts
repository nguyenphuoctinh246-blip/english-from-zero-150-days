import { describe, expect, it } from "vitest";
import { cardStatus, newCard, prioritizeDue, retention, reviewCard, markUsed, addDays } from "../../shared/logic/srs";
import { composite, internalBand, normalize, wordSimilarity, bestMatch } from "../../shared/logic/scoring";
import { planSession, MASTERY_THRESHOLD } from "../../shared/logic/session";
import { buildLessonQuiz } from "../../shared/logic/quiz";
import { scorePlacement, PLACEMENT } from "../../shared/placement";
import { analyze, isUnlocked, nextDay } from "../../shared/logic/adaptive";
import { getDay, VOCAB_BANK } from "../../shared/curriculum/index";
import type { DayProgress, Profile } from "../../shared/types";

const T = "2026-03-01";

describe("ôn tập ngắt quãng (SRS)", () => {
  it("trả lời đúng thì khoảng cách tăng dần: 1 → 3 → ~7", () => {
    let c = newCard("x", T);
    c = reviewCard(c, 4, T); expect(c.interval).toBe(1);
    c = reviewCard(c, 4, T); expect(c.interval).toBe(3);
    c = reviewCard(c, 4, T); expect(c.interval).toBeGreaterThanOrEqual(7);
    expect(c.due).toBe(addDays(T, c.interval));
  });
  it("trả lời sai thì ôn lại ngày mai và tăng lapses", () => {
    let c = reviewCard(reviewCard(newCard("x", T), 5, T), 5, T);
    c = reviewCard(c, 1, T);
    expect(c.interval).toBe(1);
    expect(c.lapses).toBe(1);
    expect(c.ease).toBeGreaterThanOrEqual(1.3);
  });
  it("phân loại trạng thái", () => {
    expect(cardStatus(undefined, T)).toBe("new");
    const c = reviewCard(newCard("x", T), 4, T);
    expect(cardStatus(c, addDays(T, 5))).toBe("due");
    let m = c;
    for (let i = 0; i < 4; i++) m = reviewCard(m, 5, T);
    expect(cardStatus(m, T)).toBe("memorized");
    expect(cardStatus(markUsed(m), T)).toBe("used");
  });
  it("ưu tiên thẻ hay sai", () => {
    const bad = { ...reviewCard(newCard("bad", T), 1, T), wrong: 5 };
    const ok = reviewCard(newCard("ok", T), 4, T);
    const due = prioritizeDue([ok, bad], addDays(T, 3));
    expect(due[0].itemId).toBe("bad");
  });
  it("tỉ lệ nhớ chỉ tính khi đủ dữ liệu", () => {
    expect(retention([reviewCard(newCard("a", T), 4, T)])).toBeNull();
  });
});

describe("chấm điểm", () => {
  it("chưa đủ dữ liệu thì không tính điểm tổng hợp", () => {
    expect(composite({ vocabulary: 90, grammar: 80 }).total).toBeNull();
    expect(composite({ listening: 80 }).total).toBeNull(); // thiếu nói
  });
  it("điểm tổng hợp theo trọng số khi đủ dữ liệu", () => {
    const r = composite({ listening: 80, speaking: 60, pronunciation: 70, reflex: 50, vocabulary: 90, grammar: 100 });
    // 0.25*80 + 0.3*60 + 0.15*70 + 0.15*50 + 0.1*90 + 0.05*100 = 70
    expect(r.total).toBe(70);
    expect(r.coverage).toBeCloseTo(1);
  });
  it("mức nội bộ, không phải CEFR chính thức", () => {
    expect(internalBand(null).code).toBe("—");
    expect(internalBand(80).labelVi).toContain("ước lượng nội bộ");
  });
  it("so khớp câu trả lời linh hoạt", () => {
    expect(normalize("I'm fine.")).toBe(normalize("I am fine"));
    expect(wordSimilarity("I go to work every day", "I go to work every day")).toBe(1);
    expect(bestMatch("i go to work", ["I go to work.", "She goes home."]).target).toBe("I go to work.");
  });
});

describe("kế hoạch buổi học theo thời lượng", () => {
  it("60 phút có đủ 8 bước, tổng 60 phút", () => {
    const p = planSession(60);
    expect(p.steps.map((s) => s.id)).toEqual(["review", "vocab", "pron", "grammar", "listening", "speaking", "conversation", "quiz"]);
    expect(p.steps.reduce((a, s) => a + s.minutes, 0)).toBe(60);
  });
  it.each([15, 30, 45] as const)("%i phút: tổng thời lượng không vượt quá lựa chọn", (m) => {
    const p = planSession(m);
    const perPart = p.steps.filter((s) => s.part === 1).reduce((a, s) => a + s.minutes, 0);
    expect(perPart).toBeLessThanOrEqual(m);
    expect(p.steps.some((s) => s.id === "quiz")).toBe(true);
  });
  it("ngưỡng thành thạo 70%", () => expect(MASTERY_THRESHOLD).toBe(70));
});

describe("bài kiểm tra cuối buổi", () => {
  it("tạo câu hỏi hợp lệ, có câu nghe và ngữ pháp", () => {
    const q = buildLessonQuiz(getDay(1)!, 8);
    expect(q.length).toBeGreaterThanOrEqual(5);
    for (const it of q) { expect(it.options[it.answer]).toBeTruthy(); expect(new Set(it.options).size).toBe(it.options.length); }
    expect(q.some((x) => x.skill === "listening" && x.audio)).toBe(true);
  });
  it("tạo cùng một đề cho cùng một ngày (ổn định)", () => {
    expect(buildLessonQuiz(getDay(12)!, 8)).toEqual(buildLessonQuiz(getDay(12)!, 8));
  });
});

describe("kiểm tra đầu vào", () => {
  it("không biết gì → bắt đầu ngày 1", () => {
    const r = scorePlacement(PLACEMENT.map(() => 0));
    expect(r.level).toBe("A0");
    expect(r.suggestedStartDay).toBe(1);
  });
  it("làm đúng hết → gợi ý giai đoạn 3", () => {
    const r = scorePlacement(PLACEMENT.map(() => 1));
    expect(r.score).toBe(100);
    expect(r.suggestedStartDay).toBe(61);
  });
});

describe("cá nhân hóa lộ trình", () => {
  const prog = (days: number[]): DayProgress[] => days.map((day) => ({ day, status: "completed", score: 80, steps: [], completedAt: T, attempts: 1 }));
  it("học tuần tự – không mở ngày khi ngày trước chưa đạt", () => {
    expect(isUnlocked(3, prog([1]))).toBe(false);
    expect(isUnlocked(2, prog([1]))).toBe(true);
    expect(nextDay(prog([1, 2, 3]))).toBe(4);
    expect(nextDay([], 31)).toBe(31);
    expect(isUnlocked(20, [], 31)).toBe(true);
  });
  it("không tự tăng cấp độ khi chưa có bài kiểm tra", () => {
    const profile = { minutesPerDay: 45, startDate: T, startDay: 1 } as Profile;
    const ins = analyze({ profile, progress: prog(Array.from({ length: 60 }, (_, i) => i + 1)), cards: [], errors: [], sessions: [], assessments: [] }, VOCAB_BANK.map((v) => v.id), T);
    expect(ins.total).toBeNull();
    expect(ins.levelSuggestionVi).toContain("giữ nguyên");
  });
  it("giảm số từ mới khi tỉ lệ nhớ thấp", () => {
    const profile = { minutesPerDay: 45, startDate: T, startDay: 1 } as Profile;
    const cards = Array.from({ length: 12 }, (_, i) => ({ ...newCard(`c${i}`, T), correct: 1, wrong: 3 }));
    const ins = analyze({ profile, progress: [], cards, errors: [], sessions: [], assessments: [] }, [], T);
    expect(ins.newVocabPerDay).toBeLessThan(10);
  });
});

describe("làm lại bài kiểm tra cuối buổi", () => {
  it("đề làm lại khác đề lần đầu", () => {
    const a = buildLessonQuiz(getDay(5)!, 8, getDay(5)!.vocab, 0);
    const b = buildLessonQuiz(getDay(5)!, 8, getDay(5)!.vocab, 1);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });
});

describe("nhận xét cuối buổi không cần AI", () => {
  it("dựa trên kỹ năng yếu và lỗi thật của buổi học", async () => {
    const { lessonFeedbackVi } = await import("../../shared/logic/adaptive");
    const fb = lessonFeedbackVi(75, { vocabulary: 90, listening: 40 }, [
      { category: "missing-s", wrong: "She go", right: "She goes" },
      { category: "missing-s", wrong: "He work", right: "He works" },
    ]);
    expect(fb.good.join(" ")).toContain("từ vựng");
    expect(fb.improve.join(" ")).toContain("nghe");
    expect(fb.improve.join(" ")).toContain("2 lần");
    expect(fb.improve.join(" ")).toContain("He work");
  });
});
