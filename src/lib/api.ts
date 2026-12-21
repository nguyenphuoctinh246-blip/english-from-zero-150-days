import { IS_ARTIFACT } from "./platform";
// Gọi API backend. Nếu mất kết nối, các thay đổi được xếp hàng trong localStorage
// và tự gửi lại khi kết nối trở lại – không làm mất kết quả học tập.
const QUEUE_KEY = "efz-pending-writes";

interface Pending {
  method: string;
  path: string;
  body?: unknown;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function raw<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (IS_ARTIFACT) {
    // Bản chạy trên Claude: không có máy chủ – xử lý ngay trong trình duyệt
    const { handle, HttpError } = await import("./artifact/backend");
    try {
      return (await handle(method, path, body === undefined ? undefined : JSON.parse(JSON.stringify(body)))) as T;
    } catch (e) {
      if (e instanceof HttpError) throw new ApiError(e.status, e.message, e.code);
      throw new ApiError(500, e instanceof Error ? e.message : "Lỗi không xác định");
    }
  }
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error || `Lỗi ${res.status}`, data?.code);
  return data as T;
}

export const api = {
  get: <T>(path: string) => raw<T>("GET", path),
  post: <T>(path: string, body?: unknown) => raw<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => raw<T>("PUT", path, body),
  del: <T>(path: string) => raw<T>("DELETE", path),
};

function readQueue(): Pending[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}
function writeQueue(q: Pending[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-2000)));
}
export const pendingCount = () => readQueue().length;

/** Ghi dữ liệu: thử gửi ngay; nếu lỗi mạng thì xếp hàng để gửi lại sau */
export async function persist(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<boolean> {
  try {
    await raw(method, path, body);
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status < 500) {
      console.warn("Dữ liệu bị từ chối:", e.message);
      return false;
    }
    writeQueue([...readQueue(), { method, path, body }]);
    return false;
  }
}

export async function flushQueue(): Promise<number> {
  let q = readQueue();
  let sent = 0;
  while (q.length) {
    const item = q[0];
    try {
      await raw(item.method, item.path, item.body);
    } catch (e) {
      if (!(e instanceof ApiError && e.status < 500)) break; // vẫn mất mạng → dừng
    }
    q = q.slice(1);
    writeQueue(q);
    sent++;
  }
  return sent;
}
