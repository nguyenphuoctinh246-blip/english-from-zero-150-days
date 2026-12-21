// Ngân hàng ngữ pháp theo thứ tự học, giải thích tiếng Việt, mẫu câu, lỗi hay gặp.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GRAMMAR_BANK, PHASES, phaseOf } from "@shared/curriculum/index";
import { useStudyTimer } from "../lib/store";
import { Card, Notice, PageHeader, Select } from "../components/ui";
import { SpeakButton } from "../components/speech";
import { SpeakingTask } from "../components/learning";

export default function Grammar() {
  useStudyTimer("grammar", null, "grammar");
  const [phase, setPhase] = useState(1);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return GRAMMAR_BANK.filter((g) => (n ? (g.title + g.titleVi + g.explainVi).toLowerCase().includes(n) : phaseOf(g.day) === phase));
  }, [phase, q]);
  return (
    <div>
      <PageHeader title="Ngữ pháp" subtitle="Giải thích bằng tiếng Việt, dễ hiểu – học qua mẫu câu dùng được ngay." />
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Giai đoạn" value={phase} onChange={setPhase} options={PHASES.map((p) => ({ value: p.id, label: `GĐ ${p.id}: ${p.titleVi}` }))} />
          <label>
            <span className="label">Tìm (mọi giai đoạn)</span>
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ví dụ: past, will, so sánh..." />
          </label>
        </div>
      </Card>
      <div className="space-y-2">
        {list.map((g) => (
          <Card key={g.id}>
            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === g.id ? null : g.id)} aria-expanded={open === g.id}>
              <span>
                <span className="font-semibold">{g.title}</span> <span className="muted">– {g.titleVi}</span>
              </span>
              <span className="chip">Ngày {g.day}</span>
            </button>
            {open === g.id && (
              <div className="mt-3 space-y-3">
                <p className="leading-relaxed">{g.explainVi}</p>
                <ul className="space-y-1.5">
                  {g.patterns.map((p) => (
                    <li key={p.en} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                      <span className="font-medium">{p.en}</span> <span className="text-sm text-slate-500">– {p.vi}</span> <SpeakButton text={p.en} />
                    </li>
                  ))}
                </ul>
                {g.mistake && (
                  <Notice tone="warn">
                    <s>{g.mistake.wrong}</s> → <b>{g.mistake.right}</b>. {g.mistake.whyVi}
                  </Notice>
                )}
                <SpeakingTask promptVi={`Đặt một câu của riêng bạn theo mẫu “${g.patterns[0].en}”`} sample={g.patterns[0].en} context={`Ngữ pháp: ${g.title}`} />
                <Link className="btn-ghost btn-sm" to={`/lesson/${g.day}`}>Mở bài học ngày {g.day} →</Link>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
