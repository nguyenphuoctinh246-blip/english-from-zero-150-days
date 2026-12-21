// Kiểm thử bản chạy trên Claude (dist-claude) với môi trường Claude giả lập:
// db (lưu qua các lần tải lại), user, sample (gia sư AI), dictation, tts, downloads.
// Chạy: npm run build:claude && npm run test:e2e:claude
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = new URL("../../dist-claude/", import.meta.url).pathname;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
const server = createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/^\/$/, "/index.html"));
  if (!p.startsWith(ROOT) || !existsSync(p)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[extname(p)] ?? "application/octet-stream" }).end(readFileSync(p));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// Môi trường Claude giả lập, nạp trước mọi script của trang
const mockClaude = ({ withDb, noDictation = false, delay = 1200, seed = null }) => {
  if (seed && !localStorage.getItem("efz-claude-data-v1")) localStorage.setItem("efz-claude-data-v1", JSON.stringify(seed));
  const KEY = "__mock_db";
  const load = () => JSON.parse(localStorage.getItem(KEY) || "{}");
  const save = (d) => localStorage.setItem(KEY, JSON.stringify(d));
  const snap = (id, v) => ({ id, exists: v !== undefined, data: () => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))), metadata: { fromCache: false, hasPendingWrites: false } });
  const docRef = (path) => ({
    id: path.split("/").pop(),
    path,
    get: async () => snap(path.split("/").pop(), load()[path]),
    set: async (v) => { const d = load(); d[path] = v; save(d); window.__writes = (window.__writes || 0) + 1; },
    update: async (v) => { const d = load(); d[path] = { ...d[path], ...v }; save(d); },
    delete: async () => { const d = load(); delete d[path]; save(d); },
  });
  const collRef = (path) => ({
    path,
    doc: (id) => docRef(`${path}/${id}`),
    get: async () => {
      const d = load();
      const docs = Object.keys(d).filter((k) => k.startsWith(path + "/") && k.split("/").length === path.split("/").length + 1).map((k) => snap(k.split("/").pop(), d[k]));
      return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false } };
    },
  });
  const db = { doc: docRef, collection: collRef };
  const user = { id: async () => "viewer-1", isOwner: async () => true };
  const sample = async (input) => {
    window.__sampleCalls = (window.__sampleCalls || 0) + 1;
    const last = Array.isArray(input) ? input[input.length - 1].content : input;
    if (!Array.isArray(input) || !String(input[0].content).includes("QUY TRÌNH SƯ PHẠM")) throw { code: "invalid_request", message: "missing rules" };
    return { text: `✓ Good start! (echo: ${last.slice(0, 40)}) What do you do every morning?`, truncated: false };
  };
  sample.json = async () => ({ conveyed: true, praiseVi: "Em đã truyền đạt được ý.", corrected: "I go to work every day.", explanationVi: "Thói quen dùng hiện tại đơn.", natural: null, errors: [{ category: "be+verb", wrong: "I am go", right: "I go", explainVi: "Không dùng am trước động từ thường." }], followUp: "Hãy nói lại câu đúng." });
  const handlers = { p: [], f: [], s: [] };
  const dictation = {
    start: () => { handlers.s.forEach((h) => h({ state: "listening" })); setTimeout(() => { handlers.f.forEach((h) => h({ text: "I go to work every day" })); setTimeout(() => handlers.s.forEach((h) => h({ state: "idle", reason: "stopped" })), 50); }, 100); return Promise.resolve(); },
    stop: async () => {},
    onPartial: (h) => (handlers.p.push(h), () => {}),
    onFinal: (h) => (handlers.f.push(h), () => {}),
    onState: (h) => (handlers.s.push(h), () => {}),
  };
  const tts = { speak: async () => { window.__spoken = (window.__spoken || 0) + 1; }, stop() {} };
  const downloads = { save: async ({ filename, data }) => { window.__saved = { filename, size: data.length }; return { status: "saved" }; } };
  const caps = { db: withDb ? db : null, user: withDb ? user : null, sample, dictation: noDictation ? null : dictation, tts, downloads };
  // như Claude thật: khả năng chỉ có SAU khi trang đã vẽ xong lần đầu
  window.claude = { use: (n) => new Promise((r) => setTimeout(() => r(caps[n] ?? null), n === "dictation" ? delay : 300)) };
  // trình duyệt không đầu không có giọng tiếng Anh → dùng tts của Claude
};

const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["✓", name]); }
  catch (e) {
    results.push(["✗", name, String(e?.message ?? e).split("\n")[0]]);
    if (process.env.E2E_DEBUG) console.log("--- error:", String(e?.message ?? e).slice(0, 2500));
    if (process.env.E2E_DEBUG && globalThis.__page) {
      await globalThis.__page.screenshot({ path: join(process.env.E2E_DEBUG, `claude-fail-${results.length}.png`), fullPage: true }).catch(() => {});
      console.log("--- page text:", (await globalThis.__page.locator("main").innerText().catch(() => "")).slice(0, 1500));
    }
  }
};

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(mockClaude, { withDb: true });
  const page = await ctx.newPage();
  globalThis.__page = page;
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const mockDb = () => page.evaluate(() => JSON.parse(localStorage.getItem("__mock_db") || "{}"));

  await step("Mở ứng dụng & hoàn tất màn hình chào mừng", async () => {
    await page.goto(BASE);
    await page.locator("button.btn-primary").first().click();
    await page.getByPlaceholder("Ví dụ: Minh").fill("Lan");
    await page.getByRole("button", { name: "Tiếp →" }).click();
    await page.getByRole("button", { name: "30 phút" }).first().click();
    await page.getByRole("button", { name: "Tiếp →" }).click();
    await page.getByRole("button", { name: /Bắt đầu từ A0/ }).click();
    await page.getByText(/Ngày 1/).first().waitFor({ timeout: 6000 });
  });

  await step("Hồ sơ được lưu vào vùng riêng của người học trên Claude (data/users/<id>/profile)", async () => {
    await page.waitForTimeout(1500);
    const d = await mockDb();
    const prof = d["data/users/viewer-1/profile"];
    if (!prof?.profile?.onboarded || prof.profile.name !== "Lan" || prof.profile.minutesPerDay !== 30) throw new Error(JSON.stringify(prof));
    if (Object.keys(d).some((k) => !k.startsWith("data/users/viewer-1/"))) throw new Error("có dữ liệu ngoài vùng riêng: " + Object.keys(d));
  });

  await step("Nút 🎤 dùng được trên trang tĩnh (bước Ngữ pháp) dù Claude cấp quyền muộn", async () => {
    await page.getByRole("link", { name: /Bài học hôm nay/ }).first().click();
    await page.getByRole("button", { name: /Mẫu câu & ngữ pháp/ }).click();
    const sec = page.locator("section.card").filter({ hasText: "Mẫu câu & ngữ pháp" });
    await sec.getByRole("button", { name: /Nói/ }).first().waitFor({ timeout: 6000 });
    if (await sec.getByText("🎙️✕").count()) throw new Error("vẫn hiện 🎙️✕");
    await sec.getByRole("button", { name: /Nói/ }).first().click();
    await page.waitForFunction(() => [...document.querySelectorAll("section input")].some((i) => i.value.includes("I go to work every day")), null, { timeout: 5000 });
  });

  await step("Tải lại trang: tiến độ được đọc lại từ Claude (không phải làm lại chào mừng)", async () => {
    await page.reload();
    await page.getByText(/Chào buổi|Chào/).first().waitFor({ timeout: 8000 });
    if (await page.getByPlaceholder("Ví dụ: Minh").count()) throw new Error("hiện lại màn hình chào mừng");
  });

  await step("Gia sư AI dùng Claude (sample) với quy tắc sư phạm, và lưu hội thoại", async () => {
    await page.getByRole("link", { name: /Gia sư AI/ }).first().click();
    await page.getByText(/Good start!/).first().waitFor({ timeout: 8000 });
    const input = page.getByLabel("Câu trả lời").first();
    await input.fill("I am go to work every day.");
    await input.press("Enter");
    await page.getByText(/echo: I am go to work/).first().waitFor({ timeout: 8000 });
    await page.waitForTimeout(1500);
    const d = await mockDb();
    if (!Object.keys(d).some((k) => k.startsWith("data/users/viewer-1/conv-"))) throw new Error("chưa lưu hội thoại");
  });

  await step("Nhận xét câu bằng Claude (sample.json) ở Luyện nói", async () => {
    await page.getByRole("link", { name: /Luyện nói/ }).first().click();
    await page.getByRole("tab", { name: "Hỏi đáp có gợi ý" }).click();
    const input = page.getByLabel("Câu trả lời").first();
    await input.fill("I am go to work every day.");
    await input.press("Enter");
    await page.getByText("Nhận xét bởi gia sư AI").first().waitFor({ timeout: 8000 });
    await page.getByText("Thói quen dùng hiện tại đơn.").first().waitFor({ timeout: 2000 });
  });

  await step("Nói thành chữ qua dictation của Claude (nút 🎤)", async () => {
    const mic = page.getByRole("button", { name: /Nói/ }).first();
    await mic.click();
    await page.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value.includes("I go to work every day")), null, { timeout: 5000 });
  });

  await step("Đọc mẫu bằng giọng của Claude khi thiết bị không có giọng tiếng Anh", async () => {
    await page.getByRole("link", { name: /Từ vựng/ }).first().click();
    await page.getByRole("tab", { name: /Từ nhận biết/ }).click();
    await page.locator("main button", { hasText: "🔈" }).first().click();
    await page.waitForFunction(() => (window.__spoken || 0) > 0, null, { timeout: 5000 });
  });

  await step("Học trọn ngày 1 → mở khóa ngày 2, tiến độ & thẻ từ lưu lên Claude", async () => {
    const { execFileSync } = await import("node:child_process");
    const quiz = JSON.parse(execFileSync(process.execPath, ["--no-warnings", "--import", "tsx", "-e",
      'import {getDay} from "./shared/curriculum/index"; import {buildLessonQuiz} from "./shared/logic/quiz"; import {planSession} from "./shared/logic/session"; const p=getDay(1)!; const n=planSession(30,p.vocab.length).steps.find(s=>s.id==="quiz")!.count; console.log(JSON.stringify(buildLessonQuiz(p,n).map(q=>q.options[q.answer])))'], { encoding: "utf8" }));
    await page.getByRole("link", { name: /Bài học hôm nay/ }).first().click();
    await page.getByRole("button", { name: "Tiếp tục →" }).click();
    for (let k = 0; k < 3; k++) await page.getByRole("button", { name: "Hoàn thành bước này →" }).click();
    const lb = page.locator('h3:text-is("Câu hỏi nghe hiểu") + div > div.rounded-xl');
    const nl = await lb.count();
    for (let k = 0; k < nl; k++) await lb.nth(k).getByRole("button").first().click();
    const sp = page.locator("section.card").filter({ hasText: "Phản xạ nhanh" });
    await sp.getByText("Tôi chưa biết – xem đáp án").waitFor({ timeout: 5000 });
    for (let k = 0; k < 20 && (await sp.getByText("Tôi chưa biết – xem đáp án").count()); k++) {
      await sp.getByText("Tôi chưa biết – xem đáp án").click();
      await sp.getByRole("button", { name: "Câu tiếp →" }).click();
    }
    const blocks = page.locator("section.card").filter({ hasText: "Kiểm tra cuối buổi" }).locator('p:has-text("Đạt từ 70%") + div > div.rounded-xl');
    for (let k = 0; k < quiz.length; k++) await blocks.nth(k).getByRole("button", { name: quiz[k], exact: true }).click();
    await page.getByText(/\(100%\)/).first().waitFor({ timeout: 5000 });
    await page.waitForTimeout(1800);
    const d = await mockDb();
    const prog = d["data/users/viewer-1/progress"]?.days?.["1"];
    if (prog?.status !== "completed") throw new Error("progress: " + JSON.stringify(prog));
    const cardShards = Object.keys(d).filter((k) => k.includes("/cards-"));
    if (!cardShards.length) throw new Error("chưa lưu thẻ từ");
    if (Object.keys(d).length > 30) throw new Error("quá nhiều tài liệu: " + Object.keys(d).length);
  });

  await step("Sao lưu: xuất JSON qua downloads của Claude", async () => {
    await page.getByRole("link", { name: /Cài đặt/ }).first().click();
    await page.getByRole("button", { name: "Xuất dữ liệu (JSON)" }).click();
    await page.waitForFunction(() => window.__saved?.filename?.endsWith(".json") && window.__saved.size > 100, null, { timeout: 5000 });
  });

  await step("Xóa toàn bộ dữ liệu: hộp xác nhận trong trang → dữ liệu trên Claude bị xóa", async () => {
    await page.getByRole("button", { name: "Xóa toàn bộ dữ liệu" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Xóa toàn bộ" }).click();
    await page.waitForTimeout(2000);
    const d = await mockDb();
    const left = Object.entries(d).filter(([k, v]) => !k.endsWith("/usage") && !k.endsWith("/profile") && JSON.stringify(v).length > 30 && !/"(days|cards|items)":\{\}|"items":\[\]/.test(JSON.stringify(v)));
    if (left.length) throw new Error("còn dữ liệu: " + left.map(([k]) => k).join(","));
  });

  await step("Không có lỗi JavaScript", async () => {
    const real = errs.filter((e) => !/favicon/i.test(e));
    if (real.length) throw new Error(real.slice(0, 3).join(" | "));
  });

  // Không có kho dữ liệu (chưa đăng nhập / chỉ xem): lưu trong trình duyệt + thông báo rõ
  const ctx2 = await browser.newContext();
  await ctx2.addInitScript(mockClaude, { withDb: false });
  const p2 = await ctx2.newPage();
  await step("Không có db: báo rõ chỉ lưu trong trình duyệt, vẫn giữ tiến độ sau khi tải lại", async () => {
    await p2.goto(BASE);
    await p2.locator("button.btn-primary").first().click();
    await p2.getByPlaceholder("Ví dụ: Minh").fill("Khách");
    await p2.getByRole("button", { name: "Tiếp →" }).click();
    await p2.getByRole("button", { name: "Tiếp →" }).click();
    await p2.getByRole("button", { name: /Bắt đầu từ A0/ }).click();
    await p2.getByText(/chỉ được lưu trong trình duyệt này/).first().waitFor({ timeout: 6000 });
    await p2.waitForTimeout(1200);
    await p2.reload();
    await p2.getByText(/Chào/).first().waitFor({ timeout: 8000 });
    if (await p2.getByPlaceholder("Ví dụ: Minh").count()) throw new Error("mất tiến độ sau khi tải lại");
  });
  await ctx2.close();

  // Người học đã học trước đó, mở thẳng bài học ngay khi trang vừa tải, Claude cấp quyền chậm (3 giây)
  const seed = { profile: { name: "Lan", onboarded: true, minutesPerDay: 45, startDay: 1 }, progress: {}, cards: {}, errors: [], sessions: {}, assessments: [], conversations: {}, usage: { date: "", requests: 0 } };
  const openGrammar = async (p) => {
    await p.goto(BASE);
    await p.getByRole("link", { name: /Bài học hôm nay/ }).first().click();
    await p.getByRole("button", { name: /Mẫu câu & ngữ pháp/ }).click();
    return p.locator("section.card").filter({ hasText: "Mẫu câu & ngữ pháp" });
  };
  const ctx3 = await browser.newContext();
  await ctx3.addInitScript(mockClaude, { withDb: false, delay: 3000, seed });
  const p3 = await ctx3.newPage();
  await step("Quyền đọc chính tả đến chậm: nút 🎤 tự bật khi Claude cấp xong, bấm nói được", async () => {
    const sec = await openGrammar(p3);
    await sec.getByRole("button", { name: /Nói/ }).first().waitFor({ timeout: 8000 });
    await sec.getByRole("button", { name: /Nói/ }).first().click();
    await p3.waitForFunction(() => [...document.querySelectorAll("section input")].some((i) => i.value.includes("I go to work every day")), null, { timeout: 5000 });
  });
  await ctx3.close();

  const ctx4 = await browser.newContext();
  await ctx4.addInitScript(mockClaude, { withDb: false, noDictation: true, seed });
  const p4 = await ctx4.newPage();
  await step("Không có đọc chính tả (Safari/điện thoại): giải thích rõ lý do và cách khắc phục", async () => {
    const sec = await openGrammar(p4);
    await sec.getByRole("button", { name: /vì sao/ }).first().click();
    await sec.getByText(/Chrome hoặc Edge/).first().waitFor({ timeout: 4000 });
  });
  await ctx4.close();
} finally {
  await browser.close();
  server.close();
}
for (const r of results) console.log(r.join("  "));
const failed = results.filter((r) => r[0] === "✗").length;
console.log(`\n${results.length - failed}/${results.length} bước đạt`);
process.exit(failed ? 1 : 0);
