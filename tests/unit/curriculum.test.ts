import { describe, expect, it } from "vitest";
import { CURRICULUM, curriculumStats, getDay, validateCurriculum, VOCAB_BANK } from "../../shared/curriculum/index";
import { ROLEPLAYS } from "../../shared/curriculum/roleplays";
import { TRACKS } from "../../shared/occupational";
import { IPA_SOUNDS, MINIMAL_PAIRS, RULES } from "../../shared/pronunciation";

describe("giáo trình 150 ngày", () => {
  it("không có lỗi cấu trúc", () => expect(validateCurriculum()).toEqual([]));
  it("đủ 150 ngày với cơ cấu đúng", () => {
    const s = curriculumStats();
    expect(CURRICULUM).toHaveLength(150);
    expect(s.byType).toEqual({ lesson: 100, practice: 20, review: 20, consolidation: 5, "monthly-test": 4, "final-test": 1 });
  });
  it("ngày kiểm tra và củng cố ở đúng vị trí", () => {
    for (const p of [0, 30, 60, 90, 120]) {
      expect(getDay(p + 29)!.type).toBe("consolidation");
      expect(getDay(p + 30)!.type).toBe(p === 120 ? "final-test" : "monthly-test");
    }
    expect(getDay(7)!.type).toBe("review");
    expect(getDay(6)!.type).toBe("practice");
  });
  it("mỗi bài học có nội dung thực: từ vựng có IPA & nghĩa, ngữ pháp, hội thoại, câu hỏi nghe, đề nói, phản xạ", () => {
    for (const d of CURRICULUM.filter((x) => x.type === "lesson")) {
      expect(d.vocab.length, `ngày ${d.day}`).toBeGreaterThanOrEqual(5);
      for (const v of d.vocab) {
        expect(v.ipa, `${d.day} ${v.en}`).toBeTruthy();
        expect(v.vi).toBeTruthy();
        expect(v.ex).toBeTruthy();
      }
      expect(d.grammar).toBeTruthy();
      expect(d.dialogue!.lines.length).toBeGreaterThanOrEqual(4);
      expect(d.listening.length).toBeGreaterThanOrEqual(3);
      for (const q of d.listening) expect(q.answer).toBeLessThan(q.options.length);
      expect(d.speaking.length).toBeGreaterThanOrEqual(2);
      expect(d.reflex.length).toBeGreaterThanOrEqual(3);
    }
  });
  it("id từ vựng là duy nhất", () => {
    expect(new Set(VOCAB_BANK.map((v) => v.id)).size).toBe(VOCAB_BANK.length);
    expect(VOCAB_BANK.length).toBeGreaterThan(800);
  });
  it("20 bài đóng vai có kịch bản cho chế độ không AI", () => {
    for (let w = 1; w <= 20; w++) expect(ROLEPLAYS[w].script.length).toBeGreaterThanOrEqual(3);
  });
  it("module chuyên ngành có đủ 8 chương trình, MDF/HDF có 9 tình huống", () => {
    expect(TRACKS).toHaveLength(8);
    expect(TRACKS.find((t) => t.id === "mdf")!.scenarios).toHaveLength(9);
  });
  it("module phát âm đủ 44 âm IPA, cặp âm tối thiểu và quy tắc", () => {
    expect(IPA_SOUNDS).toHaveLength(44);
    expect(MINIMAL_PAIRS.map((m) => m.id)).toEqual(expect.arrayContaining(["s-sh", "l-r", "i-ii", "th", "final"]));
    expect(RULES.map((r) => r.id)).toEqual(expect.arrayContaining(["s-es", "ed", "word-stress", "sentence-stress", "linking", "intonation"]));
  });
});
