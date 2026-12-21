// Gia sư AI song ngữ – gọi Claude API qua backend (API key KHÔNG bao giờ gửi xuống trình duyệt).
// Có thể thay nhà cung cấp AI bằng cách viết một lớp khác cùng giao diện TutorProvider.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import type { TutorFeedback } from "../shared/types";
import { checkSentence } from "../shared/logic/checker";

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

export interface ChatResult {
  reply: string;
  usage: { input: number; output: number };
  model: string;
}

export interface TutorProvider {
  readonly name: string;
  readonly model: string;
  chat(req: ChatRequest): Promise<ChatResult>;
  correct(sentence: string, context?: string, expected?: string[]): Promise<{ feedback: TutorFeedback; usage: { input: number; output: number } }>;
}

export class AiError extends Error {
  constructor(
    public code: "not_configured" | "limit" | "rate_limit" | "auth" | "refusal" | "network" | "bad_request" | "server",
    message: string,
    public status = 500,
  ) {
    super(message);
  }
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

const FeedbackSchema = z.object({
  conveyed: z.boolean().describe("Người nghe có hiểu được ý chính không"),
  praiseVi: z.string().describe("1 câu ghi nhận điểm tốt, tiếng Việt"),
  corrected: z.string().describe("Câu đã sửa đúng ngữ pháp, giữ nguyên ý người học"),
  explanationVi: z.string().describe("Giải thích lỗi ngắn gọn bằng tiếng Việt; rỗng nếu không có lỗi"),
  natural: z.string().nullable().describe("Cách nói tự nhiên hơn nếu có, ngược lại null"),
  errors: z
    .array(
      z.object({
        category: z.enum(["be+verb", "missing-s", "missing-be", "article", "did+past", "past-tense", "tense", "word-order", "word-choice", "preposition", "verb-pattern", "comparative", "conditional", "vocabulary", "grammar"]),
        wrong: z.string(),
        right: z.string(),
        explainVi: z.string(),
      }),
    )
    .describe("Danh sách lỗi (tối đa 4)"),
  followUp: z.string().describe("Yêu cầu tiếp theo bằng tiếng Việt, ví dụ: Hãy nói lại câu đúng, rồi tự tạo một câu tương tự."),
});

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export class ClaudeTutor implements TutorProvider {
  readonly name = "anthropic";
  private client: Anthropic;
  constructor(
    public readonly model: string,
    private maxTokens: number,
    apiKey?: string,
  ) {
    this.client = new Anthropic({ apiKey, maxRetries: 2, timeout: 60_000 });
  }

  async chat(req: ChatRequest): Promise<ChatResult> {
    const messages = sanitizeMessages(req.messages);
    if (!messages.length || messages[0].role !== "user") messages.unshift({ role: "user", content: "(Bắt đầu buổi luyện tập. Hãy chào ngắn gọn và đặt câu hỏi đầu tiên.)" });
    try {
      const res = await this.client.beta.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        betas: [FALLBACK_BETA],
        fallbacks: "default", // tự chuyển sang mô hình dự phòng phía máy chủ nếu mô hình chính từ chối
        output_config: { effort: "low" }, // hội thoại ngắn: ưu tiên tốc độ và chi phí
        system: buildSystemPrompt(req),
        messages,
      });
      if (res.stop_reason === "refusal") throw new AiError("refusal", "Gia sư AI không thể trả lời nội dung này. Hãy thử diễn đạt khác hoặc quay lại chủ đề luyện tập.", 422);
      const reply = res.content
        .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      if (!reply) throw new AiError("server", "Gia sư AI chưa đưa ra câu trả lời. Vui lòng thử lại.", 502);
      return { reply, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens }, model: res.model };
    } catch (e) {
      throw mapError(e);
    }
  }

  async correct(sentence: string, context?: string, expected?: string[]) {
    try {
      const res = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: this.maxTokens,
        betas: [FALLBACK_BETA],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(FeedbackSchema) },
        system:
          "Bạn là giáo viên tiếng Anh cho người Việt (trình độ A0–A2). Nhận xét câu tiếng Anh của người học theo cách tích cực: ghi nhận điều làm được, sửa lỗi quan trọng, giải thích bằng tiếng Việt thật dễ hiểu, không chê bai. Nếu câu đã đúng, errors = [] và explanationVi rỗng. Bỏ qua lỗi viết hoa/dấu câu nhỏ.",
        messages: [
          {
            role: "user",
            content: [
              context ? `Ngữ cảnh/bài tập: ${context}` : "",
              expected?.length ? `Đáp án mẫu tham khảo: ${expected.join(" / ")}` : "",
              `Câu của người học: """${sentence.slice(0, 500)}"""`,
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      });
      if (res.stop_reason === "refusal") throw new AiError("refusal", "Gia sư AI không thể nhận xét nội dung này.", 422);
      const out = res.parsed_output;
      if (!out) throw new AiError("server", "Không đọc được nhận xét của AI.", 502);
      return { feedback: { ...out, errors: out.errors.slice(0, 4), source: "ai" as const }, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } };
    } catch (e) {
      throw mapError(e);
    }
  }
}

function sanitizeMessages(msgs: ChatMessage[]): ChatMessage[] {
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

function mapError(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    return new AiError("auth", "API key không hợp lệ hoặc không có quyền. Kiểm tra ANTHROPIC_API_KEY trong file .env.", 401);
  if (e instanceof Anthropic.RateLimitError) return new AiError("rate_limit", "Dịch vụ AI đang giới hạn số lượt gọi. Vui lòng thử lại sau ít phút.", 429);
  if (e instanceof Anthropic.BadRequestError) return new AiError("bad_request", "Yêu cầu gửi tới AI không hợp lệ: " + (e.message ?? ""), 400);
  if (e instanceof Anthropic.APIConnectionError) return new AiError("network", "Không kết nối được dịch vụ AI. Kiểm tra kết nối Internet.", 503);
  if (e instanceof Anthropic.APIError) return new AiError("server", "Dịch vụ AI gặp lỗi tạm thời. Vui lòng thử lại.", 502);
  return new AiError("server", "Lỗi không xác định khi gọi AI.", 500);
}

/** Chế độ cơ bản (không có API key): nhận xét theo quy tắc, không giả lập gia sư AI. */
export function basicCorrect(sentence: string, expected?: string[]): TutorFeedback {
  return checkSentence(sentence, { expected });
}

export function createTutor(): TutorProvider | null {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;
  return new ClaudeTutor(process.env.AI_MODEL?.trim() || "claude-opus-5-5", Number(process.env.AI_MAX_OUTPUT_TOKENS) || 2000, key);
}
