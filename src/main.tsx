import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import App from "./App";
import { StoreProvider } from "./lib/store";
import { IS_ARTIFACT, preloadClaude } from "./lib/platform";
import "./index.css";

// Bản trên Claude: không đổi được đường dẫn trang → điều hướng trong bộ nhớ; nạp sẵn các khả năng của Claude
// (đọc chính tả phải bắt đầu đồng bộ ngay trong cú bấm nên cần có sẵn).
if (IS_ARTIFACT) preloadClaude(["dictation", "tts", "downloads", "sample"]);
const Router = IS_ARTIFACT ? MemoryRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <StoreProvider>
        <App />
      </StoreProvider>
    </Router>
  </StrictMode>,
);

// PWA: cài đặt service worker để mở được giao diện khi mất mạng (chỉ ở bản build cài trên máy)
if (!IS_ARTIFACT && "serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}
