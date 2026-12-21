// Ôn tập ngắt quãng – biến thể thuật toán SM-2.
import type { ReviewCard, VocabStatus } from "../types";

export const todayISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const diffDays = (a: string, b: string) =>
  Math.round((new Date(a + "T00:00:00Z").getTime() - new Date(b + "T00:00:00Z").getTime()) / 86400000);

export function newCard(itemId: string, today = todayISO()): ReviewCard {
  return { itemId, ease: 2.5, interval: 0, reps: 0, lapses: 0, due: today, lastReviewed: null, correct: 0, wrong: 0, usedInSpeech: 0 };
}

/**
 * grade: 0 = quên hoàn toàn, 1 = sai, 2 = sai nhưng gần đúng, 3 = đúng nhưng khó, 4 = đúng, 5 = rất dễ
 */
export function reviewCard(card: ReviewCard, grade: number, today = todayISO()): ReviewCard {
  const c = { ...card };
  const g = Math.max(0, Math.min(5, Math.round(grade)));
  if (g < 3) {
    c.reps = 0;
    c.lapses += 1;
    c.wrong += 1;
    c.interval = 1; // ôn lại vào ngày mai
  } else {
    c.correct += 1;
    c.reps += 1;
    if (c.reps === 1) c.interval = 1;
    else if (c.reps === 2) c.interval = 3;
    else c.interval = Math.round(c.interval * c.ease);
    if (g === 3) c.interval = Math.max(1, Math.round(c.interval * 0.8));
  }
  c.ease = Math.max(1.3, c.ease + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02)));
  c.interval = Math.min(c.interval, 180);
  c.due = addDays(today, c.interval);
  c.lastReviewed = today;
  return c;
}

/** Ghi nhận người học đã dùng từ này trong câu nói/viết của chính mình */
export const markUsed = (card: ReviewCard): ReviewCard => ({ ...card, usedInSpeech: card.usedInSpeech + 1 });

export function cardStatus(card: ReviewCard | undefined, today = todayISO()): VocabStatus {
  if (!card || (card.reps === 0 && card.correct === 0 && card.wrong === 0)) return "new";
  if (card.due <= today) return "due";
  if (card.reps >= 3 && card.interval >= 7) return card.usedInSpeech > 0 ? "used" : "memorized";
  return "learning";
}

/** Ưu tiên thẻ đến hạn; trong đó ưu tiên thẻ hay trả lời sai và quá hạn lâu */
export function prioritizeDue(cards: ReviewCard[], today = todayISO()): ReviewCard[] {
  const score = (c: ReviewCard) => {
    const total = c.correct + c.wrong;
    const wrongRate = total ? c.wrong / total : 0;
    const overdue = Math.max(0, diffDays(today, c.due));
    return wrongRate * 10 + c.lapses * 2 + Math.min(overdue, 10) * 0.5;
  };
  return cards.filter((c) => c.due <= today).sort((a, b) => score(b) - score(a));
}

/** Tỉ lệ ghi nhớ (đúng / tổng lượt ôn) */
export function retention(cards: ReviewCard[]): number | null {
  const c = cards.reduce((n, x) => n + x.correct, 0);
  const w = cards.reduce((n, x) => n + x.wrong, 0);
  return c + w >= 10 ? c / (c + w) : null;
}
