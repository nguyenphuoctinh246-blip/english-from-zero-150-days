// Cơ sở dữ liệu SQLite (bản cá nhân) dùng module node:sqlite có sẵn trong Node.js 22+.
// Không cần biên dịch thư viện native. Một người dùng cục bộ (user_id = 1).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { AssessmentResult, DayProgress, ErrorRecord, Profile, ReviewCard, SessionLog } from "../shared/types";
import { CURRICULUM, PHASES, VOCAB_BANK, GRAMMAR_BANK, LESSON_DAYS, daysOfWeek } from "../shared/curriculum/index";

export const CONTENT_VERSION = "1.0.0";
export const USER_ID = 1;

export type DB = DatabaseSync;

export function openDb(path = process.env.DB_PATH || "./data/efz.sqlite"): DB {
  if (path !== ":memory:") mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(db);
  seedContent(db);
  ensureUser(db);
  return db;
}

function migrate(db: DB) {
  db.exec(`
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);

  -- ===== Người dùng & hồ sơ =====
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS learning_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    level TEXT NOT NULL DEFAULT 'A0', goal TEXT NOT NULL DEFAULT '', occupation TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL, placement_done INTEGER NOT NULL DEFAULT 0, placement_score INTEGER,
    track TEXT, start_day INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    minutes_per_day INTEGER NOT NULL DEFAULT 45, accent TEXT NOT NULL DEFAULT 'en-US',
    record_consent INTEGER NOT NULL DEFAULT 0, ui_lang TEXT NOT NULL DEFAULT 'vi', theme TEXT NOT NULL DEFAULT 'system',
    speech_rate REAL NOT NULL DEFAULT 0.9, onboarded INTEGER NOT NULL DEFAULT 0
  );

  -- ===== Nội dung giáo trình (được nạp từ shared/curriculum) =====
  CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, phase INTEGER NOT NULL, title TEXT, title_vi TEXT, start_day INTEGER, end_day INTEGER, goals_json TEXT);
  CREATE TABLE IF NOT EXISTS weeks (id INTEGER PRIMARY KEY, course_id INTEGER REFERENCES courses(id), week_no INTEGER NOT NULL, start_day INTEGER, end_day INTEGER);
  CREATE TABLE IF NOT EXISTS daily_lessons (
    day INTEGER PRIMARY KEY, week_id INTEGER REFERENCES weeks(id), phase INTEGER NOT NULL, type TEXT NOT NULL,
    title TEXT NOT NULL, title_vi TEXT NOT NULL, objectives_json TEXT, task_vi TEXT, content_json TEXT
  );
  CREATE TABLE IF NOT EXISTS vocabulary (
    id TEXT PRIMARY KEY, day INTEGER, en TEXT NOT NULL, ipa TEXT, pos TEXT, vi TEXT, example TEXT, example_vi TEXT,
    collocation TEXT, image TEXT, topic TEXT
  );
  CREATE TABLE IF NOT EXISTS grammar (id TEXT PRIMARY KEY, day INTEGER, title TEXT, title_vi TEXT, explain_vi TEXT, patterns_json TEXT, mistake_json TEXT);
  CREATE TABLE IF NOT EXISTS pronunciation (day INTEGER PRIMARY KEY, focus TEXT, tip_vi TEXT, words_json TEXT, pairs_json TEXT);
  CREATE TABLE IF NOT EXISTS listening_exercises (id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER, dialogue_json TEXT, questions_json TEXT);
  CREATE TABLE IF NOT EXISTS speaking_exercises (id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER, kind TEXT, prompt_vi TEXT, sample TEXT, alt_json TEXT);
  CREATE TABLE IF NOT EXISTS assessments (id TEXT PRIMARY KEY, kind TEXT NOT NULL, day INTEGER, title_vi TEXT, content_json TEXT);

  -- ===== Dữ liệu học tập =====
  CREATE TABLE IF NOT EXISTS learning_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL,
    status TEXT NOT NULL, score INTEGER, steps_json TEXT NOT NULL DEFAULT '[]', completed_at TEXT, attempts INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  );
  CREATE TABLE IF NOT EXISTS review_schedules (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, item_id TEXT NOT NULL,
    ease REAL NOT NULL, interval INTEGER NOT NULL, reps INTEGER NOT NULL, lapses INTEGER NOT NULL, due TEXT NOT NULL,
    last_reviewed TEXT, correct INTEGER NOT NULL DEFAULT 0, wrong INTEGER NOT NULL DEFAULT 0, used_in_speech INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, item_id)
  );
  CREATE INDEX IF NOT EXISTS idx_review_due ON review_schedules(user_id, due);
  CREATE TABLE IF NOT EXISTS error_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    at TEXT NOT NULL, category TEXT NOT NULL, wrong TEXT, right TEXT, explain_vi TEXT, source TEXT
  );
  CREATE TABLE IF NOT EXISTS learning_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date TEXT NOT NULL, day INTEGER, activity TEXT NOT NULL, minutes REAL NOT NULL, skill TEXT
  );
  CREATE TABLE IF NOT EXISTS assessment_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    at TEXT NOT NULL, kind TEXT NOT NULL, day INTEGER, skills_json TEXT NOT NULL, total INTEGER, detail_json TEXT
  );
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    started_at TEXT NOT NULL, updated_at TEXT NOT NULL, mode TEXT, topic TEXT, messages_json TEXT NOT NULL
  );

  -- ===== Kiểm soát chi phí AI =====
  CREATE TABLE IF NOT EXISTS ai_usage (date TEXT PRIMARY KEY, requests INTEGER NOT NULL DEFAULT 0, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0);
  `);
}

function seedContent(db: DB) {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'content_version'").get() as { value?: string } | undefined;
  if (row?.value === CONTENT_VERSION && (db.prepare("SELECT COUNT(*) AS n FROM daily_lessons").get() as { n: number }).n === 150) return;
  db.exec("BEGIN");
  try {
    for (const t of ["assessments", "speaking_exercises", "listening_exercises", "pronunciation", "grammar", "vocabulary", "daily_lessons", "weeks", "courses"]) db.exec(`DELETE FROM ${t}`);
    const insCourse = db.prepare("INSERT INTO courses (id, phase, title, title_vi, start_day, end_day, goals_json) VALUES (?,?,?,?,?,?,?)");
    for (const p of PHASES) insCourse.run(p.id, p.id, p.title, p.titleVi, p.days[0], p.days[1], JSON.stringify(p.goalsVi));
    const insWeek = db.prepare("INSERT INTO weeks (id, course_id, week_no, start_day, end_day) VALUES (?,?,?,?,?)");
    for (let w = 1; w <= 20; w++) {
      const ds = daysOfWeek(w);
      insWeek.run(w, Math.ceil(w / 4), w, ds[0], ds[6]);
    }
    const insDay = db.prepare("INSERT INTO daily_lessons (day, week_id, phase, type, title, title_vi, objectives_json, task_vi, content_json) VALUES (?,?,?,?,?,?,?,?,?)");
    const insListen = db.prepare("INSERT INTO listening_exercises (day, dialogue_json, questions_json) VALUES (?,?,?)");
    const insSpeak = db.prepare("INSERT INTO speaking_exercises (day, kind, prompt_vi, sample, alt_json) VALUES (?,?,?,?,?)");
    const insPron = db.prepare("INSERT INTO pronunciation (day, focus, tip_vi, words_json, pairs_json) VALUES (?,?,?,?,?)");
    const insAssess = db.prepare("INSERT INTO assessments (id, kind, day, title_vi, content_json) VALUES (?,?,?,?,?)");
    for (const d of CURRICULUM) {
      insDay.run(d.day, d.week, d.phase, d.type, d.title, d.titleVi, JSON.stringify(d.objectives), d.taskVi, JSON.stringify({ reviewDays: d.reviewDays, roleplay: d.roleplay?.id ?? null }));
      insListen.run(d.day, d.dialogue ? JSON.stringify(d.dialogue) : null, JSON.stringify(d.listening));
      for (const s of d.speaking) insSpeak.run(d.day, "speaking", s.promptVi, s.sample, "[]");
      for (const r of d.reflex) insSpeak.run(d.day, "reflex", r.vi, r.en, JSON.stringify(r.alt));
      if (d.pron) insPron.run(d.day, d.pron.focus, d.pron.tipVi, JSON.stringify(d.pron.words), JSON.stringify(d.pron.pairs ?? []));
      if (d.type === "review" || d.type === "monthly-test" || d.type === "final-test") {
        const kind = d.type === "review" ? "weekly" : d.type === "monthly-test" ? "monthly" : "final";
        insAssess.run(`${kind}-${d.day}`, kind, d.day, d.titleVi, JSON.stringify({ listening: d.listening, reflex: d.reflex, speaking: d.speaking }));
      }
    }
    insAssess.run("placement", "placement", null, "Kiểm tra đầu vào", JSON.stringify({ source: "shared/placement.ts" }));
    const insVocab = db.prepare("INSERT INTO vocabulary (id, day, en, ipa, pos, vi, example, example_vi, collocation, image, topic) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    for (const v of VOCAB_BANK) insVocab.run(v.id, v.day, v.en, v.ipa, v.pos, v.vi, v.ex, v.exVi, v.col ?? null, v.img ?? null, v.topic);
    const insGrammar = db.prepare("INSERT INTO grammar (id, day, title, title_vi, explain_vi, patterns_json, mistake_json) VALUES (?,?,?,?,?,?,?)");
    for (const g of GRAMMAR_BANK) insGrammar.run(g.id, g.day, g.title, g.titleVi, g.explainVi, JSON.stringify(g.patterns), g.mistake ? JSON.stringify(g.mistake) : null);
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('content_version', ?)").run(CONTENT_VERSION);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  void LESSON_DAYS;
}

const today = () => new Date().toISOString().slice(0, 10);

function ensureUser(db: DB) {
  const u = db.prepare("SELECT id FROM users WHERE id = ?").get(USER_ID);
  if (u) return;
  db.prepare("INSERT INTO users (id, name, created_at) VALUES (?, '', ?)").run(USER_ID, new Date().toISOString());
  db.prepare("INSERT INTO learning_profiles (user_id, start_date) VALUES (?, ?)").run(USER_ID, today());
  db.prepare("INSERT INTO user_settings (user_id) VALUES (?)").run(USER_ID);
}

// ===================== Truy cập dữ liệu người học =====================

export type FullProfile = Profile;

export function getProfile(db: DB): FullProfile {
  const r = db
    .prepare(
      `SELECT u.name, p.level, p.goal, p.occupation, p.start_date, p.placement_done, p.placement_score, p.track, p.start_day,
              s.minutes_per_day, s.accent, s.record_consent, s.ui_lang, s.theme, s.speech_rate, s.onboarded
       FROM users u JOIN learning_profiles p ON p.user_id = u.id JOIN user_settings s ON s.user_id = u.id WHERE u.id = ?`,
    )
    .get(USER_ID) as any;
  return {
    name: r.name,
    level: r.level,
    goal: r.goal,
    occupation: r.occupation,
    startDate: r.start_date,
    placementDone: !!r.placement_done,
    placementScore: r.placement_score,
    track: r.track,
    startDay: r.start_day,
    minutesPerDay: r.minutes_per_day,
    accent: r.accent,
    recordConsent: !!r.record_consent,
    uiLang: r.ui_lang,
    theme: r.theme,
    speechRate: r.speech_rate,
    onboarded: !!r.onboarded,
  };
}

const LEVELS = ["A0", "A1", "A2"];
export function saveProfile(db: DB, p: Partial<FullProfile>) {
  const cur = getProfile(db);
  const n = { ...cur, ...p };
  if (!LEVELS.includes(n.level)) n.level = cur.level;
  if (![15, 30, 45, 60].includes(Number(n.minutesPerDay))) n.minutesPerDay = cur.minutesPerDay;
  if (!["en-US", "en-GB"].includes(n.accent)) n.accent = cur.accent;
  if (!["light", "dark", "system"].includes(n.theme)) n.theme = cur.theme;
  if (!["vi", "en"].includes(n.uiLang)) n.uiLang = cur.uiLang;
  const rate = Math.min(1.5, Math.max(0.5, Number(n.speechRate) || 0.9));
  const startDay = Math.min(150, Math.max(1, Math.round(Number(n.startDay) || 1)));
  db.prepare("UPDATE users SET name = ? WHERE id = ?").run(String(n.name ?? "").slice(0, 80), USER_ID);
  db.prepare(
    "UPDATE learning_profiles SET level=?, goal=?, occupation=?, start_date=?, placement_done=?, placement_score=?, track=?, start_day=? WHERE user_id=?",
  ).run(n.level, String(n.goal ?? "").slice(0, 200), String(n.occupation ?? "").slice(0, 80), n.startDate, n.placementDone ? 1 : 0, n.placementScore ?? null, n.track ?? null, startDay, USER_ID);
  db.prepare("UPDATE user_settings SET minutes_per_day=?, accent=?, record_consent=?, ui_lang=?, theme=?, speech_rate=?, onboarded=? WHERE user_id=?").run(
    Number(n.minutesPerDay), n.accent, n.recordConsent ? 1 : 0, n.uiLang, n.theme, rate, n.onboarded ? 1 : 0, USER_ID,
  );
  return getProfile(db);
}

export function getProgress(db: DB): DayProgress[] {
  return (db.prepare("SELECT * FROM learning_progress WHERE user_id = ? ORDER BY day").all(USER_ID) as any[]).map((r) => ({
    day: r.day,
    status: r.status,
    score: r.score,
    steps: JSON.parse(r.steps_json),
    completedAt: r.completed_at,
    attempts: r.attempts,
  }));
}

export function saveProgress(db: DB, p: DayProgress) {
  const day = Math.round(Number(p.day));
  if (!(day >= 1 && day <= 150)) throw new Error("Ngày không hợp lệ");
  if (!["locked", "available", "in-progress", "completed"].includes(p.status)) throw new Error("Trạng thái không hợp lệ");
  db.prepare(
    `INSERT INTO learning_progress (user_id, day, status, score, steps_json, completed_at, attempts) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(user_id, day) DO UPDATE SET status=excluded.status, score=excluded.score, steps_json=excluded.steps_json, completed_at=excluded.completed_at, attempts=excluded.attempts`,
  ).run(USER_ID, day, p.status, p.score ?? null, JSON.stringify(p.steps ?? []), p.completedAt ?? null, Number(p.attempts) || 0);
}

export function getCards(db: DB): ReviewCard[] {
  return (db.prepare("SELECT * FROM review_schedules WHERE user_id = ?").all(USER_ID) as any[]).map((r) => ({
    itemId: r.item_id,
    ease: r.ease,
    interval: r.interval,
    reps: r.reps,
    lapses: r.lapses,
    due: r.due,
    lastReviewed: r.last_reviewed,
    correct: r.correct,
    wrong: r.wrong,
    usedInSpeech: r.used_in_speech,
  }));
}

export function saveCards(db: DB, cards: ReviewCard[]) {
  const st = db.prepare(
    `INSERT INTO review_schedules (user_id, item_id, ease, interval, reps, lapses, due, last_reviewed, correct, wrong, used_in_speech) VALUES (?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(user_id, item_id) DO UPDATE SET ease=excluded.ease, interval=excluded.interval, reps=excluded.reps, lapses=excluded.lapses, due=excluded.due,
       last_reviewed=excluded.last_reviewed, correct=excluded.correct, wrong=excluded.wrong, used_in_speech=excluded.used_in_speech`,
  );
  db.exec("BEGIN");
  try {
    for (const c of cards) {
      if (!c.itemId || !/^\d{4}-\d{2}-\d{2}$/.test(c.due)) throw new Error("Thẻ ôn tập không hợp lệ");
      st.run(USER_ID, String(c.itemId), Number(c.ease), Number(c.interval), Number(c.reps), Number(c.lapses), c.due, c.lastReviewed ?? null, Number(c.correct) || 0, Number(c.wrong) || 0, Number(c.usedInSpeech) || 0);
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function getErrors(db: DB, limit = 500): ErrorRecord[] {
  return (db.prepare("SELECT * FROM error_history WHERE user_id = ? ORDER BY id DESC LIMIT ?").all(USER_ID, limit) as any[]).map((r) => ({
    id: r.id,
    at: r.at,
    category: r.category,
    wrong: r.wrong,
    right: r.right,
    explainVi: r.explain_vi,
    source: r.source,
  }));
}

export function addErrors(db: DB, errors: ErrorRecord[]) {
  const st = db.prepare("INSERT INTO error_history (user_id, at, category, wrong, right, explain_vi, source) VALUES (?,?,?,?,?,?,?)");
  for (const e of errors.slice(0, 20))
    st.run(USER_ID, e.at || new Date().toISOString(), String(e.category).slice(0, 40), String(e.wrong ?? "").slice(0, 300), String(e.right ?? "").slice(0, 300), String(e.explainVi ?? "").slice(0, 600), String(e.source ?? "lesson").slice(0, 20));
}

export function getSessions(db: DB): SessionLog[] {
  return (db.prepare("SELECT * FROM learning_sessions WHERE user_id = ? ORDER BY id").all(USER_ID) as any[]).map((r) => ({
    id: r.id,
    date: r.date,
    day: r.day,
    activity: r.activity,
    minutes: r.minutes,
    skill: r.skill,
  }));
}

export function addSession(db: DB, s: SessionLog) {
  const minutes = Math.min(240, Math.max(0, Number(s.minutes) || 0));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) throw new Error("Ngày không hợp lệ");
  db.prepare("INSERT INTO learning_sessions (user_id, date, day, activity, minutes, skill) VALUES (?,?,?,?,?,?)").run(USER_ID, s.date, s.day ?? null, String(s.activity).slice(0, 20), minutes, s.skill ?? null);
}

export function getAssessments(db: DB): AssessmentResult[] {
  return (db.prepare("SELECT * FROM assessment_results WHERE user_id = ? ORDER BY at").all(USER_ID) as any[]).map((r) => ({
    id: r.id,
    at: r.at,
    kind: r.kind,
    day: r.day,
    skills: JSON.parse(r.skills_json),
    total: r.total,
    detail: r.detail_json ? JSON.parse(r.detail_json) : undefined,
  }));
}

export function addAssessment(db: DB, a: AssessmentResult) {
  if (!["placement", "lesson", "weekly", "monthly", "final"].includes(a.kind)) throw new Error("Loại đánh giá không hợp lệ");
  const skills: Record<string, number> = {};
  for (const [k, v] of Object.entries(a.skills ?? {})) if (typeof v === "number") skills[k] = Math.max(0, Math.min(100, Math.round(v)));
  db.prepare("INSERT INTO assessment_results (user_id, at, kind, day, skills_json, total, detail_json) VALUES (?,?,?,?,?,?,?)").run(
    USER_ID, a.at || new Date().toISOString(), a.kind, a.day ?? null, JSON.stringify(skills), a.total ?? null, a.detail ? JSON.stringify(a.detail).slice(0, 20000) : null,
  );
}

export interface ConversationRow {
  id: number;
  startedAt: string;
  updatedAt: string;
  mode: string;
  topic: string;
  messages: { role: "user" | "assistant"; content: string }[];
}

export function listConversations(db: DB, limit = 50): ConversationRow[] {
  return (db.prepare("SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?").all(USER_ID, limit) as any[]).map((r) => ({
    id: r.id,
    startedAt: r.started_at,
    updatedAt: r.updated_at,
    mode: r.mode,
    topic: r.topic,
    messages: JSON.parse(r.messages_json),
  }));
}

export function saveConversation(db: DB, c: { id?: number; mode: string; topic: string; messages: ConversationRow["messages"] }): number {
  const now = new Date().toISOString();
  const msgs = JSON.stringify((c.messages ?? []).slice(-100).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content).slice(0, 4000) })));
  if (c.id) {
    const r = db.prepare("UPDATE conversations SET updated_at=?, mode=?, topic=?, messages_json=? WHERE id=? AND user_id=?").run(now, c.mode, c.topic, msgs, c.id, USER_ID);
    if (Number(r.changes) > 0) return c.id;
  }
  const r = db.prepare("INSERT INTO conversations (user_id, started_at, updated_at, mode, topic, messages_json) VALUES (?,?,?,?,?,?)").run(USER_ID, now, now, String(c.mode).slice(0, 30), String(c.topic).slice(0, 100), msgs);
  return Number(r.lastInsertRowid);
}

export function deleteConversations(db: DB, id?: number) {
  if (id) db.prepare("DELETE FROM conversations WHERE id = ? AND user_id = ?").run(id, USER_ID);
  else db.prepare("DELETE FROM conversations WHERE user_id = ?").run(USER_ID);
}

// ===================== Sao lưu / khôi phục =====================

export function exportAll(db: DB) {
  return {
    app: "english-from-zero-150-days",
    exportedAt: new Date().toISOString(),
    contentVersion: CONTENT_VERSION,
    profile: getProfile(db),
    progress: getProgress(db),
    cards: getCards(db),
    errors: getErrors(db, 100000),
    sessions: getSessions(db),
    assessments: getAssessments(db),
    conversations: listConversations(db, 100000),
  };
}

export function importAll(db: DB, data: ReturnType<typeof exportAll>) {
  if (!data || data.app !== "english-from-zero-150-days") throw new Error("Tệp sao lưu không đúng định dạng");
  db.exec("BEGIN");
  try {
    for (const t of ["learning_progress", "review_schedules", "error_history", "learning_sessions", "assessment_results", "conversations"]) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(USER_ID);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  if (data.profile) saveProfile(db, data.profile);
  for (const p of data.progress ?? []) saveProgress(db, p);
  if (data.cards?.length) saveCards(db, data.cards);
  for (const e of [...(data.errors ?? [])].reverse()) addErrors(db, [e]);
  for (const s of data.sessions ?? []) addSession(db, s);
  for (const a of data.assessments ?? []) addAssessment(db, a);
  for (const c of [...(data.conversations ?? [])].reverse()) saveConversation(db, { mode: c.mode, topic: c.topic, messages: c.messages });
}

/** Xóa toàn bộ dữ liệu học tập (giữ lại nội dung giáo trình) */
export function resetAll(db: DB) {
  db.prepare("DELETE FROM users WHERE id = ?").run(USER_ID); // CASCADE xóa mọi dữ liệu liên quan
  ensureUser(db);
}

// ===================== Thống kê sử dụng AI =====================

export function getAiUsage(db: DB, date = today()) {
  return (db.prepare("SELECT requests, input_tokens, output_tokens FROM ai_usage WHERE date = ?").get(date) as any) ?? { requests: 0, input_tokens: 0, output_tokens: 0 };
}

export function addAiUsage(db: DB, input: number, output: number, date = today()) {
  db.prepare(
    `INSERT INTO ai_usage (date, requests, input_tokens, output_tokens) VALUES (?, 1, ?, ?)
     ON CONFLICT(date) DO UPDATE SET requests = requests + 1, input_tokens = input_tokens + excluded.input_tokens, output_tokens = output_tokens + excluded.output_tokens`,
  ).run(date, input, output);
}
