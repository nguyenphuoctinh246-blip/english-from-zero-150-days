// Bài kiểm tra đầu vào – dùng trong màn hình chào mừng và màn hình Kiểm tra năng lực.
import { useState } from "react";
import { PLACEMENT, scorePlacement, type PlacementOutcome } from "@shared/placement";
import { bestMatch } from "@shared/logic/scoring";
import { SpeakButton, MicButton } from "./speech";
import { ProgressBar } from "./ui";

export function PlacementTest({ onDone }: { onDone: (o: PlacementOutcome) => void }) {
  const [i, setI] = useState(0);
  const [results, setResults] = useState<number[]>([]);
  const [text, setText] = useState("");
  const item = PLACEMENT[i];
  const next = (r: number) => {
    const all = [...results, r];
    setText("");
    if (i + 1 >= PLACEMENT.length) onDone(scorePlacement(all));
    else {
      setResults(all);
      setI(i + 1);
    }
  };
  return (
    <div>
      <div className="mb-3 flex items-center gap-3 text-sm text-slate-500">
        <span>
          Câu {i + 1}/{PLACEMENT.length}
        </span>
        <ProgressBar value={(i / PLACEMENT.length) * 100} />
      </div>
      {item.kind === "mcq" && (
        <>
          <p className="text-lg font-semibold">{item.q}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {item.options.map((o, k) => (
              <button key={k} className="btn-secondary justify-start" onClick={() => next(k === item.answer ? 1 : 0)}>
                {o}
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind === "listen" && (
        <>
          <p className="flex items-center gap-2 text-lg font-semibold">
            🎧 Nghe và trả lời <SpeakButton text={item.audio} label="Nghe" small={false} />
          </p>
          <p className="mt-2">{item.q}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {item.options.map((o, k) => (
              <button key={k} className="btn-secondary justify-start" onClick={() => next(k === item.answer ? 1 : 0)}>
                {o}
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind === "translate" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const s = bestMatch(text, item.answers).score;
            next(s >= 0.85 ? 1 : s >= 0.6 ? 0.5 : 0);
          }}
        >
          <p className="text-lg font-semibold">Nói hoặc viết bằng tiếng Anh:</p>
          <p className="mt-1 text-xl">“{item.vi}”</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Câu tiếng Anh của bạn" />
            <MicButton onText={setText} onInterim={setText} />
          </div>
          <div className="mt-3 flex gap-2">
            <button className="btn-primary" type="submit" disabled={!text.trim()}>
              Tiếp
            </button>
            <button type="button" className="btn-ghost" onClick={() => next(0)}>
              Tôi chưa biết
            </button>
          </div>
        </form>
      )}
      {item.kind !== "translate" && (
        <button className="btn-ghost btn-sm mt-3" onClick={() => next(0)}>
          Tôi chưa biết – bỏ qua
        </button>
      )}
    </div>
  );
}
