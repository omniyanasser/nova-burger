/* The admin page talks only to this endpoint. Every request must carry the
   secret admin key; the GitHub token stays here on the server. */

import { AdminError, commit, createBlob, isAdminKey, isAllowedPath, isLocalMode, loadMenu } from "../../../lib/admin-server";

export const dynamic = "force-dynamic";

const MAX_BLOB = 3_000_000; // base64 characters (~2.2 MB file); hosts cap request bodies at ~4.5 MB

type Body =
  | { key: string; action: "load" }
  | { key: string; action: "blob"; base64: string }
  | { key: string; action: "commit"; files: { path: string; sha: string }[]; message?: string };

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return json({ error: "طلب غلط." }, 400);
  }
  if (!isAdminKey(body?.key)) return json({ error: "مش مسموح." }, 401);

  try {
    if (body.action === "load") {
      return json({ menu: await loadMenu(), local: isLocalMode() });
    }
    if (body.action === "blob") {
      if (typeof body.base64 !== "string" || !body.base64 || body.base64.length > MAX_BLOB) return json({ error: "الملف كبير أوي أو فاضي." }, 413);
      return json({ sha: await createBlob(body.base64) });
    }
    if (body.action === "commit") {
      const files = Array.isArray(body.files) ? body.files : [];
      if (!files.length || files.length > 40) return json({ error: "مفيش ملفات للنشر." }, 400);
      for (const f of files) {
        if (typeof f?.path !== "string" || typeof f?.sha !== "string" || !isAllowedPath(f.path) || !/^[a-f0-9]{40}$/.test(f.sha)) return json({ error: "ملف مش مسموح بيه." }, 400);
      }
      const message = (typeof body.message === "string" ? body.message : "تحديث المنيو من لوحة التحكم").slice(0, 200);
      return json(await commit(files, message));
    }
    return json({ error: "طلب غلط." }, 400);
  } catch (e) {
    if (e instanceof AdminError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "حصلت مشكلة في السيرفر، جرّب تاني." }, 500);
  }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
