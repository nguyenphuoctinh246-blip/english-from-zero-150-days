// Lưu tệp cho người học (sao lưu JSON, xuất CSV). Bản trên Claude dùng khả năng `downloads`
// (người học xác nhận trước khi lưu); bản cài trên máy dùng tải xuống thông thường.
import { claudeReady, claudeUse, IS_ARTIFACT } from "./platform";

export type SaveOutcome = { ok: true } | { ok: false; message: string };

export async function saveFile(filename: string, text: string, mime: string): Promise<SaveOutcome> {
  if (IS_ARTIFACT) {
    const dl = claudeReady<{ save(r: { filename: string; data: string }): Promise<unknown> }>("downloads") ?? (await claudeUse("downloads"));
    if (!dl) return { ok: false, message: "Chế độ xem này không cho phép lưu tệp. Dùng nút “Sao chép” rồi dán vào một tệp văn bản." };
    try {
      await dl.save({ filename, data: text });
      return { ok: true };
    } catch (e: any) {
      if (e?.code === "declined") return { ok: false, message: "Bạn đã không lưu tệp." };
      if (e?.code === "rate_limited") return { ok: false, message: "Đang có một hộp lưu tệp mở. Thử lại sau giây lát." };
      return { ok: false, message: "Không lưu được tệp ở đây. Dùng nút “Sao chép” để lấy dữ liệu." };
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  return { ok: true };
}
