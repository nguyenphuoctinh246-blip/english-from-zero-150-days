// Hội thoại với gia sư AI. Không có AI → dùng kịch bản mẫu (nếu có) và bộ nhận xét theo quy tắc.
import { useEffect, useRef, useState } from "react";
import type { Roleplay, TutorFeedback } from "@shared/types";
import { errorLabel } from "@shared/logic/adaptive";
import { api, ApiError } from "../lib/api";
import { useStore } from "../lib/store";
import { correctSentence, englishParts } from "../lib/correct";
import { IS_ARTIFACT, useClaudeCaps } from "../lib/platform";
import { giveSttConsent, hasSttConsent, listen, speak, stopSpeaking, sttSupported, ttsSupported } from "../lib/speech";
import { FeedbackView, SentenceInput } from "./learning";
import { SpeakButton } from "./speech";
import { Notice, Toggle } from "./ui";

export interface ChatConfig {
  mode: string;
  topic: string;
  roleplay?: Roleplay;
  lessonContext?: string;
  difficulty?: "easy" | "normal" | "challenge";
  speed?: "slow" | "normal";
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  fb?: TutorFeedback;
  hint?: string;
}

export function ChatPanel({ config, onTurn }: { config: ChatConfig; onTurn?: () => void }) {
  const { ai, profile, errors, addErrors, refreshAi } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [convId, setConvId] = useState<number | undefined>();
  const [step, setStep] = useState(0); // vị trí trong kịch bản (chế độ cơ bản)
  const [showHint, setShowHint] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const useAi = ai.enabled;
  useClaudeCaps(); // vẽ lại khi Claude cấp xong quyền đọc chính tả
  const script = config.roleplay?.script ?? [];

  useEffect(() => {
    // một số trình duyệt mới trả về Promise từ scrollIntoView – không được trả giá trị đó cho React
    void endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msgs]);
  // ----- Hội thoại bằng giọng nói (rảnh tay): AI nói xong → tự nghe → tự gửi -----
  const [voice, setVoice] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [voiceNote, setVoiceNote] = useState("");
  const voiceRef = useRef(false);
  const stopListenRef = useRef<() => void>(() => {});
  const submitRef = useRef<(t: string) => void>(() => {});
  useEffect(
    () => () => {
      voiceRef.current = false;
      stopListenRef.current();
      stopSpeaking();
    },
    [],
  );

  const startListening = () => {
    if (!voiceRef.current) return;
    setVoiceNote("");
    setHeard("");
    setListening(true);
    let finalText = "";
    stopListenRef.current = listen({
      lang: profile.accent,
      onResult: (t, final) => {
        setHeard(t);
        if (final) finalText = t;
      },
      onError: (m) => setVoiceNote(m),
      onEnd: () => {
        setListening(false);
        if (finalText && voiceRef.current) submitRef.current(finalText);
        else if (voiceRef.current) setVoiceNote((n) => n || "Không nghe thấy câu trả lời. Bấm “Nói lại” khi bạn sẵn sàng.");
      },
    });
  };

  const setVoiceMode = (on: boolean) => {
    if (on && !hasSttConsent()) return setAskConsent(true);
    voiceRef.current = on;
    setVoice(on);
    setVoiceNote("");
    if (!on) {
      stopListenRef.current();
      setListening(false);
    } else if (!busy) startListening();
  };

  const say = (text: string) => {
    const en = englishParts(text);
    const after = () => {
      // Trên Claude, micro chỉ bật được từ cú bấm của người học → chờ người học bấm 🎤
      if (voiceRef.current && !IS_ARTIFACT) startListening();
    };
    if (!autoSpeak || !en || !ttsSupported()) return after();
    speak(en, { accent: profile.accent, rate: config.speed === "slow" ? Math.min(profile.speechRate, 0.75) : profile.speechRate, onEnd: after });
  };

  // khởi động hội thoại
  useEffect(() => {
    setMsgs([]);
    setStep(0);
    setConvId(undefined);
    setErr("");
    if (!useAi) {
      if (script.length) {
        const first = script[0].ai;
        setMsgs([{ role: "assistant", content: first, hint: script[0].hintVi }]);
        say(first);
      }
      return;
    }
    void send(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.mode, config.topic, config.roleplay?.id, useAi]);

  const frequent = [...new Set(errors.slice(0, 30).map((e) => errorLabel(e.category)))].slice(0, 4);

  async function send(text: string | null) {
    setErr("");
    const history = text ? [...msgs, { role: "user" as const, content: text }] : msgs;
    if (text) setMsgs(history);
    setBusy(true);
    try {
      const r = await api.post<{ reply: string }>("/api/ai/chat", {
        mode: config.mode,
        topic: config.topic,
        level: profile.level,
        difficulty: config.difficulty,
        speed: config.speed,
        roleplay: config.roleplay ? { aiRole: config.roleplay.aiRole, userRole: config.roleplay.userRole, scenarioVi: config.roleplay.scenarioVi, goalsVi: config.roleplay.goalsVi } : undefined,
        lessonContext: config.lessonContext,
        frequentErrors: frequent,
        messages: history.map((m) => ({ role: m.role, content: m.content })),
      });
      const next = [...history, { role: "assistant" as const, content: r.reply }];
      setMsgs(next);
      say(r.reply);
      const saved = await api.post<{ id: number }>("/api/conversations", { id: convId, mode: config.mode, topic: config.topic, messages: next.map((m) => ({ role: m.role, content: m.content })) }).catch(() => null);
      if (saved) setConvId(saved.id);
      if (text) {
        onTurn?.();
        // ghi nhận lỗi để đưa vào lịch ôn tập (dùng bộ quy tắc – không tốn thêm lượt AI)
        const fb = (await correctSentence(text, { useAi: false })).feedback;
        if (fb.errors.length) addErrors(fb.errors.map((e) => ({ ...e, source: "tutor" })));
      }
      refreshAi();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Không kết nối được máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function sendScript(text: string) {
    const turn = script[step];
    const userMsg: Msg = { role: "user", content: text };
    setBusy(true);
    const { feedback } = await correctSentence(text, { expected: turn ? [turn.expect] : undefined, useAi: false });
    setBusy(false);
    userMsg.fb = feedback;
    if (feedback.errors.length) addErrors(feedback.errors.map((e) => ({ ...e, source: "roleplay" })));
    const nextStep = step + 1;
    const out: Msg[] = [...msgs, userMsg];
    if (nextStep < script.length) {
      out.push({ role: "assistant", content: script[nextStep].ai, hint: script[nextStep].hintVi });
      say(script[nextStep].ai);
    } else {
      voiceRef.current = false;
      setVoice(false);
      out.push({ role: "assistant", content: "🎉 Great job! Bạn đã hoàn thành bài đóng vai. Hãy luyện lại một lần nữa và cố gắng trả lời nhanh hơn, không nhìn gợi ý." });
    }
    setMsgs(out);
    setStep(nextStep);
    setShowHint(false);
    onTurn?.();
  }

  const finishedScript = !useAi && step >= script.length && script.length > 0;
  submitRef.current = (t: string) => (useAi ? send(t) : script.length ? sendScript(t) : sendFree(t));
  const canVoice = sttSupported() && (useAi || script.length > 0) && !finishedScript;
  const lastAssistant = [...msgs].reverse().find((m) => m.role === "assistant");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`chip ${useAi ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : ""}`}>
          {useAi ? `🤖 Gia sư AI · ${ai.usedToday}${ai.limit ? `/${ai.limit}` : ""} lượt hôm nay` : "📘 Chế độ cơ bản: kịch bản mẫu + nhận xét theo quy tắc"}
        </span>
        <Toggle checked={autoSpeak} onChange={setAutoSpeak} label="Tự đọc câu tiếng Anh" />
      </div>

      {!useAi && !script.length && (
        <Notice tone="warn">
          Hội thoại tự do cần gia sư AI ({IS_ARTIFACT ? "chưa được cho phép dùng Claude ở trang này" : "chưa cấu hình API key"}). Bạn vẫn có thể luyện đóng vai có kịch bản ở màn hình <b>Luyện nói</b>, hoặc viết câu bên dưới để được nhận xét theo quy tắc. Xem hướng dẫn cấu hình trong <b>Cài đặt → Gia sư AI</b>.
        </Notice>
      )}

      <div className="max-h-[55vh] min-h-[200px] space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-3 dark:bg-slate-950/50" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[90%] rounded-2xl px-3 py-2 text-[15px] ${m.role === "user" ? "bg-brand-600 text-white" : "bg-white shadow-sm dark:bg-slate-800"}`}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.role === "assistant" && englishParts(m.content) && (
                <div className="mt-1">
                  <SpeakButton text={englishParts(m.content)} />
                </div>
              )}
              {m.fb && (
                <div className="text-slate-800 dark:text-slate-100">
                  <FeedbackView fb={m.fb} />
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <p className="muted">Gia sư đang trả lời…</p>}
        <div ref={endRef} />
      </div>

      {err && (
        <Notice tone="error">
          {err}{" "}
          <button className="underline" onClick={() => send(null)}>
            Thử lại
          </button>
        </Notice>
      )}

      {!useAi && lastAssistant?.hint && !finishedScript && (
        <div>
          <button className="btn-ghost btn-sm" onClick={() => setShowHint((v) => !v)}>
            💡 {showHint ? "Ẩn gợi ý" : "Gợi ý"}
          </button>
          {showHint && (
            <p className="mt-1 text-sm">
              {lastAssistant.hint} <span className="muted">– Câu mẫu: “{script[step]?.expect}”</span>
            </p>
          )}
        </div>
      )}

      {canVoice && (
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-2">
            <Toggle checked={voice} onChange={setVoiceMode} label="🎙️ Hội thoại bằng giọng nói (rảnh tay)" />
            {voice && !listening && !busy && <button className={IS_ARTIFACT ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={startListening}>{IS_ARTIFACT ? "🎤 Nói" : "🎤 Nói lại"}</button>}
            {listening && <span className="text-sm text-rose-600">● Đang nghe… {heard && <i className="text-slate-600 dark:text-slate-300">“{heard}”</i>}</span>}
          </div>
          {voice && (
            <p className="muted mt-1 text-xs">
              {IS_ARTIFACT
                ? "Mỗi lượt: bấm 🎤 Nói rồi nói câu trả lời; nói xong (ngừng khoảng 2 giây) câu trả lời được gửi tự động. Kết quả nhận dạng có thể sai – bạn luôn có thể gõ thay."
                : "Gia sư nói xong, phần mềm tự bật micro; bạn nói xong, câu trả lời được gửi tự động. Kết quả nhận dạng có thể sai – bạn luôn có thể gõ thay."}
            </p>
          )}
          {voiceNote && <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">{voiceNote}</p>}
          {askConsent && (
            <div className="mt-2">
              <Notice tone="warn">
                Nhận dạng giọng nói dùng dịch vụ của trình duyệt (Chrome/Edge gửi âm thanh tới máy chủ của hãng để chuyển thành chữ). Phần mềm không lưu âm thanh này.{" "}
                <button className="underline" onClick={() => { giveSttConsent(true); setAskConsent(false); setVoiceMode(true); }}>Đồng ý và bật</button>{" · "}
                <button className="underline" onClick={() => setAskConsent(false)}>Không</button>
              </Notice>
            </div>
          )}
        </div>
      )}

      {finishedScript ? (
        <button
          className="btn-secondary self-start"
          onClick={() => {
            setStep(0);
            setMsgs([{ role: "assistant", content: script[0].ai, hint: script[0].hintVi }]);
            say(script[0].ai);
          }}
        >
          🔁 Luyện lại từ đầu
        </button>
      ) : (
        <SentenceInput
          disabled={busy}
          onSubmit={(t) => (useAi ? send(t) : script.length ? sendScript(t) : sendFree(t))}
          placeholder={useAi ? "Trả lời bằng tiếng Anh (có thể hỏi bằng tiếng Việt nếu bí)…" : "Trả lời bằng tiếng Anh…"}
        />
      )}
      {useAi && config.roleplay && (
        <p className="text-xs text-slate-500">
          Mục tiêu: {config.roleplay.goalsVi.join(" · ")} — Gợi ý: {config.roleplay.hints.join(" / ")}
        </p>
      )}
    </div>
  );

  async function sendFree(text: string) {
    setBusy(true);
    const { feedback } = await correctSentence(text, { useAi: false });
    setBusy(false);
    if (feedback.errors.length) addErrors(feedback.errors.map((e) => ({ ...e, source: "speaking" })));
    setMsgs((m) => [...m, { role: "user", content: text, fb: feedback }]);
    onTurn?.();
  }
}
