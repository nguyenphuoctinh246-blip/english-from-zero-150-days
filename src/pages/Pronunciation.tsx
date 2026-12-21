// Luyện phát âm cho người Việt: bảng IPA, cặp âm dễ nhầm, quy tắc -s/-es, -ed, trọng âm, nối âm, ngữ điệu.
import { useMemo, useState } from "react";
import { IPA_SOUNDS, MINIMAL_PAIRS, PRONUNCIATION_LIMITS_VI, RULES, type IpaSound } from "@shared/pronunciation";
import { useStore, useStudyTimer } from "../lib/store";
import { hasAccentVoice, speak } from "../lib/speech";
import { Card, Notice, PageHeader, Tabs } from "../components/ui";
import { PronouncePractice } from "../components/learning";
import { SpeakButton } from "../components/speech";

type Tab = "ipa" | "pairs" | "rules" | "limits";
const TYPE_VI: Record<IpaSound["type"], string> = { "short-vowel": "Nguyên âm ngắn", "long-vowel": "Nguyên âm dài", diphthong: "Nguyên âm đôi", consonant: "Phụ âm" };

export default function Pronunciation() {
  useStudyTimer("pronunciation", null, "pronunciation");
  const { profile, updateProfile } = useStore();
  const [tab, setTab] = useState<Tab>("ipa");
  return (
    <div>
      <PageHeader
        title="Luyện phát âm"
        subtitle="Nghe mẫu → xem khẩu hình → nói theo → ghi âm → nghe lại → luyện lại."
        actions={
          <div className="flex items-center gap-2 text-sm">
            <button className={profile.accent === "en-US" ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => updateProfile({ accent: "en-US" })}>🇺🇸 Mỹ</button>
            <button className={profile.accent === "en-GB" ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => updateProfile({ accent: "en-GB" })}>🇬🇧 Anh</button>
            <label className="flex items-center gap-1">
              Tốc độ
              <input type="range" min={0.5} max={1.3} step={0.1} value={profile.speechRate} onChange={(e) => updateProfile({ speechRate: Number(e.target.value) })} aria-label="Tốc độ đọc" />
              {profile.speechRate.toFixed(1)}×
            </label>
          </div>
        }
      />
      {!hasAccentVoice(profile.accent) && <div className="mb-3"><Notice tone="warn">Thiết bị chưa có giọng đọc {profile.accent === "en-GB" ? "Anh – Anh" : "Anh – Mỹ"}; trình duyệt sẽ dùng giọng tiếng Anh gần nhất.</Notice></div>}
      <Tabs<Tab> value={tab} onChange={setTab} items={[{ id: "ipa", label: "Bảng IPA" }, { id: "pairs", label: "Cặp âm dễ nhầm" }, { id: "rules", label: "Quy tắc & ngữ điệu" }, { id: "limits", label: "Giới hạn công nghệ" }]} />
      {tab === "ipa" && <IpaChart />}
      {tab === "pairs" && <Pairs />}
      {tab === "rules" && <Rules />}
      {tab === "limits" && (
        <Card title="Phần mềm đánh giá phát âm như thế nào?">
          <ul className="list-disc space-y-2 pl-5">
            {PRONUNCIATION_LIMITS_VI.map((l) => <li key={l}>{l}</li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}

function IpaChart() {
  const [sel, setSel] = useState<IpaSound | null>(IPA_SOUNDS.find((s) => s.symbol === "θ") ?? null);
  const groups = (Object.keys(TYPE_VI) as IpaSound["type"][]).map((t) => ({ t, items: IPA_SOUNDS.filter((s) => s.type === t) }));
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-4">
        {groups.map((g) => (
          <Card key={g.t} title={TYPE_VI[g.t]}>
            <div className="flex flex-wrap gap-2">
              {g.items.map((s) => (
                <button key={s.symbol} onClick={() => setSel(s)} className={`min-w-[3.2rem] rounded-xl border px-2 py-2 font-mono text-lg ${sel?.symbol === s.symbol ? "border-brand-500 bg-brand-50 dark:bg-brand-950/50" : "border-slate-200 dark:border-slate-700"} ${s.hard ? "font-bold text-rose-700 dark:text-rose-300" : ""}`} title={s.hard ? "Âm khó với người Việt" : ""}>
                  /{s.symbol}/
                </button>
              ))}
            </div>
          </Card>
        ))}
        <p className="muted">Ký hiệu màu đỏ: âm người Việt thường gặp khó khăn.</p>
      </div>
      {sel && (
        <Card title={`Âm /${sel.symbol}/ · ${TYPE_VI[sel.type]}`} className="lg:sticky lg:top-4 lg:self-start">
          <p>👄 <b>Khẩu hình:</b> {sel.mouthVi}</p>
          <p className="mt-2">⚠️ <b>Lỗi thường gặp:</b> {sel.vnNoteVi}</p>
          <div className="mt-3 space-y-2">
            {sel.examples.map((w) => <PronouncePractice key={w} text={w} context={`IPA /${sel.symbol}/`} />)}
          </div>
        </Card>
      )}
    </div>
  );
}

function Pairs() {
  const { profile } = useStore();
  const [setId, setSetId] = useState(MINIMAL_PAIRS[0].id);
  const set = MINIMAL_PAIRS.find((s) => s.id === setId)!;
  const [quiz, setQuiz] = useState<{ target: string; pair: [string, string] } | null>(null);
  const [score, setScore] = useState({ ok: 0, n: 0 });
  const [last, setLast] = useState<string | null>(null);
  const ask = () => {
    const pair = set.pairs[Math.floor(Math.random() * set.pairs.length)];
    const target = pair[Math.random() < 0.5 ? 0 : 1];
    setQuiz({ target, pair });
    setLast(null);
    speak(target, { accent: profile.accent, rate: profile.speechRate });
  };
  const options = useMemo(() => quiz?.pair ?? null, [quiz]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {MINIMAL_PAIRS.map((s) => (
          <button key={s.id} className={s.id === setId ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => { setSetId(s.id); setQuiz(null); setScore({ ok: 0, n: 0 }); }}>
            {s.contrast}
          </button>
        ))}
      </div>
      <Card title={set.titleVi}>
        <Notice>{set.tipVi}</Notice>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {set.pairs.map(([a, b]) => (
            <div key={a + b} className="flex items-center justify-between rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              <span className="flex items-center gap-1 font-medium">{a} <SpeakButton text={a} /></span>
              <span className="text-slate-400">vs</span>
              <span className="flex items-center gap-1 font-medium">{b} <SpeakButton text={b} /></span>
            </div>
          ))}
        </div>
      </Card>
      <Card title="🎧 Thử thách nghe phân biệt">
        <p className="muted">Nghe một từ và chọn đúng từ bạn nghe được. Điểm: {score.ok}/{score.n}</p>
        {!quiz ? (
          <button className="btn-primary mt-3" onClick={ask}>Bắt đầu</button>
        ) : (
          <div className="mt-3">
            <button className="btn-secondary btn-sm" onClick={() => speak(quiz.target, { accent: profile.accent, rate: profile.speechRate })}>🔈 Nghe lại</button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {options!.map((o) => (
                <button key={o} disabled={last !== null} className="btn-secondary text-lg" onClick={() => { setLast(o); setScore((s) => ({ ok: s.ok + (o === quiz.target ? 1 : 0), n: s.n + 1 })); }}>
                  {o}
                </button>
              ))}
            </div>
            {last && (
              <div className="mt-3">
                <p className={last === quiz.target ? "text-emerald-600" : "text-rose-600"}>{last === quiz.target ? "✓ Chính xác!" : `✗ Từ đúng là “${quiz.target}”.`}</p>
                <PronouncePractice text={quiz.target} context={`Cặp âm ${set.contrast}`} />
                <button className="btn-primary mt-3" onClick={ask}>Từ tiếp theo →</button>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function Rules() {
  const [id, setId] = useState(RULES[0].id);
  const r = RULES.find((x) => x.id === id)!;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {RULES.map((x) => (
          <button key={x.id} className={x.id === id ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => setId(x.id)}>{x.titleVi}</button>
        ))}
      </div>
      <Card title={r.titleVi}>
        <p>{r.explainVi}</p>
        <div className="mt-3 space-y-3">
          {r.groups.map((g) => (
            <div key={g.labelVi} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="font-medium">{g.labelVi} <span className="chip ml-1">{g.sound}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {g.words.map((w) => (
                  <span key={w} className="chip gap-1 py-1 text-sm">{w} <SpeakButton text={w.replace(/\s*\/.*\//, "")} /></span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Luyện câu">
        <div className="space-y-2">
          {r.practice.map((p) => <PronouncePractice key={p} text={p} context={r.titleVi} />)}
        </div>
      </Card>
    </div>
  );
}
