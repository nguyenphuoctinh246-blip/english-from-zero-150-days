// "Máy chủ trong trình duyệt" cho bản chạy trên Claude (artifact).
// Cùng các đường dẫn /api/... như máy chủ Node, nên 14 màn hình không cần thay đổi.
//  - Dữ liệu học tập: khả năng `db` của Claude, trong vùng riêng tư của từng người học (data/users/<id>/...).
//    Không có db (chưa đăng nhập, chỉ có quyền xem…) → lưu trong trình duyệt này.
//  - Gia sư AI: khả năng `sample` – dùng tài khoản Claude của chính người học, không cần API key.
import type { AssessmentResult, DayProgress, ErrorRecord, Profile, ReviewCard, SessionLog, TutorFeedback } from "@shared/types";
import { checkSentence } from "@shared/logic/checker";
import { buildSystemPrompt, CORRECT_INSTRUCTIONS, correctUserPrompt, ERROR_CATEGORIES, normalizeFeedback, sanitizeMessages, type ChatRequest } from "@shared/tutor";
import { claudeUse } from "../platform";

// ---------------------------------------------------------------- kiểu dữ liệu
interface Conv {
  id: number;
  startedAt: string;
  updatedAt: string;
  mode: string;
  topic: string;
  messages: { role: "user" | "assistant"; content: string }[];
}
interface Data {
  profile: Partial<Profile>;
  progress: Record<string, DayProgress>;
  cards: Record<string, ReviewCard>;
  errors: ErrorRecord[]; // mới nhất trước
  sessions: Record<string, SessionLog>; // gộp theo ngày + hoạt động
  assessments: AssessmentResult[];
  conversations: Record<string, Conv>;
  usage: { date: string; requests: number };
}
const empty = (): Data => ({ profile: {}, progress: {}, cards: {}, errors: [], sessions: {}, assessments: [], conversations: {}, usage: { date: "", requests: 0 } });

export type StorageMode = "loading" | "cloud" | "browser" | "unconfirmed" | "readonly" | "full";
export interface StorageStatus {
  mode: StorageMode;
  message: string;
}

const LIMITS = { errors: 300, assessments: 400, conversations: 30, convMessages: 40, sessionsDays: 400 };
const CARD_SHARDS = 8;
const LOCAL_KEY = "efz-claude-data-v1";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};
const shardOf = (itemId: string) => `cards-${hash(itemId) % CARD_SHARDS}`;
const sessionKey = (s: SessionLog) => `${s.date}|${s.activity}|${s.day ?? "-"}|${s.skill ?? "-"}`;

// ---------------------------------------------------------------- trạng thái lưu trữ
let data = empty();
let status: StorageStatus = { mode: "loading", message: "Đang tải dữ liệu học tập…" };
const listeners = new Set<(s: StorageStatus) => void>();
function setStatus(s: StorageStatus) {
  status = s;
  listeners.forEach((l) => l(s));
}
export function onStorageStatus(cb: (s: StorageStatus) => void) {
  listeners.add(cb);
  cb(status);
  return () => void listeners.delete(cb);
}

type DbDoc = { set(d: Record<string, unknown>): Promise<void>; delete(): Promise<void> };
type DbColl = { get(): Promise<{ docs: { id: string; exists: boolean; data(): any; metadata: { fromCache: boolean } }[]; metadata: { fromCache: boolean } }>; doc(id: string): DbDoc };
let coll: DbColl | null = null; // data/users/<id>
const knownDocs = new Set<string>();

let initPromise: Promise<void> | null = null;
function init() {
  return (initPromise ??= load());
}

async function load() {
  const db = await claudeUse<{ collection(p: string): DbColl }>("db");
  const user = await claudeUse<{ id(): Promise<string | null> }>("user");
  const uid = await user?.id().catch(() => null);
  if (!db || !uid) {
    loadLocal();
    setStatus({ mode: "browser", message: "Bạn đang dùng mà không có kho dữ liệu Claude (chưa đăng nhập hoặc chỉ có quyền xem): tiến độ chỉ được lưu trong trình duyệt này." });
    return;
  }
  try {
    coll = db.collection(`data/users/${uid}`);
  } catch {
    loadLocal();
    setStatus({ mode: "browser", message: "Không mở được kho dữ liệu Claude – tiến độ chỉ được lưu trong trình duyệt này." });
    return;
  }
  // Đọc toàn bộ dữ liệu (tối đa 10 giây). Bản đọc từ bộ nhớ đệm chưa được xác nhận thì không ghi đè lên kho.
  for (let attempt = 0; attempt < 3; attempt++) {
    const snap = await Promise.race([coll.get().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 10_000))]);
    if (snap && !snap.metadata.fromCache) {
      data = empty();
      for (const d of snap.docs) if (d.exists) apply(d.id, d.data());
      setStatus({ mode: "cloud", message: "Tiến độ được lưu riêng cho bạn trên Claude – mở trên máy khác vẫn học tiếp được." });
      return;
    }
    if (snap && attempt === 2) {
      data = empty();
      for (const d of snap.docs) if (d.exists) apply(d.id, d.data());
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!Object.keys(data.progress).length) loadLocal();
  setStatus({ mode: "unconfirmed", message: "Chưa kết nối được kho dữ liệu Claude: thay đổi hôm nay tạm lưu trong trình duyệt này. Hãy mở lại trang sau ít phút." });
}

function apply(id: string, d: any) {
  knownDocs.add(id);
  if (id === "profile") data.profile = d.profile ?? {};
  else if (id === "progress") data.progress = { ...(d.days ?? {}) };
  else if (id.startsWith("cards-")) Object.assign(data.cards, d.cards ?? {});
  else if (id === "errors") data.errors = [...(d.items ?? [])];
  else if (id === "sessions") data.sessions = { ...(d.items ?? {}) };
  else if (id === "assessments") data.assessments = [...(d.items ?? [])];
  else if (id === "usage") data.usage = { ...data.usage, ...(d ?? {}) };
  else if (id.startsWith("conv-") && d?.id) data.conversations[String(d.id)] = { ...d, messages: [...(d.messages ?? [])] };
}

function body(id: string): Record<string, unknown> | null {
  if (id === "profile") return { v: 1, profile: data.profile };
  if (id === "progress") return { days: data.progress };
  if (id.startsWith("cards-")) {
    const cards: Record<string, ReviewCard> = {};
    for (const [k, c] of Object.entries(data.cards)) if (shardOf(k) === id) cards[k] = c;
    return { cards };
  }
  if (id === "errors") return { items: data.errors };
  if (id === "sessions") return { items: data.sessions };
  if (id === "assessments") return { items: data.assessments };
  if (id === "usage") return { ...data.usage };
  if (id.startsWith("conv-")) {
    const c = data.conversations[id.slice(5)];
    return c ? { ...c } : null;
  }
  return null;
}

// ---- ghi: gom các thay đổi, mỗi tài liệu một lần ghi tại một thời điểm
const dirty = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
function touch(...ids: string[]) {
  ids.forEach((i) => dirty.add(i));
  saveLocal();
  if (status.mode !== "cloud") return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 700);
}

async function flush() {
  if (flushing || !coll) return;
  flushing = true;
  let retries = 0;
  try {
    while (dirty.size && status.mode === "cloud") {
      const id = dirty.values().next().value as string;
      dirty.delete(id);
      const b = body(id);
      const ref = coll.doc(id);
      try {
        if (b) await ref.set(b);
        else await ref.delete();
        if (b) knownDocs.add(id);
        else knownDocs.delete(id);
      } catch (e: any) {
        const code = e?.code;
        if (code === "unavailable") {
          await new Promise((r) => setTimeout(r, 800 + Math.random() * 800));
          dirty.add(id);
          if (++retries > 2) break;
        } else if (code === "quota_exceeded") {
          setStatus({ mode: "full", message: "Kho dữ liệu Claude của trang này đã đầy – tiến độ mới tạm lưu trong trình duyệt. Hãy báo người chia sẻ trang này." });
        } else if (code === "invalid_argument") {
          setStatus({ mode: "readonly", message: "Bạn chỉ có quyền xem trang này nên tiến độ không lưu lên Claude được – hiện lưu trong trình duyệt này. Hãy nhờ chủ trang cấp quyền Contributor trở lên." });
        } else {
          dirty.add(id);
          break;
        }
      }
    }
  } finally {
    flushing = false;
    if (dirty.size && status.mode === "cloud") timer = setTimeout(() => void flush(), 3000);
  }
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) data = { ...empty(), ...JSON.parse(raw) };
  } catch {
    /* không có bộ nhớ trình duyệt */
  }
}
let localTimer: ReturnType<typeof setTimeout> | null = null;
function saveLocal() {
  if (localTimer) clearTimeout(localTimer);
  localTimer = setTimeout(() => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
    } catch {
      /* đầy hoặc bị chặn */
    }
  }, 500);
}

// ---------------------------------------------------------------- nghiệp vụ (giống server/db.ts)
const LEVELS = ["A0", "A1", "A2"];
function saveProfile(p: Partial<Profile>): Partial<Profile> {
  const cur = data.profile;
  const n: any = { ...cur, ...p };
  if (n.level && !LEVELS.includes(n.level)) n.level = cur.level ?? "A0";
  if (n.minutesPerDay != null && ![15, 30, 45, 60].includes(Number(n.minutesPerDay))) n.minutesPerDay = cur.minutesPerDay ?? 45;
  if (n.accent && !["en-US", "en-GB"].includes(n.accent)) n.accent = cur.accent ?? "en-US";
  if (n.theme && !["light", "dark", "system"].includes(n.theme)) n.theme = cur.theme ?? "system";
  if (n.uiLang && !["vi", "en"].includes(n.uiLang)) n.uiLang = cur.uiLang ?? "vi";
  if (n.speechRate != null) n.speechRate = Math.min(1.5, Math.max(0.5, Number(n.speechRate) || 0.9));
  if (n.startDay != null) n.startDay = Math.min(150, Math.max(1, Math.round(Number(n.startDay) || 1)));
  n.name = String(n.name ?? "").slice(0, 80);
  n.goal = String(n.goal ?? "").slice(0, 200);
  n.occupation = String(n.occupation ?? "").slice(0, 80);
  data.profile = n;
  touch("profile");
  return n;
}

function saveProgress(p: DayProgress) {
  const day = Math.round(Number(p.day));
  if (!(day >= 1 && day <= 150)) throw new HttpError(400, "Ngày không hợp lệ");
  if (!["locked", "available", "in-progress", "completed"].includes(p.status)) throw new HttpError(400, "Trạng thái không hợp lệ");
  data.progress[day] = { day, status: p.status, score: p.score ?? null, steps: [...(p.steps ?? [])], completedAt: p.completedAt ?? null, attempts: Number(p.attempts) || 0 };
  touch("progress");
}

function saveCards(cards: ReviewCard[]) {
  const shards = new Set<string>();
  for (const c of cards) {
    if (!c?.itemId) continue;
    data.cards[c.itemId] = { ...c };
    shards.add(shardOf(c.itemId));
  }
  touch(...shards);
}

function addErrors(list: Partial<ErrorRecord>[]) {
  const add = list.slice(0, 20).map((e) => ({
    id: Date.now() + Math.floor(Math.random() * 1000),
    at: e.at || new Date().toISOString(),
    category: String(e.category ?? "grammar").slice(0, 40),
    wrong: String(e.wrong ?? "").slice(0, 300),
    right: String(e.right ?? "").slice(0, 300),
    explainVi: String(e.explainVi ?? "").slice(0, 600),
    source: String((e as any).source ?? "lesson").slice(0, 20),
  })) as ErrorRecord[];
  data.errors = [...add.reverse(), ...data.errors].slice(0, LIMITS.errors);
  touch("errors");
}

function addSession(s: SessionLog) {
  const minutes = Math.min(240, Math.max(0, Number(s.minutes) || 0));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) throw new HttpError(400, "Ngày không hợp lệ");
  const item: SessionLog = { date: s.date, day: s.day ?? null, activity: String(s.activity).slice(0, 20), minutes, skill: s.skill ?? null };
  const k = sessionKey(item);
  const cur = data.sessions[k];
  data.sessions[k] = cur ? { ...cur, minutes: Math.round((cur.minutes + minutes) * 100) / 100 } : item;
  const dates = [...new Set(Object.values(data.sessions).map((x) => x.date))].sort();
  if (dates.length > LIMITS.sessionsDays) {
    const cut = dates[dates.length - LIMITS.sessionsDays];
    for (const [key, v] of Object.entries(data.sessions)) if (v.date < cut) delete data.sessions[key];
  }
  touch("sessions");
}

function addAssessment(a: AssessmentResult) {
  if (!["placement", "lesson", "weekly", "monthly", "final"].includes(a.kind)) throw new HttpError(400, "Loại đánh giá không hợp lệ");
  const skills: Record<string, number> = {};
  for (const [k, v] of Object.entries(a.skills ?? {})) if (typeof v === "number") skills[k] = Math.max(0, Math.min(100, Math.round(v)));
  // chi tiết chỉ giữ khi nhỏ (tài liệu tối đa 256 KiB cho mọi kết quả)
  const detail = a.detail && JSON.stringify(a.detail).length <= 4000 ? JSON.parse(JSON.stringify(a.detail)) : undefined;
  data.assessments = [...data.assessments, { at: a.at || new Date().toISOString(), kind: a.kind, day: a.day ?? null, skills, total: a.total ?? null, ...(detail ? { detail } : {}) }];
  // giữ mọi bài kiểm tra tuần/tháng/đầu vào; chỉ cắt bớt kết quả cuối bài cũ nhất
  while (data.assessments.length > LIMITS.assessments) {
    const i = data.assessments.findIndex((x) => x.kind === "lesson");
    data.assessments.splice(i >= 0 ? i : 0, 1);
  }
  touch("assessments");
}

function saveConversation(c: { id?: number; mode: string; topic: string; messages: Conv["messages"] }): number {
  const now = new Date().toISOString();
  const messages = (c.messages ?? []).slice(-LIMITS.convMessages).map((m) => ({ role: m.role === "assistant" ? ("assistant" as const) : ("user" as const), content: String(m.content).slice(0, 1500) }));
  const id = c.id && data.conversations[String(c.id)] ? c.id : Date.now();
  const prev = data.conversations[String(id)];
  data.conversations[String(id)] = { id, startedAt: prev?.startedAt ?? now, updatedAt: now, mode: String(c.mode).slice(0, 30), topic: String(c.topic).slice(0, 100), messages };
  const ids = [`conv-${id}`];
  const all = Object.values(data.conversations).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const old of all.slice(LIMITS.conversations)) {
    delete data.conversations[String(old.id)];
    ids.push(`conv-${old.id}`);
  }
  touch(...ids);
  return id;
}

function listConversations() {
  return Object.values(data.conversations).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function exportAll() {
  return {
    app: "english-from-zero-150-days",
    exportedAt: new Date().toISOString(),
    contentVersion: "1.0.0",
    profile: data.profile,
    progress: Object.values(data.progress),
    cards: Object.values(data.cards),
    errors: data.errors,
    sessions: Object.values(data.sessions),
    assessments: data.assessments,
    conversations: listConversations(),
  };
}

function allDocIds() {
  const ids = new Set<string>(["profile", "progress", "errors", "sessions", "assessments", "usage", ...knownDocs]);
  for (let i = 0; i < CARD_SHARDS; i++) ids.add(`cards-${i}`);
  for (const c of Object.keys(data.conversations)) ids.add(`conv-${c}`);
  return ids;
}

function resetAll() {
  const ids = allDocIds();
  data = { ...empty(), usage: data.usage };
  touch(...ids); // body() trả null với hội thoại đã xóa → xóa tài liệu
}

function importAll(d: any) {
  if (!d || d.app !== "english-from-zero-150-days") throw new HttpError(400, "Tệp sao lưu không đúng định dạng");
  const ids = allDocIds();
  data = { ...empty(), usage: data.usage };
  saveProfile(d.profile ?? {});
  for (const p of d.progress ?? []) saveProgress(p);
  saveCards(d.cards ?? []);
  data.errors = (d.errors ?? []).slice(0, LIMITS.errors);
  for (const s of d.sessions ?? []) addSession(s);
  for (const a of d.assessments ?? []) addAssessment(a);
  for (const c of [...(d.conversations ?? [])].reverse()) saveConversation({ mode: c.mode, topic: c.topic, messages: c.messages });
  touch(...ids, ...allDocIds());
}

function state() {
  return {
    profile: data.profile,
    progress: Object.values(data.progress).sort((a, b) => a.day - b.day),
    cards: Object.values(data.cards),
    errors: data.errors,
    sessions: Object.values(data.sessions).sort((a, b) => a.date.localeCompare(b.date)),
    assessments: [...data.assessments].sort((a, b) => a.at.localeCompare(b.at)),
  };
}

// ---------------------------------------------------------------- gia sư AI qua `sample`
type SampleFn = ((input: unknown, opts?: Record<string, unknown>) => Promise<{ text: string; truncated: boolean }>) & { json<T>(input: unknown, opts?: Record<string, unknown>): Promise<T> };
let aiDisabled = false;

function countUse() {
  const d = today();
  data.usage = data.usage.date === d ? { date: d, requests: data.usage.requests + 1 } : { date: d, requests: 1 };
  touch("usage");
}

async function aiStatus() {
  const s = await claudeUse<SampleFn>("sample");
  const enabled = !!s && !aiDisabled;
  return {
    enabled,
    provider: enabled ? "claude-artifact" : null,
    model: enabled ? "Claude (tài khoản của bạn)" : null,
    usedToday: data.usage.date === today() ? data.usage.requests : 0,
    limit: 0, // không giới hạn trong phần mềm: tính theo hạn mức tài khoản Claude của người học
    message: enabled
      ? "Gia sư AI dùng Claude trong tài khoản của bạn (lần đầu Claude sẽ hỏi bạn cho phép). Không cần API key."
      : aiDisabled
        ? "Bạn chưa cho phép trang này dùng Claude, hoặc tài khoản không dùng được Claude ở đây. Phần mềm chạy ở chế độ cơ bản: kịch bản mẫu và nhận xét theo quy tắc."
        : "Gia sư AI không khả dụng ở chế độ xem này. Phần mềm chạy ở chế độ cơ bản: kịch bản mẫu và nhận xét theo quy tắc.",
  };
}

function aiError(e: any): HttpError {
  const code = e?.code;
  if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) {
    aiDisabled = true;
    return new HttpError(503, "Bạn chưa cho phép trang này dùng Claude (hoặc tài khoản không hỗ trợ). Vẫn học được ở chế độ cơ bản.", "not_configured");
  }
  if (code === "rate_limited") return new HttpError(429, e?.reason === "usage_limit" ? "Bạn đã dùng hết hạn mức Claude hiện tại. Hãy thử lại sau – vẫn học được ở chế độ cơ bản." : "Gọi gia sư quá nhanh. Đợi một lát rồi thử lại.", "rate_limit");
  if (code === "session_expired") return new HttpError(401, "Phiên đăng nhập Claude đã hết hạn. Hãy đăng nhập lại.", "auth");
  if (code === "refused") return new HttpError(422, "Gia sư AI không thể trả lời nội dung này. Hãy thử diễn đạt khác hoặc quay lại chủ đề luyện tập.", "refusal");
  if (code === "prompt_too_large") return new HttpError(400, "Cuộc trò chuyện quá dài. Hãy bắt đầu cuộc trò chuyện mới.", "bad_request");
  return new HttpError(502, "Gia sư AI gặp lỗi tạm thời. Vui lòng thử lại.", "server");
}

async function chat(req: ChatRequest) {
  const sample = await claudeUse<SampleFn>("sample");
  if (!sample || aiDisabled) throw new HttpError(503, "Gia sư AI chưa sẵn sàng ở chế độ xem này.", "not_configured");
  const level = ["A0", "A1", "A2"].includes(req.level) ? req.level : "A1";
  const turns = sanitizeMessages(req.messages ?? []);
  if (!turns.length) turns.push({ role: "user", content: "(Bắt đầu buổi luyện tập. Hãy chào ngắn gọn và đặt câu hỏi đầu tiên.)" });
  if (turns[turns.length - 1].role !== "user") turns.push({ role: "user", content: "(Tiếp tục buổi luyện tập.)" });
  const rules = `HƯỚNG DẪN CỐ ĐỊNH CHO GIA SƯ – luôn tuân theo trong suốt cuộc trò chuyện. Từ lượt sau trở đi là hội thoại giữa bạn (gia sư) và người học.\n\n${buildSystemPrompt({ ...req, level })}`;
  try {
    const r = await sample([{ role: "user", content: rules }, ...turns], { cache: false, modelTier: "default" });
    countUse();
    return { reply: r.text.trim(), model: "claude", status: await aiStatus() };
  } catch (e) {
    throw aiError(e);
  }
}

async function correct(sentence: string, context?: string, expected?: string[]): Promise<{ feedback: TutorFeedback; warning?: string }> {
  const sample = await claudeUse<SampleFn>("sample");
  if (!sample || aiDisabled) return { feedback: checkSentence(sentence, { expected }) };
  const prompt = `${CORRECT_INSTRUCTIONS}

Chỉ trả lời bằng MỘT đối tượng JSON đúng dạng sau (không thêm chữ nào khác):
{"conveyed": true, "praiseVi": "…", "corrected": "…", "explanationVi": "…", "natural": "… hoặc null", "errors": [{"category": "một trong: ${ERROR_CATEGORIES.join(", ")}", "wrong": "…", "right": "…", "explainVi": "…"}], "followUp": "…"}
Tối đa 4 lỗi. Nếu câu đã đúng: errors = [] và explanationVi = "".

${correctUserPrompt(sentence, context, expected)}`;
  try {
    const v = await sample.json(prompt, { modelTier: "default" });
    countUse();
    const fb = normalizeFeedback(v);
    if (!fb) return { feedback: checkSentence(sentence, { expected }), warning: "Không đọc được nhận xét của AI – đã nhận xét theo quy tắc." };
    return { feedback: fb };
  } catch (e) {
    return { feedback: checkSentence(sentence, { expected }), warning: aiError(e).message };
  }
}

// ---------------------------------------------------------------- định tuyến
export async function handle(method: string, path: string, body?: any): Promise<unknown> {
  await init();
  const p = path.replace(/\?.*$/, "");
  const m = (re: RegExp) => p.match(re);
  switch (`${method} ${p}`) {
    case "GET /api/health":
      return { ok: true, storage: status.mode };
    case "GET /api/state":
      return state();
    case "PUT /api/profile":
      return saveProfile(body ?? {});
    case "PUT /api/cards": {
      const cards = Array.isArray(body) ? body : body?.cards;
      if (!Array.isArray(cards)) throw new HttpError(400, "Cần danh sách thẻ");
      saveCards(cards);
      return { ok: true, count: cards.length };
    }
    case "POST /api/errors":
      addErrors(Array.isArray(body) ? body : [body]);
      return { ok: true };
    case "DELETE /api/errors":
      data.errors = [];
      touch("errors");
      return { ok: true };
    case "POST /api/sessions":
      addSession(body);
      return { ok: true };
    case "POST /api/assessments":
      addAssessment(body);
      return { ok: true };
    case "GET /api/conversations":
      return listConversations();
    case "POST /api/conversations":
      return { id: saveConversation(body) };
    case "DELETE /api/conversations": {
      const ids = Object.keys(data.conversations).map((c) => `conv-${c}`);
      data.conversations = {};
      touch(...ids);
      return { ok: true };
    }
    case "GET /api/export":
      return exportAll();
    case "POST /api/import":
      importAll(body);
      return { ok: true };
    case "DELETE /api/data":
      resetAll();
      return { ok: true };
    case "GET /api/ai/status":
      return aiStatus();
    case "POST /api/ai/chat":
      if (!Array.isArray(body?.messages)) throw new HttpError(400, "Thiếu messages");
      return chat(body);
    case "POST /api/ai/correct": {
      const sentence = String(body?.sentence ?? "").trim();
      if (!sentence) throw new HttpError(400, "Thiếu câu cần nhận xét");
      const expected = Array.isArray(body?.expected) ? body.expected.map(String) : undefined;
      if (body?.basic) return { feedback: checkSentence(sentence, { expected }) };
      return correct(sentence, body?.context ? String(body.context) : undefined, expected);
    }
  }
  let r = m(/^\/api\/progress\/(\d+)$/);
  if (r && method === "PUT") {
    saveProgress({ ...body, day: Number(r[1]) });
    return { ok: true };
  }
  r = m(/^\/api\/conversations\/(\d+)$/);
  if (r && method === "DELETE") {
    delete data.conversations[r[1]];
    touch(`conv-${r[1]}`);
    return { ok: true };
  }
  throw new HttpError(404, "Không tìm thấy");
}

/** Chỉ dùng cho kiểm thử */
export const __test = { get data() { return data; }, flush, body, shardOf };
