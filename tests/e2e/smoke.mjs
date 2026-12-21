// Kiểm thử đầu-cuối: khởi động máy chủ production (dist/) với CSDL tạm, đi qua các luồng chính bằng Chromium.
// Chạy: npm run build && npm run test:e2e
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
// Playwright được cài sẵn toàn cục trong môi trường phát triển; nếu chưa có: npm i -D playwright
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = 8790 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "efz-e2e-"));
const server = spawn(process.execPath, ["--no-warnings", "--import", "tsx", "server/index.ts"], {
  env: { ...process.env, NODE_ENV: "production", PORT: String(PORT), DB_PATH: join(dir, "test.sqlite"), ANTHROPIC_API_KEY: "" },
  stdio: ["ignore", "pipe", "pipe"],
});
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));

const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(["✓", name]); }
  catch (e) {
    results.push(["✗", name, String(e?.message ?? e).split("\n")[0]]);
    // E2E_DEBUG=<thư mục>: chụp màn hình khi một bước lỗi
    if (process.env.E2E_DEBUG && globalThis.__page) await globalThis.__page.screenshot({ path: join(process.env.E2E_DEBUG, `fail-${results.length}.png`), fullPage: true }).catch(() => {});
  }
};

async function waitServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Máy chủ không khởi động:\n" + log);
}

let browser;
try {
  await waitServer();
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  globalThis.__page = page;
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/speech|voice|favicon/i.test(m.text())) consoleErrors.push(m.text()); });

  await step("Onboarding: chào mừng → thông tin → thời gian → bắt đầu A0", async () => {
    await page.goto(BASE);
    await page.locator("button.btn-primary").first().click();
    await page.getByPlaceholder("Ví dụ: Minh").fill("Kiểm thử");
    await page.getByRole("button", { name: "Tiếp →" }).click();
    await page.getByRole("button", { name: "30 phút" }).first().click();
    await page.getByRole("button", { name: "Tiếp →" }).click();
    await page.getByRole("button", { name: /Bắt đầu từ A0/ }).click();
    await page.waitForURL(/\/$|\/today|\/lesson/, { timeout: 5000 }).catch(() => {});
    await page.getByText(/Ngày 1/).first().waitFor({ timeout: 5000 });
  });

  await step("Hồ sơ đã lưu vào SQLite (đọc qua API)", async () => {
    const st = await (await fetch(`${BASE}/api/state`)).json();
    if (!st.profile.onboarded || st.profile.name !== "Kiểm thử" || st.profile.minutesPerDay !== 30) throw new Error(JSON.stringify(st.profile));
  });

  await step("Bài học ngày 1 hiển thị mục tiêu, từ vựng, IPA", async () => {
    await page.goto(`${BASE}/lesson/1`);
    await page.getByText(/Mục tiêu buổi học/).first().waitFor({ timeout: 5000 });
    await page.getByRole("button", { name: /Từ vựng & cụm từ mới/ }).click();
    await page.locator(".ipa").first().waitFor({ timeout: 5000 });
  });

  await step("Ngày 3 bị khóa khi chưa hoàn thành ngày 2", async () => {
    await page.goto(`${BASE}/lesson/3`);
    await page.getByText(/chưa mở/).first().waitFor({ timeout: 5000 });
  });

  await step("Học trọn ngày 1 (chế độ 30 phút): 7 bước → đạt kiểm tra cuối buổi → mở khóa ngày 2", async () => {
    // Đáp án đúng được tính từ chính bộ tạo đề (đề tất định theo ngày) – không cần lộ đáp án trên giao diện
    const quiz = JSON.parse(execFileSync(process.execPath, ["--no-warnings", "--import", "tsx", "-e",
      'import {getDay} from "./shared/curriculum/index"; import {buildLessonQuiz} from "./shared/logic/quiz"; import {planSession} from "./shared/logic/session"; const p=getDay(1)!; const n=planSession(30,p.vocab.length).steps.find(s=>s.id==="quiz")!.count; console.log(JSON.stringify(buildLessonQuiz(p,n).map(q=>q.options[q.answer])))'], { encoding: "utf8" }));
    await page.goto(`${BASE}/lesson/1`);
    await page.getByRole("button", { name: "Tiếp tục →" }).click(); // 1. ôn tập (ngày đầu: chưa có gì để ôn)
    for (let k = 0; k < 3; k++) await page.getByRole("button", { name: "Hoàn thành bước này →" }).click(); // 2–4. từ vựng, phát âm, ngữ pháp
    // 5. nghe: trả lời mọi câu hỏi nghe hiểu
    const listenBlocks = page.locator('h3:text-is("Câu hỏi nghe hiểu") + div > div.rounded-xl');
    const nListen = await listenBlocks.count();
    for (let k = 0; k < nListen; k++) await listenBlocks.nth(k).getByRole("button").first().click();
    // 6. nói & phản xạ: xem đáp án từng câu rồi sang câu tiếp
    const speakSec = page.locator("section.card").filter({ hasText: "Phản xạ nhanh" });
    await speakSec.getByText("Tôi chưa biết – xem đáp án").waitFor({ timeout: 5000 });
    for (let k = 0; k < 20 && (await speakSec.getByText("Tôi chưa biết – xem đáp án").count()); k++) {
      await speakSec.getByText("Tôi chưa biết – xem đáp án").click();
      await speakSec.getByRole("button", { name: "Câu tiếp →" }).click();
    }
    // 7. kiểm tra cuối buổi: chọn đáp án đúng
    const quizSec = page.locator("section.card").filter({ hasText: "Kiểm tra cuối buổi" });
    await quizSec.getByText(/Đạt từ 70%/).waitFor({ timeout: 5000 });
    const blocks = quizSec.locator('p:has-text("Đạt từ 70%") + div > div.rounded-xl');
    if ((await blocks.count()) !== quiz.length) throw new Error(`số câu ${await blocks.count()} ≠ ${quiz.length}`);
    for (let k = 0; k < quiz.length; k++) await blocks.nth(k).getByRole("button", { name: quiz[k], exact: true }).click();
    await page.getByText(/Kết quả: \d+\/\d+ câu đúng \(100%\)/).first().waitFor({ timeout: 5000 });
    await page.waitForTimeout(800);
    const st = await (await fetch(`${BASE}/api/state`)).json();
    const d1 = st.progress.find((p) => p.day === 1);
    if (!d1 || d1.status !== "completed" || d1.score !== 100) throw new Error("tiến độ ngày 1: " + JSON.stringify(d1));
    if (!st.cards.some((c) => c.itemId.startsWith("d1-"))) throw new Error("từ vựng ngày 1 chưa vào lịch ôn tập");
    if (!st.assessments.some((a) => a.kind === "lesson" && a.day === 1)) throw new Error("chưa ghi kết quả cuối bài");
    await page.goto(`${BASE}/lesson/2`);
    await page.getByText("Mục tiêu buổi học").first().waitFor({ timeout: 5000 });
    if (await page.getByText("Ngày này chưa mở").count()) throw new Error("ngày 2 vẫn bị khóa");
  });

  await step("Luyện từ nhận biết: trả lời → lưu vào lịch ôn tập", async () => {
    await page.goto(`${BASE}/review`);
    await page.getByRole("tab", { name: /Từ nhận biết/ }).click();
    await page.getByText(/Câu 1\/10/).waitFor({ timeout: 5000 });
    const opts = page.locator("main div.grid button");
    await opts.first().click();
    await page.getByRole("button", { name: "Tiếp →" }).click();
    await page.getByText(/Câu 2\/10/).waitFor({ timeout: 5000 });
    await page.waitForTimeout(500);
    const st = await (await fetch(`${BASE}/api/state`)).json();
    if (!st.cards.some((c) => c.itemId.startsWith("rc-"))) throw new Error("chưa lưu thẻ từ nhận biết");
  });

  await step("Từ vựng: hiển thị vốn từ đo được và ngân hàng từ nhận biết", async () => {
    await page.goto(`${BASE}/vocabulary`);
    await page.getByText("Vốn từ đã đo được").first().waitFor({ timeout: 5000 });
    await page.getByRole("tab", { name: /Từ nhận biết/ }).click();
    await page.getByRole("button", { name: /Bắt đầu luyện/ }).waitFor({ timeout: 5000 });
  });

  const pages = [
    ["/roadmap", /Lộ trình/], ["/tutor", /Gia sư AI/], ["/pronunciation", /Luyện phát âm/], ["/listening", /Luyện nghe/],
    ["/speaking", /Luyện nói/], ["/vocabulary", /Từ vựng/], ["/grammar", /Ngữ pháp/], ["/review", /Ôn tập/],
    ["/assessment", /Kiểm tra năng lực/], ["/reports", /Báo cáo học tập/], ["/occupational", /chuyên ngành/i], ["/settings", /Cài đặt/],
  ];
  for (const [path, re] of pages) {
    await step(`Màn hình ${path} mở được`, async () => {
      await page.goto(BASE + path);
      await page.getByRole("heading", { name: re }).first().waitFor({ timeout: 6000 });
    });
  }

  await step("Gia sư AI báo rõ chế độ cơ bản khi chưa có API key", async () => {
    await page.goto(`${BASE}/tutor`);
    await page.getByText(/ANTHROPIC_API_KEY|Chưa cấu hình/).first().waitFor({ timeout: 5000 });
  });

  await step("Nhận xét câu theo quy tắc trong Luyện nói", async () => {
    await page.goto(`${BASE}/speaking`);
    await page.getByRole("tab", { name: "Hỏi đáp có gợi ý" }).click();
    const input = page.getByLabel("Câu trả lời").first();
    await input.fill("I am go to work every day.");
    await input.press("Enter");
    await page.getByText("I go to work every day.").first().waitFor({ timeout: 6000 });
  });

  await step("Luyện phát âm: thử thách phân biệt âm hoạt động", async () => {
    await page.goto(`${BASE}/pronunciation`);
    await page.getByRole("tab", { name: "Cặp âm dễ nhầm" }).click();
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await page.getByRole("button", { name: "🔈 Nghe lại" }).waitFor({ timeout: 4000 });
  });

  await step("Hội thoại bằng giọng nói (rảnh tay): nói ↔ nghe tự động luân phiên", async () => {
    // Trình duyệt không đầu không có micro/loa → giả lập SpeechRecognition và speechSynthesis
    const vctx = await browser.newContext();
    await vctx.addInitScript(() => {
      window.__heard = ["Hi, I'm Lan. Nice to meet you.", "I'm from Vietnam."];
      window.SpeechRecognition = window.webkitSpeechRecognition = class {
        start() { const t = window.__heard.shift() || ""; setTimeout(() => { if (t) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }); this.onend?.(); }, 200); }
        stop() {}
      };
      Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => [], cancel() {}, speak(u) { setTimeout(() => u.onend?.(), 150); }, addEventListener() {} } });
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    });
    const v = await vctx.newPage();
    await v.goto(`${BASE}/speaking`);
    await v.getByRole("tab", { name: "Đóng vai" }).click();
    await v.getByText("Hội thoại bằng giọng nói").click();
    await v.getByText("Đồng ý và bật").click();
    await v.getByText("I'm from Vietnam.").first().waitFor({ timeout: 8000 }); // lượt nói thứ hai được gửi tự động
    await v.getByText(/Không nghe thấy câu trả lời/).waitFor({ timeout: 8000 }); // im lặng → dừng, không lặp vô hạn
    await vctx.close();
  });

  await step("Đổi giao diện tối được lưu", async () => {
    await page.goto(`${BASE}/settings`);
    await page.locator("select").filter({ has: page.locator("option[value=dark]") }).selectOption("dark");
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"), null, { timeout: 4000 });
  });

  await step("Responsive: điện thoại hiển thị thanh điều hướng dưới", async () => {
    const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await m.goto(BASE);
    await m.locator("nav").last().waitFor({ timeout: 5000 });
    await m.close();
  });

  await step("Không có lỗi JavaScript trong trình duyệt", async () => {
    if (consoleErrors.length) throw new Error(consoleErrors.slice(0, 3).join(" | "));
  });
} catch (e) {
  results.push(["✗", "Khởi chạy", String(e)]);
} finally {
  await browser?.close();
  server.kill();
  rmSync(dir, { recursive: true, force: true });
}
for (const r of results) console.log(r.join("  "));
const failed = results.filter((r) => r[0] === "✗").length;
console.log(`\n${results.length - failed}/${results.length} bước đạt`);
process.exit(failed ? 1 : 0);
