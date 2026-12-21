// Lộ trình 150 ngày: 5 giai đoạn, 20 tuần, ngày ôn tập/kiểm tra.
import { Link } from "react-router-dom";
import { CURRICULUM, PHASES } from "@shared/curriculum/index";
import { isUnlocked, nextDay } from "@shared/logic/adaptive";
import { useStore } from "../lib/store";
import { Card, PageHeader, ProgressBar } from "../components/ui";

const ICON: Record<string, string> = { lesson: "📖", practice: "🎭", review: "🔁", consolidation: "🧱", "monthly-test": "📝", "final-test": "🏆" };

export default function Roadmap() {
  const { progress, profile } = useStore();
  const list = Object.values(progress);
  const current = nextDay(list, profile.startDay);
  return (
    <div>
      <PageHeader title="Lộ trình 150 ngày" subtitle="5 giai đoạn · 20 tuần chính · 10 ngày củng cố và đánh giá · 5 bài kiểm tra tháng/đầu ra" />
      <div className="mb-4 flex flex-wrap gap-3 text-xs text-slate-500">
        {Object.entries({ lesson: "Bài học mới", practice: "Thực hành – đóng vai", review: "Ôn tập + kiểm tra tuần", consolidation: "Củng cố", "monthly-test": "Kiểm tra tháng", "final-test": "Kiểm tra đầu ra" }).map(([k, v]) => (
          <span key={k}>
            {ICON[k]} {v}
          </span>
        ))}
      </div>
      <div className="space-y-5">
        {PHASES.map((ph) => {
          const days = CURRICULUM.filter((d) => d.phase === ph.id);
          const done = days.filter((d) => progress[d.day]?.status === "completed").length;
          return (
            <Card key={ph.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-brand-700 dark:text-brand-300">
                    Giai đoạn {ph.id} · Ngày {ph.days[0]}–{ph.days[1]}
                  </p>
                  <h2 className="text-xl font-bold">{ph.titleVi}</h2>
                  <p className="muted">{ph.title}</p>
                </div>
                <span className="chip">
                  {done}/{days.length} ngày
                </span>
              </div>
              <ProgressBar value={(done / days.length) * 100} className="mt-2" />
              <ul className="mt-3 list-disc pl-5 text-sm text-slate-600 dark:text-slate-300">
                {ph.goalsVi.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {days.map((d) => {
                  const st = progress[d.day]?.status;
                  const open = isUnlocked(d.day, list, profile.startDay);
                  return (
                    <Link
                      key={d.day}
                      to={`/lesson/${d.day}`}
                      className={`flex items-start gap-2 rounded-xl border p-2.5 text-sm transition hover:border-brand-400 ${
                        d.day === current ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40" : st === "completed" ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20" : "border-slate-200 dark:border-slate-800"
                      } ${open ? "" : "opacity-60"}`}
                    >
                      <span className="w-8 shrink-0 font-bold text-slate-500">{d.day}</span>
                      <span className="flex-1">
                        <span className="block font-medium">
                          {ICON[d.type]} {d.titleVi}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {d.week ? `Tuần ${d.week}` : "Ngoài tuần chính"}
                          {progress[d.day]?.score != null && ` · ${progress[d.day]!.score}%`}
                        </span>
                      </span>
                      <span aria-label={st ?? (open ? "mở" : "khóa")}>{st === "completed" ? "✅" : st === "in-progress" ? "⏳" : open ? "" : "🔒"}</span>
                    </Link>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
