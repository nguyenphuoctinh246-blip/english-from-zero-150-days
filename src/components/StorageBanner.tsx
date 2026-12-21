// Bản trên Claude: cho người học biết tiến độ đang được lưu ở đâu (chỉ hiện khi KHÔNG lưu được lên Claude).
import { useEffect, useState } from "react";
import type { StorageStatus } from "../lib/artifact/backend";

export function StorageBanner() {
  const [st, setSt] = useState<StorageStatus | null>(null);
  useEffect(() => {
    let off = () => {};
    let alive = true;
    void import("../lib/artifact/backend").then((m) => {
      if (alive) off = m.onStorageStatus(setSt);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  if (!st || st.mode === "cloud" || st.mode === "loading") return null;
  return <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">{st.message}</div>;
}
