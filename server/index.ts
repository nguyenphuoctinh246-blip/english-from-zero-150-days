// Điểm khởi động máy chủ: API + (ở chế độ production) phục vụ giao diện đã build.
import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "./app";
import { openDb } from "./db";
import { createTutor } from "./ai";

try {
  process.loadEnvFile?.(".env");
} catch {
  /* không có .env – dùng biến môi trường hệ thống */
}

const db = openDb();
const tutor = createTutor();
const dailyLimit = Number(process.env.AI_DAILY_REQUEST_LIMIT) || 200;
const app = createApp({ db, tutor, dailyLimit });

// "--prod" (dùng trong npm start) thay cho NODE_ENV=production để chạy được cả trên Windows
const production = process.env.NODE_ENV === "production" || process.argv.includes("--prod");
const dist = resolve("dist");
if (production && existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(resolve(dist, "index.html")));
}

const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || "127.0.0.1";
app.listen(port, host, () => {
  console.log(`\n  ENGLISH FROM ZERO – 150 DAYS`);
  console.log(`  API:     http://${host}:${port}/api/health`);
  if (production) console.log(`  Ứng dụng: http://${host}:${port}`);
  console.log(`  Gia sư AI: ${tutor ? `BẬT (${tutor.model})` : "TẮT – chế độ cơ bản (chưa có ANTHROPIC_API_KEY)"}`);
  console.log(`  Giới hạn AI/ngày: ${dailyLimit} lượt\n`);
});
