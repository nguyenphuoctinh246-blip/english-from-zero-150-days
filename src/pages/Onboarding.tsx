// Màn hình chào mừng: khai báo thông tin, mục tiêu, thời lượng, giọng, kiểm tra đầu vào hoặc bắt đầu A0.
import { IS_ARTIFACT } from "../lib/platform";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../lib/store";
import { PlacementTest } from "../components/PlacementTest";
import { Card, Notice, Select } from "../components/ui";
import type { PlacementOutcome } from "@shared/placement";
import { todayISO } from "@shared/logic/srs";
import type { Profile } from "@shared/types";

const GOALS = ["Giao tiếp trong công việc", "Giao tiếp khi đi du lịch", "Phỏng vấn xin việc / thăng tiến", "Làm việc với chuyên gia nước ngoài", "Giúp con học / tự học lại từ đầu"];
const JOBS = ["Nhân viên văn phòng", "Kỹ sư", "Cán bộ quản lý", "Công nhân kỹ thuật / sản xuất", "Kinh doanh / bán hàng", "QA/QC", "Bảo trì thiết bị", "Khác"];

export default function Onboarding() {
  const { profile, updateProfile, addAssessment } = useStore();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Partial<Profile>>({ name: profile.name, occupation: profile.occupation || JOBS[0], goal: profile.goal || GOALS[0], minutesPerDay: profile.minutesPerDay, accent: profile.accent, level: profile.level });
  const [outcome, setOutcome] = useState<PlacementOutcome | null>(null);

  const finish = async (extra: Partial<Profile>) => {
    await updateProfile({ ...p, ...extra, onboarded: true, startDate: todayISO() });
    nav(`/lesson/${extra.startDay ?? 1}`);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4 py-8">
      <div className="mb-6 text-center">
        <p className="text-3xl font-extrabold text-brand-700 dark:text-brand-300">ENGLISH FROM ZERO</p>
        <p className="text-sm font-semibold tracking-[0.3em] text-slate-400">150 DAYS</p>
        <p className="mt-3 text-slate-600 dark:text-slate-300">Học được – Nhớ được – Nói được – Dùng được</p>
      </div>

      {step === 0 && (
        <Card title="Chào mừng bạn! 👋">
          <p>Chương trình giúp người Việt trưởng thành học tiếng Anh từ con số 0 hướng đến giao tiếp cơ bản (A2) trong khoảng 5 tháng, 15–60 phút mỗi ngày.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
            <li>150 ngày học có nội dung đầy đủ: từ vựng, phát âm, ngữ pháp, nghe, nói, phản xạ, hội thoại.</li>
            <li>{IS_ARTIFACT ? "Gia sư AI song ngữ dùng tài khoản Claude của bạn (không cần cài đặt) – hoặc chế độ cơ bản không cần AI." : "Gia sư AI song ngữ (cần cấu hình API key) – hoặc chế độ cơ bản không cần AI."}</li>
            <li>Ôn tập ngắt quãng, báo cáo tiến bộ, kiểm tra hằng tuần và hằng tháng.</li>
          </ul>
          <Notice tone="info">
            <span className="mt-3 block">Sai là một phần của việc học. Ở đây không ai chấm điểm bạn – hãy mạnh dạn nói!</span>
          </Notice>
          <button className="btn-primary mt-4 w-full" onClick={() => setStep(1)}>
            Bắt đầu thiết lập (2 phút)
          </button>
        </Card>
      )}

      {step === 1 && (
        <Card title="1. Thông tin của bạn">
          <div className="grid gap-3">
            <label>
              <span className="label">Tên gọi (để gia sư xưng hô)</span>
              <input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Ví dụ: Minh" />
            </label>
            <Select label="Nghề nghiệp" value={p.occupation!} onChange={(v) => setP({ ...p, occupation: v })} options={JOBS.map((j) => ({ value: j, label: j }))} />
            <Select label="Mục tiêu học chính" value={p.goal!} onChange={(v) => setP({ ...p, goal: v })} options={GOALS.map((j) => ({ value: j, label: j }))} />
            <Select
              label="Trình độ hiện tại (tự đánh giá)"
              value={p.level!}
              onChange={(v) => setP({ ...p, level: v })}
              options={[
                { value: "A0", label: "Chưa biết gì / mất gốc hoàn toàn (A0)" },
                { value: "A1", label: "Biết chút ít, nói được vài câu đơn giản (A1)" },
                { value: "A2", label: "Giao tiếp cơ bản được nhưng chưa tự tin (A2)" },
              ]}
            />
          </div>
          <div className="mt-4 flex justify-between">
            <button className="btn-ghost" onClick={() => setStep(0)}>← Quay lại</button>
            <button className="btn-primary" onClick={() => setStep(2)}>Tiếp →</button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="2. Thời gian và giọng đọc">
          <p className="label">Mỗi ngày bạn học được bao lâu?</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([15, 30, 45, 60] as const).map((m) => (
              <button key={m} className={p.minutesPerDay === m ? "btn-primary" : "btn-secondary"} onClick={() => setP({ ...p, minutesPerDay: m })}>
                {m} phút
              </button>
            ))}
          </div>
          <p className="muted mt-2">Khuyến nghị 45–60 phút. Chế độ 15 phút chia mỗi bài thành 2 buổi. Có thể thay đổi bất cứ lúc nào.</p>
          <p className="label mt-4">Giọng đọc mẫu</p>
          <div className="grid grid-cols-2 gap-2">
            <button className={p.accent === "en-US" ? "btn-primary" : "btn-secondary"} onClick={() => setP({ ...p, accent: "en-US" })}>🇺🇸 Anh – Mỹ</button>
            <button className={p.accent === "en-GB" ? "btn-primary" : "btn-secondary"} onClick={() => setP({ ...p, accent: "en-GB" })}>🇬🇧 Anh – Anh</button>
          </div>
          <p className="muted mt-2">Giọng đọc dùng bộ đọc có sẵn trên thiết bị của bạn; chất lượng phụ thuộc trình duyệt/hệ điều hành.</p>
          <div className="mt-4 flex justify-between">
            <button className="btn-ghost" onClick={() => setStep(1)}>← Quay lại</button>
            <button className="btn-primary" onClick={() => setStep(3)}>Tiếp →</button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="3. Chọn điểm bắt đầu">
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="card text-left hover:border-brand-400" onClick={() => finish({ startDay: 1, level: "A0", placementDone: false })}>
              <p className="text-lg font-semibold">🌱 Bắt đầu từ A0</p>
              <p className="muted mt-1">Học từ Ngày 1: bảng chữ cái, phát âm, chào hỏi. Phù hợp người mất gốc.</p>
            </button>
            <button className="card text-left hover:border-brand-400" onClick={() => setStep(4)}>
              <p className="text-lg font-semibold">📝 Làm bài kiểm tra đầu vào</p>
              <p className="muted mt-1">21 câu, khoảng 10 phút: từ vựng, ngữ pháp, nghe, phản xạ. Hệ thống gợi ý điểm bắt đầu.</p>
            </button>
          </div>
          <button className="btn-ghost mt-4" onClick={() => setStep(2)}>← Quay lại</button>
        </Card>
      )}

      {step === 4 && !outcome && (
        <Card title="Kiểm tra đầu vào">
          <PlacementTest
            onDone={(o) => {
              setOutcome(o);
              addAssessment({ kind: "placement", day: null, skills: o.skills, total: null, detail: { score: o.score } });
            }}
          />
        </Card>
      )}

      {step === 4 && outcome && (
        <Card title="Kết quả kiểm tra đầu vào">
          <p className="text-4xl font-bold">{outcome.score}/100</p>
          <p className="mt-2">{outcome.explanationVi}</p>
          <p className="muted mt-2">Đây là ước lượng nội bộ để chọn điểm bắt đầu, không phải chứng nhận trình độ CEFR chính thức.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => finish({ startDay: outcome.suggestedStartDay, level: outcome.level, placementDone: true, placementScore: outcome.score })}>
              Bắt đầu từ Ngày {outcome.suggestedStartDay} (gợi ý)
            </button>
            {outcome.suggestedStartDay !== 1 && (
              <button className="btn-secondary" onClick={() => finish({ startDay: 1, level: outcome.level, placementDone: true, placementScore: outcome.score })}>
                Vẫn học từ Ngày 1
              </button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
