// Nhận xét câu của người học: ưu tiên AI (nếu đã cấu hình), nếu không dùng bộ quy tắc ngoại tuyến.
import type { TutorFeedback } from "@shared/types";
import { checkSentence } from "@shared/logic/checker";
import { api } from "./api";

export async function correctSentence(sentence: string, opts: { expected?: string[]; context?: string; useAi?: boolean } = {}): Promise<{ feedback: TutorFeedback; warning?: string }> {
  try {
    return await api.post<{ feedback: TutorFeedback; warning?: string }>("/api/ai/correct", {
      sentence,
      expected: opts.expected,
      context: opts.context,
      basic: opts.useAi === false,
    });
  } catch {
    return { feedback: checkSentence(sentence, { expected: opts.expected }), warning: "Không kết nối được máy chủ – đang nhận xét ngoại tuyến bằng quy tắc." };
  }
}

/** Tách các câu tiếng Anh trong câu trả lời song ngữ để đọc bằng giọng tiếng Anh */
export function englishParts(text: string): string {
  const vn = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
  return text
    .replace(/\([^)]*\)/g, (m) => (vn.test(m) ? "" : m))
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[\s✓✗✔💡🔁•\-*→]+/u, "").trim())
    .filter((s) => s && /[a-z]/i.test(s) && !vn.test(s))
    .join(" ");
}
