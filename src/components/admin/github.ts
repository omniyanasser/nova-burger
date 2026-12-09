/* ── Browser side of the admin page ─────────────────────────────────
   Talks only to /api/admin (our serverless function), which holds the
   GitHub token. Nothing secret lives in the browser except the admin link. */

export const MENU_PATH = "src/data/menu.json";

export class AdminApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(key: string, payload: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, ...payload }),
      cache: "no-store",
    });
  } catch {
    throw new AdminApiError(0, "مفيش اتصال بالإنترنت. اتأكد من النت وجرّب تاني.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminApiError(res.status, data.error || `حصلت مشكلة (${res.status}).`);
  return data as T;
}

/** Reads the latest published menu. */
export function loadMenu<T>(key: string) {
  return call<{ menu: T; local: boolean }>(key, { action: "load" });
}

/** Publishes several files (base64 content) as one update. */
export async function publish(key: string, files: { path: string; base64: string }[], message: string, onStep?: (s: string) => void) {
  const refs: { path: string; sha: string }[] = [];
  for (let i = 0; i < files.length; i++) {
    onStep?.(files.length > 1 ? `بيرفع الملفات (${i + 1} من ${files.length})…` : "بيرفع التعديلات…");
    const { sha } = await call<{ sha: string }>(key, { action: "blob", base64: files[i].base64 });
    refs.push({ path: files[i].path, sha });
  }
  onStep?.("بيحفظ التعديلات…");
  return call<{ url: string; local: boolean }>(key, { action: "commit", files: refs, message });
}

/* UTF-8 safe base64 */
export function toBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Shrinks a picture in the browser and returns it as JPEG. */
export async function prepareImage(file: File, max = 1200, quality = 0.85) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  return { dataUrl, base64: dataUrl.split(",")[1] };
}
