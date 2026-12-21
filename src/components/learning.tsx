// Thành phần học tập dùng chung: nhận xét, trắc nghiệm, phản xạ, hội thoại, thẻ từ.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Dialogue, MCQ, ReflexItem, TutorFeedback, VocabItem } from "@shared/types";
import { POS_VI } from "@shared/types";
import { bestMatch } from "@shared/logic/scoring";
import { useStore } from "../lib/store";
import { correctSentence } from "../lib/correct";
import { speakSequence, speak, stopSpeaking } from "../lib/speech";
import { MicButton, Recorder, SlowButton, SpeakButton } from "./speech";
import { Notice } from "./ui";

export function FeedbackView({ fb, warning }: { fb: TutorFeedback; warning?: string }) {
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
      {warning && <p className="text-xs text-amber-600">{warning}</p>}
      <p className="font-medium text-emerald-700 dark:text-emerald-400">✓ {fb.praiseVi}</p>
      {fb.errors.length > 0 && (
        <ul className="space-y-1">
          {fb.errors.map((e, i) => (
            <li key={i}>
              <span className="text-rose-600 line-through dark:text-rose-400">{e.wrong}</span> → <span className="font-semibold text-emerald-700 dark:text-emerald-400">{e.right}</span>
            </li>
          ))}
        </ul>
      )}
      {fb.corrected && (
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Câu đúng:</span> <span className="text-base">{fb.corrected}</span> <SpeakButton text={fb.corrected} />
        </p>
      )}
      {fb.natural && fb.natural !== fb.corrected && (
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Tự nhiên hơn:</span> <span>{fb.natural}</span> <SpeakButton text={fb.natural} />
        </p>
      )}
      {fb.explanationVi && <p>💡 {fb.explanationVi}</p>}
      <p className="font-medium text-brand-700 dark:text-brand-300">🔁 {fb.followUp}</p>
      <p className="text-[11px] text-slate-400">{fb.source === "ai" ? "Nhận xét bởi gia sư AI" : "Nhận xét theo quy tắc (chế độ cơ bản)"}</p>
    </div>
  );
}

/** Ô nhập câu (gõ hoặc nói) + nút kiểm tra */
export function SentenceInput({ onSubmit, placeholder, disabled }: { onSubmit: (t: string) => void; placeholder?: string; disabled?: boolean }) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) {
          onSubmit(text.trim());
          setText("");
        }
      }}
    >
      <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? "Gõ hoặc bấm 🎙️ để nói bằng tiếng Anh..."} disabled={disabled} aria-label="Câu trả lời" />
      <div className="flex gap-2">
        <MicButton onInterim={setText} onText={(t) => setText(t)} />
        <button className="btn-primary" type="submit" disabled={disabled || !text.trim()}>
          Kiểm tra
        </button>
      </div>
    </form>
  );
}

/** Bài tập nói: đề tiếng Việt → người học nói/gõ → nhận xét (AI hoặc quy tắc) */
export function SpeakingTask({ promptVi, sample, context, onResult }: { promptVi: string; sample: string; context: string; onResult?: (ok: boolean) => void }) {
  const { addErrors } = useStore();
  const [fb, setFb] = useState<{ feedback: TutorFeedback; warning?: string; answer: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSample, setShowSample] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <p className="font-medium">🗣️ {promptVi}</p>
      <div className="mt-2">
        <SentenceInput
          disabled={busy}
          onSubmit={async (t) => {
            setBusy(true);
            const r = await correctSentence(t, { expected: [sample], context: `${context}. Đề bài: ${promptVi}` });
            setBusy(false);
            setFb({ ...r, answer: t });
            addErrors(r.feedback.errors.map((e) => ({ ...e, source: "speaking" })));
            onResult?.(r.feedback.errors.length === 0);
          }}
        />
      </div>
      {busy && <p className="muted mt-2">Đang nhận xét…</p>}
      {fb && <FeedbackView fb={fb.feedback} warning={fb.warning} />}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn-ghost btn-sm" onClick={() => setShowSample((v) => !v)}>
          {showSample ? "Ẩn câu mẫu" : "Xem câu mẫu"}
        </button>
        {showSample && (
          <>
            <span className="text-sm italic">{sample}</span>
            <SpeakButton text={sample} />
          </>
        )}
      </div>
    </div>
  );
}

/** Trắc nghiệm có giải thích đáp án */
export function Quiz({ items, onDone, audioFor }: { items: MCQ[]; onDone?: (score: number, correct: number, answers: (number | null)[]) => void; audioFor?: (q: MCQ) => string | undefined }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => items.map(() => null));
  const done = answers.every((a) => a !== null);
  const correct = answers.filter((a, i) => a === items[i].answer).length;
  const reported = useRef(false);
  useEffect(() => {
    if (done && !reported.current && items.length) {
      reported.current = true;
      onDone?.(Math.round((correct / items.length) * 100), correct, answers);
    }
  }, [done, correct, items.length, onDone, answers]);
  return (
    <div className="space-y-4">
      {items.map((q, i) => {
        const a = answers[i];
        const audio = audioFor?.(q);
        return (
          <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              {i + 1}. {q.q} {audio && <SpeakButton text={audio} label="Nghe" />}
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, k) => {
                const chosen = a === k;
                const right = a !== null && k === q.answer;
                return (
                  <button
                    key={k}
                    disabled={a !== null}
                    onClick={() => setAnswers((x) => x.map((v, j) => (j === i ? k : v)))}
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                      right ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : chosen ? "border-rose-500 bg-rose-50 dark:bg-rose-950/40" : "border-slate-200 hover:border-brand-400 dark:border-slate-700"
                    }`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
            {a !== null && (
              <p className={`mt-2 text-sm ${a === q.answer ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}>
                {a === q.answer ? "✓ Chính xác. " : `✗ Đáp án đúng: ${q.options[q.answer]}. `}
                <span className="text-slate-600 dark:text-slate-300">{q.explainVi}</span>
              </p>
            )}
          </div>
        );
      })}
      {done && items.length > 0 && (
        <Notice tone={correct / items.length >= 0.7 ? "success" : "warn"}>
          Kết quả: {correct}/{items.length} câu đúng ({Math.round((correct / items.length) * 100)}%).
        </Notice>
      )}
    </div>
  );
}

/** Luyện phản xạ: thấy câu tiếng Việt → nói tiếng Anh thật nhanh */
export function ReflexDrill({ items, onDone, context = "Luyện phản xạ" }: { items: ReflexItem[]; onDone?: (score: number) => void; context?: string }) {
  const { addErrors } = useStore();
  const [i, setI] = useState(0);
  const [results, setResults] = useState<number[]>([]);
  const [state, setState] = useState<{ answer: string; ok: boolean; secs: number; fb?: TutorFeedback } | null>(null);
  const [start, setStart] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const reported = useRef(false);
  const finished = i >= items.length;
  useEffect(() => {
    if (finished && !reported.current && items.length) {
      reported.current = true;
      onDone?.(Math.round((results.reduce((a, b) => a + b, 0) / items.length) * 100));
    }
  }, [finished, results, items.length, onDone]);

  if (!items.length) return null;
  if (finished)
    return (
      <Notice tone="success">
        Hoàn thành {items.length} câu phản xạ – đúng {results.filter((r) => r >= 1).length} câu. Mẹo: lặp lại bài này đến khi bạn trả lời mỗi câu trong 3 giây.
      </Notice>
    );
  const item = items[i];
  const secs = Math.round(((state ? 0 : now) - start) / 1000);
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          Câu {i + 1}/{items.length}
        </span>
        {!state && <span className={secs > 5 ? "text-rose-500" : ""}>⏱ {Math.max(0, secs)} giây</span>}
      </div>
      <p className="mt-2 text-xl font-semibold">{item.vi}</p>
      <p className="muted">Nói bằng tiếng Anh – đừng dịch từng từ, hãy dùng mẫu câu đã học.</p>
      {!state ? (
        <div className="mt-3">
          <SentenceInput
            onSubmit={async (t) => {
              const used = (Date.now() - start) / 1000;
              const m = bestMatch(t, [item.en, ...item.alt]);
              const ok = m.score >= 0.85;
              let fb: TutorFeedback | undefined;
              if (!ok) {
                fb = (await correctSentence(t, { expected: [item.en, ...item.alt], context: `${context}: dịch "${item.vi}"`, useAi: false })).feedback;
                addErrors(fb.errors.map((e) => ({ ...e, source: "reflex" })));
              }
              setState({ answer: t, ok, secs: used, fb });
            }}
          />
          <button className="btn-ghost btn-sm mt-2" onClick={() => setState({ answer: "", ok: false, secs: 0 })}>
            Tôi chưa biết – xem đáp án
          </button>
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          {state.answer && (
            <p className={state.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}>
              {state.ok ? `✓ Tốt lắm! (${state.secs.toFixed(1)} giây)` : "✗ Chưa đúng hoàn toàn."} Bạn nói: “{state.answer}”
            </p>
          )}
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Đáp án:</span> <span className="text-base">{item.en}</span> <SpeakButton text={item.en} />
          </p>
          {item.alt.length > 0 && <p className="muted">Cũng đúng: {item.alt.join(" / ")}</p>}
          {state.fb && state.fb.errors.length > 0 && <p>💡 {state.fb.explanationVi}</p>}
          <p className="font-medium text-brand-700 dark:text-brand-300">🔁 Hãy nói to đáp án 2 lần trước khi sang câu tiếp.</p>
          <button
            className="btn-primary"
            onClick={() => {
              setResults((r) => [...r, state.ok ? 1 : state.answer ? 0.3 : 0]);
              setState(null);
              setI(i + 1);
              setStart(Date.now());
            }}
          >
            Câu tiếp →
          </button>
        </div>
      )}
    </div>
  );
}

/** Hội thoại: nghe cả bài, ẩn/hiện phụ đề, bản dịch, tốc độ, nhại theo (shadowing) */
export function DialogueView({ d, hideSubtitlesFirst = true }: { d: Dialogue; hideSubtitlesFirst?: boolean }) {
  const { profile } = useStore();
  const [subs, setSubs] = useState(!hideSubtitlesFirst);
  const [vi, setVi] = useState(false);
  const [rate, setRate] = useState(profile.speechRate);
  const [current, setCurrent] = useState(-1);
  const [listened, setListened] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);
  const speakers = useMemo(() => [...new Set(d.lines.map((l) => l.s))], [d]);

  const playAll = (shadow = false) => {
    stopRef.current();
    if (!shadow) {
      stopRef.current = speakSequence(
        d.lines.map((l) => l.en),
        { accent: profile.accent, rate, onLine: setCurrent, onDone: () => setListened(true) },
      );
      return;
    }
    // shadowing: phát từng câu rồi dừng để người học nhắc lại
    let stopped = false;
    let k = 0;
    const next = () => {
      if (stopped || k >= d.lines.length) {
        setCurrent(-1);
        setListened(true);
        return;
      }
      const line = d.lines[k];
      setCurrent(k);
      speak(line.en, {
        accent: profile.accent,
        rate,
        onEnd: () => {
          const pause = 1200 + line.en.split(" ").length * 450;
          k++;
          setTimeout(next, pause);
        },
      });
    };
    next();
    stopRef.current = () => {
      stopped = true;
      stopSpeaking();
      setCurrent(-1);
    };
  };

  return (
    <div>
      <p className="muted mb-2">📍 {d.contextVi}</p>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button className="btn-primary btn-sm" onClick={() => playAll(false)}>
          ▶ Nghe cả hội thoại
        </button>
        <button className="btn-secondary btn-sm" onClick={() => playAll(true)} title="Phát từng câu, dừng để bạn nói theo">
          🔁 Nhại theo (shadowing)
        </button>
        <button className="btn-ghost btn-sm" onClick={() => stopRef.current()}>
          ⏹
        </button>
        <label className="ml-auto flex items-center gap-1 text-sm">
          Tốc độ
          <select className="rounded-lg border border-slate-300 bg-transparent px-1 py-1 text-sm dark:border-slate-700" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            {[0.6, 0.75, 0.9, 1, 1.15].map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <button className="chip" onClick={() => setSubs((v) => !v)}>
          {subs ? "🙈 Ẩn phụ đề tiếng Anh" : "👁 Hiện phụ đề tiếng Anh"}
        </button>
        <button className="chip" onClick={() => setVi((v) => !v)}>
          {vi ? "Ẩn bản dịch" : "Hiện bản dịch tiếng Việt"}
        </button>
      </div>
      {!subs && !listened && <Notice>Hãy nghe ít nhất một lần KHÔNG nhìn phụ đề, sau đó mới bật phụ đề và bản dịch.</Notice>}
      <ol className="mt-2 space-y-2">
        {d.lines.map((l, i) => (
          <li key={i} className={`rounded-lg p-2 transition ${current === i ? "bg-brand-50 ring-1 ring-brand-300 dark:bg-brand-950/40" : ""}`}>
            <div className="flex items-start gap-2">
              <span className={`mt-0.5 shrink-0 rounded px-1.5 text-xs font-semibold ${speakers.indexOf(l.s) % 2 ? "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200" : "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200"}`}>{l.s}</span>
              <div className="flex-1">
                {subs ? <p>{l.en}</p> : <p className="select-none text-slate-400">{l.en.replace(/[A-Za-z]/g, "•")}</p>}
                {vi && <p className="text-sm text-slate-500 dark:text-slate-400">{l.vi}</p>}
              </div>
              <SpeakButton text={l.en} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function VocabCardView({ v, compact = false }: { v: VocabItem; compact?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex items-start gap-3">
        {v.img && <span className="text-3xl" aria-hidden>{v.img}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold">{v.en}</span>
            <span className="ipa">/{v.ipa}/</span>
            <span className="chip">{POS_VI[v.pos] ?? v.pos}</span>
          </div>
          <p className="font-medium text-slate-700 dark:text-slate-200">{v.vi}</p>
          {!compact && (
            <>
              <p className="mt-1 text-sm">
                <span className="italic">{v.ex}</span> <span className="text-slate-500">– {v.exVi}</span>
              </p>
              {v.col && <p className="mt-1 text-xs text-slate-500">Cụm đi kèm: {v.col}</p>}
            </>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <SpeakButton text={v.en} />
          <SlowButton text={v.en} />
          {!compact && <SpeakButton text={v.ex} label="Ví dụ" />}
        </div>
      </div>
    </div>
  );
}

/** Luyện phát âm một từ/câu theo quy trình: nghe → khẩu hình → nói → ghi âm → nghe lại */
export function PronouncePractice({ text, tipVi, context }: { text: string; tipVi?: string; context: string }) {
  const [heard, setHeard] = useState<string | null>(null);
  const match = heard ? bestMatch(heard, [text]).score : null;
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-lg font-semibold">{text}</span>
        <SpeakButton text={text} />
        <SlowButton text={text} />
      </div>
      {tipVi && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">👄 {tipVi}</p>}
      <div className="mt-2 flex flex-wrap items-start gap-3">
        <Recorder text={text} context={context} />
        <MicButton onText={setHeard} />
      </div>
      {heard !== null && (
        <p className="mt-2 text-sm">
          Máy hiểu là: “<b>{heard}</b>”{" "}
          {match !== null && (match >= 0.99 ? <span className="text-emerald-600">– máy nhận ra đúng các từ.</span> : <span className="text-amber-600">– máy nhận khác câu mẫu; hãy nghe lại mẫu và chú ý âm cuối, trọng âm.</span>)}
          <span className="block text-xs text-slate-400">(Chỉ là mức độ máy hiểu – tham khảo, không phải điểm phát âm từng âm.)</span>
        </p>
      )}
    </div>
  );
}
