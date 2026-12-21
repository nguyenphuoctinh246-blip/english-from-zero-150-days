// Gia sư AI song ngữ: chọn chế độ, chủ đề, độ khó, tốc độ; xem/xóa lịch sử hội thoại.
import { useEffect, useState } from "react";
import { ROLEPLAYS } from "@shared/curriculum/roleplays";
import { askConfirm } from "../components/ConfirmHost";
import { useStore, useStudyTimer } from "../lib/store";
import { api } from "../lib/api";
import { ChatPanel, type ChatConfig } from "../components/ChatPanel";
import { Card, Notice, PageHeader, Select } from "../components/ui";

export const TOPICS = [
  "Giới thiệu bản thân", "Gia đình", "Mua sắm", "Nhà hàng", "Khách sạn", "Sân bay", "Hỏi đường",
  "Gọi điện thoại", "Công việc", "Giao tiếp với đồng nghiệp", "Giao tiếp với người nước ngoài",
];
const MODES = [
  { value: "free", label: "Hội thoại tự do" },
  { value: "guided", label: "Hỏi đáp có gợi ý" },
  { value: "explain", label: "Hỏi gia sư về ngữ pháp / từ vựng (tiếng Việt)" },
  { value: "interview", label: "Phỏng vấn giả lập" },
  { value: "work", label: "Giao tiếp trong công việc" },
];

interface Conv { id: number; startedAt: string; updatedAt: string; mode: string; topic: string; messages: { role: string; content: string }[] }

export default function Tutor() {
  useStudyTimer("tutor", null, "speaking");
  const { ai, refreshAi } = useStore();
  const [mode, setMode] = useState("free");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [difficulty, setDifficulty] = useState<NonNullable<ChatConfig["difficulty"]>>("normal");
  const [speed, setSpeed] = useState<NonNullable<ChatConfig["speed"]>>("normal");
  const [session, setSession] = useState(0);
  const [history, setHistory] = useState<Conv[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const loadHistory = () => api.get<Conv[]>("/api/conversations").then(setHistory).catch(() => setHistory([]));
  useEffect(() => { refreshAi(); loadHistory(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const config: ChatConfig = {
    mode, topic, difficulty, speed,
    roleplay: mode === "interview" ? ROLEPLAYS[19] : undefined,
  };
  return (
    <div>
      <PageHeader title="Gia sư AI" subtitle="Gia sư hỏi bằng tiếng Anh, giải thích bằng tiếng Việt, gợi ý trước khi đưa đáp án và yêu cầu bạn nói lại câu đúng." />
      <div className="mb-4">
        {ai.enabled ? (
          <Notice tone="success">Gia sư AI đang hoạt động ({ai.model}). Đã dùng hôm nay: {ai.usedToday}{ai.limit ? `/${ai.limit}` : ""} lượt.{!ai.limit && " " + ai.message}</Notice>
        ) : (
          <Notice tone="warn">{ai.message || "Chưa cấu hình gia sư AI."} Bạn vẫn có thể viết câu để được nhận xét theo bộ quy tắc ngữ pháp (chế độ cơ bản). Xem <b>Cài đặt → Gia sư AI</b>.</Notice>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card title="Thiết lập buổi trò chuyện">
          <div className="space-y-3">
            <Select label="Chế độ" value={mode} onChange={(v) => { setMode(v); setSession((s) => s + 1); }} options={MODES} />
            <Select label="Chủ đề" value={topic} onChange={(v) => { setTopic(v); setSession((s) => s + 1); }} options={TOPICS.map((t) => ({ value: t, label: t }))} />
            <Select label="Độ khó" value={difficulty} onChange={setDifficulty} options={[{ value: "easy", label: "Dễ (câu rất ngắn, nhiều tiếng Việt)" }, { value: "normal", label: "Vừa" }, { value: "challenge", label: "Thử thách (ít tiếng Việt)" }]} />
            <Select label="Tốc độ đọc của AI" value={speed} onChange={setSpeed} options={[{ value: "slow", label: "Chậm" }, { value: "normal", label: "Bình thường" }]} />
            <button className="btn-secondary w-full" onClick={() => { setSession((s) => s + 1); loadHistory(); }}>Bắt đầu cuộc trò chuyện mới</button>
          </div>
        </Card>
        <Card>
          <ChatPanel key={`${session}-${mode}-${topic}`} config={config} onTurn={loadHistory} />
        </Card>
      </div>
      <Card title="Lịch sử hội thoại (lưu trên máy của bạn)" className="mt-4" actions={history && history.length > 0 ? (
        <button className="btn-danger btn-sm" onClick={async () => { if (await askConfirm("Xóa toàn bộ lịch sử hội thoại?")) { await api.del("/api/conversations").catch(() => null); loadHistory(); } }}>Xóa tất cả</button>
      ) : undefined}>
        {!history ? <p className="muted">Đang tải…</p> : history.length === 0 ? <p className="muted">Chưa có hội thoại nào được lưu.</p> : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {history.map((c) => (
              <li key={c.id} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button className="text-left" onClick={() => setOpen(open === c.id ? null : c.id)}>
                    <b>{c.topic}</b> <span className="chip ml-1">{MODES.find((m) => m.value === c.mode)?.label ?? c.mode}</span>
                    <span className="muted ml-2">{new Date(c.updatedAt).toLocaleString("vi-VN")} · {c.messages.length} tin nhắn</span>
                  </button>
                  <button className="btn-ghost btn-sm" onClick={async () => { await api.del(`/api/conversations/${c.id}`).catch(() => null); loadHistory(); }}>Xóa</button>
                </div>
                {open === c.id && (
                  <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-2 text-sm dark:bg-slate-800/50">
                    {c.messages.map((m, i) => <p key={i} className="whitespace-pre-wrap"><b>{m.role === "user" ? "Bạn" : "Gia sư"}:</b> {m.content}</p>)}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
