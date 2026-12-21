// Hộp xác nhận trong trang (thay cho window.confirm – bị chặn khi chạy trên Claude).
import { useEffect, useRef, useState } from "react";

type Req = { message: string; okLabel: string; danger: boolean; resolve: (ok: boolean) => void };
let push: ((r: Req) => void) | null = null;

export function askConfirm(message: string, opts: { okLabel?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!push) return resolve(false);
    push({ message, okLabel: opts.okLabel ?? "Đồng ý", danger: opts.danger ?? true, resolve });
  });
}

export function ConfirmHost() {
  const [req, setReq] = useState<Req | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    push = (r) => setReq(r);
    return () => {
      push = null;
    };
  }, []);
  useEffect(() => {
    if (!req) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && done(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const done = (ok: boolean) => {
    req?.resolve(ok);
    setReq(null);
  };
  if (!req) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-msg" onClick={() => done(false)}>
      <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <p id="confirm-msg" className="text-base">{req.message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => done(false)}>Hủy</button>
          <button ref={okRef} className={req.danger ? "btn-danger" : "btn-primary"} onClick={() => done(true)}>{req.okLabel}</button>
        </div>
      </div>
    </div>
  );
}
