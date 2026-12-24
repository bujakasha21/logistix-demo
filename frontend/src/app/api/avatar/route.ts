import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { removeImage, saveImage } from "@/lib/uploads";

export async function POST(request: Request) {
  const t = await getT();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: t("Niste prijavljeni.") }, { status: 401 });

  const saved = await saveImage("avatars", session.user.id, (await request.formData()).get("file"));
  if ("error" in saved) return NextResponse.json({ error: saved.error }, { status: 400 });

  await auth.api.updateUser({ body: { image: saved.url }, headers: await headers() });
  await removeImage("avatars", session.user.image);
  return NextResponse.json({ image: saved.url });
}
