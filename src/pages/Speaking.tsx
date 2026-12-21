// Luyện nói: 7 chế độ – theo mẫu, hỏi đáp có gợi ý, đóng vai, tự do, phản xạ nhanh, phỏng vấn, công việc.
import { useMemo, useState } from "react";
import { ROLEPLAYS } from "@shared/curriculum/roleplays";
import { TRACKS } from "@shared/occupational";
import { seeded, shuffle } from "@shared/logic/quiz";
import { useStore, useStudyTimer } from "../lib/store";
import { learnedLessons } from "../lib/pool";
import { dialogueToRoleplay } from "../lib/lessonUtils";
import { ChatPanel, type ChatConfig } from "../components/ChatPanel";
import { DialogueView, ReflexDrill, SpeakingTask } from "../components/learning";
import { Card, Notice, PageHeader, Select, Tabs } from "../components/ui";
import { TOPICS } from "./Tutor";

type Mode = "template" | "guided" | "roleplay" | "free" | "reflex" | "interview" | "work";

export default function Speaking() {
  useStudyTimer("speaking", null, "speaking");
  const { progress, profile, ai } = useStore();
  const lessons = useMemo(() => learnedLessons(progress, profile.startDay), [progress, profile.startDay]);
  const [mode, setMode] = useState<Mode>("template");
  const [difficulty, setDifficulty] = useState<NonNullable<ChatConfig["difficulty"]>>("normal");
  const [speed, setSpeed] = useState<NonNullable<ChatConfig["speed"]>>("normal");
  const common = { difficulty, speed };
  return (
    <div>
      <PageHeader
        title="Luyện nói & hội thoại"
        subtitle="Nói to câu trả lời (bấm 🎤) hoặc gõ. Đừng sợ sai – mỗi lỗi được giải thích bằng tiếng Việt và đưa vào lịch ôn."
        actions={
          <div className="flex gap-2">
            <Select value={difficulty} onChange={setDifficulty} options={[{ value: "easy", label: "Dễ" }, { value: "normal", label: "Vừa" }, { value: "challenge", label: "Thử thách" }]} />
            <Select value={speed} onChange={setSpeed} options={[{ value: "slow", label: "AI nói chậm" }, { value: "normal", label: "AI nói bình thường" }]} />
          </div>
        }
      />
      <Tabs<Mode>
        value={mode}
        onChange={setMode}
        items={[
          { id: "template", label: "Theo mẫu" },
          { id: "guided", label: "Hỏi đáp có gợi ý" },
          { id: "roleplay", label: "Đóng vai" },
          { id: "free", label: "Tự do" },
          { id: "reflex", label: "Phản xạ nhanh" },
          { id: "interview", label: "Phỏng vấn" },
          { id: "work", label: "Công việc" },
        ]}
      />
      {!ai.enabled && ["free", "guided"].includes(mode) && (
        <div className="mb-3"><Notice tone="warn">Chế độ này hoạt động đầy đủ khi có gia sư AI. Khi chưa cấu hình, bạn vẫn được nhận xét câu theo bộ quy tắc ngữ pháp.</Notice></div>
      )}
      {mode === "template" && <Template lessons={lessons} common={common} />}
      {mode === "guided" && <Guided lessons={lessons} common={common} />}
      {mode === "roleplay" && <RolePlays common={common} maxWeek={Math.max(1, ...lessons.map((l) => l.week ?? 1))} />}
      {mode === "free" && <Free common={common} />}
      {mode === "reflex" && <Reflex lessons={lessons} />}
      {mode === "interview" && <Card><ChatPanel key="interview" config={{ mode: "interview", topic: "Phỏng vấn xin việc", roleplay: ROLEPLAYS[19], ...common }} /></Card>}
      {mode === "work" && <Work common={common} />}
    </div>
  );
}

type L = ReturnType<typeof learnedLessons>;
type Common = Pick<ChatConfig, "difficulty" | "speed">;

function Template({ lessons, common }: { lessons: L; common: Common }) {
  const withD = lessons.filter((l) => l.dialogue);
  const [day, setDay] = useState(withD[withD.length - 1].day);
  const plan = withD.find((l) => l.day === day) ?? withD[0];
  return (
    <div className="space-y-4">
      <Card>
        <Select label="Hội thoại mẫu" value={day} onChange={setDay} options={withD.map((l) => ({ value: l.day, label: `Ngày ${l.day}: ${l.dialogue!.title}` }))} />
        <p className="muted mt-2">Bước 1: nghe và nói nhại (shadowing). Bước 2: tự đóng vai B và trả lời từng lượt.</p>
        <div className="mt-3" key={day}><DialogueView d={plan.dialogue!} hideSubtitlesFirst={false} /></div>
      </Card>
      <Card title="Đóng vai theo hội thoại mẫu">
        <ChatPanel key={`tpl-${day}`} config={{ mode: "template", topic: plan.dialogue!.title, roleplay: dialogueToRoleplay(plan), ...common }} />
      </Card>
    </div>
  );
}

function Guided({ lessons, common }: { lessons: L; common: Common }) {
  const [round, setRound] = useState(0);
  const prompts = useMemo(() => shuffle(lessons.flatMap((l) => l.speaking.map((s) => ({ ...s, day: l.day }))), seeded(Date.now() % 9973)).slice(0, 4), [lessons, round]);
  const [topic, setTopic] = useState(TOPICS[0]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Đề nói từ các bài đã học" actions={<button className="btn-secondary btn-sm" onClick={() => setRound((r) => r + 1)}>Đề khác</button>}>
        <div className="space-y-3">
          {prompts.map((p) => <SpeakingTask key={p.promptVi + round} promptVi={p.promptVi} sample={p.sample} context={`Luyện nói – ngày ${p.day}`} />)}
        </div>
      </Card>
      <Card title="Hỏi đáp có gợi ý với gia sư">
        <Select label="Chủ đề" value={topic} onChange={setTopic} options={TOPICS.map((t) => ({ value: t, label: t }))} />
        <div className="mt-3"><ChatPanel key={`guided-${topic}`} config={{ mode: "guided", topic, ...common }} /></div>
      </Card>
    </div>
  );
}

function RolePlays({ common, maxWeek }: { common: Common; maxWeek: number }) {
  const list = Object.entries(ROLEPLAYS).map(([w, r]) => ({ week: Number(w), r }));
  const [week, setWeek] = useState(Math.min(maxWeek, 20));
  const rp = ROLEPLAYS[week];
  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <Card title="Chọn tình huống">
        <Select value={week} onChange={setWeek} options={list.map(({ week: w, r }) => ({ value: w, label: `Tuần ${w}: ${r.titleVi}${w > maxWeek ? " (nâng cao)" : ""}` }))} />
        <p className="mt-3">{rp.scenarioVi}</p>
        <p className="mt-2 text-sm"><b>AI:</b> {rp.aiRole} · <b>Bạn:</b> {rp.userRole}</p>
        <ul className="mt-2 list-disc pl-5 text-sm">{rp.goalsVi.map((g) => <li key={g}>{g}</li>)}</ul>
        <p className="mt-2 text-sm"><b>Mẫu câu gợi ý:</b></p>
        <ul className="text-sm italic">{rp.hints.map((h) => <li key={h}>• {h}</li>)}</ul>
      </Card>
      <Card><ChatPanel key={`rp-${week}`} config={{ mode: "roleplay", topic: rp.titleVi, roleplay: rp, ...common }} /></Card>
    </div>
  );
}

function Free({ common }: { common: Common }) {
  const [topic, setTopic] = useState(TOPICS[0]);
  return (
    <Card>
      <Select label="Chủ đề" value={topic} onChange={setTopic} options={TOPICS.map((t) => ({ value: t, label: t }))} />
      <div className="mt-3"><ChatPanel key={`free-${topic}`} config={{ mode: "free", topic, ...common }} /></div>
    </Card>
  );
}

function Reflex({ lessons }: { lessons: L }) {
  const [round, setRound] = useState(0);
  const items = useMemo(() => shuffle(lessons.flatMap((l) => l.reflex), seeded(Date.now() % 7919)).slice(0, 10), [lessons, round]);
  return (
    <Card title="Phản xạ nhanh: thấy câu tiếng Việt → nói ngay tiếng Anh" actions={<button className="btn-secondary btn-sm" onClick={() => setRound((r) => r + 1)}>Lượt mới</button>}>
      <ReflexDrill key={round} items={items} context="Luyện phản xạ nhanh" />
    </Card>
  );
}

function Work({ common }: { common: Common }) {
  const { profile } = useStore();
  const all = TRACKS.flatMap((t) => t.scenarios.map((s) => ({ t, s })));
  const preferred = all.find((x) => x.t.id === profile.track) ?? all[0];
  const [id, setId] = useState(preferred.s.id);
  const cur = all.find((x) => x.s.id === id)!;
  const rp = useMemo(() => {
    const r = dialogueToRoleplay({ dialogue: cur.s.dialogue, day: 0, objectives: [`Thực hành: ${cur.s.titleVi}`], vocab: [], listening: [], speaking: [], reflex: [], reviewDays: [], taskVi: "", title: cur.s.title, titleVi: cur.s.titleVi, type: "lesson", week: null, phase: 4 });
    return r ? { ...r, id: cur.s.id, hints: cur.s.phrases.slice(0, 4).map((p) => p.en) } : undefined;
  }, [cur]);
  return (
    <div className="space-y-4">
      <Card>
        <Select label="Tình huống công việc" value={id} onChange={setId} options={all.map((x) => ({ value: x.s.id, label: `${x.t.titleVi}: ${x.s.titleVi}` }))} />
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {cur.s.practice.map((p) => <SpeakingTask key={p.promptVi} promptVi={p.promptVi} sample={p.sample} context={`${cur.t.titleVi} – ${cur.s.titleVi}`} />)}
        </div>
      </Card>
      <Card title="Đóng vai tình huống">
        <ChatPanel key={`work-${id}`} config={{ mode: "work", topic: `${cur.t.titleVi}: ${cur.s.title}`, roleplay: rp, ...common }} />
      </Card>
    </div>
  );
}
