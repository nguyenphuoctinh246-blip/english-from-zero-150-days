// Các nút giọng nói dùng chung: nghe mẫu, nói (nhận dạng), ghi âm & nghe lại.
import { claudeKnown, IS_ARTIFACT, useClaudeCaps } from "../lib/platform";

export const NO_DICTATION_VI =
  "Trên Claude, nói thành chữ dùng tính năng đọc chính tả của Claude và chỉ có trên Chrome hoặc Edge trên máy tính, hoặc cửa sổ chính của ứng dụng Claude cho máy tính (bản mới). Safari, Firefox và ứng dụng Claude trên điện thoại chưa hỗ trợ – hãy mở trang bằng Chrome/Edge trên máy tính, hoặc gõ câu trả lời (vẫn được nhận xét đầy đủ).";
import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import {
  giveSessionRecordConsent,
  giveSttConsent,
  hasSessionRecordConsent,
  hasSttConsent,
  listen,
  recordSupported,
  saveRecording,
  speak,
  startRecording,
  sttSupported,
  ttsSupported,
  type ActiveRecording,
} from "../lib/speech";

export function SpeakButton({ text, label, small = true, rate }: { text: string; label?: string; small?: boolean; rate?: number }) {
  const { profile } = useStore();
  const [playing, setPlaying] = useState(false);
  if (!ttsSupported()) return null;
  return (
    <button
      type="button"
      className={`btn-secondary ${small ? "btn-sm" : ""}`}
      aria-label={`Nghe: ${text}`}
      title="Nghe phát âm mẫu"
      onClick={() => {
        setPlaying(true);
        speak(text, { accent: profile.accent, rate: rate ?? profile.speechRate, onEnd: () => setPlaying(false) });
      }}
    >
      <span aria-hidden>{playing ? "🔊" : "🔈"}</span>
      {label}
    </button>
  );
}

/** Nút đọc chậm (0.6×) */
export function SlowButton({ text }: { text: string }) {
  const { profile } = useStore();
  if (!ttsSupported()) return null;
  return (
    <button type="button" className="btn-ghost btn-sm" title="Nghe chậm" onClick={() => speak(text, { accent: profile.accent, rate: 0.6 })}>
      🐢
    </button>
  );
}

function SttConsent({ onOk, onCancel }: { onOk: () => void; onCancel: () => void }) {
  const [remember, setRemember] = useState(true);
  return (
    <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="font-semibold">Cho phép dùng micro để nhận dạng giọng nói?</p>
      <p className="mt-1">Trình duyệt (Chrome/Edge) sẽ gửi âm thanh tới dịch vụ nhận dạng của nhà cung cấp trình duyệt qua Internet để chuyển thành chữ. Phần mềm không lưu âm thanh này.</p>
      <label className="mt-2 flex items-center gap-2">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Ghi nhớ lựa chọn trên máy này
      </label>
      <div className="mt-2 flex gap-2">
        <button className="btn-primary btn-sm" onClick={() => { giveSttConsent(remember); onOk(); }}>Đồng ý</button>
        <button className="btn-secondary btn-sm" onClick={onCancel}>Không, tôi sẽ gõ</button>
      </div>
    </div>
  );
}

/** Nói vào micro → chuyển thành chữ (Web Speech API). onText nhận câu cuối cùng. */
export function MicButton({ onText, onInterim }: { onText: (t: string) => void; onInterim?: (t: string) => void }) {
  const { profile } = useStore();
  const [on, setOn] = useState(false);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const stopRef = useRef<() => void>(() => {});
  useEffect(() => () => stopRef.current(), []);
  useClaudeCaps();
  if (IS_ARTIFACT && !claudeKnown("dictation"))
    return <button type="button" className="btn-secondary btn-sm" disabled title="Đang chuẩn bị micro…">🎙️ …</button>;
  if (!sttSupported())
    return IS_ARTIFACT ? (
      <span className="relative">
        <button type="button" className="btn-ghost btn-sm" onClick={() => setErr(err ? "" : NO_DICTATION_VI)} aria-expanded={!!err}>🎙️ Không có micro ở đây – vì sao?</button>
        {err && <span className="mt-1 block max-w-md text-xs text-amber-700 dark:text-amber-300">{err}</span>}
      </span>
    ) : (
      <span className="muted" title="Trình duyệt không hỗ trợ nhận dạng giọng nói">🎙️✕</span>
    );
  const start = () => {
    setErr("");
    setOn(true);
    let lastText = "";
    stopRef.current = listen({
      lang: profile.accent,
      onResult: (t, final) => {
        lastText = t;
        onInterim?.(t);
        if (final) onText(t);
      },
      onError: setErr,
      onEnd: () => {
        setOn(false);
        if (lastText) onInterim?.(lastText);
      },
    });
  };
  return (
    <div className="inline-block">
      <button
        type="button"
        className={on ? "btn-danger btn-sm" : "btn-secondary btn-sm"}
        onClick={() => (on ? stopRef.current() : hasSttConsent() ? start() : setAsk(true))}
        title="Nói câu trả lời (nhận dạng giọng nói)"
      >
        {on ? "⏹ Dừng" : "🎙️ Nói"}
      </button>
      {ask && <SttConsent onOk={() => { setAsk(false); start(); }} onCancel={() => setAsk(false)} />}
      {err && <p className="mt-1 text-xs text-rose-600">{err}</p>}
    </div>
  );
}

/** Ghi âm giọng của người học, nghe lại và so sánh với câu mẫu. */
export function Recorder({ text, context }: { text: string; context: string }) {
  const { profile, updateProfile } = useStore();
  const [rec, setRec] = useState<ActiveRecording | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => () => { rec?.cancel(); if (url) URL.revokeObjectURL(url); }, [rec, url]);
  if (!recordSupported())
    return <span className="muted">{IS_ARTIFACT ? "Ghi âm & nghe lại bản thu: dùng bản cài trên máy (trên Claude, trang không được dùng micro trực tiếp)." : "Trình duyệt không hỗ trợ ghi âm"}</span>;

  const allowed = profile.recordConsent || hasSessionRecordConsent();
  const begin = async () => {
    setErr("");
    setSaved(false);
    try {
      setRec(await startRecording());
    } catch {
      setErr("Không truy cập được micro. Hãy cho phép quyền micro trong trình duyệt.");
    }
  };
  const end = async () => {
    if (!rec) return;
    const blob = await rec.stop();
    setRec(null);
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(blob));
    if (profile.recordConsent) {
      await saveRecording({ id: crypto.randomUUID(), at: new Date().toISOString(), text, context, blob }).catch(() => undefined);
      setSaved(true);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={rec ? "btn-danger btn-sm" : "btn-secondary btn-sm"} onClick={() => (rec ? end() : allowed ? begin() : setAsk(true))}>
          {rec ? "⏹ Dừng ghi" : "⏺ Ghi âm"}
        </button>
        {url && <audio src={url} controls className="h-8 max-w-[220px]" />}
        {url && <SpeakButton text={text} label="So sánh với mẫu" />}
      </div>
      {saved && <span className="text-xs text-emerald-600">Đã lưu bản ghi trên máy này (xem/xóa trong Cài đặt).</span>}
      {ask && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <p className="font-semibold">Cho phép thu âm giọng nói của bạn?</p>
          <p className="mt-1">Bản ghi chỉ ở trên máy của bạn, không gửi lên Internet.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn-primary btn-sm" onClick={() => { giveSessionRecordConsent(); setAsk(false); begin(); }}>Đồng ý (không lưu)</button>
            <button className="btn-secondary btn-sm" onClick={() => { updateProfile({ recordConsent: true }); setAsk(false); begin(); }}>Đồng ý và lưu bản ghi trên máy này</button>
            <button className="btn-ghost btn-sm" onClick={() => setAsk(false)}>Không</button>
          </div>
        </div>
      )}
      {err && <span className="text-xs text-rose-600">{err}</span>}
    </div>
  );
}
