// Tính điểm theo nhóm kỹ năng với trọng số nội bộ.
// Chỉ tính điểm tổng hợp khi có đủ dữ liệu; điểm KHÔNG tương đương chứng chỉ CEFR chính thức.
import type { AssessmentResult, Skill } from "../types";

export const WEIGHTS: Record<Skill, number> = {
  listening: 0.25,
  speaking: 0.3,
  pronunciation: 0.15,
  reflex: 0.15,
  vocabulary: 0.1,
  grammar: 0.05,
};

/** Kỹ năng bắt buộc phải có dữ liệu để tính điểm tổng hợp */
export const REQUIRED_SKILLS: Skill[] = ["listening", "speaking"];
/** Tỉ lệ trọng số tối thiểu phải có dữ liệu */
export const MIN_WEIGHT_COVERAGE = 0.7;

export function composite(skills: Partial<Record<Skill, number>>): { total: number | null; coverage: number; missing: Skill[] } {
  const have = (Object.keys(WEIGHTS) as Skill[]).filter((s) => typeof skills[s] === "number" && !Number.isNaN(skills[s]));
  const missing = (Object.keys(WEIGHTS) as Skill[]).filter((s) => !have.includes(s));
  const coverage = have.reduce((n, s) => n + WEIGHTS[s], 0);
  if (coverage < MIN_WEIGHT_COVERAGE || REQUIRED_SKILLS.some((s) => !have.includes(s))) {
    return { total: null, coverage, missing };
  }
  const total = have.reduce((n, s) => n + (skills[s] as number) * WEIGHTS[s], 0) / coverage;
  return { total: Math.round(total), coverage, missing };
}

/** Điểm kỹ năng mới nhất (lấy giá trị gần nhất cho từng kỹ năng từ các bài đánh giá) */
export function latestSkills(results: AssessmentResult[]): Partial<Record<Skill, number>> {
  const out: Partial<Record<Skill, number>> = {};
  const sorted = [...results].sort((a, b) => a.at.localeCompare(b.at));
  for (const r of sorted) for (const [k, v] of Object.entries(r.skills)) if (typeof v === "number") out[k as Skill] = v;
  return out;
}

/** Ước lượng mức nội bộ (chỉ để định hướng học, không phải chứng nhận) */
export function internalBand(total: number | null): { code: string; labelVi: string } {
  if (total === null) return { code: "—", labelVi: "Chưa đủ dữ liệu đánh giá" };
  if (total < 30) return { code: "A0", labelVi: "Mới bắt đầu (A0) – ước lượng nội bộ" };
  if (total < 55) return { code: "A1", labelVi: "Sơ cấp (A1) – ước lượng nội bộ" };
  if (total < 75) return { code: "A1+", labelVi: "Sơ cấp nâng cao (A1+) – ước lượng nội bộ" };
  return { code: "A2", labelVi: "Hướng tới A2 – ước lượng nội bộ" };
}

export const pct = (correct: number, total: number) => (total > 0 ? Math.round((correct / total) * 100) : 0);

/** So khớp câu trả lời tự do: chuẩn hóa, mở rộng dạng rút gọn, tính độ giống theo từ */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bi'm\b/g, "i am")
    .replace(/\b(you|we|they)'re\b/g, "$1 are")
    .replace(/\b(he|she|it|that|what|there|where|who)'s\b/g, "$1 is")
    .replace(/\b(\w+)'ll\b/g, "$1 will")
    .replace(/\b(\w+)'ve\b/g, "$1 have")
    .replace(/\b(\w+)'d\b/g, "$1 would")
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\b(\w+)n't\b/g, "$1 not")
    .replace(/\bcan not\b/g, "cannot")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordSimilarity(a: string, b: string): number {
  const x = normalize(a).split(" ").filter(Boolean);
  const y = normalize(b).split(" ").filter(Boolean);
  if (!x.length && !y.length) return 1;
  const dp = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) dp[0][j] = j;
  for (let i = 1; i <= x.length; i++)
    for (let j = 1; j <= y.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return 1 - dp[x.length][y.length] / Math.max(x.length, y.length);
}

export function bestMatch(answer: string, expected: string[]): { score: number; target: string } {
  let best = { score: 0, target: expected[0] ?? "" };
  for (const e of expected) {
    const s = wordSimilarity(answer, e);
    if (s > best.score) best = { score: s, target: e };
  }
  return best;
}
