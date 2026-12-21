// Định dạng soạn giáo trình rút gọn -> chuyển thành kiểu dữ liệu đầy đủ.
// Dùng ký tự "|" làm dấu phân cách, vì vậy nội dung không chứa "|".
import type { Dialogue, GrammarPoint, MCQ, Pos, PronFocus, ReflexItem, SpeakingPrompt, VocabItem } from "../types";

export interface RawLesson {
  t: string; // tiêu đề tiếng Anh
  tv: string; // tiêu đề tiếng Việt
  obj: string[]; // mục tiêu (tiếng Việt)
  v: string[]; // "en|ipa|pos|vi|ex|exVi|col|img"
  g: { t: string; tv: string; e: string; p: string[]; m?: [string, string, string] };
  p: { f: string; tip: string; w: string[]; pr?: [string, string][] };
  d: { t: string; c: string; l: string[] }; // l: "Người nói|en|vi"
  q: [string, string[], number, string][]; // câu hỏi nghe
  s: [string, string][]; // [đề bài tiếng Việt, câu trả lời mẫu]
  r: string[]; // "vi|en|đáp án khác 1;đáp án khác 2"
  task: string;
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

export function parseVocab(line: string, day: number, topic: string, prefix = `d${day}`): VocabItem {
  const [en, ipa, pos, vi, ex, exVi, col, img] = line.split("|").map((x) => x?.trim());
  if (!en || !ipa || !pos || !vi || !ex || !exVi) throw new Error(`Từ vựng thiếu trường (ngày ${day}): ${line}`);
  return { id: `${prefix}-${slug(en)}`, en, ipa, pos: pos as Pos, vi, ex, exVi, col: col || undefined, img: img || undefined, day, topic };
}

export function parseGrammar(g: RawLesson["g"], day: number): GrammarPoint {
  return {
    id: `g${day}`,
    title: g.t,
    titleVi: g.tv,
    explainVi: g.e,
    patterns: g.p.map((x) => {
      const [en, vi] = x.split("|");
      return { en: en.trim(), vi: (vi ?? "").trim() };
    }),
    mistake: g.m ? { wrong: g.m[0], right: g.m[1], whyVi: g.m[2] } : undefined,
  };
}

export function parsePron(p: RawLesson["p"]): PronFocus {
  return { focus: p.f, tipVi: p.tip, words: p.w, pairs: p.pr };
}

export function parseDialogue(d: RawLesson["d"]): Dialogue {
  return {
    title: d.t,
    contextVi: d.c,
    lines: d.l.map((x) => {
      const [s, en, vi] = x.split("|");
      return { s: s.trim(), en: en.trim(), vi: (vi ?? "").trim() };
    }),
  };
}

export const parseMCQ = (q: RawLesson["q"]): MCQ[] => q.map(([q1, options, answer, explainVi]) => ({ q: q1, options, answer, explainVi }));
export const parseSpeaking = (s: RawLesson["s"]): SpeakingPrompt[] => s.map(([promptVi, sample]) => ({ promptVi, sample }));
export const parseReflex = (r: string[]): ReflexItem[] =>
  r.map((x) => {
    const [vi, en, alt] = x.split("|");
    return { vi: vi.trim(), en: en.trim(), alt: alt ? alt.split(";").map((a) => a.trim()).filter(Boolean) : [] };
  });
