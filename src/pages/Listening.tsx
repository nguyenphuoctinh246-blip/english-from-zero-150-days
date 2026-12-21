// Luyện nghe từ dễ đến khó: từ → câu → hội thoại → đoạn văn → nghe và phản hồi → tình huống thực tế.
import { useMemo, useState } from "react";
import { TRACKS } from "@shared/occupational";
import { seeded, shuffle } from "@shared/logic/quiz";
import { normalize } from "@shared/logic/scoring";
import type { Dialogue } from "@shared/types";
import { useStore, useStudyTimer } from "../lib/store";
import { learnedLessons } from "../lib/pool";
import { speak } from "../lib/speech";
import { Card, Notice, PageHeader, Select, Tabs } from "../components/ui";
import { DialogueView, Quiz, SpeakingTask, VocabCardView } from "../components/learning";

type Tab = "words" | "sentences" | "dialogues" | "paragraph" | "respond" | "situations";

export default function Listening() {
  useStudyTimer("listening", null, "listening");
  const { progress, profile } = useStore();
  const lessons = useMemo(() => learnedLessons(progress, profile.startDay), [progress, profile.startDay]);
  const [tab, setTab] = useState<Tab>("words");
  const [round, setRound] = useState(0);
  return (
    <div>
      <PageHeader title="Luyện nghe" subtitle={`Nội dung lấy từ ${lessons.length} bài bạn đã học tới. Hãy nghe KHÔNG nhìn phụ đề trước.`} />
      <Tabs<Tab>
        value={tab}
        onChange={(t) => { setTab(t); setRound((r) => r + 1); }}
        items={[
          { id: "words", label: "1. Từ & cụm từ" },
          { id: "sentences", label: "2. Câu ngắn" },
          { id: "dialogues", label: "3. Hội thoại" },
          { id: "paragraph", label: "4. Đoạn văn" },
          { id: "respond", label: "5. Nghe & phản hồi" },
          { id: "situations", label: "6. Tình huống thực tế" },
        ]}
      />
      {tab === "words" && <WordDictation key={round} lessons={lessons} onNew={() => setRound((r) => r + 1)} />}
      {tab === "sentences" && <SentenceMeaning key={round} lessons={lessons} onNew={() => setRound((r) => r + 1)} />}
      {tab === "dialogues" && <Dialogues lessons={lessons} />}
      {tab === "paragraph" && <Cloze key={round} lessons={lessons} onNew={() => setRound((r) => r + 1)} />}
      {tab === "respond" && <Respond key={round} lessons={lessons} onNew={() => setRound((r) => r + 1)} />}
      {tab === "situations" && <Situations />}
    </div>
  );
}

type L = ReturnType<typeof learnedLessons>;
const rnd = () => seeded(Date.now() % 100000);

function WordDictation({ lessons, onNew }: { lessons: L; onNew: () => void }) {
  const { profile, gradeCard } = useStore();
  const items = useMemo(() => shuffle(lessons.flatMap((l) => l.vocab), rnd()).slice(0, 8), [lessons]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const ok = (id: string, en: string) => normalize(answers[id] ?? "") === normalize(en);
  return (
    <Card title="Nghe và viết lại">
      <div className="space-y-2">
        {items.map((v, i) => (
          <div key={v.id} className="flex flex-wrap items-center gap-2">
            <span className="w-6 text-slate-400">{i + 1}.</span>
            <button className="btn-secondary btn-sm" onClick={() => speak(v.en, { accent: profile.accent, rate: profile.speechRate })}>🔈</button>
            <button className="btn-ghost btn-sm" onClick={() => speak(v.en, { accent: profile.accent, rate: 0.6 })}>🐢</button>
            <input className="input max-w-xs flex-1" value={answers[v.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [v.id]: e.target.value })} disabled={checked} aria-label={`Câu ${i + 1}`} />
            {checked && (ok(v.id, v.en) ? <span className="text-emerald-600">✓</span> : <span className="text-rose-600">✗ {v.en} – {v.vi}</span>)}
          </div>
        ))}
      </div>
      {!checked ? (
        <button className="btn-primary mt-4" onClick={() => { setChecked(true); items.forEach((v) => gradeCard(v.id, ok(v.id, v.en) ? 4 : 2)); }}>Kiểm tra</button>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Notice tone="info">Đúng {items.filter((v) => ok(v.id, v.en)).length}/{items.length}. Từ sai đã được đưa vào lịch ôn tập.</Notice>
          <button className="btn-primary" onClick={onNew}>Bài mới</button>
        </div>
      )}
      {checked && <details className="mt-3"><summary className="cursor-pointer text-sm">Xem lại thẻ từ</summary><div className="mt-2 space-y-2">{items.map((v) => <VocabCardView key={v.id} v={v} compact />)}</div></details>}
    </Card>
  );
}

function SentenceMeaning({ lessons, onNew }: { lessons: L; onNew: () => void }) {
  const items = useMemo(() => {
    const r = rnd();
    const pool = lessons.flatMap((l) => l.vocab);
    return shuffle(pool, r).slice(0, 6).map((v) => {
      const opts = shuffle([v.exVi, ...shuffle(pool.filter((x) => x.exVi !== v.exVi), r).slice(0, 3).map((x) => x.exVi)], r);
      return { q: "🎧 Nghe câu và chọn nghĩa đúng", options: opts, answer: opts.indexOf(v.exVi), explainVi: `Câu: “${v.ex}”`, audio: v.ex };
    });
  }, [lessons]);
  return (
    <Card title="Nghe câu ngắn – chọn nghĩa">
      <Quiz items={items} audioFor={(q) => (q as (typeof items)[number]).audio} />
      <button className="btn-secondary mt-4" onClick={onNew}>Bài mới</button>
    </Card>
  );
}

function Dialogues({ lessons }: { lessons: L }) {
  const [day, setDay] = useState(lessons[lessons.length - 1].day);
  const plan = lessons.find((l) => l.day === day) ?? lessons[0];
  return (
    <Card>
      <Select label="Chọn hội thoại" value={day} onChange={setDay} options={lessons.filter((l) => l.dialogue).map((l) => ({ value: l.day, label: `Ngày ${l.day}: ${l.dialogue!.title}` }))} />
      <div className="mt-4" key={day}>
        <DialogueView d={plan.dialogue!} />
        <h3 className="mb-2 mt-4 font-semibold">Câu hỏi kiểm tra</h3>
        <Quiz items={plan.listening} />
      </div>
    </Card>
  );
}

function Cloze({ lessons, onNew }: { lessons: L; onNew: () => void }) {
  const { profile } = useStore();
  const text = useMemo(() => {
    const long = lessons.flatMap((l) => l.speaking.map((s) => s.sample)).filter((s) => s.split(" ").length >= 14);
    const r = rnd();
    return (long.length ? shuffle(long, r)[0] : lessons[0].dialogue!.lines.map((l) => l.en).join(" "));
  }, [lessons]);
  const words = text.split(" ");
  const blanks = useMemo(() => {
    const idx = words.map((w, i) => ({ w: w.replace(/[^A-Za-z']/g, ""), i })).filter((x) => x.w.length >= 4);
    return shuffle(idx, rnd()).slice(0, Math.min(4, idx.length)).map((x) => x.i).sort((a, b) => a - b);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ans, setAns] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  return (
    <Card title="Nghe đoạn văn – điền từ còn thiếu">
      <div className="flex gap-2">
        <button className="btn-primary btn-sm" onClick={() => speak(text, { accent: profile.accent, rate: profile.speechRate })}>▶ Nghe đoạn văn</button>
        <button className="btn-secondary btn-sm" onClick={() => speak(text, { accent: profile.accent, rate: 0.7 })}>🐢 Nghe chậm</button>
      </div>
      <p className="mt-4 leading-9">
        {words.map((w, i) =>
          blanks.includes(i) ? (
            <span key={i} className="mx-1 inline-block">
              <input className={`w-28 rounded-lg border px-2 py-0.5 text-sm dark:bg-slate-800 ${checked ? (normalize(ans[i] ?? "") === normalize(w) ? "border-emerald-500" : "border-rose-500") : "border-slate-300 dark:border-slate-700"}`} value={ans[i] ?? ""} onChange={(e) => setAns({ ...ans, [i]: e.target.value })} disabled={checked} aria-label={`Ô trống ${blanks.indexOf(i) + 1}`} />
              {checked && normalize(ans[i] ?? "") !== normalize(w) && <span className="ml-1 text-xs text-emerald-600">{w.replace(/[^A-Za-z']/g, "")}</span>}
            </span>
          ) : (
            <span key={i}>{w} </span>
          ),
        )}
      </p>
      {!checked ? <button className="btn-primary mt-3" onClick={() => setChecked(true)}>Kiểm tra</button> : <button className="btn-primary mt-3" onClick={onNew}>Đoạn khác</button>}
    </Card>
  );
}

function Respond({ lessons, onNew }: { lessons: L; onNew: () => void }) {
  const { profile } = useStore();
  const q = useMemo(() => {
    const qs = lessons.flatMap((l) => (l.dialogue?.lines ?? []).map((line, i, arr) => ({ q: line.en, next: arr[i + 1]?.en ?? "", day: l.day }))).filter((x) => x.q.trim().endsWith("?") && x.next);
    return shuffle(qs, rnd())[0];
  }, [lessons]);
  const [revealed, setRevealed] = useState(false);
  if (!q) return <Card><p>Chưa có câu hỏi phù hợp.</p></Card>;
  return (
    <Card title="Nghe câu hỏi và trả lời bằng lời của bạn">
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => speak(q.q, { accent: profile.accent, rate: profile.speechRate })}>🔈 Nghe câu hỏi</button>
        <button className="btn-ghost btn-sm" onClick={() => setRevealed((v) => !v)}>{revealed ? "Ẩn" : "Xem"} câu hỏi</button>
      </div>
      {revealed && <p className="mt-2 text-lg">{q.q}</p>}
      <div className="mt-4">
        <SpeakingTask promptVi="Trả lời câu hỏi bạn vừa nghe (nói hoặc gõ)." sample={q.next} context={`Câu hỏi: "${q.q}"`} />
      </div>
      <button className="btn-secondary mt-3" onClick={onNew}>Câu hỏi khác</button>
    </Card>
  );
}

function Situations() {
  const all = useMemo(() => TRACKS.flatMap((t) => t.scenarios.map((s) => ({ id: s.id, label: `${t.titleVi}: ${s.titleVi}`, d: s.dialogue as Dialogue }))), []);
  const [id, setId] = useState(all[0].id);
  const cur = all.find((x) => x.id === id)!;
  return (
    <Card>
      <Select label="Tình huống thực tế (công việc)" value={id} onChange={setId} options={all.map((x) => ({ value: x.id, label: x.label }))} />
      <div className="mt-4" key={id}>
        <DialogueView d={cur.d} />
      </div>
    </Card>
  );
}
