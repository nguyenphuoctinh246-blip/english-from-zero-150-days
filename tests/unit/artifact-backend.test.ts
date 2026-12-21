// Bản chạy trên Claude: kho dữ liệu trong trình duyệt (db của Claude) và gia sư qua `sample`.
import { beforeAll, describe, expect, it } from "vitest";
import { RECEPTIVE_BANK, STUDY_VOCAB } from "../../shared/receptive/index";
import { newCard, reviewCard } from "../../shared/logic/srs";

const store: Record<string, any> = {};
const calls: unknown[] = [];
const snap = (id: string, v: any) => ({ id, exists: v !== undefined, data: () => v, metadata: { fromCache: false } });
const db = {
  collection: (path: string) => ({
    doc: (id: string) => ({
      set: async (v: any) => void (store[`${path}/${id}`] = JSON.parse(JSON.stringify(v))),
      delete: async () => void delete store[`${path}/${id}`],
    }),
    get: async () => ({ metadata: { fromCache: false }, docs: Object.keys(store).filter((k) => k.startsWith(path + "/")).map((k) => snap(k.split("/").pop()!, store[k])) }),
  }),
};
const sample: any = async (input: unknown) => {
  calls.push(input);
  return { text: "Hello! What is your name?", truncated: false };
};
sample.json = async () => ({ corrected: "I go to work.", conveyed: true, errors: [{ category: "nonsense", wrong: "am go", right: "go", explainVi: "x" }] });

let be: typeof import("../../src/lib/artifact/backend");
beforeAll(async () => {
  (globalThis as any).claude = { use: async (n: string) => ({ db, user: { id: async () => "u1" }, sample })[n] ?? null };
  (globalThis as any).localStorage = { getItem: () => null, setItem: () => {} };
  be = await import("../../src/lib/artifact/backend");
});

describe("kho dữ liệu bản chạy trên Claude", () => {
  it("lưu vào vùng riêng data/users/<id>/ và đọc lại được", async () => {
    await be.handle("PUT", "/api/profile", { name: "Lan", minutesPerDay: 30, onboarded: true, level: "XX" });
    await be.handle("PUT", "/api/progress/1", { status: "completed", score: 90, steps: ["quiz"], completedAt: "x", attempts: 1 });
    await be.__test.flush();
    expect(Object.keys(store).every((k) => k.startsWith("data/users/u1/"))).toBe(true);
    expect(store["data/users/u1/profile"].profile).toMatchObject({ name: "Lan", minutesPerDay: 30 });
    expect(store["data/users/u1/profile"].profile.level).not.toBe("XX");
    const st: any = await be.handle("GET", "/api/state");
    expect(st.progress[0]).toMatchObject({ day: 1, status: "completed" });
  });

  it("toàn bộ ~1.600 thẻ từ gói gọn trong 8 tài liệu, mỗi tài liệu dưới 256 KiB", async () => {
    const T = "2026-03-01";
    const cards = [...STUDY_VOCAB, ...RECEPTIVE_BANK].map((v) => reviewCard(reviewCard(newCard(v.id, T), 4, T), 1, T));
    await be.handle("PUT", "/api/cards", cards);
    await be.__test.flush();
    const shards = Object.keys(store).filter((k) => k.includes("/cards-"));
    expect(shards.length).toBeLessThanOrEqual(8);
    for (const k of shards) expect(JSON.stringify(store[k]).length).toBeLessThan(256 * 1024);
    const st: any = await be.handle("GET", "/api/state");
    expect(st.cards.length).toBe(new Set(cards.map((c) => c.itemId)).size);
  });

  it("nhật ký được gộp/cắt bớt để không vượt giới hạn tài liệu", async () => {
    for (let i = 0; i < 50; i++) await be.handle("POST", "/api/sessions", { date: "2026-03-01", day: 1, activity: "lesson", minutes: 1, skill: null });
    for (let i = 0; i < 40; i++) await be.handle("POST", "/api/errors", Array.from({ length: 10 }, () => ({ category: "missing-s", wrong: "he go", right: "he goes", explainVi: "x" })));
    for (let i = 0; i < 40; i++) await be.handle("POST", "/api/conversations", { mode: "free", topic: "t", messages: [{ role: "user", content: "hi" }] });
    await be.__test.flush();
    const st: any = await be.handle("GET", "/api/state");
    expect(st.sessions).toHaveLength(1);
    expect(st.sessions[0].minutes).toBe(50);
    expect(st.errors.length).toBeLessThanOrEqual(300);
    expect(((await be.handle("GET", "/api/conversations")) as any[]).length).toBeLessThanOrEqual(30);
    expect(Object.keys(store).length).toBeLessThan(50);
  });

  it("gia sư gửi quy tắc sư phạm ở lượt đầu và kết thúc bằng lượt của người học", async () => {
    const r: any = await be.handle("POST", "/api/ai/chat", { mode: "free", topic: "Gia đình", level: "A0", messages: [] });
    expect(r.reply).toContain("Hello");
    const input = calls.at(-1) as { role: string; content: string }[];
    expect(input[0].content).toContain("QUY TRÌNH SƯ PHẠM");
    expect(input.at(-1)!.role).toBe("user");
  });

  it("nhận xét AI được chuẩn hóa (nhóm lỗi lạ → grammar)", async () => {
    const r: any = await be.handle("POST", "/api/ai/correct", { sentence: "I am go to work." });
    expect(r.feedback.source).toBe("ai");
    expect(r.feedback.errors[0].category).toBe("grammar");
  });

  it("sao lưu tương thích với bản cài trên máy; xóa toàn bộ dọn sạch tài liệu", async () => {
    const backup: any = await be.handle("GET", "/api/export");
    expect(backup.app).toBe("english-from-zero-150-days");
    await be.handle("DELETE", "/api/data");
    await be.__test.flush();
    expect(Object.keys(store).filter((k) => k.includes("/conv-"))).toEqual([]);
    expect(((await be.handle("GET", "/api/state")) as any).progress).toEqual([]);
    await be.handle("POST", "/api/import", backup);
    await be.__test.flush();
    expect(((await be.handle("GET", "/api/state")) as any).progress.length).toBe(1);
  });
});
