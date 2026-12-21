// Báo cáo học tập theo Ngày → Tuần → Tháng → Toàn khóa.
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { VOCAB_BANK } from "@shared/curriculum/index";
import { analyze, errorLabel } from "@shared/logic/adaptive";
import { addDays, todayISO } from "@shared/logic/srs";
import { internalBand, WEIGHTS } from "@shared/logic/scoring";
import { SKILL_VI, VOCAB_STATUS_VI, type Skill, type VocabStatus } from "@shared/types";
import { useStore } from "../lib/store";
import { saveFile } from "../lib/saveFile";
import { VOCAB_TARGET, vocabularySize } from "@shared/receptive/index";
import { Card, Notice, PageHeader, Stat, Tabs } from "../components/ui";

type Period = "day" | "week" | "month" | "course";
const ACT_VI: Record<string, string> = { lesson: "Bài học", review: "Ôn tập", listening: "Luyện nghe", speaking: "Luyện nói", pronunciation: "Phát âm", tutor: "Gia sư AI", test: "Kiểm tra", vocab: "Từ vựng", grammar: "Ngữ pháp", occupational: "Chuyên ngành" };
const COLORS = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#db2777", "#475569", "#65a30d", "#0891b2", "#b91c1c", "#a16207"];
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} giờ ${Math.round(m % 60)} phút` : `${Math.round(m)} phút`);

export default function Reports() {
  const { profile, progress, cards, errors, sessions, assessments } = useStore();
  const [period, setPeriod] = useState<Period>("week");
  const today = todayISO();
  const from = period === "day" ? today : period === "week" ? addDays(today, -6) : period === "month" ? addDays(today, -29) : "0000-00-00";
  const inP = (iso: string) => iso.slice(0, 10) >= from;
  const ins = useMemo(() => analyze({ profile, progress: Object.values(progress), cards: Object.values(cards), errors, sessions, assessments }, VOCAB_BANK.map((v) => v.id)), [profile, progress, cards, errors, sessions, assessments]);
  const vs = useMemo(() => vocabularySize(cards), [cards]);

  const ps = sessions.filter((s) => inP(s.date));
  const total = ps.reduce((a, s) => a + s.minutes, 0);
  const listenMin = ps.filter((s) => s.skill === "listening" || s.activity === "listening").reduce((a, s) => a + s.minutes, 0);
  const speakMin = ps.filter((s) => s.skill === "speaking" || s.activity === "speaking" || s.activity === "tutor").reduce((a, s) => a + s.minutes, 0);
  const activities = [...new Set(ps.map((s) => s.activity))];
  const pDays = Object.values(progress).filter((p) => p.status === "completed" && p.completedAt && inP(p.completedAt));
  const pErr = errors.filter((e) => inP(e.at));
  const pAss = assessments.filter((a) => inP(a.at));

  const timeline = useMemo(() => {
    if (period === "day") return activities.map((a) => ({ name: ACT_VI[a] ?? a, [ACT_VI[a] ?? a]: Math.round(ps.filter((s) => s.activity === a).reduce((x, s) => x + s.minutes, 0)) }));
    const dates: string[] = [];
    if (period === "course") { const all = [...new Set(sessions.map((s) => s.date))].sort(); dates.push(...all.slice(-60)); }
    else for (let d = from; d <= today; d = addDays(d, 1)) dates.push(d);
    return dates.map((d) => {
      const row: Record<string, string | number> = { name: d.slice(5) };
      for (const a of activities) row[ACT_VI[a] ?? a] = Math.round(sessions.filter((s) => s.date === d && s.activity === a).reduce((x, s) => x + s.minutes, 0));
      return row;
    });
  }, [period, sessions, from, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const radar = (Object.keys(WEIGHTS) as Skill[]).map((s) => ({ skill: SKILL_VI[s], value: ins.skills[s] ?? 0, has: ins.skills[s] !== undefined }));
  const assessLine = assessments.filter((a) => a.total !== null).slice().sort((a, b) => a.at.localeCompare(b.at)).map((a) => ({ name: `${a.at.slice(5, 10)}${a.day ? ` (N${a.day})` : ""}`, "Điểm tổng hợp": a.total }));
  const errCounts = Object.entries(pErr.reduce<Record<string, number>>((m, e) => ((m[e.category] = (m[e.category] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const band = internalBand(ins.total);

  const [note, setNote] = useState("");
  const exportCsv = async () => {
    const rows = [["date", "day", "activity", "skill", "minutes"], ...sessions.map((s) => [s.date, s.day ?? "", s.activity, s.skill ?? "", s.minutes])];
    const r = await saveFile(`efz-learning-sessions-${today}.csv`, rows.map((x) => x.join(",")).join("\n"), "text/csv");
    setNote(r.ok ? "" : r.message);
  };

  return (
    <div>
      <PageHeader title="Báo cáo học tập" subtitle="Theo dõi tiến bộ thật: thời gian, kỹ năng, từ vựng, lỗi thường gặp." actions={<button className="btn-secondary btn-sm" onClick={exportCsv} disabled={!sessions.length}>Xuất CSV thời gian học</button>} />
      {note && <div className="mb-3"><Notice tone="info">{note}</Notice></div>}
      <Tabs<Period> value={period} onChange={setPeriod} items={[{ id: "day", label: "Hôm nay" }, { id: "week", label: "7 ngày" }, { id: "month", label: "30 ngày" }, { id: "course", label: "Toàn khóa" }]} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Tổng thời gian" value={fmtMin(total)} />
        <Stat label="Luyện nghe" value={fmtMin(listenMin)} />
        <Stat label="Luyện nói" value={fmtMin(speakMin)} />
        <Stat label="Ngày hoàn thành" value={pDays.length} hint={period === "course" ? `${ins.goalCompletion}% chương trình` : undefined} />
        <Stat label="Số ngày đã học" value={period === "course" ? ins.daysStudied : new Set(ps.map((s) => s.date)).size} hint={`Chuỗi hiện tại: ${ins.streak} ngày`} />
        <Stat label="Vốn từ đã đo được" value={vs.total} hint={`Chủ động ${vs.active} (dùng khi nói ${vs.used}) · nhận biết ${vs.receptive} / mục tiêu ${VOCAB_TARGET.min}–${VOCAB_TARGET.max}`} />
        <Stat label="Từ cần ôn" value={ins.dueCount} />
        <Stat label="Tỉ lệ nhớ" value={ins.retention === null ? "chưa đủ dữ liệu" : `${Math.round(ins.retention * 100)}%`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Thời gian học theo hoạt động (phút)">
          {ps.length === 0 ? <p className="muted">Chưa có dữ liệu trong khoảng thời gian này.</p> : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeline}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {activities.map((a, i) => <Bar key={a} dataKey={ACT_VI[a] ?? a} stackId="t" fill={COLORS[i % COLORS.length]} />)}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        <Card title="Hồ sơ kỹ năng (bài đánh giá gần nhất)">
          {Object.keys(ins.skills).length === 0 ? <p className="muted">Chưa đánh giá – hãy làm bài kiểm tra đầu vào hoặc kiểm tra tuần.</p> : (
            <>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radar}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="skill" fontSize={12} />
                    <PolarRadiusAxis domain={[0, 100]} fontSize={10} />
                    <Radar dataKey="value" stroke="#2563eb" fill="#2563eb" fillOpacity={0.35} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-sm">Chưa đánh giá: {radar.filter((r) => !r.has).map((r) => r.skill).join(", ") || "không"}. Điểm tổng hợp: <b>{ins.total ?? "chưa đủ dữ liệu"}</b> · {band.labelVi}.</p>
            </>
          )}
        </Card>
        <Card title="Kết quả kiểm tra theo thời gian">
          {assessLine.length < 1 ? <p className="muted">Chưa có bài kiểm tra có điểm tổng hợp.</p> : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={assessLine}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis domain={[0, 100]} fontSize={12} />
                  <Tooltip />
                  <Line type="monotone" dataKey="Điểm tổng hợp" stroke="#0d9488" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          {pAss.length > 0 && <p className="muted mt-2">{pAss.length} bài kiểm tra trong khoảng thời gian đã chọn.</p>}
        </Card>
        <Card title="Từ vựng theo trạng thái">
          <div className="space-y-2">
            {(Object.keys(VOCAB_STATUS_VI) as VocabStatus[]).map((s, i) => (
              <div key={s} className="flex items-center gap-2 text-sm">
                <span className="w-44">{VOCAB_STATUS_VI[s]}</span>
                <div className="h-3 flex-1 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                  <div className="h-full" style={{ width: `${(ins.vocabCounts[s] / VOCAB_BANK.length) * 100}%`, background: COLORS[i] }} />
                </div>
                <span className="w-12 text-right">{ins.vocabCounts[s]}</span>
              </div>
            ))}
          </div>
          <p className="muted mt-2">Tổng {VOCAB_BANK.length} từ/cụm từ trong giáo trình chính.</p>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Lỗi thường gặp">
          {errCounts.length === 0 ? <p className="muted">Chưa ghi nhận lỗi trong khoảng thời gian này.</p> : (
            <ul className="space-y-2">
              {errCounts.map(([c, n]) => {
                const ex = pErr.find((e) => e.category === c)!;
                return <li key={c}><b>{errorLabel(c)}</b> <span className="chip ml-1">{n} lần</span><br /><span className="text-sm"><s className="text-rose-600">{ex.wrong}</s> → <span className="text-emerald-700 dark:text-emerald-400">{ex.right}</span></span></li>;
              })}
            </ul>
          )}
        </Card>
        <Card title="Nhận xét & đề xuất">
          <ul className="list-disc space-y-1 pl-5">{ins.adviceVi.map((a) => <li key={a}>{a}</li>)}</ul>
          <p className="mt-3 text-sm">{ins.levelSuggestionVi}</p>
          <p className="mt-2 text-sm">Kế hoạch ngày tiếp theo: học <b>ngày {ins.nextDay}</b>, khoảng <b>{ins.newVocabPerDay}</b> từ mới, ôn tập <b>{ins.reviewMinutes}</b> phút.</p>
          {ins.strengths.length > 0 && <p className="mt-2 text-sm">Điểm mạnh: {ins.strengths.join(", ")}.</p>}
          <div className="mt-3"><Notice>Nhận xét được tạo từ dữ liệu học tập của bạn theo quy tắc sư phạm (không cần AI). Điểm là đánh giá nội bộ, không phải chứng chỉ CEFR.</Notice></div>
        </Card>
      </div>
    </div>
  );
}
