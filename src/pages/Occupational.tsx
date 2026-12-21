// Tiếng Anh theo nghề nghiệp – module bổ sung, khuyến nghị sau khi hoàn thành nền tảng.
import { useState } from "react";
import { TRACKS } from "@shared/occupational";
import { useStore, useStudyTimer } from "../lib/store";
import { nextDay } from "@shared/logic/adaptive";
import { Card, Notice, PageHeader } from "../components/ui";
import { DialogueView, SpeakingTask, VocabCardView } from "../components/learning";
import { SpeakButton } from "../components/speech";

export default function Occupational() {
  useStudyTimer("occupational", null, "speaking");
  const { profile, progress, updateProfile, learnCards } = useStore();
  const [id, setId] = useState(profile.track ?? TRACKS[0].id);
  const [scen, setScen] = useState(0);
  const t = TRACKS.find((x) => x.id === id) ?? TRACKS[0];
  const s = t.scenarios[Math.min(scen, t.scenarios.length - 1)];
  const reached = nextDay(Object.values(progress), profile.startDay);
  return (
    <div>
      <PageHeader title="Tiếng Anh chuyên ngành" subtitle="Module bổ sung – chọn một chuyên ngành phù hợp công việc. Không bắt buộc, không làm quá tải lộ trình chính." />
      <div className="mb-4 flex flex-wrap gap-2">
        {TRACKS.map((x) => (
          <button key={x.id} className={x.id === id ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => { setId(x.id); setScen(0); }}>
            {x.titleVi}{profile.track === x.id ? " ★" : ""}
          </button>
        ))}
      </div>
      {reached < t.recommendAfterDay && (
        <div className="mb-4"><Notice tone="warn">Khuyến nghị học module này sau ngày {t.recommendAfterDay} (bạn đang ở ngày {reached}). Bạn vẫn có thể xem trước, nhưng nên ưu tiên lộ trình chính.</Notice></div>
      )}
      <Card title={t.titleVi} actions={profile.track === t.id ? <span className="chip">Chuyên ngành của bạn ★</span> : <button className="btn-secondary btn-sm" onClick={() => updateProfile({ track: t.id })}>Chọn làm chuyên ngành của tôi</button>}>
        <p>{t.descVi}</p>
      </Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Card title={`Từ vựng chuyên ngành (${t.vocab.length})`} actions={<button className="btn-secondary btn-sm" onClick={() => learnCards(t.vocab.map((v) => v.id))}>Thêm vào lịch ôn tập</button>}>
          <div className="space-y-2">{t.vocab.map((v) => <VocabCardView key={v.id} v={v} compact />)}</div>
        </Card>
        <div className="space-y-4">
          <Card title="Tình huống">
            <div className="flex flex-wrap gap-2">
              {t.scenarios.map((x, i) => (
                <button key={x.id} className={i === scen ? "btn-primary btn-sm" : "btn-secondary btn-sm"} onClick={() => setScen(i)}>{x.titleVi}</button>
              ))}
            </div>
            <div className="mt-4" key={s.id}><DialogueView d={s.dialogue} /></div>
          </Card>
          <Card title="Mẫu câu hữu ích">
            <ul className="space-y-1">
              {s.phrases.map((p) => <li key={p.en} className="flex items-center gap-2"><SpeakButton text={p.en} /> <span className="font-medium">{p.en}</span> <span className="muted">– {p.vi}</span></li>)}
            </ul>
          </Card>
          <Card title="Thực hành nói">
            <div className="space-y-3">{s.practice.map((p) => <SpeakingTask key={s.id + p.promptVi} promptVi={p.promptVi} sample={p.sample} context={`${t.titleVi}: ${s.titleVi}`} />)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}
