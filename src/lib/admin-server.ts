/* ── Server side of the admin page ───────────────────────────────────
   Runs as a small serverless function on the host (Vercel / Netlify):
   no server of our own to run. The GitHub token lives ONLY in the host's
   environment variables and never reaches the browser.

   Environment variables (set once in the hosting panel):
     ADMIN_KEY      the secret admin link, e.g. "admin-n7x4k9" → your-site.com/admin-n7x4k9
     GITHUB_TOKEN   fine-grained token, Contents: Read and write, this repo only, no expiration
     GITHUB_REPO    "username/repo"
     GITHUB_BRANCH  usually "main"

   In local development without GITHUB_TOKEN, changes are written straight
   to the project files instead (handy for testing). */

import { createHash, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const MENU_PATH = "src/data/menu.json";
const API = "https://api.github.com";

export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ── the secret link ── */
export function adminKey() {
  return (process.env.ADMIN_KEY ?? "").trim();
}
export function isAdminKey(candidate: unknown) {
  const key = adminKey();
  if (!key || typeof candidate !== "string") return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(key).digest();
  return timingSafeEqual(a, b);
}

/* ── which store are we using ── */
/* Forgiving about how the values were pasted: quotes, spaces, full GitHub links, ".git". */
const clean = (v?: string) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
const token = () => clean(process.env.GITHUB_TOKEN);
const repo = () =>
  clean(process.env.GITHUB_REPO)
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .replace(/\/+$/, "");
const branch = () => clean(process.env.GITHUB_BRANCH) || "main";
export const isLocalMode = () => !token() && process.env.NODE_ENV === "development";

function assertConfigured() {
  if (isLocalMode()) return;
  const problems: string[] = [];
  if (!token()) problems.push("GITHUB_TOKEN مش متحط");
  if (!repo()) problems.push("GITHUB_REPO مش متحط");
  else if (!/^[\w.-]+\/[\w.-]+$/.test(repo())) problems.push(`GITHUB_REPO شكله غلط («${repo()}») — لازم يبقى زي omniyanasser/nova-burger`);
  if (problems.length) throw new AdminError(500, `إعدادات لوحة التحكم ناقصة على الاستضافة: ${problems.join("، ")}. بعد ما تصلّحها اعمل Redeploy.`);
}

/* ── which files the admin may write ── */
export function isAllowedPath(p: string) {
  return p === MENU_PATH || /^public\/menu\/uploads\/[a-z0-9-]{1,80}\.jpg$/.test(p);
}

/* ── GitHub ── */
async function gh<T>(p: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(API + p, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token()}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "nova-burger-admin",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error("GitHub", res.status, p, text.slice(0, 300));
    if (res.status === 401) throw new AdminError(502, "كود GitHub اللي على الاستضافة غلط أو اتلغى. كلّم المطوّر.");
    if (res.status === 403) throw new AdminError(502, /rate limit/i.test(text) ? "GitHub موقّف الطلبات شوية، استنى دقيقة وجرّب تاني." : "كود GitHub مالوش صلاحية تعديل (محتاج Contents: Read and write). كلّم المطوّر.");
    if (res.status === 404) throw new AdminError(502, "المشروع أو الفرع على GitHub مش موجود. كلّم المطوّر.");
    if (res.status === 409 || res.status === 422) throw new AdminError(409, "حصل تعارض مع تعديل تاني. اعمل تحديث للصفحة وجرّب تاني.");
    throw new AdminError(502, `حصلت مشكلة من GitHub (${res.status}).`);
  }
  return res.json() as Promise<T>;
}

/* ── local mode: blobs kept in memory until commit ── */
const localBlobs = new Map<string, Buffer>();
const root = () => process.cwd();

/** The latest published menu. */
export async function loadMenu(): Promise<unknown> {
  assertConfigured();
  if (isLocalMode()) return JSON.parse(await readFile(path.join(root(), MENU_PATH), "utf8"));
  const file = await gh<{ content: string }>(`/repos/${repo()}/contents/${MENU_PATH}?ref=${encodeURIComponent(branch())}&t=${Date.now()}`);
  return JSON.parse(Buffer.from(file.content, "base64").toString("utf8"));
}

/** Stores one file's content and returns an id for the commit step. */
export async function createBlob(base64: string): Promise<string> {
  assertConfigured();
  if (isLocalMode()) {
    const buf = Buffer.from(base64, "base64");
    const sha = createHash("sha1").update(buf).digest("hex");
    localBlobs.set(sha, buf);
    return sha;
  }
  const blob = await gh<{ sha: string }>(`/repos/${repo()}/git/blobs`, { method: "POST", body: { content: base64, encoding: "base64" } });
  return blob.sha;
}

/** Saves all the files as one commit. Hosting rebuilds the site from it. */
export async function commit(files: { path: string; sha: string }[], message: string) {
  assertConfigured();
  if (isLocalMode()) {
    for (const f of files) {
      const buf = localBlobs.get(f.sha);
      if (!buf) throw new AdminError(400, "ملف ناقص، جرّب تاني.");
      const dest = path.join(root(), f.path);
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, buf);
      localBlobs.delete(f.sha);
    }
    return { url: "", local: true };
  }
  const base = `/repos/${repo()}/git`;
  const ref = await gh<{ object: { sha: string } }>(`${base}/ref/heads/${encodeURIComponent(branch())}`);
  const head = await gh<{ tree: { sha: string } }>(`${base}/commits/${ref.object.sha}`);
  const tree = await gh<{ sha: string }>(`${base}/trees`, {
    method: "POST",
    body: { base_tree: head.tree.sha, tree: files.map((f) => ({ path: f.path, mode: "100644", type: "blob", sha: f.sha })) },
  });
  const c = await gh<{ sha: string; html_url: string }>(`${base}/commits`, { method: "POST", body: { message, tree: tree.sha, parents: [ref.object.sha] } });
  await gh(`${base}/refs/heads/${encodeURIComponent(branch())}`, { method: "PATCH", body: { sha: c.sha } });
  return { url: c.html_url, local: false };
}
