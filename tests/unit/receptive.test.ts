import { describe, expect, it } from "vitest";
import { RECEPTIVE_BANK, STUDY_VOCAB, VOCAB_TARGET, isRecognized, receptiveUnlocked, vocabularySize } from "../../shared/receptive/index";
import { newCard, reviewCard } from "../../shared/logic/srs";
import { analyze } from "../../shared/logic/adaptive";
import type { Profile, ReviewCard } from "../../shared/types";

const T = "2026-03-01";

describe("ngân hàng từ nhận biết", () => {
  it("mỗi từ có IPA, từ loại, nghĩa, ví dụ song ngữ, id duy nhất", () => {
    expect(new Set(RECEPTIVE_BANK.map((v) => v.id)).size).toBe(RECEPTIVE_BANK.length);
    for (const v of RECEPTIVE_BANK) {
      expect(v.ipa, v.en).toMatch(/\S/);
      expect(v.vi, v.en).toMatch(/\S/);
      expect(v.ex, v.en).toMatch(/[A-Za-z]/);
      expect(v.exVi, v.en).toMatch(/\S/);
      expect(["n", "v", "adj", "adv", "pron", "prep", "conj", "num", "det", "phr", "int", "aux"]).toContain(v.pos);
    }
  });
  it("không trùng với từ học chủ động", () => {
    const active = new Set(STUDY_VOCAB.map((v) => v.en.toLowerCase()));
    expect(RECEPTIVE_BANK.filter((v) => active.has(v.en.toLowerCase()))).toEqual([]);
  });
  it("tổng vốn từ chương trình đạt mục tiêu 1.500–2.000", () => {
    const total = new Set([...STUDY_VOCAB, ...RECEPTIVE_BANK].map((v) => v.en.toLowerCase())).size;
    expect(total).toBeGreaterThanOrEqual(VOCAB_TARGET.min);
    expect(total).toBeLessThanOrEqual(VOCAB_TARGET.max);
  });
  it("mở dần theo giai đoạn", () => {
    expect(receptiveUnlocked(1).every((v) => v.phase === 1)).toBe(true);
    expect(receptiveUnlocked(5)).toHaveLength(RECEPTIVE_BANK.length);
    expect(receptiveUnlocked(1).length).toBeLessThan(receptiveUnlocked(3).length);
  });
  it("nhận biết được sau 2 lần đúng liên tiếp; sai thì mất", () => {
    const id = RECEPTIVE_BANK[0].id;
    let c = reviewCard(newCard(id, T), 4, T);
    expect(isRecognized(c)).toBe(false);
    c = reviewCard(c, 4, T);
    expect(isRecognized(c)).toBe(true);
    expect(isRecognized(reviewCard(c, 1, T))).toBe(false);
  });
  it("vốn từ đo được = chủ động đã ghi nhớ + nhận biết", () => {
    const cards: Record<string, ReviewCard> = {};
    const rc = RECEPTIVE_BANK[1].id;
    cards[rc] = reviewCard(reviewCard(newCard(rc, T), 4, T), 4, T);
    let a = newCard(STUDY_VOCAB[0].id, T);
    for (let i = 0; i < 4; i++) a = reviewCard(a, 5, T);
    cards[a.itemId] = a;
    const s = vocabularySize(cards);
    expect(s).toMatchObject({ active: 1, receptive: 1, total: 2 });
  });
  it("thẻ từ nhận biết không làm tăng số thẻ cần ôn ở màn hình Ôn tập", () => {
    const profile = { minutesPerDay: 45, startDate: T, startDay: 1 } as Profile;
    const cards = [newCard(RECEPTIVE_BANK[0].id, T), newCard(STUDY_VOCAB[0].id, T)].map((c) => reviewCard(c, 1, T));
    const ins = analyze({ profile, progress: [], cards, errors: [], sessions: [], assessments: [] }, [], "2026-03-05");
    expect(ins.dueCount).toBe(1);
  });
});
