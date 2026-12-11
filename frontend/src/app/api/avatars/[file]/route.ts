import { serveImage } from "@/lib/uploads";

export async function GET(_: Request, ctx: RouteContext<"/api/avatars/[file]">) {
  return serveImage("avatars", (await ctx.params).file);
}
