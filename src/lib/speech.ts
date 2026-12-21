// Giọng nói: đọc mẫu (Text-to-Speech), nhận dạng giọng nói (Speech-to-Text), ghi âm.
// Dùng Web Speech API và MediaRecorder có sẵn trong trình duyệt – không cần API key.
// Lưu ý quyền riêng tư: nhận dạng giọng nói trên Chrome/Edge gửi âm thanh tới máy chủ của
// nhà cung cấp trình duyệt; bản ghi âm chỉ lưu trên máy này (IndexedDB) khi người học đồng ý.

import { claudeReady, IS_ARTIFACT } from "./platform";

export type Accent = "en-US" | "en-GB";

const browserTts = () => typeof window !== "undefined" && "speechSynthesis" in window;
type ClaudeTts = { speak(t: string, o?: { language?: string; rate?: number }): Promise<void>; stop(): void };
/** Bản trên Claude: nếu thiết bị không có giọng tiếng Anh, dùng giọng đọc của Claude (khả năng `tts`). */
const claudeTts = () => (IS_ARTIFACT ? claudeReady<ClaudeTts>("tts") : null);
const hasEnglishVoice = () => loadVoices().some((v) => v.lang.toLowerCase().startsWith("en"));
export const ttsSupported = () => browserTts() || !!claudeTts();

let voicesCache: SpeechSynthesisVoice[] = [];
function loadVoices(): SpeechSynthesisVoice[] {
  if (!browserTts()) return [];
  const v = window.speechSynthesis.getVoices();
  if (v.length) voicesCache = v;
  return voicesCache;
}
if (browserTts()) window.speechSynthesis.onvoiceschanged = () => loadVoices();

export function pickVoice(accent: Accent): SpeechSynthesisVoice | undefined {
  const voices = loadVoices();
  const exact = voices.filter((v) => v.lang.replace("_", "-").toLowerCase() === accent.toLowerCase());
  const prefer = (list: SpeechSynthesisVoice[]) =>
    list.find((v) => /natural|neural|google|samantha|daniel|aria|jenny|libby|sonia/i.test(v.name)) ?? list[0];
  return prefer(exact) ?? prefer(voices.filter((v) => v.lang.toLowerCase().startsWith("en")));
}

export function hasAccentVoice(accent: Accent) {
  return loadVoices().some((v) => v.lang.replace("_", "-").toLowerCase() === accent.toLowerCase());
}

export function speak(text: string, opts: { accent?: Accent; rate?: number; onEnd?: () => void } = {}) {
  if (!ttsSupported() || !text) {
    opts.onEnd?.();
    return;
  }
  const clean = text.replace(/[↗↘_]/g, " ").replace(/\(w\)|\(j\)/g, "");
  const ct = claudeTts();
  if (ct && (!browserTts() || !hasEnglishVoice())) {
    ct.speak(clean.slice(0, 2000), { language: "en", rate: Math.min(1.5, Math.max(0.7, opts.rate ?? 0.9)) }).then(
      () => opts.onEnd?.(),
      () => opts.onEnd?.(),
    );
    return;
  }
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = opts.accent ?? "en-US";
  const v = pickVoice(opts.accent ?? "en-US");
  if (v) u.voice = v;
  u.rate = opts.rate ?? 0.9;
  u.onend = () => opts.onEnd?.();
  u.onerror = () => opts.onEnd?.();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (browserTts()) window.speechSynthesis.cancel();
  try {
    claudeTts()?.stop();
  } catch {
    /* không có gì đang đọc */
  }
}

/** Đọc lần lượt nhiều câu (dùng cho hội thoại) */
export function speakSequence(lines: string[], opts: { accent?: Accent; rate?: number; onLine?: (i: number) => void; onDone?: () => void }) {
  let i = 0;
  let stopped = false;
  const next = () => {
    if (stopped || i >= lines.length) {
      opts.onLine?.(-1);
      opts.onDone?.();
      return;
    }
    opts.onLine?.(i);
    speak(lines[i], { ...opts, onEnd: () => setTimeout(next, 350) });
    i++;
  };
  next();
  return () => {
    stopped = true;
    stopSpeaking();
  };
}

// ---------------- Nhận dạng giọng nói ----------------
type SR = any;
export const sttSupported = () =>
  IS_ARTIFACT ? !!claudeReady("dictation") : typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

let sttConsent = false;
/** Bản trên Claude: Claude tự hỏi quyền đọc chính tả lần đầu, phần mềm không cần hỏi thêm. */
export const hasSttConsent = () => IS_ARTIFACT || sttConsent || (() => { try { return localStorage.getItem("efz-stt-consent") === "1"; } catch { return false; } })();
export function giveSttConsent(remember: boolean) {
  sttConsent = true;
  if (remember) localStorage.setItem("efz-stt-consent", "1");
}

type ListenOpts = { lang?: Accent; onResult: (text: string, final: boolean) => void; onEnd?: () => void; onError?: (msg: string) => void };

type Dictation = {
  start(o?: { language?: string }): Promise<void>;
  stop(): Promise<void>;
  onPartial(h: (e: { text: string }) => void): () => void;
  onFinal(h: (e: { text: string }) => void): () => void;
  onState(h: (e: { state: string; reason?: string }) => void): () => void;
};

/** Bản trên Claude: micro do Claude giữ (khả năng `dictation`); trang chỉ nhận chữ, không nhận âm thanh.
 *  Phải gọi ngay trong cú bấm của người học. Tự dừng khi người học ngừng nói khoảng 2 giây. */
let dictationLang: string | undefined = "en"; // tiếng Anh; nếu tài khoản không hỗ trợ thì lần sau dùng ngôn ngữ mặc định
function listenDictation(opts: ListenOpts): () => void {
  const d = claudeReady<Dictation>("dictation");
  if (!d) {
    opts.onError?.("Chế độ xem này không hỗ trợ nói thành chữ. Hãy gõ câu trả lời.");
    opts.onEnd?.();
    return () => {};
  }
  let acc = "";
  let done = false;
  let quiet: ReturnType<typeof setTimeout> | null = null;
  const cap = setTimeout(() => void d.stop().catch(() => {}), 30_000);
  const armQuiet = () => {
    if (quiet) clearTimeout(quiet);
    quiet = setTimeout(() => void d.stop().catch(() => {}), 2000);
  };
  const offs = [
    d.onPartial(({ text }) => {
      if (text) armQuiet();
      opts.onResult((acc + text).trim(), false);
    }),
    d.onFinal(({ text }) => {
      acc += text;
      armQuiet();
      opts.onResult(acc.trim(), false);
    }),
    d.onState(({ state, reason }) => {
      if (state !== "idle" || done) return;
      done = true;
      clearTimeout(cap);
      if (quiet) clearTimeout(quiet);
      offs.forEach((o) => o());
      const msg: Record<string, string> = {
        not_granted: "Bạn chưa cho phép Claude nghe để chuyển giọng nói thành chữ. Có thể bật lại trong menu Quyền của trang, hoặc gõ câu trả lời.",
        unavailable: "Nói thành chữ không khả dụng cho tài khoản/chế độ xem này. Hãy gõ câu trả lời.",
        rate_limited: "Micro đang bận. Thử lại sau giây lát.",
        upstream_error: "Micro hoặc dịch vụ nhận dạng gặp lỗi. Thử lại hoặc gõ câu trả lời.",
      };
      if (reason === "unavailable" && dictationLang) {
        dictationLang = undefined;
        opts.onError?.("Đọc chính tả tiếng Anh chưa có cho tài khoản này – bấm 🎤 lần nữa để thử với ngôn ngữ mặc định.");
      } else if (reason && msg[reason]) opts.onError?.(msg[reason]);
      if (acc.trim()) opts.onResult(acc.trim(), true);
      opts.onEnd?.();
    }),
  ];
  d.start(dictationLang ? { language: dictationLang } : undefined).catch((e: { code?: string }) => {
    if (e?.code === "no_gesture") opts.onError?.("Bấm nút 🎤 để bắt đầu nói.");
    else if (e?.code === "not_granted") opts.onError?.("Bạn chưa cho phép Claude nghe. Bật lại trong menu Quyền (Permissions) của trang, hoặc gõ câu trả lời.");
    else if (e?.code === "dismissed") opts.onError?.("Bạn đã đóng hộp hỏi quyền. Bấm 🎤 lần nữa để cho phép.");
    else if (e?.code === "unavailable" && dictationLang) {
      dictationLang = undefined;
      opts.onError?.("Đọc chính tả tiếng Anh chưa có cho tài khoản này – bấm 🎤 lần nữa để thử với ngôn ngữ mặc định.");
    } else if (e?.code === "unavailable") opts.onError?.("Nói thành chữ không khả dụng ở đây. Hãy gõ câu trả lời.");
    else if (e?.code === "rate_limited") opts.onError?.("Micro đang bận. Thử lại sau giây lát.");
    // bị từ chối trước khi kịp bắt đầu thì không có sự kiện "idle": tự kết thúc
    setTimeout(() => {
      if (done) return;
      done = true;
      clearTimeout(cap);
      if (quiet) clearTimeout(quiet);
      offs.forEach((o) => o());
      opts.onEnd?.();
    }, 0);
  });
  return () => void d.stop().catch(() => {});
}

export function listen(opts: ListenOpts): () => void {
  if (IS_ARTIFACT) return listenDictation(opts);
  const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!Ctor) {
    opts.onError?.("Trình duyệt này không hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome hoặc Edge, hoặc gõ câu trả lời.");
    opts.onEnd?.();
    return () => {};
  }
  const r: SR = new Ctor();
  r.lang = opts.lang ?? "en-US";
  r.interimResults = true;
  r.continuous = false;
  r.maxAlternatives = 1;
  r.onresult = (e: any) => {
    let text = "";
    let final = false;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      text += e.results[i][0].transcript;
      if (e.results[i].isFinal) final = true;
    }
    opts.onResult(text.trim(), final);
  };
  r.onerror = (e: any) => {
    const map: Record<string, string> = {
      "not-allowed": "Bạn chưa cho phép dùng micro. Hãy bật quyền micro cho trang này trong trình duyệt.",
      "no-speech": "Không nghe thấy giọng nói. Hãy nói to và rõ hơn.",
      network: "Nhận dạng giọng nói cần kết nối Internet.",
      "audio-capture": "Không tìm thấy micro.",
    };
    opts.onError?.(map[e.error] ?? `Lỗi nhận dạng: ${e.error}`);
  };
  r.onend = () => opts.onEnd?.();
  r.start();
  return () => {
    try {
      r.stop();
    } catch {
      /* đã dừng */
    }
  };
}

// ---------------- Ghi âm ----------------
/** Bản trên Claude: trang không được dùng micro trực tiếp nên không ghi âm được (dùng bản cài trên máy). */
export const recordSupported = () => !IS_ARTIFACT && typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

let sessionRecordConsent = false;
export const hasSessionRecordConsent = () => sessionRecordConsent;
export const giveSessionRecordConsent = () => (sessionRecordConsent = true);

export interface ActiveRecording {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export async function startRecording(): Promise<ActiveRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  const release = () => stream.getTracks().forEach((t) => t.stop());
  return {
    stop: () =>
      new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          release();
          resolve(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
        };
        rec.stop();
      }),
    cancel: () => {
      try {
        rec.stop();
      } catch {
        /* */
      }
      release();
    },
  };
}

// ---------------- Lưu bản ghi (IndexedDB, chỉ trên máy này) ----------------
export interface SavedRecording {
  id: string;
  at: string;
  text: string; // câu đã luyện
  context: string; // ví dụ "Ngày 5 – phát âm"
  blob: Blob;
}

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("efz-recordings", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("recordings", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction("recordings", mode).objectStore("recordings"));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export const saveRecording = (r: SavedRecording) => tx("readwrite", (s) => s.put(r));
export const listRecordings = async () => ((await tx("readonly", (s) => s.getAll())) as SavedRecording[]).sort((a, b) => b.at.localeCompare(a.at));
export const deleteRecording = (id: string) => tx("readwrite", (s) => s.delete(id));
export const clearRecordings = () => tx("readwrite", (s) => s.clear());

/** Thu hồi sự đồng ý dùng nhận dạng giọng nói (sẽ hỏi lại lần sau) */
export function resetSttConsent() {
  sttConsent = false;
  localStorage.removeItem("efz-stt-consent");
}
