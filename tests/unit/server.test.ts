import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { openDb } from "../../server/db";
import { createApp } from "../../server/app";
import type { TutorProvider } from "../../server/ai";

let base = "";
let baseAi = "";
const servers: Server[] = [];
const start = (app: ReturnType<typeof createApp>) =>
  new Promise<string>((res) => { const s = app.listen(0, "127.0.0.1", () => res(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)); servers.push(s); });

const fakeTutor: TutorProvider = {
  name: "fake",
  model: "fake-model",
  async chat(req) { return { reply: `Echo: ${req.messages.at(-1)?.content ?? "start"}`, usage: { input: 10, output: 5 }, model: "fake-model" }; },
  async correct(sentence) { return { feedback: { conveyed: true, praiseVi: "Tốt", corrected: sentence, explanationVi: "", natural: sentence, errors: [], followUp: "", source: "ai" }, usage: { input: 1, output: 1 } }; },
};

beforeAll(async () => {
  base = await start(createApp({ db: openDb(":memory:"), tutor: null, dailyLimit: 5 }));
  baseAi = await start(createApp({ db: openDb(":memory:"), tutor: fakeTutor, dailyLimit: 2 }));
});
afterAll(() => servers.forEach((s) => s.close()));

const j = async (url: string, init?: RequestInit) => { const r = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init }); return { status: r.status, body: await r.json() }; };

describe("API máy chủ – chế độ cơ bản (không có API key)", () => {
  it("health & thống kê giáo trình", async () => {
    expect((await j(`${base}/api/health`)).body.ok).toBe(true);
    const s = (await j(`${base}/api/curriculum/stats`)).body;
    expect(s.errors).toEqual([]);
    expect(s.days).toBe(150);
  });
  it("trạng thái AI nói rõ chưa cấu hình", async () => {
    const s = (await j(`${base}/api/ai/status`)).body;
    expect(s.enabled).toBe(false);
    expect(s.message).toContain("ANTHROPIC_API_KEY");
  });
  it("chat AI trả 503 khi chưa cấu hình (không giả lập)", async () => {
    const r = await j(`${base}/api/ai/chat`, { method: "POST", body: JSON.stringify({ messages: [], mode: "free", topic: "x", level: "A0" }) });
    expect(r.status).toBe(503);
  });
  it("nhận xét câu theo quy tắc", async () => {
    const r = await j(`${base}/api/ai/correct`, { method: "POST", body: JSON.stringify({ sentence: "I am go to work every day." }) });
    expect(r.body.feedback.corrected).toBe("I go to work every day.");
    expect(r.body.feedback.source).toBe("rules");
  });
  it("lưu hồ sơ, tiến độ, thẻ, lỗi, phiên học, kết quả – đọc lại đầy đủ", async () => {
    await j(`${base}/api/profile`, { method: "PUT", body: JSON.stringify({ name: "Lan", minutesPerDay: 30, onboarded: true, startDay: 1 }) });
    await j(`${base}/api/progress/1`, { method: "PUT", body: JSON.stringify({ day: 1, status: "completed", score: 85, steps: ["quiz"], completedAt: new Date().toISOString(), attempts: 1 }) });
    await j(`${base}/api/cards`, { method: "PUT", body: JSON.stringify([{ itemId: "d1-hello", ease: 2.5, interval: 1, reps: 1, lapses: 0, due: "2026-01-02", lastReviewed: "2026-01-01", correct: 1, wrong: 0, usedInSpeech: 0 }]) });
    await j(`${base}/api/errors`, { method: "POST", body: JSON.stringify([{ category: "be+verb", wrong: "I am go", right: "I go", explainVi: "x", source: "speaking" }]) });
    await j(`${base}/api/sessions`, { method: "POST", body: JSON.stringify({ date: "2026-01-01", day: 1, activity: "lesson", minutes: 12, skill: null }) });
    await j(`${base}/api/assessments`, { method: "POST", body: JSON.stringify({ kind: "weekly", day: 7, skills: { listening: 80, speaking: 70 }, total: null }) });
    const st = (await j(`${base}/api/state`)).body;
    expect(st.profile.name).toBe("Lan");
    expect(st.profile.minutesPerDay).toBe(30);
    expect(st.progress.find((p: any) => p.day === 1).score).toBe(85);
    expect(st.cards).toHaveLength(1);
    expect(st.errors[0].category).toBe("be+verb");
    expect(st.sessions[0].minutes).toBe(12);
    expect(st.assessments[0].skills.listening).toBe(80);
  });
  it("sao lưu → xóa → khôi phục", async () => {
    const backup = (await j(`${base}/api/export`)).body;
    expect(backup.app).toBe("english-from-zero-150-days");
    await j(`${base}/api/data`, { method: "DELETE" });
    expect((await j(`${base}/api/state`)).body.progress).toHaveLength(0);
    await j(`${base}/api/import`, { method: "POST", body: JSON.stringify(backup) });
    const st = (await j(`${base}/api/state`)).body;
    expect(st.progress).toHaveLength(1);
    expect(st.profile.name).toBe("Lan");
  });
  it("từ chối tệp sao lưu sai định dạng", async () => {
    const r = await j(`${base}/api/import`, { method: "POST", body: JSON.stringify({ foo: 1 }) });
    expect(r.status).toBeGreaterThanOrEqual(400);
  });
  it("hội thoại: lưu, liệt kê, xóa", async () => {
    const { id } = (await j(`${base}/api/conversations`, { method: "POST", body: JSON.stringify({ mode: "free", topic: "Gia đình", messages: [{ role: "user", content: "Hi" }] }) })).body;
    expect((await j(`${base}/api/conversations`)).body).toHaveLength(1);
    await j(`${base}/api/conversations/${id}`, { method: "DELETE" });
    expect((await j(`${base}/api/conversations`)).body).toHaveLength(0);
  });
});

describe("API máy chủ – có gia sư AI", () => {
  it("chat qua backend và đếm lượt dùng", async () => {
    const r = await j(`${baseAi}/api/ai/chat`, { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "Hello" }], mode: "free", topic: "x", level: "A0" }) });
    expect(r.status).toBe(200);
    expect(r.body.reply).toBe("Echo: Hello");
    expect(r.body.status.usedToday).toBe(1);
  });
  it("giới hạn chi phí theo ngày (429)", async () => {
    await j(`${baseAi}/api/ai/chat`, { method: "POST", body: JSON.stringify({ messages: [], mode: "free", topic: "x", level: "A0" }) });
    const r = await j(`${baseAi}/api/ai/chat`, { method: "POST", body: JSON.stringify({ messages: [], mode: "free", topic: "x", level: "A0" }) });
    expect(r.status).toBe(429);
  });
  it("khi hết lượt AI, nhận xét câu tự chuyển về bộ quy tắc", async () => {
    const r = await j(`${baseAi}/api/ai/correct`, { method: "POST", body: JSON.stringify({ sentence: "She go to school." }) });
    expect(r.status).toBe(200);
    expect(r.body.feedback.corrected).toBe("She goes to school.");
  });
});
