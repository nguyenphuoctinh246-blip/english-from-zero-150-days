// Bài học theo ngày – trung tâm của chương trình. Cấu trúc 8 bước, tự điều chỉnh theo thời lượng.
import { IS_ARTIFACT } from "../lib/platform";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import type { DayPlan, ErrorRecord } from "@shared/types";
import { getDay, VOCAB_BY_ID } from "@shared/curriculum/index";
import { isUnlocked, lessonFeedbackVi, nextDay } from "@shared/logic/adaptive";
import { MASTERY_THRESHOLD, planSession, STEP_VI, type PlanStep, type StepId } from "@shared/logic/session";
import { buildLessonQuiz } from "@shared/logic/quiz";
import { prioritizeDue } from "@shared/logic/srs";
import { useStore, useStudyTimer } from "../lib/store";
import { api } from "../lib/api";
import { Card, Notice, PageHeader, ProgressBar } from "../components/ui";
import { DialogueView, PronouncePractice, Quiz, ReflexDrill, SpeakingTask, VocabCardView } from "../components/learning";
import { ChatPanel } from "../components/ChatPanel";
import { SpeakButton } from "../components/speech";
import { dialogueToRoleplay, lessonContext } from "../lib/lessonUtils";

const TYPE_VI: Record<DayPlan["type"], string> = {
  lesson: "Bài học mới",
  practice: "Thực hành – đóng vai",
  review: "Ôn tập & kiểm tra tuần",
  consolidation: "Củng cố giai đoạn",
  "monthly-test": "Kiểm tra cuối tháng",
  "final-test": "Kiểm tra đầu ra",
};

export default function Lesson() {
  const params = useParams();
  const store = useStore();
  const { profile, progress } = store;
  const progList = Object.values(progress);
  // "Bài học hôm nay": giữ nguyên ngày đang học khi vừa hoàn thành, để người học xem kết quả và phần tổng kết
  // (không tự nhảy sang ngày kế tiếp giữa chừng). Mở lại màn hình sẽ sang ngày mới.
  const [todayDay] = useState(() => nextDay(progList, profile.startDay));
  const day = params.day ? Math.min(150, Math.max(1, Number(params.day) || 1)) : todayDay;
  const plan = getDay(day)!;
  const unlocked = isUnlocked(day, progList, profile.startDay);
  useStudyTimer("lesson", day, null);

  return (
    <div key={day}>
      <PageHeader
        title={`Ngày ${day}: ${plan.titleVi}`}
        subtitle={
          <>
            {plan.title} · {TYPE_VI[plan.type]} · Giai đoạn {plan.phase}
            {plan.week ? ` · Tuần ${plan.week}` : ""}
          </>
        }
        actions={
          <>
            {day > 1 && <Link className="btn-ghost btn-sm" to={`/lesson/${day - 1}`}>← Ngày {day - 1}</Link>}
            {day < 150 && <Link className="btn-ghost btn-sm" to={`/lesson/${day + 1}`}>Ngày {day + 1} →</Link>}
          </>
        }
      />
      {!unlocked ? (
        <Card>
          <Notice tone="warn">
            Ngày này chưa mở. Theo nguyên tắc <b>học để thành thạo</b>, bạn cần hoàn thành ngày {day - 1} (kiểm tra cuối buổi đạt từ {MASTERY_THRESHOLD}%) trước.
          </Notice>
          <Link className="btn-primary mt-3" to={`/lesson/${nextDay(progList, profile.startDay)}`}>
            Đến bài học hiện tại
          </Link>
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-slate-500">Xem trước mục tiêu của ngày này</summary>
            <ul className="mt-2 list-disc pl-5 text-sm">
              {plan.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </details>
        </Card>
      ) : plan.type === "lesson" ? (
        <LessonFlow plan={plan} />
      ) : plan.type === "practice" ? (
        <PracticeFlow plan={plan} />
      ) : (
        <ReviewFlow plan={plan} />
      )}
    </div>
  );
}

function Objectives({ plan }: { plan: DayPlan }) {
  return (
    <Card title="🎯 Mục tiêu buổi học" className="mb-4">
      <ul className="list-disc space-y-1 pl-5">
        {plan.objectives.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm">
        <b>Nhiệm vụ thực tế:</b> {plan.taskVi}
      </p>
    </Card>
  );
}

function useDayProgress(day: number) {
  const { progress, saveDay } = useStore();
  const cur = progress[day] ?? { day, status: "available" as const, score: null, steps: [], completedAt: null, attempts: 0 };
  const markStep = (id: string) => {
    if (cur.steps.includes(id)) return;
    saveDay({ ...cur, status: cur.status === "completed" ? "completed" : "in-progress", steps: [...cur.steps, id] });
  };
  return { cur, markStep, saveDay };
}

// ======================= BÀI HỌC MỚI =======================
function LessonFlow({ plan }: { plan: DayPlan }) {
  const store = useStore();
  const { profile, cards, learnCards, addAssessment, errors } = store;
  const session = useMemo(() => planSession(profile.minutesPerDay, plan.vocab.length), [profile.minutesPerDay, plan.vocab.length]);
  const { cur, markStep, saveDay } = useDayProgress(plan.day);
  const firstOpen = session.steps.find((s) => !cur.steps.includes(s.id))?.id ?? "quiz";
  const [open, setOpen] = useState<StepId>(firstOpen);
  const scores = useRef<{ listening?: number; reflex?: number }>({});
  const startedAt = useRef(new Date().toISOString());
  const doneCount = session.steps.filter((s) => cur.steps.includes(s.id)).length;

  const complete = (id: StepId) => {
    markStep(id);
    const idx = session.steps.findIndex((s) => s.id === id);
    const nxt = session.steps.slice(idx + 1).find((s) => !cur.steps.includes(s.id));
    if (nxt) setOpen(nxt.id);
  };

  const reviewItems = useMemo(() => {
    const items = plan.reviewDays.flatMap((d) => getDay(d)?.reflex ?? []);
    return items;
  }, [plan.reviewDays]);
  const dueCount = prioritizeDue(Object.values(cards).filter((c) => !c.itemId.startsWith("rc-"))).length;

  const step = (s: PlanStep) => {
    switch (s.id) {
      case "review":
        return (
          <div className="space-y-3">
            {dueCount > 0 && (
              <Notice>
                Bạn có <b>{dueCount}</b> thẻ từ vựng đến hạn ôn. <Link className="underline" to="/review">Ôn thẻ ngay</Link> (khuyến nghị trước khi học bài mới).
              </Notice>
            )}
            {reviewItems.length ? (
              <>
                <p className="muted">Gợi nhớ chủ động: nói lại các câu đã học ở những ngày trước.</p>
                <ReflexDrill items={reviewItems.slice(0, s.count)} context="Ôn tập đầu buổi" onDone={() => complete("review")} />
              </>
            ) : (
              <Notice tone="success">Hôm nay là ngày đầu tiên – chưa có gì để ôn. Hãy bắt đầu với từ vựng mới!</Notice>
            )}
          </div>
        );
      case "vocab":
        return (
          <div className="space-y-2">
            <p className="muted">Nghe – nhìn phiên âm – đọc to 3 lần – đọc ví dụ. Học theo cụm và câu, không học từ riêng lẻ.</p>
            {plan.vocab.slice(0, s.count).map((v) => (
              <VocabCardView key={v.id} v={v} />
            ))}
            {plan.vocab.length > s.count && (
              <details>
                <summary className="cursor-pointer text-sm text-brand-700 dark:text-brand-300">Học thêm {plan.vocab.length - s.count} từ (không bắt buộc với thời lượng {profile.minutesPerDay} phút)</summary>
                <div className="mt-2 space-y-2">
                  {plan.vocab.slice(s.count).map((v) => (
                    <VocabCardView key={v.id} v={v} />
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      case "pron":
        return plan.pron ? (
          <div className="space-y-3">
            <Notice>
              <b>{plan.pron.focus}</b> — {plan.pron.tipVi}
            </Notice>
            <p className="muted">Quy trình: Nghe mẫu → xem hướng dẫn khẩu hình → nói theo → ghi âm → nghe lại và so sánh → luyện lại.</p>
            {plan.pron.words.slice(0, s.count).map((w) => (
              <PronouncePractice key={w} text={w} context={`Ngày ${plan.day} – phát âm`} />
            ))}
            {plan.pron.pairs && (
              <div>
                <p className="label">Cặp âm dễ nhầm</p>
                <div className="flex flex-wrap gap-2">
                  {plan.pron.pairs.map(([a, b]) => (
                    <span key={a + b} className="chip gap-2 py-1">
                      {a} <SpeakButton text={a} /> vs {b} <SpeakButton text={b} />
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null;
      case "grammar":
        return plan.grammar ? (
          <div className="space-y-3">
            <h3 className="font-semibold">
              {plan.grammar.title} – {plan.grammar.titleVi}
            </h3>
            <p className="leading-relaxed">{plan.grammar.explainVi}</p>
            <ul className="space-y-1.5">
              {plan.grammar.patterns.map((p) => (
                <li key={p.en} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                  <span className="font-medium">{p.en}</span>
                  <span className="text-sm text-slate-500">– {p.vi}</span>
                  <SpeakButton text={p.en} />
                </li>
              ))}
            </ul>
            {plan.grammar.mistake && (
              <Notice tone="warn">
                Lỗi người Việt hay mắc: <s>{plan.grammar.mistake.wrong}</s> → <b>{plan.grammar.mistake.right}</b>. {plan.grammar.mistake.whyVi}
              </Notice>
            )}
            <SpeakingTask promptVi={`Tự đặt một câu về bản thân theo mẫu: “${plan.grammar.patterns[0].en}”`} sample={plan.grammar.patterns[0].en} context={`Ngày ${plan.day} – ngữ pháp ${plan.grammar.title}`} />
          </div>
        ) : null;
      case "listening":
        return plan.dialogue ? (
          <div className="space-y-4">
            <DialogueView d={plan.dialogue} />
            <h3 className="font-semibold">Câu hỏi nghe hiểu</h3>
            <Quiz
              items={plan.listening.slice(0, Math.max(s.count, 2))}
              onDone={(score) => {
                scores.current.listening = score;
                complete("listening");
              }}
            />
          </div>
        ) : null;
      case "speaking":
        return (
          <div className="space-y-3">
            {plan.speaking.slice(0, Math.min(plan.speaking.length, Math.ceil(s.count / 2))).map((sp) => (
              <SpeakingTask key={sp.promptVi} promptVi={sp.promptVi} sample={sp.sample} context={`Ngày ${plan.day}`} />
            ))}
            <h3 className="font-semibold">⚡ Phản xạ nhanh</h3>
            <ReflexDrill
              items={plan.reflex}
              context={`Ngày ${plan.day}`}
              onDone={(score) => {
                scores.current.reflex = score;
                complete("speaking");
              }}
            />
          </div>
        );
      case "conversation":
        return (
          <div>
            <p className="muted mb-2">Dùng từ và mẫu câu hôm nay để hội thoại. Đừng sợ sai – gia sư sẽ sửa nhẹ nhàng.</p>
            <ChatPanel config={{ mode: store.ai.enabled ? "lesson" : "template", topic: plan.title, lessonContext: lessonContext(plan), roleplay: store.ai.enabled ? undefined : dialogueToRoleplay(plan) }} />
            <button className="btn-secondary mt-3" onClick={() => complete("conversation")}>
              Đã luyện xong phần hội thoại ✓
            </button>
          </div>
        );
      case "quiz":
        return <EndQuiz plan={plan} count={s.count} onFinish={(score, quizSkills) => {
          const ok = score >= MASTERY_THRESHOLD;
          saveDay({ ...cur, steps: [...new Set([...cur.steps, "quiz"])], status: ok ? "completed" : "in-progress", score: Math.max(score, cur.score ?? 0), completedAt: ok ? new Date().toISOString() : cur.completedAt, attempts: cur.attempts + 1 });
          learnCards(plan.vocab.map((v) => v.id));
          const skills: Record<string, number> = { ...quizSkills };
          if (scores.current.listening != null) skills.listening = scores.current.listening;
          if (scores.current.reflex != null) skills.reflex = scores.current.reflex;
          addAssessment({ kind: "lesson", day: plan.day, skills, total: null, detail: { score } });
        }} />;
    }
  };

  const lessonErrors = errors.filter((e) => e.at >= startedAt.current);

  return (
    <>
      <Objectives plan={plan} />
      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            Chế độ <b>{profile.minutesPerDay} phút</b> · {session.noteVi}
          </span>
          <span>
            {doneCount}/{session.steps.length} bước
          </span>
        </div>
        <ProgressBar value={(doneCount / session.steps.length) * 100} className="mt-2" />
      </Card>
      <div className="space-y-3">
        {session.steps.map((s, i) => {
          const done = cur.steps.includes(s.id);
          const showPart = session.parts === 2 && (i === 0 || session.steps[i - 1].part !== s.part);
          return (
            <div key={s.id}>
              {showPart && <p className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-slate-500">Phần {s.part}/2 {s.part === 2 && "(có thể học ở buổi sau)"}</p>}
              <section className="card">
                <button className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(open === s.id ? ("" as StepId) : s.id)} aria-expanded={open === s.id}>
                  <span className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${done ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200"}`}>{done ? "✓" : i + 1}</span>
                    <span className="font-semibold">{STEP_VI[s.id]}</span>
                  </span>
                  <span className="muted">{s.minutes} phút</span>
                </button>
                {open === s.id && (
                  <div className="mt-4">
                    {step(s)}
                    {!done && !["review", "listening", "speaking", "quiz", "conversation"].includes(s.id) && (
                      <button className="btn-primary mt-4" onClick={() => complete(s.id)}>
                        Hoàn thành bước này →
                      </button>
                    )}
                    {!done && s.id === "review" && reviewItems.length > 0 && (
                      <button className="btn-ghost btn-sm mt-3" onClick={() => complete("review")}>Bỏ qua phần ôn tập</button>
                    )}
                    {!done && s.id === "review" && !reviewItems.length && (
                      <button className="btn-primary mt-3" onClick={() => complete("review")}>Tiếp tục →</button>
                    )}
                  </div>
                )}
              </section>
            </div>
          );
        })}
      </div>
      {cur.status === "completed" && <LessonSummary plan={plan} score={cur.score} lessonErrors={lessonErrors} />}
    </>
  );
}

function EndQuiz({ plan, count, onFinish }: { plan: DayPlan; count: number; onFinish: (score: number, skills: Record<string, number>) => void }) {
  const { gradeCard } = useStore();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const items = useMemo(() => buildLessonQuiz(plan, count, plan.vocab, attempt), [plan, count, attempt]);
  return (
    <div key={attempt}>
      <p className="muted mb-3">Đạt từ {MASTERY_THRESHOLD}% để hoàn thành ngày học và mở bài tiếp theo.{attempt > 0 && " Đề làm lại đã được thay đổi thứ tự và câu hỏi."}</p>
      <Quiz
        items={items}
        audioFor={(q) => (q as (typeof items)[number]).audio}
        onDone={(score, _c, answers) => {
          setResult(score);
          const agg: Record<string, { ok: number; n: number }> = {};
          items.forEach((it, i) => {
            const a = (agg[it.skill] ??= { ok: 0, n: 0 });
            a.n++;
            const ok = answers[i] === it.answer;
            if (ok) a.ok++;
            if (it.vocabId) gradeCard(it.vocabId, ok ? 4 : 1); // từ trả lời sai sẽ được ôn lại sớm
          });
          onFinish(score, Object.fromEntries(Object.entries(agg).map(([k, v]) => [k, Math.round((v.ok / v.n) * 100)])));
        }}
      />
      {result !== null && result < MASTERY_THRESHOLD && (
        <div className="mt-3">
          <Notice tone="warn">Chưa đạt {MASTERY_THRESHOLD}%. Hãy xem lại phần từ vựng và hội thoại, rồi làm lại bài kiểm tra. Không sao cả – lặp lại là cách để nhớ lâu!</Notice>
          <button className="btn-primary mt-2" onClick={() => { setAttempt((a) => a + 1); setResult(null); }}>
            Làm lại bài kiểm tra
          </button>
        </div>
      )}
    </div>
  );
}

function LessonSummary({ plan, score, lessonErrors }: { plan: DayPlan; score: number | null; lessonErrors: ErrorRecord[] }) {
  const { ai, profile, errors, assessments } = useStore();
  const lastLesson = assessments.filter((a) => a.kind === "lesson" && a.day === plan.day).sort((a, b) => b.at.localeCompare(a.at))[0];
  const fb = lessonFeedbackVi(score, lastLesson?.skills ?? {}, lessonErrors);
  const [aiText, setAiText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const topErr = errors.slice(0, 5).map((e) => `${e.wrong} → ${e.right}`);
  const ask = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ reply: string }>("/api/ai/chat", {
        mode: "lesson",
        topic: plan.title,
        level: profile.level,
        messages: [
          {
            role: "user",
            content: `Tôi vừa học xong ngày ${plan.day} (${plan.titleVi}). Điểm kiểm tra cuối buổi: ${score}%. Một số lỗi gần đây: ${topErr.join("; ") || "không có"}. Hãy nhận xét ngắn gọn bằng tiếng Việt (điểm tốt, điều cần cải thiện) và gợi ý cách ôn tập ngày mai. Không đặt câu hỏi luyện tập.`,
          },
        ],
      });
      setAiText(r.reply);
    } catch (e) {
      setAiText(e instanceof Error ? e.message : "Không lấy được nhận xét.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="🏁 Tổng kết buổi học" className="mt-4">
      <p>
        Điểm kiểm tra: <b>{score}%</b> · Lỗi được ghi nhận trong buổi: <b>{lessonErrors.length}</b>
      </p>
      <p className="mt-2">
        <b>Kế hoạch ôn tập:</b> {plan.vocab.length} từ/cụm từ của bài đã vào lịch ôn ngắt quãng – ôn lần 1 vào <b>ngày mai</b>, sau đó khoảng 3 ngày, 1 tuần, 2–3 tuần (tùy mức nhớ của bạn). Các câu bạn sai sẽ được ưu tiên ôn trước.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div>
          <p className="font-semibold">💪 Làm tốt</p>
          <ul className="list-disc pl-5 text-sm">{fb.good.length ? fb.good.map((g) => <li key={g}>{g}</li>) : <li>Bạn đã hoàn thành bài – đó là bước quan trọng nhất.</li>}</ul>
        </div>
        <div>
          <p className="font-semibold">🎯 Cần cải thiện</p>
          <ul className="list-disc pl-5 text-sm">{fb.improve.map((g) => <li key={g}>{g}</li>)}</ul>
        </div>
      </div>
      <p className="muted mt-1 text-xs">Nhận xét tự động dựa trên kết quả và lỗi thực tế của buổi học này.</p>
      {ai.enabled ? (
        <button className="btn-secondary mt-3" onClick={ask} disabled={busy}>
          {busy ? "Đang nhận xét…" : "🤖 Nhận xét chi tiết từ gia sư AI"}
        </button>
      ) : (
        <p className="muted mt-3">{IS_ARTIFACT ? "Nhận xét chi tiết từ gia sư AI cần cho phép trang này dùng Claude (xem Cài đặt)." : "Nhận xét chi tiết từ gia sư AI cần cấu hình API key (xem Cài đặt)."}</p>
      )}
      {aiText && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">{aiText}</p>}
      {plan.day < 150 && (
        <Link className="btn-primary mt-4" to={`/lesson/${plan.day + 1}`}>
          Sang ngày {plan.day + 1} →
        </Link>
      )}
    </Card>
  );
}

// ======================= NGÀY THỰC HÀNH =======================
function PracticeFlow({ plan }: { plan: DayPlan }) {
  const { saveDay, cur } = { ...useDayProgress(plan.day) };
  const { addAssessment } = useStore();
  const [scores, setScores] = useState<{ listening?: number; reflex?: number; roleplayTurns: number }>({ roleplayTurns: 0 });
  const rp = plan.roleplay!;
  const canComplete = scores.roleplayTurns >= 3 && scores.reflex != null;
  return (
    <>
      <Objectives plan={plan} />
      <Card title={`🎭 Đóng vai: ${rp.titleVi}`} className="mb-4">
        <p className="mb-1">{rp.scenarioVi}</p>
        <p className="muted mb-3">
          Vai AI: {rp.aiRole} · Vai của bạn: {rp.userRole}
        </p>
        <ChatPanel config={{ mode: "roleplay", topic: rp.titleVi, roleplay: rp }} onTurn={() => setScores((s) => ({ ...s, roleplayTurns: s.roleplayTurns + 1 }))} />
      </Card>
      <Card title="⚡ Phản xạ tổng hợp của tuần" className="mb-4">
        <ReflexDrill items={plan.reflex} context="Thực hành tuần" onDone={(r) => setScores((s) => ({ ...s, reflex: r }))} />
      </Card>
      <Card title="🗣️ Nói tổng hợp" className="mb-4">
        <div className="space-y-3">
          {plan.speaking.map((sp) => (
            <SpeakingTask key={sp.promptVi} promptVi={sp.promptVi} sample={sp.sample} context="Thực hành tuần" />
          ))}
        </div>
      </Card>
      <Card title="🎧 Nghe lại (không nhìn phụ đề trước)" className="mb-4">
        <p className="muted mb-3">Các câu hỏi lấy từ hội thoại trong tuần. Có thể nghe lại hội thoại ở các ngày tương ứng.</p>
        <Quiz items={plan.listening} onDone={(sc) => setScores((s) => ({ ...s, listening: sc }))} />
      </Card>
      <Card>
        {cur.status === "completed" ? (
          <Notice tone="success">Đã hoàn thành ngày thực hành. <Link className="underline" to={`/lesson/${plan.day + 1}`}>Sang ngày ôn tập →</Link></Notice>
        ) : (
          <>
            <p className="muted mb-2">Để hoàn thành: đóng vai ít nhất 3 lượt và làm xong phần phản xạ.</p>
            <button
              className="btn-primary"
              disabled={!canComplete}
              onClick={() => {
                const sc = Math.round(((scores.reflex ?? 0) + (scores.listening ?? scores.reflex ?? 0)) / 2);
                saveDay({ ...cur, status: "completed", score: sc, completedAt: new Date().toISOString(), attempts: cur.attempts + 1, steps: ["roleplay", "reflex", "listening"] });
                const skills: Record<string, number> = {};
                if (scores.reflex != null) skills.reflex = scores.reflex;
                if (scores.listening != null) skills.listening = scores.listening;
                addAssessment({ kind: "lesson", day: plan.day, skills, total: null, detail: { practice: true, roleplayTurns: scores.roleplayTurns } });
              }}
            >
              Hoàn thành ngày thực hành ✓
            </button>
          </>
        )}
      </Card>
    </>
  );
}

// ======================= ÔN TẬP / CỦNG CỐ / KIỂM TRA =======================
function ReviewFlow({ plan }: { plan: DayPlan }) {
  const { cur, saveDay } = useDayProgress(plan.day);
  const { errors } = useStore();
  const isTest = plan.type === "review" || plan.type === "monthly-test" || plan.type === "final-test";
  const vocabIds = plan.vocab.map((v) => v.id).filter((id) => VOCAB_BY_ID[id]);
  const [reflexDone, setReflexDone] = useState<number | null>(null);
  useEffect(() => {
    setReflexDone(null);
  }, [plan.day]);
  return (
    <>
      <Objectives plan={plan} />
      {plan.type === "review" && (
        <Card title="🔤 Từ vựng của tuần" className="mb-4">
          <p className="muted mb-2">
            {vocabIds.length} từ/cụm từ. Đọc to từng từ, che nghĩa và tự nhớ lại. Thẻ đến hạn ôn có ở màn hình <Link className="underline" to="/review">Ôn tập</Link>.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {plan.vocab.map((v) => (
              <VocabCardView key={v.id} v={v} compact />
            ))}
          </div>
        </Card>
      )}
      {plan.type === "consolidation" && (
        <>
          <Card title="🧯 Lỗi thường gặp của bạn" className="mb-4">
            {errors.length ? (
              <ul className="space-y-1 text-sm">
                {errors.slice(0, 10).map((e, i) => (
                  <li key={i}>
                    <s className="text-rose-600">{e.wrong}</s> → <b className="text-emerald-700 dark:text-emerald-400">{e.right}</b> <span className="muted">{e.explainVi}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Chưa có lỗi nào được ghi nhận.</p>
            )}
          </Card>
          <Card title="⚡ Phản xạ tổng hợp giai đoạn" className="mb-4">
            <ReflexDrill items={plan.reflex} context="Củng cố giai đoạn" onDone={setReflexDone} />
          </Card>
          <Card title="🗣️ Nói tổng hợp" className="mb-4">
            <div className="space-y-3">
              {plan.speaking.map((sp) => (
                <SpeakingTask key={sp.promptVi} promptVi={sp.promptVi} sample={sp.sample} context="Củng cố giai đoạn" />
              ))}
            </div>
          </Card>
          <Card title="🎧 Nghe tổng hợp" className="mb-4">
            <Quiz items={plan.listening} />
          </Card>
        </>
      )}
      <Card>
        {isTest ? (
          <>
            <p className="mb-3">
              {plan.type === "review"
                ? "Bài kiểm tra tuần gồm: nghe hiểu, phản xạ (nói/viết câu), và nói theo đề. Kết quả cập nhật vào báo cáo kỹ năng."
                : "Bài kiểm tra gồm 4 phần: nghe hiểu, phản xạ, nói theo đề (có nhận xét), tự đánh giá phát âm. Điểm là đánh giá nội bộ, không phải chứng chỉ CEFR."}
            </p>
            {cur.status === "completed" ? (
              <Notice tone="success">
                Đã hoàn thành (điểm {cur.score ?? "—"}). <Link className="underline" to={`/assessment/${plan.day}`}>Làm lại</Link>
                {plan.day < 150 && <> · <Link className="underline" to={`/lesson/${plan.day + 1}`}>Sang ngày {plan.day + 1} →</Link></>}
              </Notice>
            ) : (
              <Link className="btn-primary" to={`/assessment/${plan.day}`}>
                Làm bài kiểm tra →
              </Link>
            )}
          </>
        ) : cur.status === "completed" ? (
          <Notice tone="success">Đã hoàn thành ngày củng cố. <Link className="underline" to={`/lesson/${plan.day + 1}`}>Sang bài kiểm tra tháng →</Link></Notice>
        ) : (
          <button
            className="btn-primary"
            disabled={reflexDone === null}
            onClick={() => saveDay({ ...cur, status: "completed", score: reflexDone, completedAt: new Date().toISOString(), attempts: cur.attempts + 1, steps: ["consolidation"] })}
          >
            {reflexDone === null ? "Hoàn thành phần phản xạ để kết thúc" : "Hoàn thành ngày củng cố ✓"}
          </button>
        )}
      </Card>
    </>
  );
}
