// Trang chủ: bài hôm nay, tiến độ, ôn tập, nhận xét và đề xuất.
import { IS_ARTIFACT } from "../lib/platform";
import { Link } from "react-router-dom";
import { getDay, VOCAB_BANK } from "@shared/curriculum/index";
import { analyze } from "@shared/logic/adaptive";
import { internalBand } from "@shared/logic/scoring";
import { useStore } from "../lib/store";
import { VOCAB_TARGET, vocabularySize } from "@shared/receptive/index";
import { Card, Notice, ProgressBar, Stat } from "../components/ui";

export default function Home() {
  const { profile, progress, cards, errors, sessions, assessments, ai } = useStore();
  const ins = analyze({ profile, progress: Object.values(progress), cards: Object.values(cards), errors, sessions, assessments }, VOCAB_BANK.map((v) => v.id));
  const vs = vocabularySize(cards);
  const today = getDay(ins.nextDay)!;
  const p = progress[ins.nextDay];
  const band = internalBand(ins.total);
  const tomorrow = getDay(Math.min(150, ins.nextDay + 1))!;
  const hello = new Date().getHours() < 12 ? "Chào buổi sáng" : new Date().getHours() < 18 ? "Chào buổi chiều" : "Chào buổi tối";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="h1">
          {hello}
          {profile.name ? `, ${profile.name}` : ""}! 👋
        </h1>
        <p className="muted mt-1">Mục tiêu hôm nay: {profile.minutesPerDay} phút · Chuỗi học liên tục: {ins.streak} ngày</p>
      </div>

      <Card className="border-brand-200 bg-gradient-to-br from-brand-50 to-white dark:border-brand-900 dark:from-brand-950/50 dark:to-slate-900">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700 dark:text-brand-300">Bài học hôm nay · Ngày {today.day}/150</p>
        <h2 className="mt-1 text-2xl font-bold">{today.titleVi}</h2>
        <p className="text-slate-600 dark:text-slate-300">{today.title}</p>
        <ul className="mt-3 list-disc space-y-0.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
          {today.objectives.slice(0, 3).map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link to={`/lesson/${today.day}`} className="btn-primary px-6 py-3 text-base">
            {p?.status === "in-progress" ? "Tiếp tục học →" : "Bắt đầu học →"}
          </Link>
          {ins.dueCount > 0 && (
            <Link to="/review" className="btn-secondary">
              🔁 Ôn {ins.dueCount} thẻ đến hạn
            </Link>
          )}
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tiến độ 150 ngày" value={`${ins.completedDays}/150`} hint={<ProgressBar value={(ins.completedDays / 150) * 100} className="mt-2" />} />
        <Stat label="Vốn từ đã đo được" value={vs.total} hint={`Chủ động ${vs.active} · nhận biết ${vs.receptive} · mục tiêu ${VOCAB_TARGET.min}–${VOCAB_TARGET.max}`} />
        <Stat label="Tổng thời gian học" value={`${Math.round(ins.totalMinutes)} phút`} hint={`${ins.daysStudied} ngày có học`} />
        <Stat label="Điểm năng lực (nội bộ)" value={ins.total ?? "—"} hint={band.labelVi} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="💬 Nhận xét & đề xuất">
          <ul className="space-y-2 text-sm">
            {ins.adviceVi.map((a) => (
              <li key={a}>• {a}</li>
            ))}
          </ul>
          <p className="muted mt-3">{ins.levelSuggestionVi}</p>
        </Card>
        <Card title="📅 Kế hoạch tiếp theo">
          <p className="text-sm">
            <b>Hôm nay:</b> Ngày {today.day} – {today.titleVi}
          </p>
          <p className="mt-1 text-sm">
            <b>Ngày mai:</b> Ngày {tomorrow.day} – {tomorrow.titleVi}
          </p>
          <p className="mt-1 text-sm">
            <b>Ôn tập:</b> ~{ins.reviewMinutes} phút · từ mới mỗi ngày: {ins.newVocabPerDay}
          </p>
          {ins.topErrors[0] && (
            <p className="mt-1 text-sm">
              <b>Lỗi cần chú ý:</b> {ins.topErrors[0].label} ({ins.topErrors[0].count} lần)
            </p>
          )}
          <Link to="/reports" className="btn-ghost btn-sm mt-3">
            Xem báo cáo chi tiết →
          </Link>
        </Card>
      </div>

      {!ai.enabled && (
        <Notice>
          Bạn đang dùng <b>chế độ cơ bản</b> ({IS_ARTIFACT ? "chưa cho phép trang này dùng Claude" : "không cần Internet/API"}): đầy đủ bài học, ôn tập, nghe, phát âm, kịch bản đóng vai và nhận xét lỗi theo quy tắc. Để có gia sư AI hội thoại tự do, xem <Link className="underline" to="/settings">Cài đặt → Gia sư AI</Link>.
        </Notice>
      )}
    </div>
  );
}
