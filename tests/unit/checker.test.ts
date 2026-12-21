import { describe, expect, it } from "vitest";
import { checkSentence } from "../../shared/logic/checker";

const fix = (s: string) => checkSentence(s).corrected;

describe("bộ nhận xét câu theo quy tắc (chế độ không AI)", () => {
  it.each([
    ["I am go to work every day.", "I go to work every day."],
    ["She go to school.", "She goes to school."],
    ["Yes, she go to school", "Yes, she goes to school."],
    ["He don't like coffee.", "He doesn't like coffee."],
    ["I am agree with you.", "I agree with you."],
    ["I think she happy", "I think she is happy."],
    ["I have 30 years old.", "I am 30 years old."],
    ["Did you went there?", "Did you go there?"],
  ])("%s → %s", (wrong, right) => {
    const fb = checkSentence(wrong);
    expect(fb.corrected).toBe(right);
    expect(fb.errors.length).toBeGreaterThan(0);
    for (const e of fb.errors) expect(e.explainVi).toBeTruthy();
    expect(fb.source).toBe("rules");
  });
  it.each(["I go to work every day.", "Can you help me make it work?", "She works in an office.", "I want to go home."])("không báo lỗi nhầm: %s", (ok) => {
    expect(checkSentence(ok).errors).toHaveLength(0);
    expect(fix(ok)).toBe(ok);
  });
  it("khen ngợi tích cực bằng tiếng Việt và yêu cầu nói lại", () => {
    const fb = checkSentence("I am go to work every day.");
    expect(fb.praiseVi).toBeTruthy();
    expect(fb.followUp).toBeTruthy();
  });
});
