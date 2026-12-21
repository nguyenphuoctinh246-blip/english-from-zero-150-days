// Kho từ vựng theo ngày/chủ đề/trạng thái ghi nhớ.
import { useMemo, useState } from "react";
import { PHASES, VOCAB_BANK } from "@shared/curriculum/index";
import { TRACKS } from "@shared/occupational";
import { cardStatus } from "@shared/logic/srs";
import { VOCAB_STATUS_VI, type VocabStatus } from "@shared/types";
import { useStore, useStudyTimer } from "../lib/store";
import { Card, Empty, PageHeader, ProgressBar, Select, Stat, Tabs } from "../components/ui";
import { RECEPTIVE_BANK, RECEPTIVE_TOPICS, STUDY_VOCAB, VOCAB_TARGET, isRecognized, vocabularySize } from "@shared/receptive/index";
import { phaseOf } from "@shared/curriculum/index";
import { nextDay } from "@shared/logic/adaptive";
import { ReceptivePractice } from "../components/ReceptivePractice";
import { SpeakButton } from "../components/speech";
import { VocabCardView } from "../components/learning";

export default function Vocabulary() {
  const [tab, setTab] = useState<"active" | "receptive">("active");
  const { cards } = useStore();
  const size = useMemo(() => vocabularySize(cards), [cards]);
  return (
    <div>
      <PageHeader title="Từ vựng" subtitle="Học theo cụm và ngữ cảnh. Từ chủ động: dùng được khi nói; từ nhận biết: hiểu được khi nghe/đọc." />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="muted">Vốn từ đã đo được</p>
            <p className="text-2xl font-semibold">{size.total} <span className="text-base font-normal text-slate-500">/ mục tiêu {VOCAB_TARGET.min.toLocaleString("vi-VN")}–{VOCAB_TARGET.max.toLocaleString("vi-VN")}</span></p>
            <p className="muted">Chủ động (đã ghi nhớ): {size.active} · trong đó dùng được khi nói: {size.used} · Nhận biết: {size.receptive} · Chương trình có {size.available.toLocaleString("vi-VN")} từ/cụm từ khác nhau</p>
          </div>
          <div className="w-full sm:w-64"><ProgressBar value={(size.total / VOCAB_TARGET.min) * 100} /></div>
        </div>
      </Card>
      <Tabs value={tab} onChange={setTab} items={[{ id: "active", label: `Từ học chủ động (${STUDY_VOCAB.length})` }, { id: "receptive", label: `Từ nhận biết (${RECEPTIVE_BANK.length})` }]} />
      {tab === "active" ? <ActiveVocabulary /> : <ReceptiveVocabulary />}
    </div>
  );
}

function ActiveVocabulary() {
  useStudyTimer("vocab", null, "vocabulary");
  const { cards } = useStore();
  const [q, setQ] = useState("");
  const [phase, setPhase] = useState<number>(0);
  const [status, setStatus] = useState<VocabStatus | "all">("all");
  const [limit, setLimit] = useState(40);
  const all = useMemo(() => [...VOCAB_BANK, ...TRACKS.flatMap((t) => t.vocab)], []);
  const counts = useMemo(() => {
    const c: Record<string, number> = { new: 0, learning: 0, due: 0, memorized: 0, used: 0 };
    for (const v of VOCAB_BANK) c[cardStatus(cards[v.id])]++;
    return c;
  }, [cards]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all.filter((v) => {
      if (phase === 6 ? v.day !== 0 : phase && (v.day === 0 || v.day < PHASES[phase - 1].days[0] || v.day > PHASES[phase - 1].days[1])) return false;
      if (status !== "all" && cardStatus(cards[v.id]) !== status) return false;
      return !n || v.en.toLowerCase().includes(n) || v.vi.toLowerCase().includes(n) || v.topic.toLowerCase().includes(n);
    });
  }, [all, q, phase, status, cards]);

  return (
    <div>
      <p className="muted mb-3">{VOCAB_BANK.length} từ & cụm từ trong 100 bài học + {all.length - VOCAB_BANK.length} từ chuyên ngành. Thống kê trạng thái tính theo từ trong bài học.</p>
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(Object.keys(VOCAB_STATUS_VI) as VocabStatus[]).map((s) => (
          <button key={s} className="text-left" onClick={() => setStatus(status === s ? "all" : s)}>
            <Stat label={VOCAB_STATUS_VI[s]} value={counts[s]} hint={status === s ? "● đang lọc" : undefined} />
          </button>
        ))}
      </div>
      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="sm:col-span-1">
            <span className="label">Tìm kiếm</span>
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tiếng Anh, tiếng Việt hoặc chủ đề" />
          </label>
          <Select label="Giai đoạn" value={phase} onChange={setPhase} options={[{ value: 0, label: "Tất cả" }, ...PHASES.map((p) => ({ value: p.id, label: `GĐ ${p.id}: ${p.titleVi}` })), { value: 6, label: "Tiếng Anh chuyên ngành" }]} />
          <Select<VocabStatus | "all"> label="Trạng thái" value={status} onChange={setStatus} options={[{ value: "all", label: "Tất cả" }, ...(Object.keys(VOCAB_STATUS_VI) as VocabStatus[]).map((s) => ({ value: s, label: VOCAB_STATUS_VI[s] }))]} />
        </div>
      </Card>
      <p className="muted mb-2">{list.length} kết quả</p>
      {list.length === 0 ? (
        <Empty>Không có từ nào phù hợp.</Empty>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {list.slice(0, limit).map((v) => (
            <div key={v.id} className="relative">
              <VocabCardView v={v} />
              <span className="absolute bottom-2 right-3 text-[11px] text-slate-400">
                {v.day ? `Ngày ${v.day}` : v.topic} · {VOCAB_STATUS_VI[cardStatus(cards[v.id])]}
              </span>
            </div>
          ))}
        </div>
      )}
      {list.length > limit && (
        <button className="btn-secondary mt-4 w-full" onClick={() => setLimit(limit + 60)}>
          Xem thêm ({list.length - limit})
        </button>
      )}
    </div>
  );
}

function ReceptiveVocabulary() {
  useStudyTimer("vocab", null, "vocabulary");
  const { cards, progress, profile } = useStore();
  const phase = phaseOf(nextDay(Object.values(progress), profile.startDay));
  const [topic, setTopic] = useState(RECEPTIVE_TOPICS[0].topic);
  const [practice, setPractice] = useState(false);
  const t = RECEPTIVE_TOPICS.find((x) => x.topic === topic)!;
  const items = RECEPTIVE_BANK.filter((v) => v.topic === topic);
  return (
    <div className="space-y-4">
      <Card title="Luyện từ nhận biết" actions={<button className="btn-primary btn-sm" onClick={() => setPractice((p) => !p)}>{practice ? "Đóng" : "Bắt đầu luyện (10 từ)"}</button>}>
        <p className="muted">Các từ thông dụng bạn cần HIỂU khi nghe và đọc. Mở dần theo giai đoạn (hiện mở đến giai đoạn {phase}). Mỗi lượt: nhìn hoặc chỉ nghe từ → chọn nghĩa; trả lời đúng 2 lần liên tiếp = nhận biết được.</p>
        {practice && <div className="mt-4"><ReceptivePractice /></div>}
      </Card>
      <Card>
        <Select label="Chủ đề" value={topic} onChange={setTopic} options={RECEPTIVE_TOPICS.map((x) => ({ value: x.topic, label: `GĐ ${x.phase}: ${x.topic}${x.phase > phase ? " 🔒" : ""}` }))} />
        {t.phase > phase && <p className="muted mt-2">Chủ đề này thuộc giai đoạn {t.phase} – bạn có thể xem trước; phần luyện sẽ mở khi bạn học tới giai đoạn này.</p>}
        <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
              <SpeakButton text={v.en} />
              <b>{v.en}</b> <span className="ipa">/{v.ipa}/</span> <span className="chip">{v.pos}</span> <span>{v.vi}</span>
              <span className="muted w-full pl-9 sm:w-auto sm:pl-0">– {v.ex} ({v.exVi})</span>
              {isRecognized(cards[v.id]) && <span className="ml-auto text-emerald-600">✓ nhận biết</span>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
