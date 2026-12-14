import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// Uploaded images live on disk in frontend/uploads/<folder> and are served by /api/<route>/<file>
const ROOT = path.join(process.cwd(), "uploads");
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export const UPLOADS = {
  avatars: { route: "/api/avatars", maxMb: 2 },
  vehicles: { route: "/api/vehicle-photos", maxMb: 5 },
  requests: { route: "/api/request-photos", maxMb: 5 },
} as const;
type Folder = keyof typeof UPLOADS;

export async function saveImage(folder: Folder, owner: string, file: FormDataEntryValue | null) {
  const { route, maxMb } = UPLOADS[folder];
  if (!(file instanceof File) || !EXT[file.type]) return { error: "Slika mora biti JPG, PNG ili WebP." };
  if (file.size > maxMb * 1024 * 1024) return { error: `Slika može imati najviše ${maxMb} MB.` };

  const name = `${owner}-${randomBytes(6).toString("hex")}.${EXT[file.type]}`;
  await mkdir(path.join(ROOT, folder), { recursive: true });
  await writeFile(path.join(ROOT, folder, name), Buffer.from(await file.arrayBuffer()));
  return { url: `${route}/${name}` };
}

/** Removes an earlier upload of ours; anything else (e.g. a Google photo URL) is left alone. */
export async function removeImage(folder: Folder, url: string | null | undefined) {
  if (url?.startsWith(`${UPLOADS[folder].route}/`)) await unlink(path.join(ROOT, folder, path.basename(url))).catch(() => {});
}

export async function serveImage(folder: Folder, file: string) {
  // Only our own file names: no folders, no other extensions
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(file)) return new Response(null, { status: 404 });
  try {
    const data = await readFile(path.join(ROOT, folder, file));
    return new Response(data, {
      headers: { "Content-Type": MIME[file.split(".").pop()!], "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
