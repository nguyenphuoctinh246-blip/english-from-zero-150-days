// Ngân hàng TỪ NHẬN BIẾT (receptive vocabulary): từ thông dụng người học cần hiểu khi nghe/đọc,
// bổ sung cho từ học chủ động trong bài. Mở dần theo giai đoạn; luyện bằng nghe/nhìn → chọn nghĩa.
import type { Pos, ReviewCard, VocabItem } from "../types";
import { VOCAB_BANK } from "../curriculum/index";
import { TRACKS } from "../occupational";
import type { ReceptiveGroup } from "./types";
import { P1 } from "./phase1";
import { P2 } from "./phase2";
import { P3 } from "./phase3";
import { P4 } from "./phase4";
import { P5 } from "./phase5";
import { EXTRA } from "./extra";

export interface ReceptiveItem extends VocabItem {
  phase: number;
}

const GROUPS: ReceptiveGroup[] = [...P1, ...EXTRA.filter((g) => g.phase === 1), ...P2, ...EXTRA.filter((g) => g.phase === 2), ...P3, ...EXTRA.filter((g) => g.phase === 3), ...P4, ...EXTRA.filter((g) => g.phase === 4), ...P5, ...EXTRA.filter((g) => g.phase === 5)];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const ACTIVE = new Set([...VOCAB_BANK, ...TRACKS.flatMap((t) => t.vocab)].map((v) => v.en.toLowerCase()));

/** Từ trùng với từ học chủ động bị loại (đã học sâu trong bài). Cùng từ khác từ loại được giữ (id gồm từ loại). */
export const RECEPTIVE_BANK: ReceptiveItem[] = (() => {
  const seen = new Set<string>();
  const out: ReceptiveItem[] = [];
  for (const g of GROUPS)
    for (const line of g.lines) {
      const [en, ipa, pos, vi, ex, exVi] = line.split("|").map((x) => x.trim());
      if (!en || !ipa || !pos || !vi || !ex || !exVi) throw new Error(`Từ nhận biết thiếu trường: ${line}`);
      const id = `rc-${slug(en)}-${pos}`;
      if (seen.has(id) || ACTIVE.has(en.toLowerCase())) continue;
      seen.add(id);
      out.push({ id, en, ipa, pos: pos as Pos, vi, ex, exVi, day: 0, topic: g.topic, phase: g.phase });
    }
  return out;
})();

export const RECEPTIVE_BY_ID: Record<string, ReceptiveItem> = Object.fromEntries(RECEPTIVE_BANK.map((v) => [v.id, v]));
export const RECEPTIVE_TOPICS = [...new Set(GROUPS.map((g) => `${g.phase}|${g.topic}`))].map((x) => {
  const [p, t] = x.split("|");
  return { phase: Number(p), topic: t };
});
/** Từ nhận biết đã mở theo tiến độ (giai đoạn hiện tại và trước đó) */
export const receptiveUnlocked = (currentPhase: number) => RECEPTIVE_BANK.filter((v) => v.phase <= currentPhase);

// ---------------- Vốn từ tổng hợp ----------------

/** Từ học chủ động: bài học + chuyên ngành (luyện bằng thẻ nhớ, nghe-viết, đặt câu) */
export const STUDY_VOCAB: VocabItem[] = [...VOCAB_BANK, ...TRACKS.flatMap((t) => t.vocab)];
export const STUDY_VOCAB_BY_ID: Record<string, VocabItem> = Object.fromEntries(STUDY_VOCAB.map((v) => [v.id, v]));
export const isReceptiveId = (id: string) => id.startsWith("rc-");

/** Đã ghi nhớ (không phụ thuộc hạn ôn: từ đã nhớ vẫn được tính cho tới khi trả lời sai) */
const isMemorized = (c: ReviewCard | undefined) => !!c && c.reps >= 3 && c.interval >= 7;

/** Nhận biết được = đã trả lời đúng ít nhất 2 lần liên tiếp (một lần sai sẽ đặt lại) */
export function isRecognized(card: ReviewCard | undefined): boolean {
  return !!card && card.reps >= 2;
}

export const VOCAB_TARGET = { min: 1500, max: 2000 };
/** Số từ/cụm từ KHÁC NHAU trong chương trình (cùng một từ xuất hiện ở nhiều bài chỉ tính một lần) */
export const PROGRAM_WORDS = new Set([...STUDY_VOCAB, ...RECEPTIVE_BANK].map((v) => v.en.toLowerCase())).size;

/** Vốn từ đo được của người học: chủ động (đã ghi nhớ/dùng được) + nhận biết (nhận ra nghĩa ổn định) */
export function vocabularySize(cards: Record<string, ReviewCard>) {
  let active = 0;
  let used = 0;
  for (const v of STUDY_VOCAB) {
    const c = cards[v.id];
    if (isMemorized(c)) {
      active++;
      if (c!.usedInSpeech > 0) used++;
    }
  }
  let receptive = 0;
  for (const v of RECEPTIVE_BANK) if (isRecognized(cards[v.id])) receptive++;
  return { active, used, receptive, total: active + receptive, available: PROGRAM_WORDS };
}
