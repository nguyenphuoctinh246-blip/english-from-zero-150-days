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

/** Giá trị đã có sẵn (dùng cho các lệnh phải gọi đồng bộ ngay trong cú bấm, như bắt đầu đọc chính tả) */
const ready: Record<string, any> = {};
export const claudeReady = <T = any>(name: string): T | null => ready[name] ?? null;
export function preloadClaude(names: string[]) {
  for (const n of names) void claudeUse(n).then((v) => (ready[n] = v));
}
