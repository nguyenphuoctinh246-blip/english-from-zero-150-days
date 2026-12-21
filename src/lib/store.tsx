// Trạng thái học tập toàn cục. Nguồn dữ liệu chính: SQLite trên máy chủ cục bộ.
// Bản sao lưu tạm trong localStorage giúp app vẫn mở được khi máy chủ tạm ngừng.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AssessmentResult, DayProgress, ErrorRecord, Profile, ReviewCard, SessionLog, Skill } from "@shared/types";
import { api, flushQueue, persist } from "./api";
import { markUsed, newCard, reviewCard, todayISO } from "@shared/logic/srs";

export interface AiStatus {
  enabled: boolean;
  model: string | null;
  usedToday: number;
  limit: number;
  message: string;
}

interface State {
  loaded: boolean;
  offline: boolean;
  profile: Profile;
  progress: Record<number, DayProgress>;
  cards: Record<string, ReviewCard>;
  errors: ErrorRecord[];
  sessions: SessionLog[];
  assessments: AssessmentResult[];
  ai: AiStatus;
}

const DEFAULT_PROFILE: Profile = {
  name: "",
  level: "A0",
  goal: "",
  occupation: "",
  minutesPerDay: 45,
  accent: "en-US",
  startDate: todayISO(),
  placementDone: false,
  placementScore: null,
  recordConsent: false,
  uiLang: "vi",
  theme: "system",
  speechRate: 0.9,
  onboarded: false,
  track: null,
  startDay: 1,
};

const CACHE_KEY = "efz-state-cache";

interface Actions {
  updateProfile: (p: Partial<Profile>) => Promise<void>;
  saveDay: (p: DayProgress) => void;
  gradeCard: (itemId: string, grade: number) => void;
  learnCards: (ids: string[]) => void;
  markCardsUsed: (ids: string[]) => void;
  addErrors: (errs: Omit<ErrorRecord, "at">[]) => void;
  logSession: (activity: string, minutes: number, day?: number | null, skill?: Skill | null) => void;
  addAssessment: (a: Omit<AssessmentResult, "at">) => void;
  refreshAi: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<(State & Actions) | null>(null);

const initial: State = {
  loaded: false,
  offline: false,
  profile: DEFAULT_PROFILE,
  progress: {},
  cards: {},
  errors: [],
  sessions: [],
  assessments: [],
  ai: { enabled: false, model: null, usedToday: 0, limit: 0, message: "" },
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(initial);
  const ref = useRef(s);
  ref.current = s;

  const load = useCallback(async () => {
    try {
      await flushQueue();
      const data = await api.get<{ profile: Profile; progress: DayProgress[]; cards: ReviewCard[]; errors: ErrorRecord[]; sessions: SessionLog[]; assessments: AssessmentResult[] }>("/api/state");
      const ai = await api.get<AiStatus>("/api/ai/status").catch(() => initial.ai);
      setS({
        loaded: true,
        offline: false,
        profile: { ...DEFAULT_PROFILE, ...data.profile },
        progress: Object.fromEntries(data.progress.map((p) => [p.day, p])),
        cards: Object.fromEntries(data.cards.map((c) => [c.itemId, c])),
        errors: data.errors,
        sessions: data.sessions,
        assessments: data.assessments,
        ai,
      });
    } catch {
      // máy chủ không phản hồi → dùng bản sao gần nhất
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (cached) return setS({ ...initial, ...cached, loaded: true, offline: true });
      } catch {
        /* bỏ qua */
      }
      setS({ ...initial, loaded: true, offline: true });
    }
  }, []);

  useEffect(() => {
    load();
    const onOnline = () => flushQueue().then(load);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [load]);

  // lưu bản sao cục bộ
  useEffect(() => {
    if (!s.loaded) return;
    const { loaded, offline, ai, ...rest } = s;
    void loaded;
    void offline;
    void ai;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(rest));
    } catch {
      /* đầy bộ nhớ */
    }
  }, [s]);

  // áp dụng giao diện sáng/tối
  useEffect(() => {
    const apply = () => {
      const t = s.profile.theme;
      // Trên Claude, trang xem có thể đặt data-theme="dark|light" trên thẻ gốc: theo đó khi chọn "Theo hệ thống"
      const viewer = document.documentElement.dataset.theme;
      const systemDark = viewer === "dark" || (viewer !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      const dark = t === "dark" || (t === "system" && systemDark);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.lang = s.profile.uiLang;
    };
    apply();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    const mo = new MutationObserver(apply);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      mq.removeEventListener("change", apply);
      mo.disconnect();
    };
  }, [s.profile.theme, s.profile.uiLang]);

  const actions = useMemo<Actions>(
    () => ({
      updateProfile: async (p) => {
        setS((x) => ({ ...x, profile: { ...x.profile, ...p } }));
        await persist("PUT", "/api/profile", { ...ref.current.profile, ...p });
      },
      saveDay: (p) => {
        setS((x) => ({ ...x, progress: { ...x.progress, [p.day]: p } }));
        void persist("PUT", `/api/progress/${p.day}`, p);
      },
      gradeCard: (itemId, grade) => {
        const cur = ref.current.cards[itemId] ?? newCard(itemId);
        const next = reviewCard(cur, grade);
        ref.current = { ...ref.current, cards: { ...ref.current.cards, [itemId]: next } }; // cập nhật ngay để các lệnh kế tiếp thấy
        setS((x) => ({ ...x, cards: { ...x.cards, [itemId]: next } }));
        void persist("PUT", "/api/cards", [next]);
      },
      learnCards: (ids) => {
        const fresh = ids.filter((id) => !ref.current.cards[id]).map((id) => newCard(id));
        if (!fresh.length) return;
        const add = Object.fromEntries(fresh.map((c) => [c.itemId, c]));
        ref.current = { ...ref.current, cards: { ...ref.current.cards, ...add } };
        setS((x) => ({ ...x, cards: { ...add, ...x.cards } }));
        void persist("PUT", "/api/cards", fresh);
      },
      markCardsUsed: (ids) => {
        const upd = ids.filter((id) => ref.current.cards[id]).map((id) => markUsed(ref.current.cards[id]));
        if (!upd.length) return;
        setS((x) => ({ ...x, cards: { ...x.cards, ...Object.fromEntries(upd.map((c) => [c.itemId, c])) } }));
        void persist("PUT", "/api/cards", upd);
      },
      addErrors: (errs) => {
        if (!errs.length) return;
        const at = new Date().toISOString();
        const list = errs.map((e) => ({ ...e, at }));
        setS((x) => ({ ...x, errors: [...list, ...x.errors] }));
        void persist("POST", "/api/errors", list);
      },
      logSession: (activity, minutes, day = null, skill = null) => {
        if (minutes < 0.2) return;
        const log: SessionLog = { date: todayISO(), day, activity, minutes: Math.round(minutes * 10) / 10, skill };
        setS((x) => ({ ...x, sessions: [...x.sessions, log] }));
        void persist("POST", "/api/sessions", log);
      },
      addAssessment: (a) => {
        const r: AssessmentResult = { ...a, at: new Date().toISOString() };
        setS((x) => ({ ...x, assessments: [...x.assessments, r] }));
        void persist("POST", "/api/assessments", r);
      },
      refreshAi: async () => {
        const ai = await api.get<AiStatus>("/api/ai/status").catch(() => ref.current.ai);
        setS((x) => ({ ...x, ai }));
      },
      reload: load,
    }),
    [load],
  );

  return <Ctx.Provider value={{ ...s, ...actions }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("StoreProvider missing");
  return c;
}

/** Đếm thời gian học thực tế (chỉ khi trang đang hiển thị) và ghi vào nhật ký khi rời trang */
export function useStudyTimer(activity: string, day: number | null = null, skill: Skill | null = null) {
  const { logSession } = useStore();
  const logRef = useRef(logSession);
  logRef.current = logSession;
  useEffect(() => {
    let active = 0;
    let last = Date.now();
    let visible = document.visibilityState === "visible";
    const tick = () => {
      const now = Date.now();
      if (visible) active += Math.min(now - last, 60_000); // bỏ qua khoảng treo máy dài
      last = now;
    };
    const iv = setInterval(tick, 15_000);
    const onVis = () => {
      tick();
      visible = document.visibilityState === "visible";
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      tick();
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
      logRef.current(activity, active / 60000, day, skill);
    };
  }, [activity, day, skill]);
}
