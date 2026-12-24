import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, put } from "@vercel/blob";
import { getT } from "./i18n/server";

// Uploaded images are served by /api/<route>/<file>, so their URLs never change with where they are kept:
// on Vercel (BLOB_READ_WRITE_TOKEN set) in a private Vercel Blob store, locally on disk in frontend/uploads/<folder>.
const ROOT = path.join(process.cwd(), "uploads");
const inBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// 4 MB, under what Vercel accepts; the browser shrinks every photo first (lib/upload-image.ts), so people do not meet it
export const UPLOADS = {
  avatars: { route: "/api/avatars", maxMb: 4 },
  vehicles: { route: "/api/vehicle-photos", maxMb: 4 },
  requests: { route: "/api/request-photos", maxMb: 4 },
  // Evidence in a report: private, see the route
  reports: { route: "/api/report-photos", maxMb: 4 },
} as const;
type Folder = keyof typeof UPLOADS;

export async function saveImage(folder: Folder, owner: string, file: FormDataEntryValue | null) {
  const t = await getT();
  const { route, maxMb } = UPLOADS[folder];
  if (!(file instanceof File) || !EXT[file.type]) return { error: t("Slika mora biti JPG, PNG ili WebP.") };
  if (file.size > maxMb * 1024 * 1024) return { error: t("Slika može imati najviše {n} MB.", { n: maxMb }) };

  const name = `${owner}-${randomBytes(6).toString("hex")}.${EXT[file.type]}`;
  if (inBlob()) {
    await put(`${folder}/${name}`, file, { access: "private", contentType: file.type });
  } else {
    await mkdir(path.join(ROOT, folder), { recursive: true });
    await writeFile(path.join(ROOT, folder, name), Buffer.from(await file.arrayBuffer()));
  }
  return { url: `${route}/${name}` };
}

/** Removes an earlier upload of ours; anything else (e.g. a Google photo URL) is left alone. */
export async function removeImage(folder: Folder, url: string | null | undefined) {
  if (!url?.startsWith(`${UPLOADS[folder].route}/`)) return;
  const name = path.basename(url);
  if (inBlob()) await del(`${folder}/${name}`).catch(() => {});
  else await unlink(path.join(ROOT, folder, name)).catch(() => {});
}

/** `secret`: not for shared caches; the route has already checked who is asking */
export async function serveImage(folder: Folder, file: string, secret = false) {
  // Only our own file names: no folders, no other extensions
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(file)) return new Response(null, { status: 404 });
  // File names are random and never reused, so the browser and Vercel's CDN may keep them for good
  const headers = { "Content-Type": MIME[file.split(".").pop()!], "Cache-Control": secret ? "private, no-store" : "public, max-age=31536000, immutable" };
  try {
    if (inBlob()) {
      const blob = await get(`${folder}/${file}`, { access: "private" });
      return blob?.stream ? new Response(blob.stream, { headers }) : new Response(null, { status: 404 });
    }
    return new Response(await readFile(path.join(ROOT, folder, file)), { headers });
  } catch {
    return new Response(null, { status: 404 });
  }
}
