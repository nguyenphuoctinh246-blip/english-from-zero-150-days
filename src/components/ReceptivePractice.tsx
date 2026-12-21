// Luyện TỪ NHẬN BIẾT: nhìn hoặc chỉ nghe từ → chọn nghĩa tiếng Việt. Kết quả đưa vào lịch ôn tập ngắt quãng.
import { useEffect, useMemo, useState } from "react";
import { phaseOf } from "@shared/curriculum/index";
import { nextDay } from "@shared/logic/adaptive";
import { seeded, shuffle } from "@shared/logic/quiz";
import { prioritizeDue } from "@shared/logic/srs";
import { RECEPTIVE_BY_ID, receptiveUnlocked, type ReceptiveItem } from "@shared/receptive/index";
import { useStore } from "../lib/store";
import { speak } from "../lib/speech";
import { Notice, ProgressBar } from "./ui";
import { SpeakButton } from "./speech";

interface Q { item: ReceptiveItem; listenOnly: boolean; options: string[]; answer: number }

export function ReceptivePractice({ size = 10, onFinish }: { size?: number; onFinish?: () => void }) {
  const { cards, progress, profile, gradeCard } = useStore();
  const [round, setRound] = useState(0);
  const phase = phaseOf(nextDay(Object.values(progress), profile.startDay));
  const questions = useMemo<Q[]>(() => {
    const rnd = seeded(Date.now() % 100003);
    const pool = receptiveUnlocked(phase);
    const due = prioritizeDue(Object.values(cards).filter((c) => RECEPTIVE_BY_ID[c.itemId] && RECEPTIVE_BY_ID[c.itemId].phase <= phase)).map((c) => RECEPTIVE_BY_ID[c.itemId]);
    const fresh = pool.filter((v) => !cards[v.id]);
    const picked = [...due, ...fresh].slice(0, size);
    return picked.map((item, i) => {
      const sameTopic = pool.filter((v) => v.topic === item.topic && v.vi !== item.vi);
      const others = shuffle(sameTopic.length >= 3 ? sameTopic : pool.filter((v) => v.vi !== item.vi), rnd).slice(0, 3).map((v) => v.vi);
      const options = shuffle([item.vi, ...others], rnd);
      return { item, listenOnly: i % 2 === 1, options, answer: options.indexOf(item.vi) };
    });
    // chỉ tạo đề mới khi bắt đầu lượt mới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, phase]);
  const [i, setI] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const q = questions[i];
  useEffect(() => {
    if (q?.listenOnly) speak(q.item.en, { accent: profile.accent, rate: profile.speechRate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, round]);

  if (!questions.length) return <Notice tone="success">Bạn đã luyện hết từ nhận biết của các giai đoạn đã mở và chưa có từ nào đến hạn ôn. Quay lại vào ngày mai nhé!</Notice>;
  if (i >= questions.length)
    return (
      <div className="space-y-3">
        <Notice tone={correct / questions.length >= 0.7 ? "success" : "warn"}>
          Đúng {correct}/{questions.length}. Từ trả lời sai sẽ quay lại sớm; từ trả lời đúng 2 lần liên tiếp được tính là "nhận biết được".
        </Notice>
        <button className="btn-primary" onClick={() => { setRound((r) => r + 1); setI(0); setChosen(null); setCorrect(0); onFinish?.(); }}>Lượt mới</button>
      </div>
    );
  const pick = (k: number) => {
    if (chosen !== null) return;
    setChosen(k);
    const ok = k === q.answer;
    if (ok) setCorrect((c) => c + 1);
    gradeCard(q.item.id, ok ? 4 : 1);
  };
  return (
    <div>
      <div className="mb-3 flex items-center gap-3 text-sm text-slate-500">
        <span>Câu {i + 1}/{questions.length}</span>
        <ProgressBar value={(i / questions.length) * 100} />
        <span className="chip whitespace-nowrap">{q.item.topic}</span>
      </div>
      <div className="rounded-2xl border border-slate-200 p-4 text-center dark:border-slate-700">
        {q.listenOnly && chosen === null ? (
          <p className="muted">🎧 Nghe từ và chọn nghĩa đúng</p>
        ) : (
          <p className="text-2xl font-semibold">{q.item.en} <span className="ipa text-base font-normal">/{q.item.ipa}/</span></p>
        )}
        <div className="mt-2 flex justify-center gap-2">
          <SpeakButton text={q.item.en} label="Nghe" />
          <button className="btn-ghost btn-sm" onClick={() => speak(q.item.en, { accent: profile.accent, rate: 0.6 })}>🐢</button>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {q.options.map((o, k) => {
          const right = chosen !== null && k === q.answer;
          const wrong = chosen === k && k !== q.answer;
          return (
            <button key={k} disabled={chosen !== null} onClick={() => pick(k)}
              className={`rounded-lg border px-3 py-2 text-left transition ${right ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : wrong ? "border-rose-500 bg-rose-50 dark:bg-rose-950/40" : "border-slate-200 hover:border-brand-400 dark:border-slate-700"}`}>
              {o}
            </button>
          );
        })}
      </div>
      {chosen !== null && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
          <p><b>{q.item.en}</b> = {q.item.vi}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2"><i>{q.item.ex}</i> <SpeakButton text={q.item.ex} /></p>
          <p className="muted">{q.item.exVi}</p>
          <button className="btn-primary mt-3" onClick={() => { setI(i + 1); setChosen(null); }}>Tiếp →</button>
        </div>
      )}
    </div>
  );
}
