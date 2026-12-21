// Gia sư AI song ngữ – gọi Claude API qua backend (API key KHÔNG bao giờ gửi xuống trình duyệt).
// Có thể thay nhà cung cấp AI bằng cách viết một lớp khác cùng giao diện TutorProvider.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import type { TutorFeedback } from "../shared/types";
import { checkSentence } from "../shared/logic/checker";
import { buildSystemPrompt, CORRECT_INSTRUCTIONS, correctUserPrompt, ERROR_CATEGORIES, sanitizeMessages, type ChatRequest } from "../shared/tutor";
export { buildSystemPrompt, type ChatMessage, type ChatRequest } from "../shared/tutor";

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

const FeedbackSchema = z.object({
  conveyed: z.boolean().describe("Người nghe có hiểu được ý chính không"),
  praiseVi: z.string().describe("1 câu ghi nhận điểm tốt, tiếng Việt"),
  corrected: z.string().describe("Câu đã sửa đúng ngữ pháp, giữ nguyên ý người học"),
  explanationVi: z.string().describe("Giải thích lỗi ngắn gọn bằng tiếng Việt; rỗng nếu không có lỗi"),
  natural: z.string().nullable().describe("Cách nói tự nhiên hơn nếu có, ngược lại null"),
  errors: z
    .array(
      z.object({
        category: z.enum(ERROR_CATEGORIES),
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
        system: CORRECT_INSTRUCTIONS,
        messages: [{ role: "user", content: correctUserPrompt(sentence, context, expected) }],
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
