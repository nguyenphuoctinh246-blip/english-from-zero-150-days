// ===== Kiểu dữ liệu dùng chung giữa frontend và backend =====

export type Pos = "n" | "v" | "adj" | "adv" | "pron" | "prep" | "conj" | "num" | "det" | "phr" | "int" | "aux";

export const POS_VI: Record<Pos, string> = {
  n: "danh từ",
  v: "động từ",
  adj: "tính từ",
  adv: "trạng từ",
  pron: "đại từ",
  prep: "giới từ",
  conj: "liên từ",
  num: "số từ",
  det: "từ hạn định",
  phr: "cụm từ / mẫu câu",
  int: "thán từ",
  aux: "trợ động từ",
};

export interface VocabItem {
  id: string; // ví dụ "d1-hello"
  en: string;
  ipa: string; // phiên âm IPA (General American)
  pos: Pos;
  vi: string;
  ex: string; // ví dụ tiếng Anh
  exVi: string; // bản dịch ví dụ
  col?: string; // cụm từ đi kèm / collocation
  img?: string; // hình minh họa (emoji – không cần tải ảnh ngoài)
  day: number; // ngày học lần đầu (0 = module chuyên ngành)
  topic: string; // ngữ cảnh sử dụng
}

export interface GrammarPoint {
  id: string;
  title: string;
  titleVi: string;
  explainVi: string;
  patterns: { en: string; vi: string }[];
  mistake?: { wrong: string; right: string; whyVi: string };
}

export interface PronFocus {
  focus: string; // ví dụ "/iː/ vs /ɪ/"
  tipVi: string; // hướng dẫn khẩu hình bằng tiếng Việt
  words: string[];
  pairs?: [string, string][];
}

export interface DialogueLine {
  s: string; // người nói
  en: string;
  vi: string;
}

export interface Dialogue {
  title: string;
  contextVi: string;
  lines: DialogueLine[];
}

export interface MCQ {
  q: string;
  options: string[];
  answer: number;
  explainVi: string;
}

export interface SpeakingPrompt {
  promptVi: string;
  sample: string;
}

export interface ReflexItem {
  vi: string;
  en: string;
  alt: string[];
}

export interface Roleplay {
  id: string;
  titleVi: string;
  scenarioVi: string;
  aiRole: string;
  userRole: string;
  goalsVi: string[];
  opener: string;
  hints: string[];
  level: "A0" | "A1" | "A2";
  // các lượt mẫu để dùng khi KHÔNG có AI (chế độ cơ bản)
  script: { ai: string; expect: string; hintVi: string }[];
}

export type DayType = "lesson" | "practice" | "review" | "consolidation" | "monthly-test" | "final-test";

export interface DayPlan {
  day: number;
  week: number | null; // null cho ngày củng cố ngoài 20 tuần chính
  phase: number; // 1..5
  type: DayType;
  title: string;
  titleVi: string;
  objectives: string[];
  vocab: VocabItem[];
  grammar?: GrammarPoint;
  pron?: PronFocus;
  dialogue?: Dialogue;
  listening: MCQ[];
  speaking: SpeakingPrompt[];
  reflex: ReflexItem[];
  taskVi: string;
  roleplay?: Roleplay;
  reviewDays: number[]; // những ngày được ôn lại trong buổi này
}

export interface Phase {
  id: number;
  title: string;
  titleVi: string;
  days: [number, number];
  goalsVi: string[];
}

// ====== Dữ liệu người học ======

export type Skill = "listening" | "speaking" | "pronunciation" | "reflex" | "vocabulary" | "grammar";

export const SKILL_VI: Record<Skill, string> = {
  listening: "Nghe hiểu",
  speaking: "Nói & giao tiếp",
  pronunciation: "Phát âm",
  reflex: "Phản xạ",
  vocabulary: "Từ vựng",
  grammar: "Ngữ pháp",
};

export type VocabStatus = "new" | "learning" | "due" | "memorized" | "used";

export const VOCAB_STATUS_VI: Record<VocabStatus, string> = {
  new: "Chưa học",
  learning: "Đang học",
  due: "Cần ôn tập",
  memorized: "Đã ghi nhớ",
  used: "Dùng được trong giao tiếp",
};

export interface ReviewCard {
  itemId: string; // id từ vựng hoặc "pattern:..."
  ease: number;
  interval: number; // ngày
  reps: number;
  lapses: number;
  due: string; // ISO date (yyyy-mm-dd)
  lastReviewed: string | null;
  correct: number;
  wrong: number;
  usedInSpeech: number;
}

export interface Profile {
  name: string;
  level: "A0" | "A1" | "A2";
  goal: string;
  occupation: string;
  minutesPerDay: 15 | 30 | 45 | 60;
  accent: "en-US" | "en-GB";
  startDate: string;
  placementDone: boolean;
  placementScore: number | null;
  recordConsent: boolean;
  uiLang: "vi" | "en";
  theme: "light" | "dark" | "system";
  speechRate: number;
  onboarded: boolean;
  track: string | null; // module chuyên ngành đã chọn
  startDay: number; // ngày bắt đầu lộ trình (theo kết quả đầu vào hoặc 1)
}

export interface ErrorRecord {
  id?: number;
  at: string;
  category: string; // ví dụ "be+verb", "missing-s", "article"
  wrong: string;
  right: string;
  explainVi: string;
  source: string; // "tutor" | "lesson" | "speaking"
}

export interface SessionLog {
  id?: number;
  date: string; // yyyy-mm-dd
  day: number | null;
  activity: string; // lesson | review | listening | speaking | pronunciation | tutor | test | vocab
  minutes: number;
  skill?: Skill | null;
}

export interface AssessmentResult {
  id?: number;
  at: string;
  kind: "placement" | "lesson" | "weekly" | "monthly" | "final";
  day: number | null;
  skills: Partial<Record<Skill, number>>; // 0..100 – chỉ những kỹ năng có dữ liệu
  total: number | null; // null = chưa đủ dữ liệu
  detail?: any;
}

export interface DayProgress {
  day: number;
  status: "locked" | "available" | "in-progress" | "completed";
  score: number | null; // điểm kiểm tra cuối buổi
  steps: string[]; // các bước đã hoàn thành
  completedAt: string | null;
  attempts: number;
}

export interface TutorFeedback {
  conveyed: boolean;
  praiseVi: string;
  corrected: string;
  explanationVi: string;
  natural: string | null;
  errors: { category: string; wrong: string; right: string; explainVi: string }[];
  followUp: string;
  source: "ai" | "rules";
}
