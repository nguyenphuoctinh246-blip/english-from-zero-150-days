// Định nghĩa API (tách riêng để kiểm thử).
import express, { type NextFunction, type Request, type Response } from "express";
import * as store from "./db";
import { AiError, basicCorrect, type ChatRequest, type TutorProvider } from "./ai";
import { curriculumStats, validateCurriculum } from "../shared/curriculum/index";

export interface AppOptions {
  db: store.DB;
  tutor: TutorProvider | null;
  dailyLimit: number;
}

const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

export function createApp({ db, tutor, dailyLimit }: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "5mb" }));

  // ---------- Hệ thống ----------
  app.get("/api/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.get("/api/curriculum/stats", (_req, res) => res.json({ ...curriculumStats(), errors: validateCurriculum() }));

  // ---------- Trạng thái người học ----------
  app.get("/api/state", (_req, res) => {
    res.json({
      profile: store.getProfile(db),
      progress: store.getProgress(db),
      cards: store.getCards(db),
      errors: store.getErrors(db),
      sessions: store.getSessions(db),
      assessments: store.getAssessments(db),
    });
  });
  app.put("/api/profile", (req, res) => res.json(store.saveProfile(db, req.body ?? {})));
  app.put("/api/progress/:day", (req, res) => {
    store.saveProgress(db, { ...req.body, day: Number(req.params.day) });
    res.json({ ok: true });
  });
  app.put("/api/cards", (req, res) => {
    const cards = Array.isArray(req.body) ? req.body : req.body?.cards;
    if (!Array.isArray(cards)) return res.status(400).json({ error: "Cần danh sách thẻ" });
    store.saveCards(db, cards);
    res.json({ ok: true, count: cards.length });
  });
  app.post("/api/errors", (req, res) => {
    const list = Array.isArray(req.body) ? req.body : [req.body];
    store.addErrors(db, list);
    res.json({ ok: true });
  });
  app.delete("/api/errors", (_req, res) => {
    db.prepare("DELETE FROM error_history WHERE user_id = ?").run(store.USER_ID);
    res.json({ ok: true });
  });
  app.post("/api/sessions", (req, res) => {
    store.addSession(db, req.body);
    res.json({ ok: true });
  });
  app.post("/api/assessments", (req, res) => {
    store.addAssessment(db, req.body);
    res.json({ ok: true });
  });

  // ---------- Hội thoại ----------
  app.get("/api/conversations", (_req, res) => res.json(store.listConversations(db)));
  app.post("/api/conversations", (req, res) => res.json({ id: store.saveConversation(db, req.body) }));
  app.delete("/api/conversations", (_req, res) => {
    store.deleteConversations(db);
    res.json({ ok: true });
  });
  app.delete("/api/conversations/:id", (req, res) => {
    store.deleteConversations(db, Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- Sao lưu ----------
  app.get("/api/export", (_req, res) => {
    res.setHeader("Content-Disposition", `attachment; filename="efz-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(store.exportAll(db));
  });
  app.post("/api/import", (req, res) => {
    store.importAll(db, req.body);
    res.json({ ok: true });
  });
  app.delete("/api/data", (_req, res) => {
    store.resetAll(db);
    res.json({ ok: true });
  });

  // ---------- Gia sư AI ----------
  const aiStatus = () => {
    const u = store.getAiUsage(db);
    return {
      enabled: !!tutor,
      provider: tutor?.name ?? null,
      model: tutor?.model ?? null,
      usedToday: u.requests,
      limit: dailyLimit,
      tokensToday: { input: u.input_tokens, output: u.output_tokens },
      message: tutor
        ? "Gia sư AI đã sẵn sàng (cần Internet; mỗi lượt có tính phí theo tài khoản Anthropic của bạn)."
        : "Chưa cấu hình ANTHROPIC_API_KEY – đang dùng chế độ cơ bản: nhận xét theo quy tắc và kịch bản hội thoại mẫu.",
    };
  };
  const guard = () => {
    if (!tutor) throw new AiError("not_configured", "Chưa cấu hình gia sư AI. Xem hướng dẫn trong docs/AI_SETUP.md.", 503);
    if (store.getAiUsage(db).requests >= dailyLimit)
      throw new AiError("limit", `Đã đạt giới hạn ${dailyLimit} lượt AI trong hôm nay (cài đặt AI_DAILY_REQUEST_LIMIT). Bạn vẫn có thể học ở chế độ cơ bản.`, 429);
    return tutor;
  };

  app.get("/api/ai/status", (_req, res) => res.json(aiStatus()));

  app.post(
    "/api/ai/chat",
    wrap(async (req, res) => {
      const t = guard();
      const body = req.body as ChatRequest;
      if (!Array.isArray(body?.messages)) return res.status(400).json({ error: "Thiếu messages" });
      const level = ["A0", "A1", "A2"].includes(body.level) ? body.level : "A1";
      const r = await t.chat({ ...body, level });
      store.addAiUsage(db, r.usage.input, r.usage.output);
      res.json({ reply: r.reply, model: r.model, status: aiStatus() });
    }),
  );

  app.post(
    "/api/ai/correct",
    wrap(async (req, res) => {
      const sentence = String(req.body?.sentence ?? "").trim();
      const expected: string[] | undefined = Array.isArray(req.body?.expected) ? req.body.expected.map(String) : undefined;
      if (!sentence) return res.status(400).json({ error: "Thiếu câu cần nhận xét" });
      // không có AI hoặc người dùng chọn chế độ cơ bản → kiểm tra theo quy tắc
      if (!tutor || req.body?.basic) return res.json({ feedback: basicCorrect(sentence, expected) });
      try {
        const t = guard();
        const r = await t.correct(sentence, req.body?.context ? String(req.body.context) : undefined, expected);
        store.addAiUsage(db, r.usage.input, r.usage.output);
        res.json({ feedback: r.feedback });
      } catch (e) {
        // AI lỗi → vẫn nhận xét bằng quy tắc để người học không bị gián đoạn, kèm thông báo rõ ràng
        const err = e instanceof AiError ? e : new AiError("server", "Lỗi AI");
        res.json({ feedback: basicCorrect(sentence, expected), warning: err.message });
      }
    }),
  );

  // ---------- Xử lý lỗi ----------
  app.use("/api", (_req, res) => res.status(404).json({ error: "Không tìm thấy API" }));
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AiError) return res.status(err.status).json({ error: err.message, code: err.code });
    const msg = err instanceof Error ? err.message : "Lỗi máy chủ";
    console.error("[api]", msg);
    res.status(400).json({ error: msg });
  });
  return app;
}
