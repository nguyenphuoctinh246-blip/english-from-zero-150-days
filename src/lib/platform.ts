// Nền tảng chạy: bản cài trên máy (máy chủ Node + SQLite) hoặc bản chạy trên Claude (artifact).
// Bản trên Claude được build bằng `npm run build:claude` (vite --mode artifact).
export const IS_ARTIFACT = import.meta.env.MODE === "artifact";

type ClaudeRuntime = { use: (name: string) => Promise<any> };
const memo = new Map<string, Promise<any>>();

/** Lấy một khả năng của Claude (db, sample, dictation, tts, downloads, user); null nếu không có. */
export function claudeUse<T = any>(name: string): Promise<T | null> {
  if (!memo.has(name)) {
    const rt = (globalThis as { claude?: ClaudeRuntime }).claude;
    memo.set(name, rt?.use ? rt.use(name).catch(() => null) : Promise.resolve(null));
  }
  return memo.get(name)!;
}

import { useSyncExternalStore } from "react";

/** Giá trị đã có sẵn (dùng cho các lệnh phải gọi đồng bộ ngay trong cú bấm, như bắt đầu đọc chính tả) */
const ready: Record<string, any> = {};
export const claudeReady = <T = any>(name: string): T | null => ready[name] ?? null;
const known = new Set<string>();
const subs = new Set<() => void>();
let version = 0;
export function preloadClaude(names: string[]) {
  for (const n of names)
    void claudeUse(n).then((v) => {
      ready[n] = v;
      known.add(n);
      version++;
      subs.forEach((f) => f());
    });
}
/** Đã biết khả năng này có hay không (Claude cấp quyền sau khi trang đã vẽ xong) */
export const claudeKnown = (name: string) => known.has(name);
/** Vẽ lại component khi Claude cấp xong một khả năng – tránh nút kẹt ở trạng thái "không hỗ trợ" */
export function useClaudeCaps(): number {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => version,
    () => version,
  );
}
