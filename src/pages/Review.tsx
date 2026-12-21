// Ôn tập: thẻ từ vựng theo lịch ngắt quãng (SM-2), nghe – viết, dùng từ trong câu, ôn lỗi sai.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { STUDY_VOCAB_BY_ID as VOCAB_BY_ID } from "@shared/receptive/index";
import { prioritizeDue, todayISO } from "@shared/logic/srs";
import { bestMatch, normalize } from "@shared/logic/scoring";
import { useStore, useStudyTimer } from "../lib/store";
import { speak } from "../lib/speech";
import { Card, Empty, Notice, PageHeader, Tabs } from "../components/ui";
import { SentenceInput, VocabCardView } from "../components/learning";
import { SpeakButton } from "../components/speech";
import { correctSentence } from "../lib/correct";
import { ReceptivePractice } from "../components/ReceptivePractice";

type Mode = "cards" | "dictation" | "use" | "recog" | "errors";

export default function Review() {
  useStudyTimer("review", null, "vocabulary");
  const { cards } = useStore();
  const [mode, setMode] = useState<Mode>("cards");
  const [extra, setExtra] = useState(false);
  const queue = useMemo(() => {
    const due = prioritizeDue(Object.values(cards)).filter((c) => VOCAB_BY_ID[c.itemId]);
    if (due.length || !extra) return due;
    return Object.values(cards)
      .filter((c) => VOCAB_BY_ID[c.itemId] && c.due > todayISO())
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extra, mode]);

  return (
    <div>
      <PageHeader title="Ôn tập" subtitle="Ôn đúng lúc sắp quên – ưu tiên các từ bạn hay trả lời sai." />
      <Tabs<Mode>
        value={mode}
        onChange={setMode}
        items={[
          { id: "cards", label: `🃏 Thẻ nhớ (${queue.length})` },
          { id: "dictation", label: "🎧 Nghe – viết" },
          { id: "use", label: "✍️ Dùng từ trong câu" },
          { id: "recog", label: "👂 Từ nhận biết" },
          { id: "errors", label: "🧯 Ôn lỗi sai" },
        ]}
      />
      {mode === "recog" ? (
        <Card title="Từ nhận biết: nhìn hoặc nghe → chọn nghĩa">
          <ReceptivePractice />
        </Card>
      ) : mode !== "errors" && queue.length === 0 ? (
        <Card>
          <Empty>
            🎉 Không có thẻ nào đến hạn hôm nay.
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {Object.keys(cards).length > 0 && (
                <button className="btn-secondary btn-sm" onClick={() => setExtra(true)}>
                  Ôn thêm các từ sắp đến hạn
                </button>
              )}
              <Link className="btn-primary btn-sm" to="/today">
                Học bài hôm nay
              </Link>
            </div>
          </Empty>
        </Card>
      ) : mode === "cards" ? (
        <Flashcards ids={queue.map((c) => c.itemId)} />
      ) : mode === "dictation" ? (
        <Dictation ids={queue.map((c) => c.itemId)} />
      ) : mode === "use" ? (
        <UseInSentence ids={queue.map((c) => c.itemId)} />
      ) : (
        <ErrorReview />
      )}
    </div>
  );
}

function Flashcards({ ids }: { ids: string[] }) {
  const { gradeCard, profile } = useStore();
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  if (i >= ids.length) return <Notice tone="success">Hoàn thành {ids.length} thẻ! Lịch ôn tiếp theo đã được cập nhật.</Notice>;
  const v = VOCAB_BY_ID[ids[i]];
  const grade = (g: number) => {
    gradeCard(v.id, g);
    setFlip(false);
    setI(i + 1);
  };
  return (
    <Card>
      <p className="muted mb-2">
        Thẻ {i + 1}/{ids.length} · Nhìn từ, tự nói nghĩa và đặt câu trong đầu, rồi lật thẻ.
      </p>
      <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl bg-slate-50 p-6 text-center dark:bg-slate-800/60">
        {v.img && <div className="text-4xl">{v.img}</div>}
        <p className="mt-2 text-3xl font-bold">{v.en}</p>
        <p className="ipa mt-1">/{v.ipa}/</p>
        <div className="mt-2">
          <SpeakButton text={v.en} />
        </div>
        {flip && (
          <div className="mt-4 space-y-1">
            <p className="text-xl font-semibold text-brand-700 dark:text-brand-300">{v.vi}</p>
            <p className="italic">{v.ex}</p>
            <p className="muted">{v.exVi}</p>
          </div>
        )}
      </div>
      {!flip ? (
        <button className="btn-primary mt-4 w-full" onClick={() => { setFlip(true); speak(v.ex, { accent: profile.accent, rate: profile.speechRate }); }}>
          Lật thẻ
        </button>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button className="btn-danger" onClick={() => grade(1)}>Quên</button>
          <button className="btn-secondary" onClick={() => grade(3)}>Nhớ nhưng khó</button>
          <button className="btn-primary" onClick={() => grade(4)}>Nhớ</button>
          <button className="btn-secondary" onClick={() => grade(5)}>Rất dễ</button>
        </div>
      )}
    </Card>
  );
}

function Dictation({ ids }: { ids: string[] }) {
  const { gradeCard, profile } = useStore();
  const [i, setI] = useState(0);
  const [text, setText] = useState("");
  const [res, setRes] = useState<boolean | null>(null);
  if (i >= ids.length) return <Notice tone="success">Hoàn thành phần nghe – viết!</Notice>;
  const v = VOCAB_BY_ID[ids[i]];
  return (
    <Card>
      <p className="muted mb-2">
        {i + 1}/{ids.length} · Nghe và viết lại từ/cụm từ bạn nghe được.
      </p>
      <div className="flex gap-2">
        <button className="btn-primary" onClick={() => speak(v.en, { accent: profile.accent, rate: profile.speechRate })}>🔈 Nghe</button>
        <button className="btn-secondary" onClick={() => speak(v.en, { accent: profile.accent, rate: 0.6 })}>🐢 Nghe chậm</button>
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (res !== null) return;
          const ok = normalize(text) === normalize(v.en) || bestMatch(text, [v.en]).score >= 0.99;
          setRes(ok);
          gradeCard(v.id, ok ? 4 : 1);
        }}
      >
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Viết điều bạn nghe được" autoFocus />
        <button className="btn-primary" disabled={!text.trim() || res !== null}>Kiểm tra</button>
      </form>
      {res !== null && (
        <div className="mt-3">
          <p className={res ? "text-emerald-600" : "text-rose-600"}>{res ? "✓ Chính xác!" : "✗ Chưa đúng."}</p>
          <VocabCardView v={v} />
          <button className="btn-primary mt-3" onClick={() => { setI(i + 1); setText(""); setRes(null); }}>Tiếp →</button>
        </div>
      )}
    </Card>
  );
}

function UseInSentence({ ids }: { ids: string[] }) {
  const { markCardsUsed, gradeCard, addErrors } = useStore();
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (i >= ids.length) return <Notice tone="success">Tuyệt vời! Dùng từ trong câu của chính mình là cách nhớ lâu nhất.</Notice>;
  const v = VOCAB_BY_ID[ids[i]];
  return (
    <Card>
      <p className="muted">
        {i + 1}/{ids.length} · Tự đặt một câu có dùng: <b>{v.en}</b> ({v.vi}). Từ được dùng đúng sẽ chuyển dần sang trạng thái “Dùng được trong giao tiếp”.
      </p>
      <p className="mt-1 text-sm italic text-slate-500">Ví dụ: {v.ex}</p>
      <div className="mt-3">
        <SentenceInput
          onSubmit={async (t) => {
            const has = normalize(t).includes(normalize(v.en).split(" ")[0]);
            const { feedback } = await correctSentence(t, { context: `Đặt câu với "${v.en}"` });
            if (feedback.errors.length) addErrors(feedback.errors.map((e) => ({ ...e, source: "review" })));
            const ok = has && feedback.errors.length === 0;
            if (ok) {
              markCardsUsed([v.id]);
              gradeCard(v.id, 5);
            }
            setMsg({ ok, text: ok ? `✓ Câu tốt: “${feedback.corrected}”` : !has ? `Câu chưa có từ “${v.en}”. Hãy thử lại.` : `Gần đúng! Câu sửa: “${feedback.corrected}”. ${feedback.explanationVi}` });
          }}
        />
      </div>
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-600" : "text-amber-600"}`}>{msg.text}</p>}
      <button className="btn-ghost btn-sm mt-3" onClick={() => { setI(i + 1); setMsg(null); }}>Từ tiếp theo →</button>
    </Card>
  );
}

function ErrorReview() {
  const { errors } = useStore();
  const items = useMemo(() => {
    const seen = new Set<string>();
    return errors.filter((e) => e.wrong && e.right && !seen.has(e.wrong) && seen.add(e.wrong)).slice(0, 15);
  }, [errors]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<string | null>(null);
  if (!items.length) return <Card><Empty>Chưa có lỗi sai nào được ghi nhận. Lỗi sẽ được lưu khi bạn làm bài nói, phản xạ hoặc trò chuyện với gia sư.</Empty></Card>;
  if (i >= items.length) return <Notice tone="success">Đã ôn {items.length} lỗi sai gần đây!</Notice>;
  const e = items[i];
  return (
    <Card>
      <p className="muted">
        {i + 1}/{items.length} · Câu/cụm này có lỗi. Hãy viết lại cho đúng.
      </p>
      <p className="mt-2 text-xl text-rose-600 dark:text-rose-400">{e.wrong}</p>
      {ans === null ? (
        <div className="mt-3">
          <SentenceInput onSubmit={setAns} placeholder="Viết lại cho đúng" />
          <button className="btn-ghost btn-sm mt-2" onClick={() => setAns("")}>Xem đáp án</button>
        </div>
      ) : (
        <div className="mt-3 space-y-2 text-sm">
          {ans && <p className={bestMatch(ans, [e.right]).score >= 0.8 ? "text-emerald-600" : "text-amber-600"}>Bạn viết: “{ans}”</p>}
          <p className="flex items-center gap-2">
            Đúng: <b className="text-base">{e.right}</b> <SpeakButton text={e.right} />
          </p>
          <p>💡 {e.explainVi}</p>
          <button className="btn-primary" onClick={() => { setI(i + 1); setAns(null); }}>Tiếp →</button>
        </div>
      )}
    </Card>
  );
}
