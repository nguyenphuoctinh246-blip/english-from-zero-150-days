// Kiểm tra năng lực: đầu vào, kiểm tra tuần / tháng / đầu ra. Điểm là đánh giá nội bộ, không phải chứng chỉ CEFR.
import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CURRICULUM, getDay, LESSON_DAYS, VOCAB_BY_ID } from "@shared/curriculum/index";
import { isUnlocked } from "@shared/logic/adaptive";
import { buildLessonQuiz } from "@shared/logic/quiz";
import { composite, internalBand, latestSkills, WEIGHTS } from "@shared/logic/scoring";
import { MASTERY_THRESHOLD } from "@shared/logic/session";
import type { AssessmentResult, DayPlan, MCQ, Skill } from "@shared/types";
import { SKILL_VI } from "@shared/types";
import { useStore, useStudyTimer } from "../lib/store";
import { Card, Notice, PageHeader, ProgressBar, scoreColor } from "../components/ui";
import { DialogueView, Quiz, ReflexDrill, SpeakingTask } from "../components/learning";
import { Recorder } from "../components/speech";
import { PlacementTest } from "../components/PlacementTest";

const KIND_VI: Record<AssessmentResult["kind"], string> = { placement: "Đầu vào", lesson: "Cuối bài", weekly: "Cuối tuần", monthly: "Cuối tháng", final: "Đầu ra" };
const CEFR_NOTE = "Điểm và mức ước lượng là đánh giá nội bộ của phần mềm để định hướng học tập, KHÔNG tương đương chứng chỉ CEFR chính thức.";

// Tìm hội thoại nguồn của mỗi câu hỏi nghe (để phát lại audio đúng hội thoại)
const SOURCE = new Map<MCQ, number>();
for (const d of LESSON_DAYS) for (const q of getDay(d)!.listening) SOURCE.set(q, d);

export default function Assessment() {
  const { day } = useParams();
  return day ? <TestDay day={Number(day)} /> : <Overview />;
}

// ============================ Tổng quan ============================
function Overview() {
  const { profile, progress, assessments, updateProfile, addAssessment } = useStore();
  const [placement, setPlacement] = useState(false);
  const [placed, setPlaced] = useState<string | null>(null);
  const skills = latestSkills(assessments);
  const comp = composite(skills);
  const band = internalBand(comp.total);
  const testDays = CURRICULUM.filter((d) => d.type === "review" || d.type === "monthly-test" || d.type === "final-test");
  const prog = Object.values(progress);
  return (
    <div>
      <PageHeader title="Kiểm tra năng lực" subtitle="Đầu vào · cuối bài · cuối tuần · cuối tháng · đầu ra" />
      <Notice>{CEFR_NOTE}</Notice>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Hồ sơ năng lực hiện tại">
          {(Object.keys(WEIGHTS) as Skill[]).map((s) => (
            <div key={s} className="mb-2">
              <div className="flex justify-between text-sm"><span>{SKILL_VI[s]} <span className="muted">({Math.round(WEIGHTS[s] * 100)}%)</span></span><span className={scoreColor(skills[s])}>{skills[s] ?? "chưa đánh giá"}</span></div>
              <ProgressBar value={skills[s] ?? 0} />
            </div>
          ))}
          <div className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            {comp.total === null ? (
              <p><b>Điểm tổng hợp: chưa đánh giá.</b> <span className="muted">Cần thêm dữ liệu: {comp.missing.map((m) => SKILL_VI[m]).join(", ") || "đủ trọng số"}. Hãy làm một bài kiểm tra tuần hoặc tháng.</span></p>
            ) : (
              <p><b>Điểm tổng hợp: {comp.total}/100</b> · {band.labelVi}</p>
            )}
          </div>
        </Card>
        <Card title="Kiểm tra đầu vào">
          {placement ? (
            <PlacementTest onDone={(o) => {
              addAssessment({ kind: "placement", day: null, skills: o.skills, total: o.score, detail: { level: o.level, suggestedStartDay: o.suggestedStartDay } });
              updateProfile({ placementDone: true, placementScore: o.score });
              setPlacement(false);
              setPlaced(`${o.explanationVi} (Điểm ${o.score}/100, mức gợi ý ${o.level}, ngày bắt đầu gợi ý ${o.suggestedStartDay}.)`);
            }} />
          ) : (
            <>
              <p>Đánh giá nhanh từ vựng, ngữ pháp, nghe (khoảng 10 phút). {profile.placementDone ? `Lần gần nhất: ${profile.placementScore}/100.` : "Bạn chưa làm bài đầu vào."}</p>
              {placed && <div className="mt-2"><Notice tone="success">{placed} Lộ trình hiện tại không bị thay đổi tự động.</Notice></div>}
              <button className="btn-primary mt-3" onClick={() => { setPlaced(null); setPlacement(true); }}>{profile.placementDone ? "Làm lại bài đầu vào" : "Làm bài đầu vào"}</button>
            </>
          )}
        </Card>
      </div>
      <Card title="Các bài kiểm tra theo lộ trình" className="mt-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {testDays.map((d) => {
            const st = progress[d.day];
            const open = isUnlocked(d.day, prog, profile.startDay);
            return (
              <div key={d.day} className="rounded-xl border border-slate-200 p-2 text-sm dark:border-slate-700">
                <p className="font-medium">Ngày {d.day}: {d.titleVi}</p>
                <p className="muted">{st?.status === "completed" ? `✓ Đạt – ${st.score ?? "—"} điểm` : st?.score != null ? `Chưa đạt – ${st.score} điểm` : open ? "Sẵn sàng" : "🔒 Chưa mở"}</p>
                {open && <Link className="text-brand-700 underline dark:text-brand-300" to={`/assessment/${d.day}`}>{st ? "Làm lại" : "Làm bài"}</Link>}
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="Lịch sử kết quả" className="mt-4">
        {assessments.length === 0 ? <p className="muted">Chưa có kết quả.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th className="py-1">Thời gian</th><th>Loại</th><th>Ngày</th><th>Tổng</th>{(Object.keys(WEIGHTS) as Skill[]).map((s) => <th key={s}>{SKILL_VI[s]}</th>)}</tr></thead>
              <tbody>
                {assessments.slice(0, 40).map((a, i) => (
                  <tr key={a.id ?? i} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-1">{new Date(a.at).toLocaleDateString("vi-VN")}</td>
                    <td>{KIND_VI[a.kind]}</td>
                    <td>{a.day ?? "—"}</td>
                    <td className={scoreColor(a.total)}>{a.total ?? "chưa đủ dữ liệu"}</td>
                    {(Object.keys(WEIGHTS) as Skill[]).map((s) => <td key={s}>{a.skills[s] ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ============================ Bài kiểm tra theo ngày ============================
type Part = "listening" | "vocab" | "reflex" | "speaking" | "pron" | "result";
const PART_VI: Record<Exclude<Part, "result">, string> = { listening: "1. Nghe hiểu", vocab: "2. Từ vựng & ngữ pháp", reflex: "3. Phản xạ", speaking: "4. Nói theo đề", pron: "5. Phát âm (tự đánh giá)" };

function TestDay({ day }: { day: number }) {
  const plan = getDay(day);
  const { progress, profile } = useStore();
  useStudyTimer("test", day, null);
  if (!plan || !["review", "monthly-test", "final-test"].includes(plan.type)) return <Card><p>Ngày {day} không phải ngày kiểm tra. <Link className="underline" to="/assessment">Quay lại</Link></p></Card>;
  if (!isUnlocked(day, Object.values(progress), profile.startDay)) return <Card><p>🔒 Bài kiểm tra này chưa mở. Hãy hoàn thành các ngày học trước đó. <Link className="underline" to="/roadmap">Xem lộ trình</Link></p></Card>;
  return <TestRunner key={day} plan={plan} />;
}

function TestRunner({ plan }: { plan: DayPlan }) {
  const { progress, saveDay, addAssessment, updateProfile, profile } = useStore();
  const [part, setPart] = useState<Part>("listening");
  const [scores, setScores] = useState<Partial<Record<Skill, number>>>({});
  const [listenRes, setListenRes] = useState<Record<number, [number, number]>>({});
  const [speakRes, setSpeakRes] = useState<Record<number, number>>({});
  const [pronRates, setPronRates] = useState<Record<number, number>>({});
  const [saved, setSaved] = useState<AssessmentResult | null>(null);
  const kind: AssessmentResult["kind"] = plan.type === "review" ? "weekly" : plan.type === "final-test" ? "final" : "monthly";

  const groups = useMemo(() => {
    const m = new Map<number, MCQ[]>();
    for (const q of plan.listening) { const d = SOURCE.get(q) ?? 0; m.set(d, [...(m.get(d) ?? []), q]); }
    return [...m.entries()];
  }, [plan]);
  const vocabPool = useMemo(() => plan.reviewDays.flatMap((d) => getDay(d)!.vocab).filter((v) => VOCAB_BY_ID[v.id]), [plan]);
  const vocabQuiz = useMemo(() => {
    const n = kind === "final" ? 16 : kind === "monthly" ? 12 : 10;
    const sample = vocabPool.filter((_, i) => i % Math.max(1, Math.floor(vocabPool.length / n)) === 0).slice(0, n);
    const grammarDays = plan.reviewDays.filter((d) => getDay(d)!.grammar?.mistake);
    const step = Math.max(1, Math.floor(grammarDays.length / 4));
    const gItems = grammarDays.filter((_, i) => i % step === 0).slice(0, 4).flatMap((d) => buildLessonQuiz(getDay(d)!, 1, []).filter((q) => q.skill === "grammar"));
    const v = buildLessonQuiz({ ...plan, vocab: sample, grammar: undefined }, n, vocabPool);
    return [...v, ...gItems];
  }, [plan, vocabPool, kind]);
  const pronSentences = useMemo(() => plan.speaking.slice(0, 3).map((s) => s.sample.split(/(?<=[.!?])\s+/)[0]), [plan]);

  const finishListening = (d: number, correct: number, total: number) => setListenRes((r) => ({ ...r, [d]: [correct, total] }));
  const listenDone = Object.keys(listenRes).length === groups.length;
  const onVocabDone = useCallback((_s: number, _c: number, answers: (number | null)[]) => {
    const by = (sk: string) => { const idx = vocabQuiz.map((q, i) => ({ q, i })).filter((x) => x.q.skill === sk); return idx.length ? Math.round((idx.filter((x) => answers[x.i] === x.q.answer).length / idx.length) * 100) : undefined; };
    setScores((s) => ({ ...s, vocabulary: by("vocabulary"), grammar: by("grammar") }));
  }, [vocabQuiz]);

  const goNext = (next: Part, patch: Partial<Record<Skill, number>> = {}) => { setScores((s) => ({ ...s, ...patch })); setPart(next); window.scrollTo({ top: 0 }); };

  const finalize = (pron: number | undefined) => {
    const skills: Partial<Record<Skill, number>> = { ...scores };
    if (pron !== undefined) skills.pronunciation = pron;
    for (const k of Object.keys(skills) as Skill[]) if (skills[k] === undefined) delete skills[k];
    const comp = composite(skills);
    const vals = Object.values(skills) as number[];
    const overall = comp.total ?? (vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0);
    const weakDays = groups.filter(([d, ]) => d && listenRes[d] && listenRes[d][0] / listenRes[d][1] < 0.6).map(([d]) => d);
    const result: AssessmentResult = { at: new Date().toISOString(), kind, day: plan.day, skills, total: comp.total, detail: { overall, weakDays, coverage: comp.coverage } };
    addAssessment(result);
    const cur = progress[plan.day];
    const passed = overall >= MASTERY_THRESHOLD;
    saveDay({
      day: plan.day,
      status: passed ? "completed" : "in-progress",
      score: overall,
      steps: ["test"],
      completedAt: passed ? new Date().toISOString() : cur?.completedAt ?? null,
      attempts: (cur?.attempts ?? 0) + 1,
    });
    setSaved(result);
    setPart("result");
  };

  const parts = Object.keys(PART_VI) as Exclude<Part, "result">[];
  return (
    <div>
      <PageHeader title={`Ngày ${plan.day}: ${plan.titleVi}`} subtitle={CEFR_NOTE} actions={<Link className="btn-ghost btn-sm" to="/assessment">← Tất cả bài kiểm tra</Link>} />
      <div className="mb-4 flex flex-wrap gap-2">
        {parts.map((p) => <span key={p} className={`chip ${part === p ? "bg-brand-600 text-white" : ""}`}>{PART_VI[p]}</span>)}
      </div>

      {part === "listening" && (
        <Card title="Phần 1 – Nghe hiểu">
          <p className="muted mb-3">Nghe từng hội thoại (cố gắng KHÔNG xem phụ đề), rồi trả lời câu hỏi.</p>
          <div className="space-y-6">
            {groups.map(([d, qs], i) => (
              <div key={d || i} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                <p className="mb-2 font-medium">Đoạn {i + 1}{d ? ` (bài ngày ${d})` : ""}</p>
                {d > 0 && getDay(d)!.dialogue && <DialogueView d={getDay(d)!.dialogue!} />}
                <div className="mt-3"><Quiz items={qs} onDone={(_s, c) => finishListening(d, c, qs.length)} /></div>
              </div>
            ))}
          </div>
          <button className="btn-primary mt-4" disabled={!listenDone} onClick={() => {
            const c = Object.values(listenRes).reduce((a, [x]) => a + x, 0), t = Object.values(listenRes).reduce((a, [, y]) => a + y, 0);
            goNext("vocab", { listening: Math.round((c / Math.max(1, t)) * 100) });
          }}>{listenDone ? "Tiếp: Từ vựng & ngữ pháp →" : `Hoàn thành ${groups.length - Object.keys(listenRes).length} đoạn còn lại`}</button>
        </Card>
      )}

      {part === "vocab" && (
        <Card title="Phần 2 – Từ vựng & ngữ pháp">
          <Quiz items={vocabQuiz} audioFor={(q) => (q as (typeof vocabQuiz)[number]).audio} onDone={onVocabDone} />
          <button className="btn-primary mt-4" disabled={scores.vocabulary === undefined} onClick={() => goNext("reflex")}>Tiếp: Phản xạ →</button>
        </Card>
      )}

      {part === "reflex" && (
        <Card title="Phần 3 – Phản xạ: thấy câu tiếng Việt, nói/gõ ngay câu tiếng Anh">
          <ReflexDrill items={plan.reflex} context={`Kiểm tra ngày ${plan.day}`} onDone={(s) => setScores((x) => ({ ...x, reflex: s }))} />
          <button className="btn-primary mt-4" disabled={scores.reflex === undefined} onClick={() => goNext("speaking")}>Tiếp: Nói theo đề →</button>
        </Card>
      )}

      {part === "speaking" && (
        <Card title="Phần 4 – Nói theo đề">
          <Notice>Nói câu trả lời (🎤) hoặc gõ. Điểm phần này dựa trên mức độ đúng ngữ pháp và từ vựng của câu trả lời (do gia sư AI nhận xét nếu đã cấu hình, nếu không thì bộ quy tắc ngữ pháp). Câu không lỗi = 100, câu còn lỗi = 50, chưa trả lời = 0.</Notice>
          <div className="mt-3 space-y-3">
            {plan.speaking.map((s, i) => (
              <div key={i}>
                <SpeakingTask promptVi={s.promptVi} sample={s.sample} context={`Kiểm tra ngày ${plan.day}`} onResult={(ok) => setSpeakRes((r) => ({ ...r, [i]: ok ? 100 : 50 }))} />
                {speakRes[i] !== undefined && <p className="mt-1 text-sm text-slate-500">Đã ghi nhận: {speakRes[i]} điểm (có thể trả lời lại để cải thiện).</p>}
              </div>
            ))}
          </div>
          <button className="btn-primary mt-4" disabled={Object.keys(speakRes).length === 0} onClick={() => {
            const total = plan.speaking.reduce((a, _s, i) => a + (speakRes[i] ?? 0), 0);
            goNext("pron", { speaking: Math.round(total / plan.speaking.length) });
          }}>Tiếp: Phát âm →</button>
        </Card>
      )}

      {part === "pron" && (
        <Card title="Phần 5 – Phát âm (tự đánh giá có hướng dẫn)">
          <Notice tone="warn">Phần mềm KHÔNG chấm phát âm tự động đến từng âm. Hãy nghe mẫu, ghi âm, nghe lại bản thu và tự chấm theo tiêu chí: rõ âm cuối, đúng trọng âm, đúng các âm khó (/θ/, /ʃ/, /r/…). Bạn có thể bỏ qua phần này – điểm phát âm sẽ ghi là "chưa đánh giá".</Notice>
          <div className="mt-3 space-y-4">
            {pronSentences.map((t, i) => (
              <div key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <Recorder text={t} context={`Kiểm tra phát âm ngày ${plan.day}`} />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span>Tự chấm:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} className={pronRates[i] === n ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => setPronRates((r) => ({ ...r, [i]: n }))}>{n}</button>
                  ))}
                  <span className="muted">1 = khó hiểu · 3 = hiểu được nhưng sai vài âm · 5 = rõ ràng, giống mẫu</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary" disabled={Object.keys(pronRates).length < pronSentences.length} onClick={() => {
              const avg = Object.values(pronRates).reduce((a, b) => a + b, 0) / pronSentences.length;
              finalize(Math.round(((avg - 1) / 4) * 100));
            }}>Hoàn thành & xem kết quả</button>
            <button className="btn-ghost" onClick={() => finalize(undefined)}>Bỏ qua phần phát âm</button>
          </div>
        </Card>
      )}

      {part === "result" && saved && <ResultView plan={plan} r={saved} onLevel={(lv) => updateProfile({ level: lv })} currentLevel={profile.level} />}
    </div>
  );
}

function ResultView({ plan, r, onLevel, currentLevel }: { plan: DayPlan; r: AssessmentResult; onLevel: (l: "A0" | "A1" | "A2") => void; currentLevel: string }) {
  const overall: number = r.detail.overall;
  const passed = overall >= MASTERY_THRESHOLD;
  const band = internalBand(r.total);
  const entries = (Object.keys(r.skills) as Skill[]).map((s) => [s, r.skills[s]!] as const).sort((a, b) => b[1] - a[1]);
  const strengths = entries.filter(([, v]) => v >= 75);
  const weak = entries.filter(([, v]) => v < 60);
  const suggestLevel = band.code.startsWith("A2") ? "A2" : band.code.startsWith("A1") ? "A1" : null;
  const ADVICE: Record<Skill, string> = {
    listening: "Nghe lại hội thoại các bài yếu 3 lần: lần 1 không phụ đề, lần 2 có phụ đề tiếng Anh, lần 3 nói nhại (shadowing).",
    speaking: "Mỗi ngày nói to 5 câu về chủ đề tuần này, dùng màn hình Luyện nói → Hỏi đáp có gợi ý.",
    pronunciation: "Luyện 10 phút/ngày ở màn hình Phát âm, tập trung âm cuối và cặp âm dễ nhầm.",
    reflex: "Làm lại phần Phản xạ nhanh đến khi trả lời mỗi câu dưới 3 giây.",
    vocabulary: "Ôn thẻ từ 'Cần ôn tập' mỗi ngày và đặt câu với từ mới (Ôn tập → Dùng từ trong câu).",
    grammar: "Xem lại phần Ngữ pháp của các bài trong tuần và các lỗi thường gặp trong Báo cáo.",
  };
  return (
    <div className="space-y-4">
      <Card title="Kết quả">
        <div className="flex flex-wrap items-end gap-6">
          <div><p className="muted">Điểm bài kiểm tra</p><p className={`text-4xl font-bold ${scoreColor(overall)}`}>{overall}</p></div>
          <div><p className="muted">Điểm tổng hợp (có trọng số)</p><p className="text-2xl font-semibold">{r.total ?? "chưa đủ dữ liệu"}</p></div>
          <div><p className="muted">Mức ước lượng nội bộ</p><p className="text-lg">{band.labelVi}</p></div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {(Object.keys(WEIGHTS) as Skill[]).map((s) => (
            <div key={s}><div className="flex justify-between text-sm"><span>{SKILL_VI[s]}</span><span>{r.skills[s] ?? "chưa đánh giá"}</span></div><ProgressBar value={r.skills[s] ?? 0} /></div>
          ))}
        </div>
        <div className="mt-4">
          {passed ? (
            <Notice tone="success">Đạt yêu cầu (≥ {MASTERY_THRESHOLD}). {plan.day < 150 ? <Link className="underline" to={`/lesson/${plan.day + 1}`}>Sang ngày {plan.day + 1} →</Link> : "Bạn đã hoàn thành chương trình 150 ngày!"}</Notice>
          ) : (
            <Notice tone="warn">Chưa đạt {MASTERY_THRESHOLD} điểm – theo nguyên tắc học để thành thạo, hãy ôn lại rồi làm lại bài kiểm tra trước khi sang nội dung mới.</Notice>
          )}
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="💪 Điểm mạnh">{strengths.length ? <ul className="list-disc pl-5">{strengths.map(([s, v]) => <li key={s}>{SKILL_VI[s]}: {v}</li>)}</ul> : <p className="muted">Chưa có kỹ năng nào đạt từ 75 điểm – tiếp tục cố gắng!</p>}</Card>
        <Card title="🎯 Cần cải thiện & kế hoạch">
          {weak.length ? <ul className="list-disc space-y-1 pl-5">{weak.map(([s, v]) => <li key={s}><b>{SKILL_VI[s]} ({v})</b>: {ADVICE[s]}</li>)}</ul> : <p className="muted">Không có kỹ năng nào dưới 60 điểm.</p>}
          {r.detail.weakDays?.length > 0 && <p className="mt-2 text-sm">Bài nên học lại: {r.detail.weakDays.map((d: number) => <Link key={d} className="mr-2 underline" to={`/lesson/${d}`}>Ngày {d}</Link>)}</p>}
        </Card>
      </div>
      {(plan.type !== "review") && suggestLevel && suggestLevel !== currentLevel && (
        <Card>
          <p>Kết quả gợi ý trình độ hồ sơ: <b>{suggestLevel}</b> (hiện tại: {currentLevel}). Trình độ chỉ thay đổi khi bạn đồng ý – độ khó của gia sư AI sẽ điều chỉnh theo.</p>
          <button className="btn-secondary mt-2" onClick={() => onLevel(suggestLevel)}>Cập nhật trình độ thành {suggestLevel}</button>
        </Card>
      )}
      <p className="muted">{CEFR_NOTE}</p>
    </div>
  );
}
