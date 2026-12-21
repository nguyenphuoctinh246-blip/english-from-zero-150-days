// Cài đặt cá nhân, quyền riêng tư, cấu hình AI, sao lưu và khôi phục dữ liệu.
import { useEffect, useRef, useState } from "react";
import type { Profile } from "@shared/types";
import { askConfirm } from "../components/ConfirmHost";
import { IS_ARTIFACT, useClaudeCaps } from "../lib/platform";
import { saveFile } from "../lib/saveFile";
import { todayISO } from "@shared/logic/srs";
import { useStore } from "../lib/store";
import { api } from "../lib/api";
import { clearRecordings, deleteRecording, hasAccentVoice, hasSttConsent, listRecordings, recordSupported, resetSttConsent, speak, sttSupported, ttsSupported, type SavedRecording } from "../lib/speech";
import { Card, Notice, PageHeader, Select, Toggle } from "../components/ui";

export default function Settings() {
  const { profile, updateProfile, ai, refreshAi, reload, offline } = useStore();
  useClaudeCaps();
  const [draft, setDraft] = useState({ name: profile.name, goal: profile.goal, occupation: profile.occupation });
  const [msg, setMsg] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [recs, setRecs] = useState<SavedRecording[] | null>(null);
  const [stt, setStt] = useState(hasSttConsent());
  const fileRef = useRef<HTMLInputElement>(null);
  const loadRecs = () => listRecordings().then(setRecs).catch(() => setRecs([]));
  useEffect(() => { loadRecs(); refreshAi(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setDraft({ name: profile.name, goal: profile.goal, occupation: profile.occupation });
  }, [profile.name, profile.goal, profile.occupation]);
  const set = (p: Partial<Profile>) => updateProfile(p);

  const doExport = async () => {
    try {
      const data = await api.get<unknown>("/api/export");
      const r = await saveFile(`english-from-zero-backup-${todayISO()}.json`, JSON.stringify(data, null, 2), "application/json");
      setMsg(r.ok ? { tone: "success", text: "Đã xuất tệp sao lưu (không gồm bản ghi âm và khóa API)." } : { tone: "info", text: r.message });
    } catch (e) {
      setMsg({ tone: "error", text: `Không xuất được dữ liệu: ${(e as Error).message}` });
    }
  };
  const doCopy = async () => {
    try {
      const data = await api.get<unknown>("/api/export");
      await navigator.clipboard.writeText(JSON.stringify(data));
      setMsg({ tone: "success", text: "Đã sao chép dữ liệu sao lưu. Dán vào một tệp .json để cất giữ." });
    } catch {
      setMsg({ tone: "error", text: "Trình duyệt không cho sao chép. Hãy dùng “Xuất dữ liệu (JSON)”." });
    }
  };
  const doImport = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (!(await askConfirm("Khôi phục sẽ THAY THẾ toàn bộ tiến độ hiện tại bằng dữ liệu trong tệp. Tiếp tục?", { okLabel: "Khôi phục" }))) return;
      await api.post("/api/import", data);
      await reload();
      setMsg({ tone: "success", text: "Đã khôi phục dữ liệu từ tệp sao lưu." });
    } catch (e) {
      setMsg({ tone: "error", text: `Không khôi phục được: ${(e as Error).message}` });
    }
  };

  return (
    <div>
      <PageHeader title="Cài đặt cá nhân" />
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Hồ sơ học tập">
          <div className="space-y-3">
            <label className="block"><span className="label">Tên gọi</span><input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="block"><span className="label">Mục tiêu học</span><input className="input" value={draft.goal} onChange={(e) => setDraft({ ...draft, goal: e.target.value })} /></label>
            <label className="block"><span className="label">Nghề nghiệp</span><input className="input" value={draft.occupation} onChange={(e) => setDraft({ ...draft, occupation: e.target.value })} /></label>
            <button className="btn-primary" onClick={() => { set(draft); setMsg({ tone: "success", text: "Đã lưu hồ sơ." }); }}>Lưu hồ sơ</button>
            <Select label="Trình độ hiện tại (ảnh hưởng độ khó của gia sư AI)" value={profile.level} onChange={(v) => set({ level: v })} options={[{ value: "A0", label: "A0 – mới bắt đầu" }, { value: "A1", label: "A1 – sơ cấp" }, { value: "A2", label: "A2 – sơ trung cấp" }]} />
            <Select label="Thời gian học mỗi ngày" value={profile.minutesPerDay} onChange={(v) => set({ minutesPerDay: v })} options={[15, 30, 45, 60].map((m) => ({ value: m as Profile["minutesPerDay"], label: `${m} phút` }))} />
          </div>
        </Card>

        <Card title="Giọng đọc & giao diện">
          <div className="space-y-3">
            <Select label="Giọng tiếng Anh" value={profile.accent} onChange={(v) => set({ accent: v })} options={[{ value: "en-US", label: "Anh – Mỹ (US)" }, { value: "en-GB", label: "Anh – Anh (UK)" }]} />
            {!ttsSupported() ? <Notice tone="error">Trình duyệt không hỗ trợ đọc văn bản (Text-to-Speech). Hãy dùng Chrome, Edge hoặc Safari bản mới.</Notice>
              : !hasAccentVoice(profile.accent) && <Notice tone="warn">Thiết bị chưa cài giọng {profile.accent}. Trình duyệt sẽ dùng giọng tiếng Anh khác. Có thể cài thêm giọng trong cài đặt ngôn ngữ của hệ điều hành.</Notice>}
            <label className="block">
              <span className="label">Tốc độ đọc: {profile.speechRate.toFixed(1)}×</span>
              <input className="w-full" type="range" min={0.5} max={1.3} step={0.1} value={profile.speechRate} onChange={(e) => set({ speechRate: Number(e.target.value) })} />
            </label>
            <button className="btn-secondary btn-sm" onClick={() => speak("Hello! Nice to meet you. How are you today?", { accent: profile.accent, rate: profile.speechRate })}>🔈 Nghe thử</button>
            <Select label="Giao diện" value={profile.theme} onChange={(v) => set({ theme: v })} options={[{ value: "system", label: "Theo hệ thống" }, { value: "light", label: "Sáng" }, { value: "dark", label: "Tối" }]} />
            <Select label="Ngôn ngữ menu" value={profile.uiLang} onChange={(v) => set({ uiLang: v })} options={[{ value: "vi", label: "Tiếng Việt" }, { value: "en", label: "English" }]} />
          </div>
        </Card>

        <Card title="Quyền riêng tư: micro & bản ghi âm">
          <div className="space-y-3">
            {IS_ARTIFACT ? (
              <>
                <p>Nói thành chữ: {sttSupported() ? "✓ dùng tính năng đọc chính tả của Claude" : "không khả dụng ở đây – chỉ có trên Chrome/Edge máy tính hoặc ứng dụng Claude cho máy tính; trên Safari, Firefox, điện thoại hãy gõ câu trả lời"}.</p>
                <p className="muted">Micro do Claude giữ và chỉ bật khi bạn bấm 🎤; trang chỉ nhận chữ, không nhận âm thanh. Lần đầu Claude sẽ hỏi bạn cho phép; có thể tắt trong menu Quyền của trang. Ghi âm và nghe lại bản thu chỉ có ở bản cài trên máy.</p>
              </>
            ) : (
            <>
            <Toggle checked={profile.recordConsent} onChange={(v) => set({ recordConsent: v })} label="Lưu bản ghi âm trên máy này (IndexedDB) để nghe lại sau" />
            <p className="muted">Khi tắt, bản ghi chỉ tồn tại trong phiên luyện tập và bị xóa khi rời trang. Bản ghi không bao giờ được gửi lên máy chủ hay AI.</p>
            <div className="flex flex-wrap items-center gap-2">
              <span>Nhận dạng giọng nói: {sttSupported() ? (stt ? "đã đồng ý" : "chưa đồng ý (sẽ hỏi khi bấm 🎤)") : "trình duyệt không hỗ trợ"}</span>
              {stt && <button className="btn-secondary btn-sm" onClick={() => { resetSttConsent(); setStt(false); }}>Thu hồi đồng ý</button>}
            </div>
            <p className="muted">Nhận dạng giọng nói dùng dịch vụ của trình duyệt (ví dụ Chrome gửi âm thanh tới máy chủ Google để chuyển thành chữ).</p>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <b>Bản ghi đã lưu ({recs?.length ?? 0})</b>
                {recs && recs.length > 0 && <button className="btn-danger btn-sm" onClick={async () => { if (await askConfirm("Xóa tất cả bản ghi âm?")) { await clearRecordings(); loadRecs(); } }}>Xóa tất cả</button>}
              </div>
              {!recs?.length ? <p className="muted">Không có bản ghi nào.</p> : (
                <ul className="max-h-64 space-y-2 overflow-y-auto">
                  {recs.map((r) => <RecordingRow key={r.id} r={r} onDelete={async () => { await deleteRecording(r.id); loadRecs(); }} />)}
                </ul>
              )}
            </div>
            </>
            )}
          </div>
        </Card>

        <Card title="Gia sư AI (Claude)">
          {ai.enabled ? <Notice tone="success">Đang hoạt động · mô hình {ai.model} · hôm nay {ai.usedToday}{ai.limit ? `/${ai.limit}` : ""} lượt.</Notice> : <Notice tone="warn">{ai.message || "Chưa cấu hình."}</Notice>}
          {IS_ARTIFACT ? (
            <p className="mt-3 text-sm">Trên Claude, gia sư AI dùng chính tài khoản Claude của bạn – không cần API key, không cài đặt gì. Lần đầu dùng, Claude hỏi bạn cho phép trang này; mỗi lượt trò chuyện tính vào hạn mức sử dụng Claude của bạn. Nếu chưa cho phép hoặc hết hạn mức, phần mềm vẫn chạy ở chế độ cơ bản (kịch bản mẫu, nhận xét theo quy tắc).</p>
          ) : (
            <>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            <li>Tạo tài khoản Claude Console và lấy API key (trả phí theo lượng dùng).</li>
            <li>Sao chép tệp <code>.env.example</code> thành <code>.env</code> ở thư mục dự án.</li>
            <li>Điền <code>ANTHROPIC_API_KEY=...</code> và (tùy chọn) <code>AI_DAILY_REQUEST_LIMIT</code> để giới hạn chi phí.</li>
            <li>Khởi động lại máy chủ (<code>npm run dev</code> hoặc <code>npm start</code>).</li>
          </ol>
          <p className="muted mt-2">Khóa API chỉ nằm ở máy chủ, không bao giờ gửi xuống trình duyệt. Chi tiết: <code>docs/AI_SETUP.md</code>.</p>
            </>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-secondary btn-sm" onClick={() => refreshAi()}>Kiểm tra lại trạng thái</button>
            <button className="btn-secondary btn-sm" onClick={async () => { if (await askConfirm("Xóa toàn bộ lịch sử hội thoại với gia sư?")) { await api.del("/api/conversations").catch(() => null); setMsg({ tone: "success", text: "Đã xóa lịch sử hội thoại." }); } }}>Xóa lịch sử hội thoại</button>
          </div>
        </Card>

        <Card title="Sao lưu & dữ liệu">
          {offline && <div className="mb-2"><Notice tone="warn">Đang mất kết nối máy chủ – không thể sao lưu/khôi phục lúc này.</Notice></div>}
          <p className="muted">{IS_ARTIFACT ? "Tiến độ được lưu riêng cho bạn trên Claude (người khác, kể cả người chia sẻ trang, không xem được). Nên xuất bản sao lưu định kỳ." : <>Dữ liệu được lưu trong SQLite trên máy chủ cục bộ của bạn (<code>data/efz.sqlite</code>).</>}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={doExport} disabled={offline}>Xuất dữ liệu (JSON)</button>
            <button className="btn-secondary" onClick={doCopy} disabled={offline}>Sao chép dữ liệu</button>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={offline}>Khôi phục từ tệp</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ""; }} />
          </div>
          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button className="btn-danger" disabled={offline} onClick={async () => {
              if (!(await askConfirm("XÓA TOÀN BỘ dữ liệu học tập (tiến độ, thẻ từ, lỗi, kết quả, hội thoại)? Không thể hoàn tác.", { okLabel: "Xóa toàn bộ" }))) return;
              await api.del("/api/data");
              await clearRecordings().catch(() => null);
              localStorage.removeItem("efz-state-cache");
              localStorage.removeItem("efz-pending-writes");
              await reload();
              setMsg({ tone: "info", text: "Đã xóa toàn bộ dữ liệu." });
            }}>Xóa toàn bộ dữ liệu</button>
          </div>
        </Card>

        <Card title="Chức năng cần gì?" className="lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-slate-500"><th className="py-1">Chức năng</th><th>Internet</th><th>API key</th><th>Micro</th><th>Trả phí</th><th>Trạng thái trên thiết bị này</th></tr></thead>
              <tbody>
                {[
                  ["Bài học, từ vựng, ôn tập, kiểm tra, báo cáo", "Không", "Không", "Không", "Không", "✓ Hoạt động"],
                  ["Đọc phát âm (Text-to-Speech)", "Tùy giọng*", "Không", "Không", "Không", ttsSupported() ? "✓ Hỗ trợ" : "✗ Không hỗ trợ"],
                  ["Nói thành chữ (Speech-to-Text)", IS_ARTIFACT ? "Có" : "Có (Chrome/Edge)", "Không", "Có", "Không", sttSupported() ? "✓ Hỗ trợ" : "✗ Không hỗ trợ – có thể gõ thay"],
                  ["Ghi âm & nghe lại", "Không", "Không", "Có", "Không", recordSupported() ? "✓ Hỗ trợ" : IS_ARTIFACT ? "✗ Chỉ có ở bản cài trên máy" : "✗ Không hỗ trợ"],
                  ["Nhận xét câu theo quy tắc", "Không", "Không", "Không", "Không", "✓ Hoạt động"],
                  IS_ARTIFACT
                    ? ["Gia sư AI (hội thoại, nhận xét thông minh)", "Có", "Không", "Không", "Tính vào hạn mức Claude của bạn", ai.enabled ? "✓ Sẵn sàng" : "✗ Chưa cho phép / không khả dụng"]
                    : ["Gia sư AI (hội thoại, nhận xét thông minh)", "Có", "Có", "Không", "Có (Claude API)", ai.enabled ? "✓ Đã cấu hình" : "✗ Chưa cấu hình"],
                  ["Chấm phát âm tự động từng âm vị", "—", "—", "—", "—", "Chưa hỗ trợ (dùng tự đánh giá có hướng dẫn)"],
                ].map((r) => <tr key={r[0]} className="border-t border-slate-100 dark:border-slate-800">{r.map((c, i) => <td key={i} className="py-1 pr-2">{c}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <p className="muted mt-2">* Một số giọng đọc "online" của trình duyệt cần Internet; giọng cài sẵn trong máy hoạt động ngoại tuyến.</p>
        </Card>
      </div>
    </div>
  );
}

function RecordingRow({ r, onDelete }: { r: SavedRecording; onDelete: () => void }) {
  const [url] = useState(() => URL.createObjectURL(r.blob));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <li className="rounded-xl border border-slate-200 p-2 text-sm dark:border-slate-700">
      <div className="flex items-center justify-between gap-2"><span><b>{r.text}</b> <span className="muted">· {r.context} · {new Date(r.at).toLocaleString("vi-VN")}</span></span><button className="btn-ghost btn-sm" onClick={onDelete}>Xóa</button></div>
      <audio controls src={url} className="mt-1 h-8 w-full" />
    </li>
  );
}
