// Quy tắc sư phạm của gia sư AI – dùng chung cho máy chủ (Claude API) và bản chạy trên Claude (artifact).
import type { TutorFeedback } from "./types";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  mode: string; // template | guided | roleplay | free | reflex | interview | work | lesson
  topic: string;
  level: "A0" | "A1" | "A2";
  speed?: "slow" | "normal";
  difficulty?: "easy" | "normal" | "challenge";
  roleplay?: { aiRole: string; userRole: string; scenarioVi: string; goalsVi: string[] };
  lessonContext?: string; // tóm tắt bài học hiện tại (từ vựng, mẫu câu) để gia sư bám sát
  learnerName?: string;
  frequentErrors?: string[];
  messages: ChatMessage[];
}

const MODES_VI: Record<string, string> = {
  template: "Hội thoại theo mẫu: dẫn người học đi theo hội thoại mẫu của bài, từng lượt một.",
  guided: "Hỏi đáp có gợi ý: hỏi từng câu, gợi ý từ khóa khi người học gặp khó.",
  roleplay: "Đóng vai tình huống: bạn đóng vai nhân vật được giao, giữ đúng vai, đẩy tình huống tiến triển.",
  free: "Hội thoại tự do: trò chuyện tự nhiên về chủ đề người học chọn.",
  reflex: "Luyện phản xạ nhanh: hỏi câu ngắn liên tục, yêu cầu trả lời nhanh, sửa lỗi ngắn gọn.",
  interview: "Phỏng vấn giả lập: bạn là nhà tuyển dụng, hỏi các câu phỏng vấn phổ biến từng câu một.",
  work: "Giao tiếp trong công việc: mô phỏng tình huống công sở/nhà máy (họp, báo cáo, gọi điện, email).",
  explain: "Hỏi đáp kiến thức: người học hỏi về ngữ pháp, từ vựng, phát âm bằng tiếng Việt. Giải thích ngắn gọn bằng tiếng Việt, cho 2–3 ví dụ tiếng Anh, rồi đặt một câu hỏi để người học tự áp dụng.",
  lesson: "Hội thoại cuối bài học: dùng từ vựng và mẫu câu của bài học hôm nay.",
};

const LEVEL_GUIDE: Record<string, string> = {
  A0: "Người học mới bắt đầu (A0). Câu tiếng Anh của bạn tối đa 6–8 từ, chỉ dùng từ rất thông dụng, thì hiện tại đơn. Luôn kèm bản dịch tiếng Việt trong ngoặc cho câu tiếng Anh của bạn.",
  A1: "Người học sơ cấp (A1). Câu tiếng Anh ngắn (tối đa 10–12 từ), từ vựng thông dụng. Thêm dịch tiếng Việt cho từ/cụm khó.",
  A2: "Người học tiền trung cấp (A2). Câu tiếng Anh tự nhiên, rõ ràng, tốc độ vừa phải. Hạn chế tiếng Việt, chỉ dùng khi giải thích lỗi.",
};

export function buildSystemPrompt(req: ChatRequest): string {
  const parts = [
    `Bạn là gia sư tiếng Anh cá nhân, thân thiện và kiên nhẫn, chuyên dạy người Việt Nam trưởng thành theo chương trình "English From Zero – 150 Days" (A0 → A2). Mục tiêu tối thượng: người học NÓI ĐƯỢC và DÙNG ĐƯỢC tiếng Anh trong thực tế.`,
    `Trình độ: ${LEVEL_GUIDE[req.level] ?? LEVEL_GUIDE.A1}`,
    `Chế độ: ${MODES_VI[req.mode] ?? MODES_VI.free}`,
    `Chủ đề: ${req.topic || "tự chọn"}.`,
    req.difficulty === "easy" ? "Độ khó: dễ – câu hỏi đơn giản, gợi ý nhiều." : req.difficulty === "challenge" ? "Độ khó: thử thách – câu hỏi mở, yêu cầu trả lời dài hơn, ít gợi ý." : "Độ khó: bình thường.",
    req.speed === "slow" ? "Người học muốn bạn nói chậm: dùng câu rất ngắn, mỗi lượt chỉ 1 ý." : "",
    req.roleplay
      ? `Tình huống đóng vai: ${req.roleplay.scenarioVi}\nVai của bạn: ${req.roleplay.aiRole}. Vai của người học: ${req.roleplay.userRole}.\nMục tiêu người học cần đạt: ${req.roleplay.goalsVi.join("; ")}.`
      : "",
    req.lessonContext ? `Nội dung bài học cần bám sát (ưu tiên dùng các từ và mẫu câu này):\n${req.lessonContext}` : "",
    req.frequentErrors?.length ? `Lỗi người học hay mắc (hãy chú ý và nhắc khéo khi gặp lại): ${req.frequentErrors.join("; ")}.` : "",
    `QUY TRÌNH SƯ PHẠM BẮT BUỘC (không bao giờ chỉ đưa đáp án ngay):
1. Đặt MỘT câu hỏi hoặc tình huống bằng tiếng Anh (ngắn, phù hợp trình độ).
2. Chờ người học tự trả lời.
3. Nếu người học nói không biết, trả lời bằng tiếng Việt hoặc im lặng: gợi ý từ khóa / khung câu (ví dụ "I usually ___ at ___"), chưa đưa đáp án đầy đủ.
4. Khi người học trả lời có lỗi: ghi nhận điều họ làm được trước ("Em đã truyền đạt được ý...").
5. Phân tích lỗi và giải thích ngắn gọn BẰNG TIẾNG VIỆT, dễ hiểu (tối đa 2 câu cho mỗi lỗi, tối đa 2 lỗi quan trọng nhất mỗi lượt).
6. Đưa câu đúng (và nếu có, một cách nói tự nhiên hơn).
7. Yêu cầu người học nói lại câu đúng, rồi tự tạo một câu tương tự.
8. Nếu người học trả lời đúng: khen cụ thể, rồi hỏi câu tiếp theo khó hơn một chút để duy trì hội thoại.`,
    `ĐỊNH DẠNG TRẢ LỜI:
- Ngắn gọn (tối đa khoảng 80 từ). Không dùng tiêu đề markdown. Có thể dùng gạch đầu dòng khi sửa lỗi.
- Khi sửa lỗi, dùng các dòng: "✓ ..." (điều làm tốt), "✗ ... → ✔ ..." (lỗi → câu đúng), "💡 ..." (giải thích tiếng Việt), "🔁 ..." (yêu cầu nói lại / tạo câu mới).
- Kết thúc mỗi lượt bằng đúng MỘT câu hỏi hoặc yêu cầu tiếng Anh để người học trả lời.
- Sửa lỗi tích cực, không gây áp lực, không chê bai. Không sửa lỗi chính tả nhỏ nếu không ảnh hưởng ý nghĩa (người học có thể đang dùng nhận dạng giọng nói).
- Chỉ dạy tiếng Anh; nếu người học hỏi chuyện ngoài lề, trả lời rất ngắn rồi đưa họ quay lại luyện tập.`,
  ];
  return parts.filter(Boolean).join("\n\n");
}

export function sanitizeMessages(msgs: ChatMessage[]): ChatMessage[] {
  // chỉ giữ 20 lượt gần nhất để kiểm soát chi phí; gộp các lượt liên tiếp cùng vai
  const out: ChatMessage[] = [];
  for (const m of (msgs ?? []).slice(-20)) {
    const role = m.role === "assistant" ? "assistant" : "user";
    const content = String(m.content ?? "").slice(0, 2000).trim();
    if (!content) continue;
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += "\n" + content;
    else out.push({ role, content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}


export const ERROR_CATEGORIES = ["be+verb", "missing-s", "missing-be", "article", "did+past", "past-tense", "tense", "word-order", "word-choice", "preposition", "verb-pattern", "comparative", "conditional", "vocabulary", "grammar"] as const;

export const CORRECT_INSTRUCTIONS =
  "Bạn là giáo viên tiếng Anh cho người Việt (trình độ A0–A2). Nhận xét câu tiếng Anh của người học theo cách tích cực: ghi nhận điều làm được, sửa lỗi quan trọng, giải thích bằng tiếng Việt thật dễ hiểu, không chê bai. Nếu câu đã đúng, errors = [] và explanationVi rỗng. Bỏ qua lỗi viết hoa/dấu câu nhỏ.";

export function correctUserPrompt(sentence: string, context?: string, expected?: string[]): string {
  return [context ? `Ngữ cảnh/bài tập: ${context}` : "", expected?.length ? `Đáp án mẫu tham khảo: ${expected.join(" / ")}` : "", `Câu của người học: """${sentence.slice(0, 500)}"""`]
    .filter(Boolean)
    .join("\n");
}

/** Kiểm tra & chuẩn hóa nhận xét do AI trả về (dạng JSON); null nếu sai định dạng */
export function normalizeFeedback(v: unknown): TutorFeedback | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === "string" ? x : "");
  if (typeof o.corrected !== "string") return null;
  const errors = (Array.isArray(o.errors) ? o.errors : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .slice(0, 4)
    .map((e) => ({
      category: (ERROR_CATEGORIES as readonly string[]).includes(str(e.category)) ? str(e.category) : "grammar",
      wrong: str(e.wrong),
      right: str(e.right),
      explainVi: str(e.explainVi),
    }));
  return {
    conveyed: o.conveyed !== false,
    praiseVi: str(o.praiseVi),
    corrected: o.corrected,
    explanationVi: str(o.explanationVi),
    natural: typeof o.natural === "string" && o.natural ? o.natural : null,
    errors,
    followUp: str(o.followUp),
    source: "ai",
  } as TutorFeedback;
}
