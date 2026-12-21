// Giọng nói: đọc mẫu (Text-to-Speech), nhận dạng giọng nói (Speech-to-Text), ghi âm.
// Dùng Web Speech API và MediaRecorder có sẵn trong trình duyệt – không cần API key.
// Lưu ý quyền riêng tư: nhận dạng giọng nói trên Chrome/Edge gửi âm thanh tới máy chủ của
// nhà cung cấp trình duyệt; bản ghi âm chỉ lưu trên máy này (IndexedDB) khi người học đồng ý.

export type Accent = "en-US" | "en-GB";

export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

let voicesCache: SpeechSynthesisVoice[] = [];
function loadVoices(): SpeechSynthesisVoice[] {
  if (!ttsSupported()) return [];
  const v = window.speechSynthesis.getVoices();
  if (v.length) voicesCache = v;
  return voicesCache;
}
if (ttsSupported()) window.speechSynthesis.onvoiceschanged = () => loadVoices();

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
  if (ttsSupported()) window.speechSynthesis.cancel();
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
export const sttSupported = () => typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

let sttConsent = false;
export const hasSttConsent = () => sttConsent || localStorage.getItem("efz-stt-consent") === "1";
export function giveSttConsent(remember: boolean) {
  sttConsent = true;
  if (remember) localStorage.setItem("efz-stt-consent", "1");
}

export function listen(opts: { lang?: Accent; onResult: (text: string, final: boolean) => void; onEnd?: () => void; onError?: (msg: string) => void }): () => void {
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
export const recordSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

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
