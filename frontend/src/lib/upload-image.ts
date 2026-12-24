import { msg } from "./i18n/core";

// Longest side in pixels: text on a phone's screenshot stays readable, and the file stays far under the 4.5 MB Vercel accepts
const MAX_SIDE = 2400;
const QUALITY = 0.85;

/** The size an image is drawn at: same shape, longest side at most `max`, never enlarged */
export function fitInside(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Redraws the photo as a smaller JPEG in the browser. Every photo goes through it, small ones too,
 * because this also drops what the camera writes inside the file, such as the place it was taken.
 */
async function shrink(file: File): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const { width, height } = fitInside(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  // JPEG has no transparency; without this it would turn black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, width, height);
  image.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
}

/** Sends one image to an upload route (/api/avatar, /api/request-photo...) and returns its address, or what went wrong (show it through t()) */
export async function uploadImage(endpoint: string, file: File): Promise<{ url: string; error?: undefined } | { url?: undefined; error: string }> {
  const small = await shrink(file);
  if (!small) return { error: msg("Ova slika se ne može otvoriti. Izaberi JPG, PNG ili WebP.") };
  const body = new FormData();
  body.append("file", small, "slika.jpg");
  const res = await fetch(endpoint, { method: "POST", body }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok || !data?.image) return { error: data?.error ?? msg("Slika nije poslana. Provjeri internet i pokušaj ponovo.") };
  return { url: data.image };
}
