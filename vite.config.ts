import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// `vite build --mode artifact` (npm run build:claude): bản chạy trên Claude – đường dẫn tương đối,
// không service worker/manifest (bị chặn trong khung của Claude), biểu tượng nhúng sẵn.
const artifactHtml = (): Plugin => ({
  name: "efz-artifact-html",
  transformIndexHtml(html) {
    const icon = "data:image/svg+xml;base64," + Buffer.from(readFileSync(new URL("./public/icon.svg", import.meta.url))).toString("base64");
    return html
      .replace(/\s*<link rel="manifest"[^>]*>/, "")
      .replace('href="/icon.svg"', `href="${icon}"`)
      .replace(
        "</title>",
        `</title>\n    <meta name="claude:search" content="Ứng dụng học tiếng Anh giao tiếp 150 ngày cho người Việt, từ mất gốc (A0) hướng tới A2. Người học theo lộ trình bài học hằng ngày, luyện từ vựng, phát âm, nghe, nói với gia sư AI, làm bài kiểm tra và xem báo cáo tiến độ. Giao diện sáng, thanh điều hướng bên trái, thẻ bài học và biểu đồ kỹ năng; tương tự một khóa học ngôn ngữ trực tuyến." />`,
      );
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "artifact" ? [artifactHtml()] : [])],
  base: mode === "artifact" ? "./" : "/",
  publicDir: mode === "artifact" ? false : "public",
  resolve: {
    alias: { "@shared": fileURLToPath(new URL("./shared", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:8787" },
  },
  build: { outDir: mode === "artifact" ? "dist-claude" : "dist", emptyOutDir: true, chunkSizeWarningLimit: 1500 },
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"] },
}) as any);
